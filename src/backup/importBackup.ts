import { recipeSchema, SCHEMA_VERSION, type Recipe } from '../domain/recipe'
import type { RecipeSnapshot } from '../storage/RecipeRepository'
import { BACKUP_APP, BACKUP_VERSION, backupSchema } from './format'

type RawRecipe = Record<string, unknown>

/** Je Eintrag ein Schritt von dieser Version zur nächsten. */
const MIGRATIONS: Record<number, (recipe: RawRecipe) => RawRecipe> = {
  // Stände ohne Versionsfeld: die fehlenden Felder füllen die Defaults des Schemas.
  0: (recipe) => ({ ...recipe, schemaVersion: 1 }),
}

function migrate(recipe: RawRecipe): RawRecipe {
  let current = recipe
  let version = typeof current.schemaVersion === 'number' ? current.schemaVersion : 0
  while (version < SCHEMA_VERSION) {
    const step = MIGRATIONS[version]
    if (!step) break
    current = step(current)
    version++
  }
  return current
}

function fromBase64(data: string, type: string): Blob {
  const binary = atob(data)
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0))
  return new Blob([bytes], { type })
}

export type BackupResult =
  | { ok: true; exportedAt: string; snapshot: RecipeSnapshot }
  // `offerImport`: Die Datei gehört vermutlich in den Import.
  | { ok: false; error: string; offerImport?: boolean }

const NEWER = 'Das Backup stammt aus einer neueren Version der App.'

const isNewer = (version: unknown, current: number) =>
  typeof version === 'number' && version > current

/** Nur die Kennung, ohne zu prüfen, ob sich das Backup einspielen lässt. */
export function isBackup(text: string): boolean {
  try {
    return (JSON.parse(text) as { app?: unknown } | null)?.app === BACKUP_APP
  } catch {
    return false
  }
}

/**
 * Prüft eine Backup-Datei vollständig, bevor irgendetwas geschrieben wird.
 * Ein einziges beschädigtes Rezept lehnt alles ab: „Ersetzen“ würde es sonst löschen.
 */
export function parseBackup(text: string): BackupResult {
  const fail = (error: string) => ({ ok: false, error }) as const

  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    return fail('Die Datei ist kein gültiges JSON. Wähle eine „rezeptbuch-backup“-Datei.')
  }

  const header = json as { app?: unknown; formatVersion?: unknown } | null
  if (header?.app !== BACKUP_APP) {
    const error = 'Das ist keine Backup-Datei. Einzelne Rezepte kommen über „Import“ herein.'
    return { ...fail(error), offerImport: true }
  }
  if (isNewer(header.formatVersion, BACKUP_VERSION)) return fail(NEWER)

  const backup = backupSchema.safeParse(json)
  if (!backup.success) return fail('Die Backup-Datei ist beschädigt. Probiere ein anderes Backup.')

  const recipes: Recipe[] = []
  const images = new Map<string, Blob>()
  for (const [index, raw] of backup.data.recipes.entries()) {
    if (isNewer(raw.schemaVersion, SCHEMA_VERSION)) return fail(NEWER)
    const result = recipeSchema.safeParse(migrate(raw))
    if (!result.success)
      return fail(`Rezept ${index + 1} im Backup ist beschädigt. Probiere ein anderes Backup.`)

    const { imageId, ...rest } = result.data
    const image = imageId ? backup.data.images[imageId] : undefined
    if (imageId && image) images.set(imageId, fromBase64(image.data, image.type))
    recipes.push(image ? result.data : rest)
  }

  return { ok: true, exportedAt: backup.data.exportedAt, snapshot: { recipes, images } }
}
