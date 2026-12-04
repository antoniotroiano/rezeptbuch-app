import { useCallback, useEffect, useState } from 'react'
import type { Recipe } from '../domain/recipe'
import { useRepository } from './repository'

export type Loadable<T> = { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: T }

/** `load` muss stabil sein (useCallback), sonst wird endlos neu geladen. */
function useLoad<T>(load: () => Promise<T>): Loadable<T> {
  const [state, setState] = useState<Loadable<T>>({ status: 'loading' })

  useEffect(() => {
    let cancelled = false
    load().then(
      (data) => !cancelled && setState({ status: 'ready', data }),
      (error: unknown) => {
        console.error(error)
        if (!cancelled) setState({ status: 'error' })
      },
    )
    return () => {
      cancelled = true
    }
  }, [load])

  return state
}

export function useRecipes(): Loadable<Recipe[]> {
  const repository = useRepository()
  return useLoad(useCallback(() => repository.list(), [repository]))
}

/** Bei wechselnder `id` die nutzende Komponente über `key` neu aufbauen. */
export function useRecipe(id: string): Loadable<Recipe | undefined> {
  const repository = useRepository()
  return useLoad(useCallback(() => repository.get(id), [repository, id]))
}
