import { describe, expect, it } from 'vitest'
import { parseImport, toRecipe } from './parseImport'

const minimal = { title: 'Suppe' }

function recipes(input: unknown) {
  const result = parseImport(typeof input === 'string' ? input : JSON.stringify(input))
  if (!result.ok) throw new Error(result.errors.join(' | '))
  return result.recipes
}

function errors(input: unknown) {
  const result = parseImport(typeof input === 'string' ? input : JSON.stringify(input))
  return result.ok ? (result.rejected ?? []) : result.errors
}

describe('parseImport', () => {
  it('liest ein einzelnes Rezept und mehrere als Liste', () => {
    expect(recipes(minimal).map((recipe) => recipe.title)).toEqual(['Suppe'])
    expect(recipes([minimal, { title: 'Salat' }]).map((recipe) => recipe.title)).toEqual([
      'Suppe',
      'Salat',
    ])
  })

  it('setzt Defaults und verwirft unbekannte oder app-eigene Felder', () => {
    const [recipe] = recipes({ ...minimal, id: 'fremd', favorite: true, kalorien: 300 })

    expect(recipe).toEqual({
      title: 'Suppe',
      servings: 4,
      ingredients: [],
      steps: [],
      tags: [],
    })
  })

  it('findet JSON im Codeblock mit Text und Klammern drumherum', () => {
    const answer = `Gern [1]! Hier {so} ist dein Rezept:

\`\`\`json
{ "title": "Suppe", "notes": "Klammern } und \\" im Text [bleiben]" }
\`\`\`

Guten Appetit [sehr lecker]!`

    expect(recipes(answer)[0]?.notes).toBe('Klammern } und " im Text [bleiben]')
  })

  it('sammelt mehrere Codeblöcke ein', () => {
    const answer = '```json\n{"title":"Eins"}\n```\nUnd das zweite:\n```json\n{"title":"Zwei"}\n```'

    expect(recipes(answer).map((recipe) => recipe.title)).toEqual(['Eins', 'Zwei'])
  })

  it('übernimmt bei kaputtem JSON nicht heimlich nur einen Teil', () => {
    expect(errors('[{"title":"Eins"}, {"title":"Zwei"},]')[0]).toMatch(/fehlerhaft/)
    expect(errors('[{"title":"Eins"}, {"title":"Zw')[0]).toMatch(/unvollständig/)
    expect(errors('{"title":"Eins"} {"title": Zwei}')[0]).toMatch(/fehlerhaft/)
  })

  it('meldet, wenn gar nichts Brauchbares da ist', () => {
    expect(errors('Dazu kann ich nichts sagen.')).toEqual(['Kein JSON gefunden.'])
    expect(errors('[]')).toEqual(['Im JSON steht kein Rezept.'])
  })

  it('benennt Fehler verständlich', () => {
    const items = [{ name: 'Mehl' }, { name: 'Salz' }, { name: 'Ei', amount: 'zwei' }]

    expect(errors({ title: 'Teig', ingredients: [{ items }] })).toEqual([
      'Zutat 3: Menge ist kein Zahlwert',
    ])
    expect(errors({ servings: 0 })).toEqual(['Titel fehlt', 'Portionszahl muss mindestens 1 sein'])
    expect(errors({ ...minimal, prepMinutes: 1.5 })).toEqual([
      'Vorbereitungszeit muss eine ganze Zahl sein',
    ])
    expect(errors({ ...minimal, steps: ['Rühren', 5] })).toEqual(['Schritt 2 ist kein Text'])
    expect(errors({ ...minimal, source: { url: 'javascript:alert(1)' } })).toEqual([
      'Quelle: Link ist kein gültiger Link',
    ])
    expect(errors({ ...minimal, category: 'Suppen' })[0]).toMatch(
      /^Kategorie muss einer dieser Werte sein: Frühstück/,
    )
  })

  it('nennt bei mehreren Rezepten und Gruppen die genaue Stelle', () => {
    const broken = {
      title: 'Kuchen',
      ingredients: [{ items: [{ name: 'Mehl' }] }, { items: [{ amount: 2 }] }],
    }

    expect(errors([minimal, broken])).toEqual([
      'Rezept 2 („Kuchen“), Zutatengruppe 2, Zutat 1: Name fehlt',
    ])
  })

  it('übernimmt die lesbaren Rezepte und nennt die abgelehnten', () => {
    const result = parseImport(JSON.stringify([minimal, { servings: 2 }, { title: 'Salat' }]))

    expect(result).toMatchObject({
      ok: true,
      recipes: [{ title: 'Suppe' }, { title: 'Salat' }],
      rejected: ['Rezept 2: Titel fehlt'],
    })
  })

  it('merkt sich, wo keine Portionen genannt waren', () => {
    const result = parseImport(
      JSON.stringify([{ servings: 2 }, { ...minimal, servings: 2 }, { title: 'Salat' }]),
    )

    // Gezählt wird in den übernommenen Rezepten, nicht in der Antwort.
    expect(result).toMatchObject({ withoutServings: [1] })
  })

  it('liest JSON mit typografischen Anführungszeichen', () => {
    expect(recipes('{“title”: “Suppe”, „tags“: [„warm“]}')).toMatchObject([
      { title: 'Suppe', tags: ['warm'] },
    ])
  })

  it('verändert dabei keine Texte, sondern benennt das Problem', () => {
    expect(errors('{“title”: “Suppe „Omas Art“”}')[0]).toMatch(/Anführungszeichen/)
    expect(errors('{“title”: "Suppe"}')[0]).toMatch(/Anführungszeichen/)
    expect(recipes('{"title": "Suppe „Omas Art“"}')[0]?.title).toBe('Suppe „Omas Art“')
  })

  it('behandelt null und leere Texte wie fehlende Felder', () => {
    const [recipe] = recipes({
      ...minimal,
      description: '',
      prepMinutes: null,
      category: null,
      source: { type: null, url: '' },
      ingredients: [{ name: null, items: [{ amount: null, unit: '', name: 'Salz' }] }],
      tags: ['', 'schnell'],
    })

    expect(recipe).toEqual({
      title: 'Suppe',
      servings: 4,
      ingredients: [{ items: [{ name: 'Salz' }] }],
      steps: [],
      tags: ['schnell'],
    })
  })

  it('ergänzt Quellenart und https, entfernt Nummern und doppelte Tags', () => {
    const [recipe] = recipes({
      ...minimal,
      source: { url: 'instagram.com/reel/abc' },
      steps: ['1. Schneiden', '2) Kochen'],
      tags: ['Pasta', 'pasta'],
      ingredients: [{ name: 'Leer', items: [] }],
    })

    expect(recipe?.source).toEqual({ type: 'instagram', url: 'https://instagram.com/reel/abc' })
    expect(recipe?.steps).toEqual(['Schneiden', 'Kochen'])
    expect(recipe?.tags).toEqual(['Pasta'])
    expect(recipe?.ingredients).toEqual([])
  })

  it('macht daraus ein vollständiges Rezept', () => {
    const now = '2026-03-01T10:00:00.000Z'
    const [imported] = recipes(minimal)

    expect(toRecipe(imported!, 'neu', now)).toMatchObject({
      id: 'neu',
      favorite: false,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 1,
    })
  })
})
