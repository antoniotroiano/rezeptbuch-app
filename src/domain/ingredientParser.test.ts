import { describe, expect, it } from 'vitest'
import { formatIngredientsText, parseIngredient, parseIngredients } from './ingredientParser'
import { ingredientGroupSchema } from './recipe'

describe('parseIngredient', () => {
  it.each([
    ['200 g Mehl', { amount: 200, unit: 'g', name: 'Mehl' }],
    ['200g Mehl', { amount: 200, unit: 'g', name: 'Mehl' }],
    ['1/2 TL Salz', { amount: 0.5, unit: 'TL', name: 'Salz' }],
    ['½ TL Salz', { amount: 0.5, unit: 'TL', name: 'Salz' }],
    ['1 ½ Tassen Milch', { amount: 1.5, unit: 'Tassen', name: 'Milch' }],
    ['1½ Tassen Milch', { amount: 1.5, unit: 'Tassen', name: 'Milch' }],
    ['1 1/2 Tassen Milch', { amount: 1.5, unit: 'Tassen', name: 'Milch' }],
    ['2-3 Eier', { amount: 2, amountMax: 3, name: 'Eier' }],
    ['2 bis 3 EL Öl', { amount: 2, amountMax: 3, unit: 'EL', name: 'Öl' }],
    ['0,5 l Wasser', { amount: 0.5, unit: 'l', name: 'Wasser' }],
    ['1.000 g Kartoffeln', { amount: 1000, unit: 'g', name: 'Kartoffeln' }],
    ['0.125 l Sahne', { amount: 0.125, unit: 'l', name: 'Sahne' }],
    ['500 Gramm Hackfleisch', { amount: 500, unit: 'g', name: 'Hackfleisch' }],
    ['3 Knoblauchzehen', { amount: 3, name: 'Knoblauchzehen' }],
    ['2x Mozzarella', { amount: 2, name: 'Mozzarella' }],
    ['- 2 große Eier', { amount: 2, name: 'große Eier' }],
  ])('liest „%s“', (line, expected) => {
    expect(parseIngredient(line)).toEqual(expected)
  })

  it.each([
    ['Salz nach Geschmack', { name: 'Salz', note: 'nach Geschmack' }],
    ['Pfeffer', { name: 'Pfeffer' }],
    ['5-Gewürze-Pulver', { name: '5-Gewürze-Pulver' }],
    ['70% Schokolade', { name: '70% Schokolade' }],
    ['1/0 TL Salz', { name: '1/0 TL Salz' }],
  ])('erfindet bei „%s“ keine Menge', (line, expected) => {
    expect(parseIngredient(line)).toEqual(expected)
  })

  it('nimmt Klammern als Notiz', () => {
    expect(parseIngredient('2 EL Olivenöl (extra vergine)')).toEqual({
      amount: 2,
      unit: 'EL',
      name: 'Olivenöl',
      note: 'extra vergine',
    })
    expect(parseIngredient('1 Dose (400 g) Tomaten')).toEqual({
      amount: 1,
      unit: 'Dose',
      name: 'Tomaten',
      note: '400 g',
    })
  })

  it('merkt sich „ca.“ als Notiz', () => {
    expect(parseIngredient('ca. 200 g Feta')).toEqual({
      amount: 200,
      unit: 'g',
      name: 'Feta',
      note: 'ca.',
    })
  })

  it('behandelt eine Einheit ohne Namen als Zutat', () => {
    expect(parseIngredient('3 Blätter')).toEqual({ amount: 3, name: 'Blätter' })
  })

  it('ignoriert leere Zeilen', () => {
    expect(parseIngredient('   ')).toBeNull()
  })
})

describe('parseIngredients', () => {
  it('bildet ohne Überschrift eine Gruppe ohne Namen', () => {
    expect(parseIngredients('200 g Mehl\n\n2 Eier\n')).toEqual([
      {
        items: [
          { amount: 200, unit: 'g', name: 'Mehl' },
          { amount: 2, name: 'Eier' },
        ],
      },
    ])
  })

  it('beginnt bei „Name:“ eine neue Gruppe und verwirft leere', () => {
    const groups = parseIngredients('Teig:\n200 g Mehl\nDeko:\nFüllung:\n2 Äpfel')

    expect(groups.map((group) => group.name)).toEqual(['Teig', 'Füllung'])
    expect(groups[1]?.items).toEqual([{ amount: 2, name: 'Äpfel' }])
  })

  it('liefert nur schema-gültige Daten', () => {
    const groups = parseIngredients('0 g Zucker\n3-2 Eier\n()\n200 g\n(optional)')

    for (const group of groups) {
      expect(ingredientGroupSchema.safeParse(group).success).toBe(true)
    }
  })
})

describe('formatIngredientsText', () => {
  it('ergibt Text, aus dem wieder genau dieselben Zutaten werden', () => {
    const groups = parseIngredients(
      [
        'Für den Teig:',
        '200 g Mehl',
        '1.000 ml Wasser',
        '1,125 l Brühe',
        '1/2 TL Salz',
        '1 1/3 Tassen Milch',
        '2-3 Eier',
        '1½-2 EL Öl (extra vergine)',
        'ca. 3 Zehen Knoblauch',
        'Salz nach Geschmack',
        '5-Gewürze-Pulver',
        '',
        'Füllung:',
        '0,2 kg Quark',
      ].join('\n'),
    )

    expect(parseIngredients(formatIngredientsText(groups))).toEqual(groups)
  })
})
