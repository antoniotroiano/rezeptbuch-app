import { describe, expect, it } from 'vitest'
import type { Ingredient } from './recipe'
import {
  clampServings,
  formatAmount,
  formatQuantity,
  scaleIngredient,
  scaleIngredients,
} from './scaling'

const flour: Ingredient = { amount: 250, unit: 'g', name: 'Mehl' }

describe('scaleIngredients', () => {
  it('verdoppelt und halbiert', () => {
    const groups = [{ items: [flour] }]

    expect(scaleIngredients(groups, 2, 4)[0]?.items[0]?.amount).toBe(500)
    expect(scaleIngredients(groups, 4, 2)[0]?.items[0]?.amount).toBe(125)
  })

  it('rechnet nie auf weniger als eine Portion', () => {
    const groups = [{ items: [flour] }]

    expect(scaleIngredients(groups, 5, 0)[0]?.items[0]?.amount).toBe(50)
    expect(scaleIngredients(groups, 5, -3)[0]?.items[0]?.amount).toBe(50)
  })
})

describe('scaleIngredient', () => {
  it('lässt Zutaten ohne Menge unverändert', () => {
    const salt: Ingredient = { name: 'Salz', note: 'nach Geschmack' }

    expect(scaleIngredient(salt, 3)).toEqual(salt)
  })

  it('lässt bei Originalportionen auch krumme Werte stehen', () => {
    const butter: Ingredient = { amount: 137, unit: 'g', name: 'Butter' }

    expect(scaleIngredient(butter, 1)).toEqual(butter)
  })

  it.each([
    [137, 2, 275], // ab 100 auf 5er
    [25, 1 / 3, 8.5], // unter 10 auf Halbe
    [50, 1 / 3, 17], // ab 10 ganzzahlig
    [1, 0.1, 0.5], // nie auf 0
  ])('rundet %f g mal %f auf %f g', (amount, factor, expected) => {
    expect(scaleIngredient({ amount, unit: 'g', name: 'Hefe' }, factor).amount).toBe(expected)
  })

  it('skaliert beide Grenzen eines Bereichs', () => {
    expect(scaleIngredient({ amount: 2, amountMax: 3, name: 'Eier' }, 2)).toEqual({
      amount: 4,
      amountMax: 6,
      name: 'Eier',
    })
  })

  it('löst einen Bereich auf, wenn die Grenzen beim Runden zusammenfallen', () => {
    const scaled = scaleIngredient({ amount: 100, amountMax: 101, unit: 'ml', name: 'Milch' }, 2)

    expect(scaled).toEqual({ amount: 200, unit: 'ml', name: 'Milch' })
  })

  it('passt Singular und Plural der Einheit an', () => {
    expect(scaleIngredient({ amount: 1, unit: 'Tasse', name: 'Reis' }, 2).unit).toBe('Tassen')
    expect(scaleIngredient({ amount: 2, unit: 'Dosen', name: 'Mais' }, 0.5).unit).toBe('Dose')
  })
})

describe('formatAmount', () => {
  it.each([
    [0.5, undefined, '½'],
    [4 / 3, 'TL', '1⅓'],
    [0.667, 'Tasse', '⅔'],
    [2.75, 'EL', '2¾'],
    [0.5, 'l', '½'],
    [1.2, 'kg', '1,2'],
    [2.999, undefined, '3'],
    [3.001, undefined, '3'],
    [12.5, 'g', '12,5'],
    [0.5, 'g', '0,5'],
    [1000, 'g', '1000'],
    [0.001, 'TL', '0,001'],
  ])('zeigt %f %s als „%s“', (amount, unit, expected) => {
    expect(formatAmount(amount, unit)).toBe(expected)
  })
})

describe('formatQuantity', () => {
  it('setzt Bereich und Einheit zusammen', () => {
    expect(formatQuantity({ amount: 1.5, amountMax: 2, unit: 'EL', name: 'Öl' })).toBe('1½–2 EL')
    expect(formatQuantity({ name: 'Salz' })).toBe('')
  })
})

describe('clampServings', () => {
  it('liefert immer eine ganze Zahl ab 1', () => {
    expect([0, -1, 2.4, Number.NaN].map(clampServings)).toEqual([1, 1, 2, 1])
  })
})
