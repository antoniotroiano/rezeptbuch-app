import { useEffect, useState } from 'react'
import { useRepository } from '../../app/repository'

/** `undefined`, solange geladen wird (oder ohne `id`); `null`, wenn es das Bild nicht gibt. */
export function useStoredImage(id: string | undefined): Blob | null | undefined {
  const repository = useRepository()
  const [loaded, setLoaded] = useState<{ id: string; blob: Blob | null }>()

  useEffect(() => {
    if (!id) return
    let cancelled = false
    repository.getImage(id).then(
      (blob) => !cancelled && setLoaded({ id, blob: blob ?? null }),
      (error: unknown) => {
        console.error(error)
        if (!cancelled) setLoaded({ id, blob: null })
      },
    )
    return () => {
      cancelled = true
    }
  }, [repository, id])

  return loaded && loaded.id === id ? loaded.blob : undefined
}
