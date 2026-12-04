import { ChevronDown, Files, Pencil, TriangleAlert, X } from 'lucide-react'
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
import callout from '../../ui/callout.module.css'
import styles from './ImportPage.module.css'

export interface DuplicateHint extends Duplicate<Recipe> {
  /** Steht schon im Rezeptbuch; sonst nur weiter oben im selben Import. */
  stored: boolean
}

interface PreviewCardProps {
  id: string
  recipe: Recipe
  photo?: Blob
  photoLost: boolean
  servingsAssumed: boolean
  duplicate?: DuplicateHint
  open: boolean
  disabled: boolean
  onEdit: () => void
  onRemove: () => void
}

/** Nur der Rechnername; die volle Adresse samt Anhängseln steht im Link selbst. */
const hostOf = (url: string) => new URL(url).hostname.replace(/^www\./, '')

export function PreviewCard(props: PreviewCardProps) {
  const { id, recipe, photo, duplicate, open, disabled, onEdit, onRemove } = props
  const titleId = useId()
  const { source, servings } = recipe

  const ingredientCount = recipe.ingredients.reduce((sum, group) => sum + group.items.length, 0)
  const stepCount = recipe.steps.length
  const incomplete = ingredientCount === 0 || stepCount === 0
  // Ohne Inhalt gibt es auch nichts aufzuklappen.
  const expandable = ingredientCount > 0 || stepCount > 0 || Boolean(recipe.notes)
  const contents = [
    ingredientCount === 0
      ? 'Keine Zutaten'
      : `${ingredientCount} ${ingredientCount === 1 ? 'Zutat' : 'Zutaten'}`,
    stepCount === 0 ? 'Keine Schritte' : `${stepCount} ${stepCount === 1 ? 'Schritt' : 'Schritte'}`,
  ].join(' · ')

  const facts = [
    recipe.category,
    props.servingsAssumed
      ? `${servings} Portionen (angenommen)`
      : `${servings} ${servings === 1 ? 'Portion' : 'Portionen'}`,
    recipe.prepMinutes !== undefined && `Vorbereitung ${formatMinutes(recipe.prepMinutes)}`,
    recipe.cookMinutes !== undefined && `Kochen ${formatMinutes(recipe.cookMinutes)}`,
  ].filter(Boolean)

  return (
    <article id={id} className={styles.card} aria-labelledby={titleId} tabIndex={-1}>
      {photo && <BlobImage blob={photo} alt="" className={styles.photo} />}
      <h3 id={titleId} className={styles.cardTitle}>
        {recipe.title}
      </h3>
      <p className={styles.muted}>{facts.join(' · ')}</p>
      {props.photoLost && (
        <p className={styles.muted}>
          Das gewählte Foto ist nach dem Neuladen nicht mehr da. Bitte unter „Bearbeiten“ neu
          wählen.
        </p>
      )}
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
              <a
                className={styles.sourceLink}
                href={source.url}
                title={source.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                {hostOf(source.url)}
              </a>
            </>
          )}
        </p>
      )}

      {duplicate && (
        <div className={callout.callout}>
          <Files size={18} aria-hidden="true" />
          <p>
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
        </div>
      )}

      {expandable ? (
        <details open={open}>
          <summary className={styles.summary}>
            {incomplete && <TriangleAlert size={18} aria-hidden="true" />}
            {contents}
            <ChevronDown className={styles.chevron} size={18} aria-hidden="true" />
          </summary>
          <div className={styles.details}>
            {ingredientCount > 0 && (
              // Eigener Block: Die Liste regelt den Abstand ihrer Gruppen selbst.
              <div>
                <IngredientList groups={recipe.ingredients} headingLevel={4} />
              </div>
            )}
            {stepCount > 0 && (
              <ol className={styles.steps}>
                {recipe.steps.map((step, index) => (
                  <li key={index}>{step}</li>
                ))}
              </ol>
            )}
            {recipe.notes && <p className={styles.notes}>Notizen: {recipe.notes}</p>}
          </div>
        </details>
      ) : (
        <p className={styles.empty}>
          <TriangleAlert size={18} aria-hidden="true" />
          {contents}
        </p>
      )}

      <div className={styles.actions}>
        <button
          type="button"
          className={button.button}
          aria-describedby={titleId}
          disabled={disabled}
          onClick={onEdit}
        >
          <Pencil size={18} aria-hidden="true" />
          Bearbeiten
        </button>
        <button
          type="button"
          className={cx(button.button, button.danger)}
          aria-describedby={titleId}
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
