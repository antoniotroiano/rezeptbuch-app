import { z } from 'zod'
import { recipeSchema } from '../domain/recipe'

/*
 * Der angefangene Import: eingefügte Antwort und Vorschau samt Änderungen. Wie der Editor-Entwurf
 * (draftStore) gehört er zu diesem Gerät und nicht zum Bestand. Beim Wechsel in die AI-App kann
 * das Handy die App beenden.
 */
const entrySchema = z.object({
  recipe: recipeSchema,
  discarded: z.boolean(),
  /** Die Antwort nannte keine Portionen; der Wert ist der Standard der App. */
  servingsAssumed: z.boolean(),
  /** Ein gewähltes Foto passt nicht in diesen Speicher; vermerkt wird nur, dass es eines gab. */
  photoLost: z.boolean(),
})

const importStateSchema = z.object({
  text: z.string(),
  /** Der Text, aus dem die Vorschau entstanden ist. */
  previewed: z.string(),
  entries: z.array(entrySchema),
  /** Warum der letzte Versuch nichts ergeben hat. */
  errors: z.array(z.string()),
  /** Rezepte derselben Antwort, die sich nicht lesen ließen. */
  rejected: z.array(z.string()),
  /** In der Vorschau wurde etwas geändert oder verworfen. */
  changed: z.boolean(),
})

export type ImportEntry = z.infer<typeof entrySchema> & { photo?: Blob }
export type ImportState = Omit<z.infer<typeof importStateSchema>, 'entries'> & {
  entries: ImportEntry[]
}

export const EMPTY_IMPORT: ImportState = {
  text: '',
  previewed: '',
  entries: [],
  errors: [],
  rejected: [],
  changed: false,
}

const KEY = 'rezeptbuch.import'

export function readImport(): ImportState | undefined {
  try {
    const stored = localStorage.getItem(KEY)
    return stored === null ? undefined : importStateSchema.parse(JSON.parse(stored))
  } catch (error) {
    // Unlesbar oder aus einer anderen Version: dann ohne gesicherten Import weiter.
    console.warn(error)
    return undefined
  }
}

/** `false`, wenn der Stand nicht gesichert werden konnte. */
export function writeImport(state: ImportState): boolean {
  try {
    if (state.text.trim() === '' && state.entries.length === 0) {
      localStorage.removeItem(KEY)
    } else {
      const entries = state.entries.map(({ photo, ...entry }) => ({
        ...entry,
        photoLost: entry.photoLost || photo !== undefined,
      }))
      localStorage.setItem(KEY, JSON.stringify({ ...state, entries }))
    }
    return true
  } catch (error) {
    console.warn(error)
    return false
  }
}
