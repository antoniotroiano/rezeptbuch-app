/*
 * Gewählte Portionen je Rezept, solange die App offen ist. So gelten sie auch, wenn man über die
 * Übersicht zurückkommt; Wochen später beginnt das Rezept wieder mit dem Original.
 */
const key = (id: string) => `rezeptbuch.portionen.${id}`

export function recallServings(id: string): string | null {
  try {
    return sessionStorage.getItem(key(id))
  } catch {
    return null
  }
}

/** Ohne Wert gilt wieder das Original. */
export function rememberServings(id: string, servings?: number): void {
  try {
    if (servings === undefined) sessionStorage.removeItem(key(id))
    else sessionStorage.setItem(key(id), String(servings))
  } catch {
    // Ohne Speicher gelten die Portionen nur, solange sie in der Adresse stehen.
  }
}
