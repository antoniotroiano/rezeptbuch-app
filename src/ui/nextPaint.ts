/**
 * Wartet, bis der Browser den aktuellen Stand zeichnen konnte, damit eine Meldung vor langer
 * synchroner Arbeit sichtbar ist. Der zweite Timer greift, wenn nicht gezeichnet wird.
 */
export const nextPaint = () =>
  new Promise<void>((resolve) => {
    requestAnimationFrame(() => setTimeout(resolve))
    setTimeout(resolve, 100)
  })
