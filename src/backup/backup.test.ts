import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { recipeSchema, type Recipe } from '../domain/recipe'
import { IndexedDbRecipeRepository } from '../storage/IndexedDbRecipeRepository'
import type { RecipeRepository, RestoreMode } from '../storage/RecipeRepository'
import { backupFileName, createBackup } from './exportBackup'
import { parseBackup } from './importBackup'
import { isBackupDue } from './reminder'

const CREATED = '2026-01-01T10:00:00.000Z'
const NOW = new Date('2026-03-01T10:00:00.000Z')

const recipe = (changes: Partial<Recipe> = {}): Recipe => ({
  ...recipeSchema.parse({ id: 'a', title: 'Pasta', createdAt: CREATED, updatedAt: CREATED }),
  ...changes,
})

const newRepository = () => new IndexedDbRecipeRepository(crypto.randomUUID())

// Alle Bytewerte und mehr als ein Verarbeitungsblock.
const bytes = Uint8Array.from({ length: 70_000 }, (_, index) => index % 256)

async function filledRepository() {
  const repository = newRepository()
  const imageId = await repository.saveImage(new Blob([bytes], { type: 'image/webp' }))
  await repository.save(
    recipe({
      imageId,
      ingredients: [{ name: 'Teig', items: [{ amount: 2, amountMax: 3, name: 'Eier' }] }],
      source: { type: 'web', url: 'https://example.com/x' },
      rating: 4,
      favorite: true,
      lastCookedAt: CREATED,
    }),
  )
  await repository.save(recipe({ id: 'b', title: 'Suppe' }))
  return { repository, imageId }
}

const exported = async (repository: RecipeRepository) =>
  JSON.stringify(await createBackup(repository, NOW))

async function restore(repository: RecipeRepository, text: string, mode: RestoreMode) {
  const result = parseBackup(text)
  if (!result.ok) throw new Error(result.error)
  return repository.restore(result.snapshot, mode)
}

const titles = async (repository: RecipeRepository) =>
  (await repository.list()).map((item) => item.title).sort()

const file = (recipes: unknown[], changes: object = {}) =>
  JSON.stringify({
    app: 'rezeptbuch',
    formatVersion: 1,
    exportedAt: CREATED,
    recipes,
    images: {},
    ...changes,
  })

describe('Backup', () => {
  it('stellt nach dem Export identische Daten samt Foto her', async () => {
    const { repository, imageId } = await filledRepository()
    const empty = newRepository()

    expect(await restore(empty, await exported(repository), 'replace')).toBe(2)

    expect(await empty.list()).toEqual(await repository.list())
    const image = await empty.getImage(imageId)
    expect(image?.type).toBe('image/webp')
    expect(new Uint8Array(await image!.arrayBuffer())).toEqual(bytes)
  })

  it('ersetzt den Bestand samt Fotos', async () => {
    const source = newRepository()
    await source.save(recipe({ id: 'c', title: 'Salat' }))
    const { repository, imageId } = await filledRepository()

    await restore(repository, await exported(source), 'replace')

    expect(await titles(repository)).toEqual(['Salat'])
    expect(await repository.getImage(imageId)).toBeUndefined()
  })

  it('führt zusammen und behält je Rezept den neueren Stand', async () => {
    const { repository, imageId } = await filledRepository()
    const [a, b] = ['a', 'b'].map((id) => recipe({ id }))
    const incoming = file([
      { ...a, title: 'Alter Stand', updatedAt: '2000-01-01T00:00:00.000Z' },
      { ...b, title: 'Neuer Stand', updatedAt: '2100-01-01T00:00:00.000Z' },
      recipe({ id: 'c', title: 'Salat' }),
    ])

    expect(await restore(repository, incoming, 'merge')).toBe(2)

    expect(await titles(repository)).toEqual(['Neuer Stand', 'Pasta', 'Salat'])
    expect(await repository.getImage(imageId)).toBeDefined()
  })

  it('räumt beim Zusammenführen ein überholtes Foto auf', async () => {
    const { repository, imageId } = await filledRepository()
    const newer = recipe({ updatedAt: '2100-01-01T00:00:00.000Z' })

    await restore(repository, file([newer]), 'merge')

    expect(await repository.getImage(imageId)).toBeUndefined()
  })

  it('lässt den Bestand stehen, wenn das Ersetzen mittendrin scheitert', async () => {
    const { repository, imageId } = await filledRepository()
    // Eine Funktion lässt sich nicht speichern.
    const broken = {
      recipes: [recipe({ id: 'c', imageId: 'kaputt' })],
      images: new Map([['kaputt', (() => {}) as unknown as Blob]]),
    }

    await expect(repository.restore(broken, 'replace')).rejects.toThrow()

    expect(await titles(repository)).toEqual(['Pasta', 'Suppe'])
    expect(await repository.getImage(imageId)).toBeDefined()
  })

  it('migriert einen älteren Stand ohne schemaVersion', () => {
    const result = parseBackup(
      file([{ id: 'alt', title: 'Früher', createdAt: CREATED, updatedAt: CREATED }]),
    )

    expect(result.ok && result.snapshot.recipes[0]).toEqual(recipe({ id: 'alt', title: 'Früher' }))
  })

  it('lässt den Verweis auf ein fehlendes Foto weg', () => {
    const result = parseBackup(file([recipe({ imageId: 'fehlt' })]))

    expect(result.ok && result.snapshot.recipes[0]).toEqual(recipe())
  })

  it('lehnt fremde, neuere und beschädigte Dateien ab', () => {
    const error = (text: string) => {
      const result = parseBackup(text)
      return result.ok ? undefined : result.error
    }

    expect(error('kein json')).toMatch(/kein gültiges JSON/)
    expect(error('null')).toMatch(/keine Backup-Datei/)
    expect(error('{"title":"Suppe"}')).toMatch(/keine Backup-Datei/)
    expect(error(file([], { formatVersion: 2 }))).toMatch(/neueren Version/)
    expect(error(file([{ ...recipe(), schemaVersion: 2 }]))).toMatch(/neueren Version/)
    expect(error(file([recipe(), { id: 'x' }]))).toMatch(/^Rezept 2 im Backup ist beschädigt/)
    expect(error(file([], { images: { x: { type: 'image/webp', data: '%%%' } } }))).toMatch(
      /beschädigt/,
    )
  })

  it('benennt die Datei nach dem Datum', () => {
    expect(backupFileName(new Date(2026, 2, 5))).toBe('rezeptbuch-backup-2026-03-05.json')
  })

  it('erinnert erst nach mehr als 30 Tagen', () => {
    expect(isBackupDue(undefined, NOW, 0)).toBe(false)
    expect(isBackupDue(undefined, NOW, 1)).toBe(true)
    expect(isBackupDue('2026-01-30T10:00:00.000Z', NOW, 1)).toBe(false)
    expect(isBackupDue('2026-01-29T09:00:00.000Z', NOW, 1)).toBe(true)
    expect(isBackupDue('unsinn', NOW, 1)).toBe(true)
  })
})
