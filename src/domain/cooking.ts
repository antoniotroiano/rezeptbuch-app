import { clampServings } from './scaling'

/** Name des URL-Parameters, mit dem Detailansicht und Kochmodus die Portionen teilen. */
export const SERVINGS_PARAM = 'portionen'

export function parseServings(value: string | null, fallback: number): number {
  const servings = value ? Number(value) : NaN
  return Number.isFinite(servings) ? clampServings(servings) : fallback
}

const SWIPE_DISTANCE = 50

/**
 * Deutet eine Fingerbewegung (in Pixeln): Wischen nach links blättert vor (1),
 * nach rechts zurück (-1). Kurze oder eher senkrechte Bewegungen zählen nicht (0).
 */
export function swipeStep(dx: number, dy: number): -1 | 0 | 1 {
  if (Math.abs(dx) < SWIPE_DISTANCE || Math.abs(dx) < Math.abs(dy) * 1.5) return 0
  return dx < 0 ? 1 : -1
}
