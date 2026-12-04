import { describe, expect, it } from 'vitest'
import { recipeSchema, type Recipe } from './recipe'
import { buildRecipe, createDraft, parseSteps, type RecipeDraft } from './recipeDraft'

const NOW = '2026-05-05T12:00:00.000Z'
const CREATED = '2026-01-01T10:00:00.000Z'

function build(changes: Partial<RecipeDraft>, existing?: Recipe) {
  return buildRecipe(
    { ...createDraft(existing), ...changes },
    { existing, id: existing?.id ?? 'neu', now: NOW },
  )
}

function built(changes: Partial<RecipeDraft>, existing?: Recipe): Recipe {
  const result = build(changes, existing)
  if (!result.ok) throw new Error(JSON.stringify(result.errors))
  return result.recipe
}

const existing = recipeSchema.parse({
  id: 'alt',
  title: 'Pfannkuchen',
  servings: 2,
  prepMinutes: 0,
  // Aus dem Textfeld ließe sich diese Struktur nicht zurückgewinnen.
  ingredients: [{ items: [{ unit: 'Prise', name: 'Salz' }] }],
  steps: ['Rühren.\nRuhen lassen.'],
  source: { type: 'buch', url: 'https://example.com/buch' },
  imageId: 'bild',
  favorite: true,
  rating: 4,
  lastCookedAt: CREATED,
  createdAt: CREATED,
  updatedAt: CREATED,
})

describe('buildRecipe', () => {
  it('braucht nur den Titel', () => {
    const recipe = built({ title: '  Pasta  ' })

    expect(recipe).toMatchObject({
      id: 'neu',
      title: 'Pasta',
      servings: 4,
      ingredients: [],
      steps: [],
      favorite: false,
      createdAt: NOW,
    })
    expect(recipe.source).toBeUndefined()
  })

  it('meldet fehlenden Titel, ungültigen Link und unbrauchbare Zahlen', () => {
    const result = build({
      title: ' ',
      sourceUrl: 'javascript:alert(1)',
      servings: '0',
      prepMinutes: '1,5',
      cookMinutes: '-3',
    })

    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(Object.keys(result.errors).sort()).toEqual([
      'cookMinutes',
      'prepMinutes',
      'servings',
      'sourceUrl',
      'title',
    ])
  })

  it('erkennt die Quelle aus dem Link und ergänzt https', () => {
    expect(built({ title: 'a', sourceUrl: 'www.instagram.com/reel/abc/' }).source).toEqual({
      type: 'instagram',
      url: 'https://www.instagram.com/reel/abc/',
    })
    expect(built({ title: 'a', sourceNote: 'Oma' }).source).toEqual({
      type: 'sonstiges',
      note: 'Oma',
    })
  })

  it('übernimmt einen noch nicht bestätigten Tag', () => {
    const recipe = built({ title: 'a', tags: ['Pasta'], tagInput: ' schnell, pasta' })

    expect(recipe.tags).toEqual(['Pasta', 'schnell'])
  })

  it('verändert beim Bearbeiten nichts, was nicht angefasst wurde', () => {
    expect(built({}, existing)).toEqual({ ...existing, updatedAt: NOW })
  })

  it('liest Zutaten und Schritte neu, sobald ihr Text geändert wurde', () => {
    const recipe = built({ ingredientsText: '200 g Mehl', stepsText: 'Backen.' }, existing)

    expect(recipe.ingredients).toEqual([{ items: [{ amount: 200, unit: 'g', name: 'Mehl' }] }])
    expect(recipe.steps).toEqual(['Backen.'])
  })
})

describe('parseSteps', () => {
  it('trennt an Zeilen und entfernt mitkopierte Nummern', () => {
    const text = '1. Mehl sieben\n\n2) Eier dazu\n- Rühren\n1.5 Stunden ruhen'

    expect(parseSteps(text)).toEqual(['Mehl sieben', 'Eier dazu', 'Rühren', '1.5 Stunden ruhen'])
  })
})
