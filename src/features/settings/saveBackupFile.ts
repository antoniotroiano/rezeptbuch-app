import { downloadFile } from '../../ui/downloadFile'

/**
 * `shared`: über den Teilen-Dialog abgeschlossen.
 * `downloaded`: Download angestoßen; ob die Datei ankam, erfährt die App nicht.
 * `needs-tap`: Der Browser verlangt für das Teilen einen frischen Tipp.
 */
export type SaveOutcome = 'shared' | 'downloaded' | 'cancelled' | 'needs-tap'

/** Am Handy über den Teilen-Dialog, weil nur er Erfolg oder Abbruch meldet. */
const canShare = (file: File) =>
  window.matchMedia('(pointer: coarse)').matches &&
  'canShare' in navigator &&
  navigator.canShare({ files: [file] })

/**
 * `retry`: Aufruf direkt aus dem zweiten Tipp. Scheitert das Teilen auch dann,
 * lässt der Browser diese Datei nicht teilen, und es bleibt der Download.
 */
export async function saveBackupFile(file: File, retry: boolean): Promise<SaveOutcome> {
  if (canShare(file)) {
    try {
      await navigator.share({ files: [file] })
      return 'shared'
    } catch (cause) {
      const name = cause instanceof DOMException ? cause.name : ''
      if (name === 'AbortError') return 'cancelled'
      // Das Zusammenstellen vieler Fotos kann länger dauern, als der erste Tipp gilt.
      if (name === 'NotAllowedError' && !retry) return 'needs-tap'
      console.error(cause)
    }
  }
  downloadFile(file, file.name)
  return 'downloaded'
}
