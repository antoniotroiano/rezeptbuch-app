import { Pencil, X } from 'lucide-react'
import { useId } from 'react'
import { Link } from 'react-router'
import type { Recipe } from '../../domain/recipe'
import type { Duplicate } from '../../import/findDuplicate'
import { BlobImage } from '../../ui/BlobImage'
import button from '../../ui/button.module.css'
import chip from '../../ui/chip.module.css'
import { cx } from '../../ui/cx'
import { formatMinutes } from '../recipe/format'
import { IngredientList } from '../recipe/IngredientList'
import { SOURCE_LABELS } from '../recipe/labels'
import styles from './ImportPage.module.css'

export interface DuplicateHint extends Duplicate<Recipe> {
  /** Steht schon im Rezeptbuch; sonst nur weiter oben im selben Import. */
  stored: boolean
}

interface PreviewCardProps {
  recipe: Recipe
  photo?: Blob
  duplicate?: DuplicateHint
  open: boolean
  disabled: boolean
  onEdit: () => void
  onRemove: () => void
}

export function PreviewCard(props: PreviewCardProps) {
  const { recipe, photo, duplicate, open, disabled, onEdit, onRemove } = props
  const titleId = useId()
  const { source } = recipe

  const facts = [
    recipe.category,
    `${recipe.servings} ${recipe.servings === 1 ? 'Portion' : 'Portionen'}`,
    recipe.prepMinutes !== undefined && `Vorbereitung ${formatMinutes(recipe.prepMinutes)}`,
    recipe.cookMinutes !== undefined && `Kochen ${formatMinutes(recipe.cookMinutes)}`,
  ].filter(Boolean)

  return (
    <article className={styles.card} aria-labelledby={titleId}>
      {photo && <BlobImage blob={photo} alt="" className={styles.photo} />}
      <h3 id={titleId} className={styles.cardTitle}>
        {recipe.title}
      </h3>
      <p className={styles.muted}>{facts.join(' · ')}</p>
      {recipe.description && <p>{recipe.description}</p>}
      {recipe.tags.length > 0 && (
        <ul className={chip.list} aria-label="Tags">
          {recipe.tags.map((tag) => (
            <li key={tag} className={chip.label}>
              {tag}
            </li>
          ))}
        </ul>
      )}
      {source && (
        <p className={styles.muted}>
          Quelle: {SOURCE_LABELS[source.type]}
          {source.note && `, ${source.note}`}
          {source.url && (
            <>
              {', '}
              <a href={source.url} target="_blank" rel="noopener noreferrer">
                {source.url}
              </a>
            </>
          )}
        </p>
      )}

      {duplicate && (
        <p className={styles.duplicate}>
          {duplicate.stored ? (
            <>
              Vielleicht schon vorhanden:{' '}
              <Link to={`/rezept/${encodeURIComponent(duplicate.match.id)}`}>
                {duplicate.match.title}
              </Link>
            </>
          ) : (
            'Kommt in diesem Import doppelt vor'
          )}{' '}
          ({duplicate.reason === 'link' ? 'gleicher Link' : 'gleicher Titel'}).
        </p>
      )}

      <details open={open}>
        <summary className={styles.summary}>Zutaten und Zubereitung</summary>
        <div className={styles.details}>
          {recipe.ingredients.length > 0 ? (
            <IngredientList groups={recipe.ingredients} />
          ) : (
            <p className={styles.muted}>Keine Zutaten.</p>
          )}
          {recipe.steps.length > 0 ? (
            <ol className={styles.steps}>
              {recipe.steps.map((step, index) => (
                <li key={index}>{step}</li>
              ))}
            </ol>
          ) : (
            <p className={styles.muted}>Keine Schritte.</p>
          )}
          {recipe.notes && <p className={styles.notes}>Notizen: {recipe.notes}</p>}
        </div>
      </details>

      <div className={styles.actions}>
        <button type="button" className={button.button} disabled={disabled} onClick={onEdit}>
          <Pencil size={18} aria-hidden="true" />
          Bearbeiten
        </button>
        <button
          type="button"
          className={cx(button.button, button.danger)}
          disabled={disabled}
          onClick={onRemove}
        >
          <X size={18} aria-hidden="true" />
          Verwerfen
        </button>
      </div>
    </article>
  )
}
