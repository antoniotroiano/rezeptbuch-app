import { describe, expect, it } from 'vitest'
import { recipeSchema, type Recipe } from './recipe'
import { filterRecipes, sortRecipes, type RecipeFilter } from './search'

function recipe(title: string, extra: Partial<Recipe> = {}): Recipe {
  const now = '2026-01-01T12:00:00.000Z'
  return recipeSchema.parse({ id: title, title, createdAt: now, updatedAt: now, ...extra })
}

const recipes = [
  recipe('Käsespätzle', {
    category: 'Hauptgericht',
    tags: ['vegetarisch', 'Pasta'],
    ingredients: [{ items: [{ name: 'Bergkäse' }, { name: 'Zwiebeln' }] }],
    favorite: true,
  }),
  recipe('Apfelkuchen', {
    category: 'Backen',
    tags: ['vegetarisch', 'süß'],
    ingredients: [
      { name: 'Teig', items: [{ name: 'Weizenmehl' }] },
      { items: [{ name: 'Äpfel' }] },
    ],
  }),
  recipe('Gulasch', { category: 'Hauptgericht', tags: ['Schmorgericht'] }),
]

const titles = (filter: RecipeFilter) => filterRecipes(recipes, filter).map((r) => r.title)

describe('filterRecipes', () => {
  it('liefert ohne Filter alles', () => {
    expect(titles({ query: '   ' })).toHaveLength(3)
  })

  it.each(['käse', 'KÄSE', 'kase', 'kaese'])('findet Käsespätzle über „%s“', (query) => {
    expect(titles({ query })).toEqual(['Käsespätzle'])
  })

  it('findet ausgeschriebene Eingaben auch mit Umlaut und ß', () => {
    expect(titles({ query: 'suss' })).toEqual(['Apfelkuchen'])
    expect(titles({ query: 'aepfel' })).toEqual(['Apfelkuchen'])
  })

  it('sucht in Zutaten aller Gruppen und in Tags', () => {
    expect(titles({ query: 'weizenmehl' })).toEqual(['Apfelkuchen'])
    expect(titles({ query: 'schmor' })).toEqual(['Gulasch'])
  })

  it('findet die Kategorie, die als Filter auf dem Bildschirm steht', () => {
    expect(titles({ query: 'hauptgericht' })).toEqual(['Käsespätzle', 'Gulasch'])
    expect(titles({ query: 'back apfel' })).toEqual(['Apfelkuchen'])
  })

  it('verlangt jedes Suchwort, auch über Felder hinweg', () => {
    expect(titles({ query: 'zwiebel pasta' })).toEqual(['Käsespätzle'])
    expect(titles({ query: 'zwiebel kuchen' })).toEqual([])
  })

  it('verlangt alle gewählten Tags', () => {
    expect(titles({ tags: ['Vegetarisch'] })).toEqual(['Käsespätzle', 'Apfelkuchen'])
    expect(titles({ tags: ['vegetarisch', 'pasta'] })).toEqual(['Käsespätzle'])
  })

  it('kombiniert Suche, Kategorie, Tags und Favoriten', () => {
    expect(titles({ category: 'Hauptgericht' })).toEqual(['Käsespätzle', 'Gulasch'])
    expect(titles({ category: 'Hauptgericht', favoritesOnly: true })).toEqual(['Käsespätzle'])
    expect(titles({ tags: ['vegetarisch'], category: 'Backen', query: 'apfel' })).toEqual([
      'Apfelkuchen',
    ])
    expect(titles({ favoritesOnly: true, query: 'gulasch' })).toEqual([])
  })
})

describe('filterRecipes: bis 30 Min.', () => {
  it('rechnet beide Zeiten zusammen und lässt Rezepte ohne Angabe weg', () => {
    const list = [
      recipe('Genau', { prepMinutes: 10, cookMinutes: 20 }),
      recipe('Drüber', { prepMinutes: 11, cookMinutes: 20 }),
      recipe('Nur Vorbereitung', { prepMinutes: 15 }),
      recipe('Ohne Angabe'),
      recipe('Null', { prepMinutes: 0, cookMinutes: 0 }),
    ]

    expect(filterRecipes(list, { quickOnly: true }).map((r) => r.title)).toEqual([
      'Genau',
      'Nur Vorbereitung',
    ])
  })
})

describe('sortRecipes', () => {
  const list = [
    recipe('Zimtschnecken', { createdAt: '2026-03-01T00:00:00.000Z' }),
    recipe('Äpfel im Schlafrock', {
      createdAt: '2026-01-01T00:00:00.000Z',
      lastCookedAt: '2026-04-01T00:00:00.000Z',
    }),
    recipe('Brot', { createdAt: '2026-02-01T00:00:00.000Z' }),
  ]
  const order = (by: Parameters<typeof sortRecipes>[1]) => sortRecipes(list, by).map((r) => r.title)

  it('sortiert nach Hinzufügen, Kochen und deutschem Alphabet', () => {
    expect(order('added')).toEqual(['Zimtschnecken', 'Brot', 'Äpfel im Schlafrock'])
    expect(order('cooked')).toEqual(['Äpfel im Schlafrock', 'Zimtschnecken', 'Brot'])
    expect(order('title')).toEqual(['Äpfel im Schlafrock', 'Brot', 'Zimtschnecken'])
  })
})
