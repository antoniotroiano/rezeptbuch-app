import { useEffect } from 'react'

/**
 * Hält den Bildschirm an, solange die Komponente sichtbar ist (wo unterstützt).
 * Der Browser gibt die Sperre beim Wechsel in den Hintergrund frei, daher wird sie
 * bei der Rückkehr neu angefordert.
 */
export function useWakeLock(enabled = true): void {
  useEffect(() => {
    if (!enabled || !('wakeLock' in navigator)) return
    let active = true
    let pending = false
    let lock: WakeLockSentinel | undefined

    const release = (sentinel: WakeLockSentinel) =>
      sentinel.release().catch((error: unknown) => console.warn(error))

    async function acquire() {
      if (document.visibilityState !== 'visible' || pending || (lock && !lock.released)) return
      pending = true
      try {
        const sentinel = await navigator.wakeLock.request('screen')
        // Inzwischen verlassen: sofort wieder freigeben.
        if (active) lock = sentinel
        else await release(sentinel)
      } catch (error) {
        // Z. B. im Stromsparmodus: dann dunkelt der Bildschirm eben ab.
        console.warn(error)
      } finally {
        pending = false
      }
    }

    const onVisibilityChange = () => void acquire()
    document.addEventListener('visibilitychange', onVisibilityChange)
    void acquire()

    return () => {
      active = false
      document.removeEventListener('visibilitychange', onVisibilityChange)
      if (lock) void release(lock)
    }
  }, [enabled])
}
