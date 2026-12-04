import { useEffect, useState } from 'react'
import { useRepository } from '../../app/repository'

export function useStoredImage(id: string | undefined): Blob | undefined {
  const repository = useRepository()
  const [loaded, setLoaded] = useState<{ id: string; blob: Blob }>()

  useEffect(() => {
    if (!id) return
    let cancelled = false
    repository.getImage(id).then(
      (blob) => !cancelled && blob && setLoaded({ id, blob }),
      (error: unknown) => console.error(error),
    )
    return () => {
      cancelled = true
    }
  }, [repository, id])

  return loaded && loaded.id === id ? loaded.blob : undefined
}
