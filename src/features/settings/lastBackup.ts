const STORAGE_KEY = 'rezeptbuch.lastBackup'

export function loadLastBackup(): string | undefined {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    // Ein unlesbarer Wert ließe sich nicht anzeigen; er zählt als „nie“.
    return stored && !Number.isNaN(Date.parse(stored)) ? stored : undefined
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
