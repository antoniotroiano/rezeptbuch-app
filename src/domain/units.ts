interface Unit {
  /** Schreibweise für die Menge 1 (und darunter). */
  one: string
  /** Schreibweise für Mengen über 1, falls abweichend. */
  many?: string
  /** Weitere Eingaben, die diese Einheit meinen. */
  aliases?: string[]
  /** Abkürzungen werden immer auf `one` vereinheitlicht, Wörter bleiben wie getippt. */
  canonical?: boolean
  /** Maß, das als Dezimalzahl statt als Bruch üblich ist. */
  precise?: boolean
}

const UNITS: Unit[] = [
  { one: 'g', aliases: ['gr', 'gramm'], canonical: true, precise: true },
  { one: 'kg', aliases: ['kilo', 'kilogramm'], canonical: true },
  { one: 'mg', canonical: true, precise: true },
  { one: 'ml', aliases: ['milliliter'], canonical: true, precise: true },
  { one: 'cl', canonical: true },
  { one: 'dl', canonical: true },
  { one: 'l', aliases: ['liter'], canonical: true },
  { one: 'cm', canonical: true },
  { one: 'EL', aliases: ['el.', 'esslöffel'], canonical: true },
  { one: 'TL', aliases: ['tl.', 'teelöffel'], canonical: true },
  { one: 'Msp.', aliases: ['msp', 'messerspitze', 'messerspitzen'], canonical: true },
  { one: 'Pck.', aliases: ['pck', 'pkg', 'pkg.'], canonical: true },
  { one: 'Stk.', aliases: ['stk'], canonical: true },
  { one: 'Stück' },
  { one: 'Prise', many: 'Prisen' },
  { one: 'Tasse', many: 'Tassen' },
  { one: 'Becher' },
  { one: 'Glas', many: 'Gläser' },
  { one: 'Dose', many: 'Dosen' },
  { one: 'Flasche', many: 'Flaschen' },
  { one: 'Packung', many: 'Packungen' },
  { one: 'Päckchen' },
  { one: 'Beutel' },
  { one: 'Würfel' },
  { one: 'Bund' },
  { one: 'Zehe', many: 'Zehen' },
  { one: 'Scheibe', many: 'Scheiben' },
  { one: 'Zweig', many: 'Zweige' },
  { one: 'Stange', many: 'Stangen' },
  { one: 'Blatt', many: 'Blätter' },
  { one: 'Kopf', many: 'Köpfe' },
  { one: 'Handvoll' },
  { one: 'Spritzer' },
  { one: 'Tropfen' },
]

const LOOKUP = new Map<string, Unit>(
  UNITS.flatMap((unit) =>
    [unit.one, unit.many, ...(unit.aliases ?? [])]
      .filter((alias): alias is string => alias !== undefined)
      .map((alias) => [alias.toLowerCase(), unit] as const),
  ),
)

function findUnit(token: string): Unit | undefined {
  return LOOKUP.get(token.toLowerCase())
}

/** Erkennt eine Einheit und liefert die Schreibweise, die gespeichert wird. */
export function parseUnit(token: string): string | undefined {
  const unit = findUnit(token)
  if (!unit) return undefined
  return unit.canonical ? unit.one : token
}

/** Passt Singular/Plural an die Menge an; unbekannte Einheiten bleiben unverändert. */
export function inflectUnit(unit: string, amount: number): string {
  const known = findUnit(unit)
  if (!known?.many) return unit
  return amount > 1 ? known.many : known.one
}

export function isPreciseUnit(unit: string | undefined): boolean {
  return unit !== undefined && findUnit(unit)?.precise === true
}
