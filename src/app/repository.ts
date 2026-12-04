import { createContext, useContext } from 'react'
import type { RecipeRepository } from '../storage/RecipeRepository'

export const RepositoryContext = createContext<RecipeRepository | null>(null)

export function useRepository(): RecipeRepository {
  const repository = useContext(RepositoryContext)
  if (!repository) throw new Error('RepositoryContext fehlt')
  return repository
}
