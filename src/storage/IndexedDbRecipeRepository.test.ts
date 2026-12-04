import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { recipeSchema, type Recipe } from '../domain/recipe'
import { IndexedDbRecipeRepository } from './IndexedDbRecipeRepository'

const CREATED = '2026-01-01T10:00:00.000Z'

const recipe = (changes: Partial<Recipe> = {}): Recipe => ({
  ...recipeSchema.parse({ id: 'a', title: 'Pasta', createdAt: CREATED, updatedAt: CREATED }),
  ...changes,
})

const photo = (content: string) => new Blob([content], { type: 'image/webp' })

let repository: IndexedDbRecipeRepository
let database: string

beforeEach(() => {
  database = crypto.randomUUID()
  repository = new IndexedDbRecipeRepository(database)
})

afterEach(() => {
  vi.useRealTimers()
})

describe('IndexedDbRecipeRepository', () => {
  it('legt an, listet, überschreibt und löscht', async () => {
    await repository.save(recipe())
    await repository.save(recipe({ id: 'b', title: 'Suppe' }))
    await repository.save(recipe({ title: 'Pasta al limone' }))

    expect((await repository.list()).map((item) => item.title).sort()).toEqual([
      'Pasta al limone',
      'Suppe',
    ])
    await repository.delete('a')
    expect(await repository.get('a')).toBeUndefined()
    expect(await repository.list()).toHaveLength(1)
  })

  it('setzt updatedAt und lässt createdAt stehen', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-05-05T12:00:00.000Z'))

    const saved = await repository.save(recipe())

    expect(saved.updatedAt).toBe('2026-05-05T12:00:00.000Z')
    expect(await repository.get('a')).toEqual(saved)
    expect(saved.createdAt).toBe(CREATED)
  })

  it('speichert nichts, was dem Schema widerspricht', async () => {
    await expect(repository.save(recipe({ title: '  ' }))).rejects.toThrow()
    expect(await repository.list()).toEqual([])
  })

  it('behält die Daten über eine neue Verbindung hinweg', async () => {
    const imageId = await repository.saveImage(photo('bild'))
    await repository.save(recipe({ imageId }))

    const reopened = new IndexedDbRecipeRepository(database)

    expect((await reopened.get('a'))?.title).toBe('Pasta')
    const image = await reopened.getImage(imageId)
    expect(await image?.text()).toBe('bild')
    expect(image?.type).toBe('image/webp')
  })

  it('löscht mit dem Rezept auch das Bild, andere Bilder bleiben', async () => {
    const own = await repository.saveImage(photo('eins'))
    const other = await repository.saveImage(photo('zwei'))
    await repository.save(recipe({ imageId: own }))
    await repository.save(recipe({ id: 'b', imageId: other }))

    await repository.delete('a')

    expect(await repository.getImage(own)).toBeUndefined()
    expect(await repository.getImage(other)).toBeDefined()
  })

  it('räumt ein ersetztes und ein entferntes Bild auf', async () => {
    const first = await repository.saveImage(photo('eins'))
    await repository.save(recipe({ imageId: first }))
    await repository.save(recipe({ imageId: first, title: 'Umbenannt' }))
    expect(await repository.getImage(first)).toBeDefined()

    const second = await repository.saveImage(photo('zwei'))
    await repository.save(recipe({ imageId: second }))
    expect(await repository.getImage(first)).toBeUndefined()

    await repository.save(recipe({ imageId: undefined }))
    expect(await repository.getImage(second)).toBeUndefined()
  })

  it('verträgt das Löschen unbekannter IDs', async () => {
    await expect(repository.delete('gibt-es-nicht')).resolves.toBeUndefined()
  })
})
