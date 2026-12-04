export const MAX_IMAGE_EDGE = 1200

/** Verkleinert auf eine maximale Kantenlänge; kleinere Bilder werden nicht vergrößert. */
export function fitWithin(
  width: number,
  height: number,
  maxEdge = MAX_IMAGE_EDGE,
): { width: number; height: number } {
  const factor = Math.min(1, maxEdge / Math.max(width, height))
  return {
    width: Math.max(1, Math.round(width * factor)),
    height: Math.max(1, Math.round(height * factor)),
  }
}
