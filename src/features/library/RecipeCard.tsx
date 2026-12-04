import { Heart } from 'lucide-react'
import { Link } from 'react-router'
import { titleInitial } from '../../domain/initial'
import type { Recipe } from '../../domain/recipe'
import { totalMinutes } from '../../domain/search'
import { BlobImage } from '../../ui/BlobImage'
import chip from '../../ui/chip.module.css'
import { cx } from '../../ui/cx'
import { formatDate, formatMinutes } from '../recipe/format'
import { useStoredImage } from '../recipe/useStoredImage'
import styles from './RecipeCard.module.css'

const MAX_TAGS = 3

interface RecipeCardProps {
  recipe: Recipe
  /** Beim Sortieren nach „Zuletzt gekocht“ muss das Datum zu sehen sein. */
  showCooked?: boolean
}

export function RecipeCard({ recipe, showCooked }: RecipeCardProps) {
  const photo = useStoredImage(recipe.imageId)
  const minutes = totalMinutes(recipe)

  return (
    <Link
      to={`/rezept/${encodeURIComponent(recipe.id)}`}
      // Das Rezept weiß so, dass „zurück“ im Verlauf die Liste ist.
      state={{ fromLibrary: true }}
      className={styles.card}
    >
      {photo ? (
        <BlobImage blob={photo} alt="" className={styles.image} lazy />
      ) : recipe.imageId ? (
        // Noch beim Laden: leere Fläche, statt kurz den Buchstaben zu zeigen.
        <span className={styles.image} aria-hidden="true" />
      ) : (
        <span className={cx(styles.image, styles.placeholder)} aria-hidden="true">
          {titleInitial(recipe.title)}
        </span>
      )}
      <span className={styles.body}>
        <span className={styles.title}>{recipe.title}</span>
        {(minutes > 0 || recipe.favorite) && (
          <span className={styles.meta}>
            {minutes > 0 && formatMinutes(minutes)}
            {recipe.favorite && (
              <Heart size={16} fill="currentColor" role="img" aria-label="Favorit" />
            )}
          </span>
        )}
        {showCooked && recipe.lastCookedAt && (
          <span className={styles.meta}>Gekocht am {formatDate(recipe.lastCookedAt)}</span>
        )}
        {recipe.tags.length > 0 && (
          <span className={styles.tags}>
            {recipe.tags.slice(0, MAX_TAGS).map((tag) => (
              <span key={tag} className={chip.label}>
                {tag}
              </span>
            ))}
            {recipe.tags.length > MAX_TAGS && (
              <span className={styles.moreTags}>+{recipe.tags.length - MAX_TAGS}</span>
            )}
          </span>
        )}
      </span>
    </Link>
  )
}
