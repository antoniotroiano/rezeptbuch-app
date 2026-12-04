import type { Ingredient, IngredientGroup } from './recipe'
import { inflectUnit, isPreciseUnit } from './units'

const DISPLAY_FRACTIONS: [number, string][] = [
  [1 / 8, '⅛'],
  [1 / 4, '¼'],
  [1 / 3, '⅓'],
  [3 / 8, '⅜'],
  [1 / 2, '½'],
  [5 / 8, '⅝'],
  [2 / 3, '⅔'],
  [3 / 4, '¾'],
  [7 / 8, '⅞'],
]

const TOLERANCE = 0.02

export function clampServings(servings: number): number {
  if (!Number.isFinite(servings)) return 1
  return Math.max(1, Math.round(servings))
}

const roundTo = (value: number, step: number) => Math.round(value / step) * step

/** Rundet umgerechnete Gramm/Milliliter auf Werte, die man auch abwiegen kann. */
function roundScaled(value: number, unit: string | undefined): number {
  if (!isPreciseUnit(unit)) return value
  if (value >= 100) return roundTo(value, 5)
  if (value >= 10) return Math.round(value)
  // Nie auf 0 abrunden, sonst verschwindet die Zutat.
  return Math.max(0.5, roundTo(value, 0.5))
}

export function scaleIngredient(ingredient: Ingredient, factor: number): Ingredient {
  const { amount, amountMax, unit } = ingredient
  // Bei Originalportionen bleibt alles exakt so, wie es eingetragen wurde.
  if (amount === undefined || factor === 1) return ingredient

  const scaled = roundScaled(amount * factor, unit)
  const scaledMax = amountMax === undefined ? undefined : roundScaled(amountMax * factor, unit)
  const rest = { ...ingredient }
  delete rest.amountMax

  return {
    ...rest,
    amount: scaled,
    // Fallen beide Grenzen beim Runden zusammen, ist es kein Bereich mehr.
    ...(scaledMax !== undefined && scaledMax > scaled && { amountMax: scaledMax }),
    ...(unit && { unit: inflectUnit(unit, scaledMax ?? scaled) }),
  }
}

export function scaleIngredients(
  groups: IngredientGroup[],
  baseServings: number,
  targetServings: number,
): IngredientGroup[] {
  const factor = clampServings(targetServings) / clampServings(baseServings)
  return groups.map((group) => ({
    ...group,
    items: group.items.map((ingredient) => scaleIngredient(ingredient, factor)),
  }))
}

const decimal = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2, useGrouping: false })
const small = new Intl.NumberFormat('de-DE', { maximumSignificantDigits: 1 })

/** Zahl für die Anzeige: „½“, „1⅓“, „250“, „1,2“. */
export function formatAmount(amount: number, unit?: string): string {
  if (!isPreciseUnit(unit) && amount < 10) {
    const whole = Math.floor(amount)
    const remainder = amount - whole
    const fraction = DISPLAY_FRACTIONS.find(
      ([value]) => Math.abs(remainder - value) <= TOLERANCE,
    )?.[1]
    if (fraction) return `${whole || ''}${fraction}`
    if (whole > 0 && remainder <= TOLERANCE) return String(whole)
    if (remainder >= 1 - TOLERANCE) return String(whole + 1)
  }
  // Sehr kleine Mengen nicht als „0“ anzeigen.
  if (amount > 0 && amount < 0.01) return small.format(amount)
  return decimal.format(amount)
}

/** Menge samt Einheit, z. B. „2–3“ oder „1½ TL“. Ohne Menge nur die Einheit bzw. leer. */
export function formatQuantity({ amount, amountMax, unit }: Ingredient): string {
  const numbers = [amount, amountMax]
    .filter((value) => value !== undefined)
    .map((value) => formatAmount(value, unit))
    .join('–')
  return [numbers, unit].filter(Boolean).join(' ')
}
