/** Bietet Inhalt als Datei zum Herunterladen an. */
export function downloadFile(content: Blob, name: string): void {
  const url = URL.createObjectURL(content)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  // Erst später freigeben: manche Browser lesen die URL erst nach dem Klick.
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
