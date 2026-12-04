import type { z } from 'zod'
import { recipeSchema, type Recipe } from '../domain/recipe'
import { importRecipeSchema, type ImportedRecipe } from './importSchema'

export type ImportResult =
  | {
      ok: true
      recipes: ImportedRecipe[]
      /** Stellen in `recipes`, bei denen die Antwort keine Portionen nannte. */
      withoutServings?: number[]
      /** Meldungen zu Rezepten, die nicht übernommen werden konnten. */
      rejected?: string[]
    }
  | { ok: false; errors: string[] }

// So beginnt ein Rezept-JSON. Klammern im Fließtext („[1]“) fallen damit heraus.
const JSON_START = /\{\s*["}]|\[\s*[{\]]/g

/** Index hinter der schließenden Klammer, `undefined` bei abgeschnittenem JSON. */
function findEnd(text: string, start: number): number | undefined {
  let depth = 0
  let inString = false
  for (let index = start; index < text.length; index++) {
    const char = text[index]
    if (inString) {
      if (char === '\\') index++
      else if (char === '"') inString = false
    } else if (char === '"') inString = true
    else if (char === '{' || char === '[') depth++
    else if (char === '}' || char === ']') {
      depth--
      if (depth === 0) return index + 1
    }
  }
  return undefined
}

/**
 * Holt alle JSON-Blöcke aus einer AI-Antwort, egal ob mit ```-Codeblock oder Text
 * drumherum. Ist einer davon kaputt, wird alles abgelehnt: Sonst fiele unbemerkt
 * ein Teil der Rezepte weg.
 */
function extractJson(text: string): { values: unknown[] } | { error: string } {
  const values: unknown[] = []
  const start = new RegExp(JSON_START)
  let match: RegExpExecArray | null

  while ((match = start.exec(text))) {
    const end = findEnd(text, match.index)
    if (end === undefined) {
      return { error: 'Das JSON ist unvollständig. Wurde die Antwort ganz kopiert?' }
    }
    try {
      values.push(JSON.parse(text.slice(match.index, end)))
    } catch {
      return {
        error: 'Das JSON ist fehlerhaft, z. B. durch ein fehlendes oder überzähliges Komma.',
      }
    }
    start.lastIndex = end
  }

  return values.length > 0 ? { values } : { error: 'Kein JSON gefunden.' }
}

const STARTS_TYPOGRAPHIC = /[{[]\s*(?:\{\s*)?[“”„]/

/** Handy-Tastaturen und Messenger machen aus geraden Anführungszeichen gern „ “. */
function readJson(text: string) {
  const json = extractJson(text)
  if (!('error' in json) || !STARTS_TYPOGRAPHIC.test(text)) return json
  // Ersetzt wird nur, wenn kein gerades Zeichen dasteht: Sonst träfe es auch Text in Werten.
  if (!text.includes('"')) {
    const repaired = extractJson(text.replace(/[“”„]/g, '"'))
    if (!('error' in repaired)) return repaired
  }
  return { error: 'Im JSON stehen Anführungszeichen wie „ “ statt gerader (").' }
}

const isBlank = (value: unknown) =>
  value === null || (typeof value === 'string' && value.trim() === '')

/** AIs liefern für Unbekanntes oft `null` oder "" statt das Feld wegzulassen. */
function dropBlanks(value: unknown): unknown {
  if (Array.isArray(value)) return value.filter((item) => !isBlank(item)).map(dropBlanks)
  if (typeof value !== 'object' || value === null) return value
  return Object.fromEntries(
    Object.entries(value)
      .filter(([, item]) => !isBlank(item))
      .map(([key, item]) => [key, dropBlanks(item)]),
  )
}

const FIELD_LABELS: Record<string, string> = {
  title: 'Titel',
  description: 'Beschreibung',
  servings: 'Portionszahl',
  prepMinutes: 'Vorbereitungszeit',
  cookMinutes: 'Kochzeit',
  ingredients: 'Zutatenliste',
  items: 'Zutatenliste',
  amount: 'Menge',
  amountMax: 'Obergrenze',
  unit: 'Einheit',
  name: 'Name',
  note: 'Notiz',
  steps: 'Schrittliste',
  tags: 'Tag-Liste',
  category: 'Kategorie',
  source: 'Quelle',
  type: 'Art der Quelle',
  url: 'Link',
  notes: 'Notizfeld',
}

const label = (key: PropertyKey | undefined) =>
  key === undefined ? '' : (FIELD_LABELS[String(key)] ?? String(key))

/** Übersetzt den Pfad in „wo“ und „was“, etwa „Zutat 3“ und „Menge“. */
function describePath(path: PropertyKey[], groupCount: number) {
  const [first, second, third, fourth, fifth] = path

  if (first === 'ingredients' && typeof second === 'number') {
    const group = `Zutatengruppe ${second + 1}`
    if (typeof fourth !== 'number') return { where: [group], what: label(third) }
    const where = [...(groupCount > 1 ? [group] : []), `Zutat ${fourth + 1}`]
    return { where, what: label(fifth) }
  }
  if ((first === 'steps' || first === 'tags') && typeof second === 'number') {
    return { where: [`${first === 'steps' ? 'Schritt' : 'Tag'} ${second + 1}`], what: '' }
  }
  // Bei verschachtelten Feldern das Elternfeld mitnennen: „Quelle: Link“.
  return { where: path.length > 1 ? [label(first)] : [], what: label(path.at(-1)) }
}

const TYPE_PROBLEMS: Record<string, string> = {
  number: 'ist kein Zahlwert',
  int: 'muss eine ganze Zahl sein',
  string: 'ist kein Text',
  array: 'ist keine Liste',
  object: 'ist kein Objekt',
}

function describeProblem(issue: z.core.$ZodIssue): string {
  switch (issue.code) {
    case 'invalid_type':
      if (issue.input === undefined) return 'fehlt'
      return TYPE_PROBLEMS[issue.expected] ?? 'hat den falschen Typ'
    case 'too_small':
      return issue.inclusive
        ? `muss mindestens ${issue.minimum} sein`
        : `muss größer als ${issue.minimum} sein`
    case 'too_big':
      return 'ist zu groß'
    case 'invalid_value':
      return `muss einer dieser Werte sein: ${issue.values.join(', ')}`
    case 'custom':
      return issue.message
    default:
      return 'ist ungültig'
  }
}

function describeIssue(issue: z.core.$ZodIssue, groupCount: number, recipe?: string): string {
  const { where, what } = describePath(issue.path, groupCount)
  const places = [...(recipe ? [recipe] : []), ...where]
  // Ohne Feldnamen ist die Stelle selbst gemeint: „Schritt 2 ist kein Text“.
  const subject = what || places.pop() || 'Eintrag'
  const prefix = places.length > 0 ? `${places.join(', ')}: ` : ''
  return `${prefix}${subject} ${describeProblem(issue)}`
}

/** „Rezept 2 („Kuchen“)“, damit man es in der Antwort wiederfindet. */
function nameRecipe(entry: unknown, index: number) {
  const title = (entry as { title?: unknown } | null)?.title
  return typeof title === 'string'
    ? `Rezept ${index + 1} („${title.trim()}“)`
    : `Rezept ${index + 1}`
}

const countGroups = (value: unknown) => {
  const groups = (value as { ingredients?: unknown } | null)?.ingredients
  return Array.isArray(groups) ? groups.length : 0
}

/** Liest ein Rezept oder mehrere aus dem, was die AI geantwortet hat. */
export function parseImport(text: string): ImportResult {
  const json = readJson(text)
  if ('error' in json) return { ok: false, errors: [json.error] }

  const entries = json.values.flat()
  if (entries.length === 0) return { ok: false, errors: ['Im JSON steht kein Rezept.'] }

  const recipes: ImportedRecipe[] = []
  const withoutServings: number[] = []
  const errors: string[] = []
  entries.forEach((entry, index) => {
    const cleaned = dropBlanks(entry)
    const result = importRecipeSchema.safeParse(cleaned, { reportInput: true })
    if (result.success) {
      if ((cleaned as { servings?: unknown }).servings === undefined) {
        withoutServings.push(recipes.length)
      }
      recipes.push(result.data)
      return
    }
    const name = entries.length > 1 ? nameRecipe(cleaned, index) : undefined
    errors.push(
      ...result.error.issues.map((issue) => describeIssue(issue, countGroups(cleaned), name)),
    )
  })

  if (recipes.length === 0) return { ok: false, errors }
  return {
    ok: true,
    recipes,
    ...(withoutServings.length > 0 && { withoutServings }),
    ...(errors.length > 0 && { rejected: errors }),
  }
}

/** Ergänzt, was nur die App weiß. */
export function toRecipe(imported: ImportedRecipe, id: string, now: string): Recipe {
  return recipeSchema.parse({ ...imported, id, createdAt: now, updatedAt: now })
}
