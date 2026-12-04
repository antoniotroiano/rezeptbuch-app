import { z } from 'zod'
import { formatIngredientsText, parseIngredients } from './ingredientParser'
import {
  CATEGORIES,
  DEFAULT_SERVINGS,
  recipeSchema,
  SCHEMA_VERSION,
  SOURCE_TYPES,
  type Recipe,
} from './recipe'
import { detectSourceType, findUrl } from './source'
import { addTags } from './tags'

/** Der Stand der Eingabemaske: alles so, wie es in den Feldern steht. */
export const recipeDraftSchema = z.object({
  title: z.string(),
  sourceUrl: z.string(),
  /** Leer heißt: aus dem Link erkennen. */
  sourceType: z.enum(['', ...SOURCE_TYPES]),
  sourceNote: z.string(),
  servings: z.string(),
  prepMinutes: z.string(),
  cookMinutes: z.string(),
  category: z.enum(['', ...CATEGORIES]),
  tags: z.array(z.string()),
  /** Angefangener, noch nicht übernommener Tag. */
  tagInput: z.string(),
  ingredientsText: z.string(),
  stepsText: z.string(),
  description: z.string(),
  notes: z.string(),
  rating: z.string(),
})

export type RecipeDraft = z.infer<typeof recipeDraftSchema>

const draftKeys = recipeDraftSchema.keyof().options

const sameValue = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

export const sameDraft = (a: RecipeDraft, b: RecipeDraft) =>
  draftKeys.every((key) => sameValue(a[key], b[key]))

/** Die Angaben, die zum Erfassen nicht nötig sind und im Editor eingeklappt liegen. */
const DETAIL_FIELDS = [
  'servings',
  'prepMinutes',
  'cookMinutes',
  'category',
  'rating',
  'tags',
  'tagInput',
  'description',
  'sourceType',
  'sourceNote',
] as const satisfies readonly (keyof RecipeDraft)[]

/** Steht in den Details etwas anderes als in einem leeren Formular? */
export function hasDetails(draft: RecipeDraft): boolean {
  const empty = createDraft()
  return DETAIL_FIELDS.some((key) => !sameValue(draft[key], empty[key]))
}

/**
 * Holt einen gesicherten Entwurf auf den heutigen Stand: Was seit `base` getippt wurde, gilt;
 * alle anderen Felder kommen aus `current`, damit ein inzwischen geändertes Rezept nicht
 * mit alten Werten überschrieben wird.
 */
export function mergeDraft(draft: RecipeDraft, base: RecipeDraft, current: RecipeDraft) {
  const untouched = draftKeys.filter((key) => sameValue(draft[key], base[key]))
  return {
    ...draft,
    ...Object.fromEntries(untouched.map((key) => [key, current[key]])),
  } as RecipeDraft
}

export type DraftField = 'title' | 'sourceUrl' | 'servings' | 'prepMinutes' | 'cookMinutes'
export type DraftErrors = Partial<Record<DraftField, string>>

const STEP_MARKER = /^(?:\d+[.)]|[-–—*•])\s+/

const HASHTAGS_ONLY = /^(?:#[\p{L}\p{N}_]+\s*)+$/u
const STARTS_LOWERCASE = /^\p{Ll}/u

/** Zeilen wie „#pasta #foodie“ aus mitkopierten Bildunterschriften. */
export const isHashtagLine = (line: string) => HASHTAGS_ONLY.test(line.trim())

/**
 * Ein Schritt pro Zeile; mitkopierte Nummern, Aufzählungszeichen und Hashtag-Zeilen fallen weg.
 * Zusammengefügt wird nur, was eindeutig zusammengehört: eine Zeile nach „:“ oder „,“ und eine,
 * die klein weitergeht. Eine Leerzeile trennt immer.
 */
export function parseSteps(text: string): string[] {
  const steps: string[] = []
  let open = false

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line) open = false
    if (!line || isHashtagLine(line)) continue

    const step = line.replace(STEP_MARKER, '').trim()
    if (!step) continue

    const previous = open ? steps.at(-1) : undefined
    const continues =
      previous !== undefined &&
      step === line &&
      (/[:,]$/.test(previous) || STARTS_LOWERCASE.test(step))
    if (continues) steps[steps.length - 1] = `${previous} ${step}`
    else steps.push(step)
    open = true
  }

  return steps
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

const SERVINGS =
  /^(?:(?:ca\.?|für)\s*)?(\d+)\s*(?:personen|person|portionen|portion|pers\.?|stück)?$/i
const DURATION =
  /^(?:ca\.?\s*)?(?:(\d+(?:[.,]\d+)?)\s*(?:stunden?|std\.?|h))?\s*(?:(\d+)\s*(?:minuten?|min\.?|m)?)?$/i
const CLOCK = /^(\d+):([0-5]\d)$/

const wholeFrom = (number: number, min: number) =>
  Number.isSafeInteger(number) && number >= min ? number : null

/** Auch „4 Personen“. Leer ergibt `undefined`, Unverständliches `null`. */
export function readServings(input: string): number | undefined | null {
  const value = input.trim()
  if (!value) return undefined
  const match = SERVINGS.exec(value)
  return match ? wholeFrom(Number(match[1]), 1) : null
}

/** Minuten, auch aus „1 Std 30“, „1,5 h“ oder „1:30“. */
export function readMinutes(input: string): number | undefined | null {
  const value = input.trim()
  if (!value) return undefined
  const clock = CLOCK.exec(value)
  const [, hours, minutes] = clock ?? DURATION.exec(value) ?? []
  if (hours === undefined && minutes === undefined) return null
  const total = Number(hours?.replace(',', '.') ?? 0) * 60 + Number(minutes ?? 0)
  return wholeFrom(Math.round(total), 0)
}

// Kurz, weil die Meldung in einer schmalen Spalte steht.
const MINUTES_ERROR = 'In Minuten, z.\u00a0B.\u00a045.'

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
  const url = rawUrl ? findUrl(rawUrl) : undefined
  if (rawUrl && !url) errors.sourceUrl = 'Das ist kein gültiger Link.'

  const servings = readServings(draft.servings)
  if (servings === null) errors.servings = 'Ganze Zahl ab\u00a01, z.\u00a0B.\u00a04.'
  const prepMinutes = readMinutes(draft.prepMinutes)
  if (prepMinutes === null) errors.prepMinutes = MINUTES_ERROR
  const cookMinutes = readMinutes(draft.cookMinutes)
  if (cookMinutes === null) errors.cookMinutes = MINUTES_ERROR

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
