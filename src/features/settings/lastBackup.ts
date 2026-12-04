const STORAGE_KEY = 'rezeptbuch.lastBackup'

export function loadLastBackup(): string | undefined {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? undefined
  } catch {
    return undefined
  }
}

export function saveLastBackup(timestamp: string): void {
  try {
    localStorage.setItem(STORAGE_KEY, timestamp)
  } catch {
    // Privater Modus o. Ä.: die Erinnerung bleibt dann stehen.
  }
}
