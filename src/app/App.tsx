import { RouterProvider } from 'react-router/dom'
import { IndexedDbRecipeRepository } from '../storage/IndexedDbRecipeRepository'
import { RepositoryContext } from './repository'
import { router } from './router'

// Die einzige Stelle, die die konkrete Speicherung kennt.
const repository = new IndexedDbRecipeRepository()

export function App() {
  return (
    <RepositoryContext value={repository}>
      <RouterProvider router={router} />
    </RepositoryContext>
  )
}
