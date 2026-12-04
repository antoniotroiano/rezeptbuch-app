import { isSafeToReload, watchForUpdates } from './appUpdate'
import { router } from './router'

export function startAutoUpdate(): void {
  // Fehlt ohne sicheren Kontext und in manchen privaten Fenstern.
  if (!('serviceWorker' in navigator)) return

  const updates = watchForUpdates({
    container: navigator.serviceWorker,
    isSafe: () => isSafeToReload(router.state.location.pathname),
    reload: () => window.location.reload(),
  })

  // Eine installierte App wird meist nur fortgesetzt, nicht neu geladen: dann selbst nachfragen.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return
    updates.apply()
    updates.check()
  })
}
