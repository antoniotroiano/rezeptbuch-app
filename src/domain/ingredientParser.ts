import type { Ingredient, IngredientGroup } from './recipe'
import { parseUnit } from './units'

const FRACTIONS: Record<string, number> = {
  '½': 1 / 2,
  '⅓': 1 / 3,
  '⅔': 2 / 3,
  '¼': 1 / 4,
  '¾': 3 / 4,
  '⅕': 1 / 5,
  '⅛': 1 / 8,
  '⅜': 3 / 8,
  '⅝': 5 / 8,
  '⅞': 7 / 8,
}

const FRACTION_CHARS = Object.keys(FRACTIONS).join('')

// Reihenfolge ist wichtig: gemischte Zahlen und Brüche vor der einfachen Zahl.
const NUMBER = [
  `\\d+\\s*[${FRACTION_CHARS}]`, // 1½, 1 ½
  `[${FRACTION_CHARS}]`, // ½
  `\\d+\\s+\\d+\\s*/\\s*\\d+`, // 1 1/2
  `\\d+\\s*/\\s*\\d+`, // 1/2
  `\\d+(?:[.,]\\d+)*`, // 2, 0,5, 1.000
].join('|')

const AMOUNT = new RegExp(`^(${NUMBER})(?:\\s*(?:-|–|—|bis\\s)\\s*(${NUMBER}))?`, 'i')

const TRAILING_NOTE = /\s+(nach (?:geschmack|belieben|bedarf)|optional)$/i
const APPROXIMATELY = /^(ca\.?|circa|etwa)\s+/i
const LIST_MARKER = /^(?:[-–—*•·]\s+|[-•·](?=\D))/

function toNumber(raw: string): number | undefined {
  const value = raw.trim()

  const fractionChar = value.at(-1) ?? ''
  const fraction = FRACTIONS[fractionChar]
  if (fraction !== undefined) {
    const whole = value.slice(0, -1).trim()
    return (whole ? Number(whole) : 0) + fraction
  }

  const slash = /^(?:(\d+)\s+)?(\d+)\s*\/\s*(\d+)$/.exec(value)
  if (slash) {
    const [, whole = '0', numerator, denominator] = slash
    if (Number(denominator) === 0) return undefined
    return Number(whole) + Number(numerator) / Number(denominator)
  }

  // „1.000“ und „1.250,5“ sind deutsche Tausenderschreibweise, „1.5“ ist dezimal.
  const normalized = /^[1-9]\d{0,2}(?:\.\d{3})+(?:,\d+)?$/.test(value)
    ? value.replaceAll('.', '').replace(',', '.')
    : value.replace(',', '.')
  const number = Number(normalized)
  return Number.isFinite(number) ? number : undefined
}

interface ParsedAmount {
  amount: number
  amountMax?: number
  rest: string
}

function readAmount(line: string): ParsedAmount | undefined {
  const match = AMOUNT.exec(line)
  if (!match) return undefined

  const amount = toNumber(match[1] ?? '')
  if (amount === undefined || amount <= 0) return undefined
  const upper = match[2] ? toNumber(match[2]) : undefined
  if (match[2] && (upper === undefined || upper <= amount)) return undefined

  let rest = line.slice(match[0].length)
  // Direkt angehängt ist nur eine Einheit („200g“) oder ein Mal-Zeichen („2x“) erlaubt,
  // sonst gehört die Zahl zum Namen („5-Gewürze-Pulver“, „70% Schokolade“).
  if (rest && !/^\s/.test(rest)) {
    const attached = rest.split(/\s/)[0] ?? ''
    if (/^[x×]$/i.test(attached)) rest = rest.slice(1)
    else if (!parseUnit(attached)) return undefined
  }
  rest = rest.trim().replace(/^[x×]\s+/i, '')
  if (!rest) return undefined

  return { amount, ...(upper !== undefined && { amountMax: upper }), rest }
}

/** Trennt Klammerzusätze und Angaben wie „nach Geschmack“ vom Namen ab. */
function splitNotes(text: string): { name: string; notes: string[] } {
  const notes: string[] = []
  let name = text.replace(/\(([^()]*)\)/g, (_, note: string) => {
    if (note.trim()) notes.push(note.trim())
    return ' '
  })
  name = name.replace(/\s+/g, ' ').replace(/\s+,/g, ',').trim()

  const trailing = TRAILING_NOTE.exec(name)
  if (trailing) {
    notes.push(trailing[1] ?? '')
    name = name.slice(0, trailing.index).replace(/,$/, '').trim()
  }
  return { name, notes }
}

/** Zerlegt eine Zeile wie „200 g Mehl“. Leere Zeilen ergeben `null`. */
export function parseIngredient(line: string): Ingredient | null {
  let text = line.trim().replace(LIST_MARKER, '').trim()
  if (!text) return null
  const original = text

  const approximately = APPROXIMATELY.exec(text)
  if (approximately) text = text.slice(approximately[0].length)

  const parsed = readAmount(text)
  if (!parsed) {
    const { name, notes } = splitNotes(original)
    return name ? { name, ...(notes.length > 0 && { note: notes.join(', ') }) } : { name: original }
  }

  const { rest, ...amounts } = parsed
  const [first = '', ...others] = rest.split(/\s+/)
  // Eine Einheit ohne folgenden Namen („3 Blätter“) ist selbst die Zutat.
  const unit = others.length > 0 ? parseUnit(first) : undefined
  const { name, notes } = splitNotes(unit ? others.join(' ') : rest)
  if (!name) return { name: original }
  if (approximately) notes.unshift(approximately[1] ?? '')

  return {
    ...amounts,
    ...(unit && { unit }),
    name,
    ...(notes.length > 0 && { note: notes.join(', ') }),
  }
}

/**
 * Liest das Zutaten-Textfeld: eine Zutat pro Zeile. Eine Zeile mit Doppelpunkt
 * am Ende („Für den Teig:“) beginnt eine neue Gruppe.
 */
export function parseIngredients(text: string): IngredientGroup[] {
  const groups: IngredientGroup[] = []
  let current: IngredientGroup | undefined

  for (const line of text.split(/\r?\n/)) {
    const heading = /^(.*\S)\s*:$/.exec(line.trim())
    if (heading) {
      current = { name: heading[1], items: [] }
      groups.push(current)
      continue
    }

    const ingredient = parseIngredient(line)
    if (!ingredient) continue
    if (!current) {
      current = { items: [] }
      groups.push(current)
    }
    current.items.push(ingredient)
  }

  return groups.filter((group) => group.items.length > 0)
}

/** Zahl so schreiben, dass `parseIngredient` wieder genau denselben Wert liest. */
function amountToText(amount: number): string {
  const whole = Math.floor(amount)
  const fraction = Object.entries(FRACTIONS).find(([, value]) => whole + value === amount)?.[0]
  if (fraction) return `${whole || ''}${fraction}`
  return String(amount).replace('.', ',')
}

function ingredientToText({ amount, amountMax, unit, name, note }: Ingredient): string {
  const numbers = [amount, amountMax]
    .filter((value) => value !== undefined)
    .map(amountToText)
    .join('-')
  return [numbers, unit, name, note && `(${note})`].filter(Boolean).join(' ')
}

/** Gegenstück zu `parseIngredients`: füllt das Textfeld beim Bearbeiten. */
export function formatIngredientsText(groups: IngredientGroup[]): string {
  return groups
    .map((group) =>
      [...(group.name ? [`${group.name}:`] : []), ...group.items.map(ingredientToText)].join('\n'),
    )
    .join('\n\n')
}
