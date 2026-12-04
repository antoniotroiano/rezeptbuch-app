// Angefangenes, das nur im Arbeitsspeicher liegt und ein Neuladen nicht überstehen würde,
// auch wenn die zugehörige Seite gerade nicht sichtbar ist.
const pending = new Set<string>()

export function setUnsavedWork(key: string, active: boolean): void {
  if (active) pending.add(key)
  else pending.delete(key)
}

export const hasUnsavedWork = () => pending.size > 0
