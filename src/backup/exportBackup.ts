import type { RecipeRepository } from '../storage/RecipeRepository'
import { BACKUP_APP, BACKUP_VERSION, type Backup } from './format'

async function toBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let binary = ''
  // In Stücken, weil `fromCharCode` nicht beliebig viele Argumente verträgt.
  for (let start = 0; start < bytes.length; start += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(start, start + 0x8000))
  }
  return btoa(binary)
}

/** Alle Rezepte samt Fotos in einem JSON-tauglichen Objekt. */
export async function createBackup(repository: RecipeRepository, now: Date): Promise<Backup> {
  const images: Backup['images'] = {}
  const recipes: Backup['recipes'] = []

  for (const recipe of await repository.list()) {
    const { imageId, ...rest } = recipe
    const image = imageId ? await repository.getImage(imageId) : undefined
    if (imageId && image) images[imageId] = { type: image.type, data: await toBase64(image) }
    recipes.push(image ? recipe : rest)
  }

  return {
    app: BACKUP_APP,
    formatVersion: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    recipes,
    images,
  }
}

/** Mit dem lokalen Datum, z. B. „rezeptbuch-backup-2026-03-01.json“. */
export function backupFileName(date: Date): string {
  const two = (value: number) => String(value).padStart(2, '0')
  const day = `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`
  return `rezeptbuch-backup-${day}.json`
}
