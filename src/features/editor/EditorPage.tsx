import { Link, useLocation, useParams } from 'react-router'
import { useRecipe, useRecipes } from '../../app/useRecipes'
import { collectTags } from '../../domain/tags'
import { StatusMessage } from '../../ui/StatusMessage'
import { EditorForm } from './EditorForm'

export function EditorPage() {
  const { id } = useParams()
  const recipes = useRecipes()
  const knownTags = recipes.status === 'ready' ? collectTags(recipes.data) : []
  const { title } = (useLocation().state ?? {}) as { title?: string }

  // `key` setzt das Formular beim Wechsel zwischen Rezepten zurück.
  if (!id) return <EditorForm key="new" initialTitle={title} knownTags={knownTags} />
  return <EditExisting key={id} id={id} knownTags={knownTags} />
}

function EditExisting({ id, knownTags }: { id: string; knownTags: string[] }) {
  const recipe = useRecipe(id)

  if (recipe.status === 'loading') return null
  if (recipe.status === 'error' || !recipe.data) {
    return (
      <StatusMessage>
        <p>
          {recipe.status === 'error'
            ? 'Das Rezept konnte nicht geladen werden.'
            : 'Dieses Rezept gibt es nicht.'}
        </p>
        <Link to="/">Zur Übersicht</Link>
      </StatusMessage>
    )
  }
  return <EditorForm existing={recipe.data} knownTags={knownTags} />
}
