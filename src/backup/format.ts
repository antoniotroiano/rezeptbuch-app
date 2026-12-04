import { z } from 'zod'

export const BACKUP_APP = 'rezeptbuch'
/** Version der Backup-Datei; die Rezepte tragen zusätzlich ihre `schemaVersion`. */
export const BACKUP_VERSION = 1

export const backupSchema = z.object({
  app: z.literal(BACKUP_APP),
  formatVersion: z.literal(BACKUP_VERSION),
  exportedAt: z.iso.datetime(),
  // Einzeln geprüft, damit ältere Stände vorher migriert werden können.
  recipes: z.array(z.record(z.string(), z.unknown())),
  images: z.record(z.string(), z.object({ type: z.string(), data: z.base64() })),
})

export type Backup = z.infer<typeof backupSchema>
