import type { Category, Recipe } from './recipe'

export interface RecipeFilter {
  query?: string
  category?: Category
  /** Ein Rezept muss alle gewählten Tags tragen. */
  tags?: string[]
  favoritesOnly?: boolean
  quickOnly?: boolean
}

export const QUICK_MINUTES = 30

/** Vorbereitung und Kochen zusammen; 0, wenn nichts davon angegeben ist. */
export const totalMinutes = (recipe: Pick<Recipe, 'prepMinutes' | 'cookMinutes'>) =>
  (recipe.prepMinutes ?? 0) + (recipe.cookMinutes ?? 0)

/** Ohne Zeitangabe gilt ein Rezept nicht als schnell: Unbekanntes wird nicht geraten. */
export function isQuick(recipe: Pick<Recipe, 'prepMinutes' | 'cookMinutes'>): boolean {
  const minutes = totalMinutes(recipe)
  return minutes > 0 && minutes <= QUICK_MINUTES
}

const UMLAUTS: Record<string, string> = { ä: 'ae', ö: 'oe', ü: 'ue' }

const stripMarks = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '')

/**
 * Zwei Schreibweisen je Text, damit „Käse“ sowohl über „kase“ als auch über
 * „kaese“ gefunden wird: [ohne Umlautpunkte, ausgeschrieben].
 */
function fold(text: string): [string, string] {
  const lower = text.normalize('NFC').toLowerCase().replaceAll('ß', 'ss')
  const expanded = lower.replace(/[äöü]/g, (char) => UMLAUTS[char] ?? char)
  return [stripMarks(lower), stripMarks(expanded)]
}

/** Jedes Suchwort muss in Titel, Kategorie, Zutaten oder Tags vorkommen. */
function matchesQuery(recipe: Recipe, query: string): boolean {
  const words = query.split(/\s+/).filter(Boolean)
  if (words.length === 0) return true

  const fields = [
    recipe.title,
    recipe.category ?? '',
    ...recipe.tags,
    ...recipe.ingredients.flatMap((group) => group.items.map((item) => item.name)),
  ].map(fold)

  return words.every((word) => {
    const [plain, expanded] = fold(word)
    return fields.some(
      ([fieldPlain, fieldExpanded]) =>
        fieldPlain.includes(plain) || fieldExpanded.includes(expanded),
    )
  })
}

export function filterRecipes(recipes: Recipe[], filter: RecipeFilter): Recipe[] {
  const { query = '', category, tags = [], favoritesOnly = false, quickOnly = false } = filter

  return recipes.filter((recipe) => {
    if (favoritesOnly && !recipe.favorite) return false
    if (quickOnly && !isQuick(recipe)) return false
    if (category && recipe.category !== category) return false
    const own = new Set(recipe.tags.map((tag) => tag.toLowerCase()))
    if (!tags.every((tag) => own.has(tag.toLowerCase()))) return false
    return matchesQuery(recipe, query)
  })
}

export const SORT_ORDERS = ['added', 'cooked', 'title'] as const
export type SortOrder = (typeof SORT_ORDERS)[number]

const collator = new Intl.Collator('de', { numeric: true, sensitivity: 'base' })

const time = (timestamp: string | undefined) => (timestamp ? Date.parse(timestamp) : 0)

/** Liefert eine neue Liste. Nie Gekochtes steht bei „zuletzt gekocht“ hinten. */
export function sortRecipes(recipes: Recipe[], order: SortOrder): Recipe[] {
  const newestFirst = (a: Recipe, b: Recipe) => time(b.createdAt) - time(a.createdAt)
  const compare: Record<SortOrder, (a: Recipe, b: Recipe) => number> = {
    added: newestFirst,
    cooked: (a, b) => time(b.lastCookedAt) - time(a.lastCookedAt) || newestFirst(a, b),
    title: (a, b) => collator.compare(a.title, b.title),
  }
  return [...recipes].sort(compare[order])
}
