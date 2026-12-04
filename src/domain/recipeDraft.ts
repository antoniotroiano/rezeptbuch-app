import { formatIngredientsText, parseIngredients } from './ingredientParser'
import {
  DEFAULT_SERVINGS,
  recipeSchema,
  SCHEMA_VERSION,
  type Category,
  type Recipe,
  type RecipeSource,
} from './recipe'
import { detectSourceType, normalizeUrl } from './source'
import { addTags } from './tags'

/** Der Stand der Eingabemaske: alles so, wie es in den Feldern steht. */
export interface RecipeDraft {
  title: string
  sourceUrl: string
  /** Leer heißt: aus dem Link erkennen. */
  sourceType: RecipeSource['type'] | ''
  sourceNote: string
  servings: string
  prepMinutes: string
  cookMinutes: string
  category: Category | ''
  tags: string[]
  /** Angefangener, noch nicht übernommener Tag. */
  tagInput: string
  ingredientsText: string
  stepsText: string
  description: string
  notes: string
  rating: string
}

export type DraftField = 'title' | 'sourceUrl' | 'servings' | 'prepMinutes' | 'cookMinutes'
export type DraftErrors = Partial<Record<DraftField, string>>

const STEP_MARKER = /^(?:\d+[.)]|[-–—*•])\s+/

/** Ein Schritt pro Zeile; mitkopierte Nummern und Aufzählungszeichen fallen weg. */
export function parseSteps(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim().replace(STEP_MARKER, '').trim())
    .filter(Boolean)
}

const formatStepsText = (steps: string[]) => steps.join('\n\n')

export function createDraft(recipe?: Recipe): RecipeDraft {
  const source = recipe?.source
  const url = source?.url ?? ''
  // Passt die gespeicherte Art zum Link, bleibt die Erkennung automatisch.
  const detected = url ? detectSourceType(url) : undefined

  return {
    title: recipe?.title ?? '',
    sourceUrl: url,
    sourceType: !source || source.type === detected ? '' : source.type,
    sourceNote: source?.note ?? '',
    servings: String(recipe?.servings ?? DEFAULT_SERVINGS),
    prepMinutes: String(recipe?.prepMinutes ?? ''),
    cookMinutes: String(recipe?.cookMinutes ?? ''),
    category: recipe?.category ?? '',
    tags: recipe?.tags ?? [],
    tagInput: '',
    ingredientsText: formatIngredientsText(recipe?.ingredients ?? []),
    stepsText: formatStepsText(recipe?.steps ?? []),
    description: recipe?.description ?? '',
    notes: recipe?.notes ?? '',
    rating: String(recipe?.rating ?? ''),
  }
}

/** Leer ergibt `undefined`, alles außer einer ganzen Zahl ab `min` ergibt `null`. */
function readInteger(input: string, min: number): number | undefined | null {
  const value = input.trim()
  if (!value) return undefined
  const number = Number(value)
  return /^\d+$/.test(value) && Number.isSafeInteger(number) && number >= min ? number : null
}

interface BuildContext {
  existing?: Recipe
  id: string
  now: string
}

type BuildResult = { ok: true; recipe: Recipe } | { ok: false; errors: DraftErrors }

/** Prüft die Eingaben und baut daraus ein Rezept. Pflicht ist nur der Titel. */
export function buildRecipe(draft: RecipeDraft, { existing, id, now }: BuildContext): BuildResult {
  const errors: DraftErrors = {}
  const optional = (value: string) => value.trim() || undefined

  const title = draft.title.trim()
  if (!title) errors.title = 'Bitte einen Titel eingeben.'

  const rawUrl = draft.sourceUrl.trim()
  const url = rawUrl ? normalizeUrl(rawUrl) : undefined
  if (rawUrl && !url) errors.sourceUrl = 'Das ist kein gültiger Link.'

  const servings = readInteger(draft.servings, 1)
  if (servings === null) errors.servings = 'Bitte eine ganze Zahl ab 1 eingeben.'
  const prepMinutes = readInteger(draft.prepMinutes, 0)
  if (prepMinutes === null) errors.prepMinutes = 'Bitte ganze Minuten eingeben.'
  const cookMinutes = readInteger(draft.cookMinutes, 0)
  if (cookMinutes === null) errors.cookMinutes = 'Bitte ganze Minuten eingeben.'

  if (Object.keys(errors).length > 0) return { ok: false, errors }

  const note = optional(draft.sourceNote)
  const type = draft.sourceType || (url ? detectSourceType(url) : note ? 'sonstiges' : undefined)

  // Unveränderte Textfelder nicht neu einlesen: Importierte Daten ließen sich
  // nicht immer verlustfrei aus ihrem Text zurückgewinnen.
  const original = existing && createDraft(existing)
  const ingredients =
    original?.ingredientsText === draft.ingredientsText
      ? existing?.ingredients
      : parseIngredients(draft.ingredientsText)
  const steps =
    original?.stepsText === draft.stepsText ? existing?.steps : parseSteps(draft.stepsText)

  const recipe = recipeSchema.parse({
    id,
    title,
    description: optional(draft.description),
    servings: servings ?? DEFAULT_SERVINGS,
    prepMinutes: prepMinutes ?? undefined,
    cookMinutes: cookMinutes ?? undefined,
    ingredients,
    steps,
    tags: addTags(draft.tags, draft.tagInput),
    category: draft.category || undefined,
    source: type && { type, url, note },
    imageId: existing?.imageId,
    notes: optional(draft.notes),
    rating: draft.rating ? Number(draft.rating) : undefined,
    favorite: existing?.favorite ?? false,
    lastCookedAt: existing?.lastCookedAt,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
    schemaVersion: SCHEMA_VERSION,
  })

  return { ok: true, recipe }
}
