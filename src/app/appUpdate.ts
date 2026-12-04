import { hasUnsavedWork } from './unsavedWork'

export const RETRY_MS = 2000

/**
 * Neu geladen wird nur in der Übersicht und der Detailansicht, wo nichts verloren geht:
 * nicht im Editor, Kochmodus, Import oder in den Einstellungen, nicht bei offenem Dialog
 * und nicht während des Tippens.
 */
export function isSafeToReload(pathname: string): boolean {
  const safePage = pathname === '/' || /^\/rezept\/[^/]+\/?$/.test(pathname)
  return (
    safePage &&
    !hasUnsavedWork() &&
    !document.querySelector('dialog[open]') &&
    !document.activeElement?.matches('input, textarea, select')
  )
}

interface UpdateOptions {
  container: ServiceWorkerContainer
  isSafe: () => boolean
  reload: () => void
}

/**
 * Der neue Service Worker übernimmt sofort (siehe vite.config.ts); die offene Seite zeigt aber
 * noch den alten Stand, bis sie neu lädt.
 */
export function watchForUpdates({ container, isSafe, reload }: UpdateOptions) {
  let controlled = Boolean(container.controller)
  let pending = false
  let retry: ReturnType<typeof setTimeout> | undefined

  /** Lädt eine wartende Version, sobald das gefahrlos geht. */
  function apply() {
    clearTimeout(retry)
    if (!pending) return
    // Wiederholt nachsehen: erfasst Seitenwechsel, geschlossene Dialoge und beendetes Tippen.
    if (!isSafe()) {
      retry = setTimeout(apply, RETRY_MS)
      return
    }
    pending = false
    reload()
  }

  container.addEventListener('controllerchange', () => {
    // Beim allerersten Installieren übernimmt der Worker eine Seite, die schon aktuell ist.
    if (controlled) pending = true
    controlled = true
    apply()
  })

  /** Fragt den Server nach einer neuen Version. */
  function check() {
    container
      .getRegistration()
      .then((registration) => registration?.update())
      // Offline: dann beim nächsten Mal.
      .catch((error: unknown) => console.warn(error))
  }

  return { apply, check }
}
