import { z } from 'zod'
import { recipeSchema, sourceSchema } from '../domain/recipe'
import { parseSteps } from '../domain/recipeDraft'
import { detectSourceType, normalizeUrl } from '../domain/source'
import { addTags } from '../domain/tags'

/** Wie `sourceSchema`, aber die Art darf fehlen und der Link ohne https:// kommen. */
const importSourceSchema = z
  .object({
    type: sourceSchema.shape.type.optional(),
    url: z.string().optional(),
    note: sourceSchema.shape.note,
  })
  .transform(({ type, url, note }, context) => {
    const link = url === undefined ? undefined : normalizeUrl(url)
    if (url !== undefined && link === undefined) {
      context.addIssue({ code: 'custom', path: ['url'], message: 'ist kein gültiger Link' })
      return z.NEVER
    }
    const resolved = type ?? (link ? detectSourceType(link) : note ? 'sonstiges' : undefined)
    return resolved && { type: resolved, ...(link && { url: link }), ...(note && { note }) }
  })

const { shape } = recipeSchema

/**
 * Was eine AI liefern darf. Alles Übrige (ID, Zeitstempel, Foto, Favorit, Bewertung)
 * vergibt die App selbst; unbekannte Felder werden verworfen.
 */
export const importRecipeSchema = z.object({
  title: shape.title,
  description: shape.description,
  servings: shape.servings,
  prepMinutes: shape.prepMinutes,
  cookMinutes: shape.cookMinutes,
  ingredients: shape.ingredients.transform((groups) =>
    groups.filter((group) => group.items.length > 0),
  ),
  // Wie im Editor: ein Schritt pro Zeile, ohne mitgelieferte Nummerierung.
  steps: shape.steps.transform((steps) => steps.flatMap(parseSteps)),
  tags: shape.tags.transform((tags) => addTags([], tags.join(','))),
  category: shape.category,
  source: importSourceSchema.optional(),
  notes: shape.notes,
})

export type ImportedRecipe = z.infer<typeof importRecipeSchema>
