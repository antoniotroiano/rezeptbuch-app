/**
 * Bittet den Browser, die Daten nicht bei Platzmangel von selbst zu löschen.
 * Ob er zustimmt, entscheidet er selbst; Backups ersetzt das nicht.
 */
export async function requestPersistentStorage(): Promise<void> {
  try {
    // Nur in sicherem Kontext und nicht in jedem Browser vorhanden.
    const storage = navigator.storage as StorageManager | undefined
    if (!storage?.persist || (await storage.persisted())) return
    await storage.persist()
  } catch (error) {
    console.warn(error)
  }
}
