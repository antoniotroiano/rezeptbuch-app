import { z } from 'zod'
import { mergeDraft, recipeDraftSchema, sameDraft, type RecipeDraft } from '../domain/recipeDraft'

/*
 * Angefangene Eingaben des Editors. Sie gehören zu diesem Gerät, nicht zum Bestand, und liegen
 * deshalb neben dem RecipeRepository und nicht im Backup. localStorage, weil es sofort schreibt:
 * Auch ein Beenden direkt nach dem Tippen verliert nichts.
 */
const storedDraftSchema = z.object({
  draft: recipeDraftSchema,
  /** Der Stand, auf dem die Eingaben aufsetzen. */
  base: recipeDraftSchema,
  photoChanged: z.boolean(),
})

export type StoredDraft = z.infer<typeof storedDraftSchema>

/** Ohne ID: das noch nicht gespeicherte neue Rezept. */
const storageKey = (recipeId: string | undefined) =>
  recipeId === undefined ? 'rezeptbuch.draft.new' : `rezeptbuch.draft.recipe.${recipeId}`

function readDraft(recipeId: string | undefined): StoredDraft | undefined {
  try {
    const stored = localStorage.getItem(storageKey(recipeId))
    return stored === null ? undefined : storedDraftSchema.parse(JSON.parse(stored))
  } catch (error) {
    // Unlesbar oder aus einer anderen Version: dann ohne Entwurf weiter.
    console.warn(error)
    return undefined
  }
}

/** Ein gesicherter Entwurf, sofern er sich noch vom heutigen Stand unterscheidet. */
export function restoreDraft(recipeId: string | undefined, current: RecipeDraft) {
  const stored = readDraft(recipeId)
  if (!stored) return undefined
  const draft = mergeDraft(stored.draft, stored.base, current)
  if (sameDraft(draft, current)) return undefined
  return { draft, photoChanged: stored.photoChanged }
}

export function writeDraft(recipeId: string | undefined, stored: StoredDraft): void {
  try {
    localStorage.setItem(storageKey(recipeId), JSON.stringify(stored))
  } catch (error) {
    // Speicher voll oder gesperrt: Die Warnung beim Verlassen bleibt als Schutz.
    console.warn(error)
  }
}

export function removeDraft(recipeId: string | undefined): void {
  try {
    localStorage.removeItem(storageKey(recipeId))
  } catch (error) {
    console.warn(error)
  }
}
