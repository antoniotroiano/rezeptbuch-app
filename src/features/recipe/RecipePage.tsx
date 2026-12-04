import {
  ChefHat,
  CookingPot,
  ExternalLink,
  Heart,
  Minus,
  Pencil,
  Plus,
  Star,
  Trash2,
} from 'lucide-react'
import { useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { useRepository } from '../../app/repository'
import { useDocumentTitle } from '../../app/useDocumentTitle'
import { useRecipe } from '../../app/useRecipes'
import { parseServings, SERVINGS_PARAM } from '../../domain/cooking'
import type { Recipe } from '../../domain/recipe'
import { clampServings, scaleIngredients } from '../../domain/scaling'
import { BlobImage } from '../../ui/BlobImage'
import button from '../../ui/button.module.css'
import chip from '../../ui/chip.module.css'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { cx } from '../../ui/cx'
import form from '../../ui/form.module.css'
import { StatusMessage } from '../../ui/StatusMessage'
import { formatDate, formatMinutes } from './format'
import { IngredientList } from './IngredientList'
import { SOURCE_LABELS } from './labels'
import styles from './RecipePage.module.css'
import { useStoredImage } from './useStoredImage'

export function RecipePage() {
  const { id = '' } = useParams()
  return <RecipeLoader key={id} id={id} />
}

function RecipeLoader({ id }: { id: string }) {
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
  return <RecipeDetail initial={recipe.data} />
}

function RecipeDetail({ initial }: { initial: Recipe }) {
  const repository = useRepository()
  const navigate = useNavigate()
  const [recipe, setRecipe] = useState(initial)
  // Die Portionen stehen in der URL: so gelten sie auch im Kochmodus und danach noch.
  const [params, setParams] = useSearchParams()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [error, setError] = useState<string>()
  // Zwei schnelle Klicks dürfen sich nicht gegenseitig überschreiben.
  const latest = useRef(initial)
  const photo = useStoredImage(recipe.imageId)
  useDocumentTitle(recipe.title)

  const servings = parseServings(params.get(SERVINGS_PARAM), recipe.servings)
  const setServings = (value: number) =>
    setParams({ [SERVINGS_PARAM]: String(clampServings(value)) }, { replace: true })

  async function update(changes: Partial<Recipe>) {
    const previous = latest.current
    const next = { ...previous, ...changes }
    latest.current = next
    setRecipe(next)
    setError(undefined)
    try {
      await repository.save(next)
    } catch (cause) {
      console.error(cause)
      latest.current = previous
      setRecipe(previous)
      setError('Die Änderung konnte nicht gespeichert werden.')
    }
  }

  async function remove() {
    setConfirmDelete(false)
    try {
      await repository.delete(recipe.id)
      await navigate('/', { replace: true })
    } catch (cause) {
      console.error(cause)
      setError('Das Rezept konnte nicht gelöscht werden.')
    }
  }

  const total = (recipe.prepMinutes ?? 0) + (recipe.cookMinutes ?? 0)
  const facts = [
    recipe.category,
    recipe.prepMinutes !== undefined && `Vorbereitung ${formatMinutes(recipe.prepMinutes)}`,
    recipe.cookMinutes !== undefined && `Kochen ${formatMinutes(recipe.cookMinutes)}`,
    recipe.prepMinutes && recipe.cookMinutes ? `Gesamt ${formatMinutes(total)}` : undefined,
  ].filter((fact): fact is string => Boolean(fact))
  const ingredients = scaleIngredients(recipe.ingredients, recipe.servings, servings)
  const { source } = recipe

  return (
    <article>
      {recipe.imageId &&
        (photo ? (
          <BlobImage blob={photo} alt="" className={styles.photo} />
        ) : (
          <div className={styles.photo} />
        ))}
      <h1 className={styles.title}>{recipe.title}</h1>
      {recipe.description && <p className={styles.description}>{recipe.description}</p>}

      {facts.length > 0 && (
        <ul className={styles.facts}>
          {facts.map((fact) => (
            <li key={fact}>{fact}</li>
          ))}
        </ul>
      )}
      {recipe.rating !== undefined && (
        <p className={styles.rating} role="img" aria-label={`Bewertung: ${recipe.rating} von 5`}>
          {[1, 2, 3, 4, 5].map((star) => (
            <Star
              key={star}
              size={18}
              strokeWidth={1.75}
              fill={star <= (recipe.rating ?? 0) ? 'currentColor' : 'none'}
              aria-hidden="true"
            />
          ))}
        </p>
      )}
      {recipe.tags.length > 0 && (
        <ul className={cx(chip.list, styles.tags)} aria-label="Tags">
          {recipe.tags.map((tag) => (
            <li key={tag} className={chip.label}>
              {tag}
            </li>
          ))}
        </ul>
      )}

      <div className={styles.actions}>
        <Link
          to={{ pathname: 'kochen', search: params.toString() }}
          relative="path"
          className={cx(button.button, button.primary)}
        >
          <CookingPot size={18} aria-hidden="true" />
          Kochmodus
        </Link>
        <button
          type="button"
          className={button.button}
          onClick={() => void update({ lastCookedAt: new Date().toISOString() })}
        >
          <ChefHat size={18} aria-hidden="true" />
          Heute gekocht
        </button>
        <button
          type="button"
          className={button.button}
          aria-pressed={recipe.favorite}
          onClick={() => void update({ favorite: !latest.current.favorite })}
        >
          <Heart size={18} fill={recipe.favorite ? 'currentColor' : 'none'} aria-hidden="true" />
          Favorit
        </button>
        <Link to="bearbeiten" relative="path" className={button.button}>
          <Pencil size={18} aria-hidden="true" />
          Bearbeiten
        </Link>
        {source?.url && (
          <a href={source.url} target="_blank" rel="noopener noreferrer" className={button.button}>
            <ExternalLink size={18} aria-hidden="true" />
            Quelle öffnen
          </a>
        )}
        <button
          type="button"
          className={cx(button.button, button.danger)}
          onClick={() => setConfirmDelete(true)}
        >
          <Trash2 size={18} aria-hidden="true" />
          Löschen
        </button>
      </div>
      <p className={styles.cooked} role="status">
        {recipe.lastCookedAt && `Zuletzt gekocht am ${formatDate(recipe.lastCookedAt)}`}
      </p>
      {error && (
        <p className={form.error} role="alert">
          {error}
        </p>
      )}

      <div className={styles.columns}>
        <section aria-labelledby="ingredients-heading">
          <h2 id="ingredients-heading" className={styles.sectionTitle}>
            Zutaten
          </h2>
          <div className={styles.servings} role="group" aria-label="Portionen">
            <button
              type="button"
              className={button.button}
              aria-label="Eine Portion weniger"
              aria-disabled={servings <= 1}
              onClick={() => setServings(servings - 1)}
            >
              <Minus size={18} aria-hidden="true" />
            </button>
            <output className={styles.servingsValue}>
              {servings} {servings === 1 ? 'Portion' : 'Portionen'}
            </output>
            <button
              type="button"
              className={button.button}
              aria-label="Eine Portion mehr"
              onClick={() => setServings(servings + 1)}
            >
              <Plus size={18} aria-hidden="true" />
            </button>
          </div>
          {ingredients.length > 0 ? (
            <IngredientList groups={ingredients} />
          ) : (
            <p className={styles.empty}>Noch keine Zutaten eingetragen.</p>
          )}
        </section>

        <section aria-labelledby="steps-heading">
          <h2 id="steps-heading" className={styles.sectionTitle}>
            Zubereitung
          </h2>
          {recipe.steps.length > 0 ? (
            <ol className={styles.steps}>
              {recipe.steps.map((step, index) => (
                <li key={index}>{step}</li>
              ))}
            </ol>
          ) : (
            <p className={styles.empty}>Noch keine Schritte eingetragen.</p>
          )}
          {recipe.notes && (
            <>
              <h2 className={styles.sectionTitle}>Notizen</h2>
              <p className={styles.notes}>{recipe.notes}</p>
            </>
          )}
        </section>
      </div>

      {source && (
        <p className={styles.source}>
          Quelle: {SOURCE_LABELS[source.type]}
          {source.note && `, ${source.note}`}
        </p>
      )}

      {confirmDelete && (
        <ConfirmDialog
          title="Rezept löschen?"
          message={`„${recipe.title}“ wird endgültig gelöscht.`}
          confirmLabel="Löschen"
          onConfirm={() => void remove()}
          onCancel={() => setConfirmDelete(false)}
        />
      )}
    </article>
  )
}
