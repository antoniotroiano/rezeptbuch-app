export type Section = 'ingredients' | 'steps'

/** Scrollstände, bei denen der Anfang eines Abschnitts direkt unter der Leiste liegt. */
export type SectionStarts = Record<Section, number>
/** Wo man einen Abschnitt zuletzt verlassen hat. */
export type SectionMemory = Partial<Record<Section, number>>

// Scrollstände sind je nach Zoom gebrochen und landen knapp neben dem Ziel.
const TOLERANCE = 1

/** `atEnd`: tiefer geht es nicht, auch wenn die Zubereitung die Leiste noch nicht erreicht hat. */
export function sectionAt(scrollY: number, starts: SectionStarts, atEnd: boolean): Section {
  return (atEnd && scrollY > 0) || scrollY >= starts.steps - TOLERANCE ? 'steps' : 'ingredients'
}

const isWithin = (section: Section, scrollY: number, starts: SectionStarts) =>
  section === 'steps'
    ? scrollY >= starts.steps - TOLERANCE
    : scrollY >= starts.ingredients - TOLERANCE && scrollY < starts.steps - TOLERANCE

/**
 * Wechsel zwischen Zutaten und Zubereitung: zurück an die Stelle, an der man war, damit beim
 * Nachsehen einer Menge der Schritt nicht verloren geht. Der offene Abschnitt selbst springt an
 * seinen Anfang.
 */
export function jumpToSection(
  target: Section,
  current: Section,
  scrollY: number,
  starts: SectionStarts,
  memory: SectionMemory,
): { top: number; memory: SectionMemory } {
  if (target === current) return { top: starts[target], memory }
  const next = {
    ...memory,
    [current]: isWithin(current, scrollY, starts) ? scrollY : undefined,
  }
  const saved = next[target]
  // Nach Umrechnen oder Drehen kann die gemerkte Stelle woanders liegen.
  const top = saved !== undefined && isWithin(target, saved, starts) ? saved : starts[target]
  return { top, memory: next }
}
