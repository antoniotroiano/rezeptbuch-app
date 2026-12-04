import { Heart, Plus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useDocumentTitle } from '../../app/useDocumentTitle'
import { useRecipes } from '../../app/useRecipes'
import { CATEGORIES, type Category, type Recipe } from '../../domain/recipe'
import { filterRecipes, SORT_ORDERS, sortRecipes, type SortOrder } from '../../domain/search'
import { collectTags } from '../../domain/tags'
import button from '../../ui/button.module.css'
import chip from '../../ui/chip.module.css'
import { cx } from '../../ui/cx'
import form from '../../ui/form.module.css'
import { Select } from '../../ui/Select'
import { StatusMessage } from '../../ui/StatusMessage'
import styles from './LibraryPage.module.css'
import { RecipeCard } from './RecipeCard'

const SORT_LABELS: Record<SortOrder, string> = {
  added: 'Zuletzt hinzugefügt',
  cooked: 'Zuletzt gekocht',
  title: 'A–Z',
}

interface View {
  query: string
  category?: Category
  tags: string[]
  favoritesOnly: boolean
  sort: SortOrder
}

const NO_FILTER = { query: '', category: undefined, tags: [], favoritesOnly: false }

// Überlebt den Ausflug in ein Rezept und zurück, nicht das Neuladen.
let rememberedView: View = { ...NO_FILTER, sort: 'added' }

export function LibraryPage() {
  const recipes = useRecipes()
  useDocumentTitle()

  return (
    <>
      <div className={styles.head}>
        <h1 className={styles.heading}>Rezepte</h1>
        <Link to="/neu" className={cx(button.button, button.primary, styles.add)}>
          <Plus size={20} aria-hidden="true" />
          <span className={styles.addLabel}>Neues Rezept</span>
        </Link>
      </div>
      {recipes.status === 'error' && (
        <StatusMessage>
          <p>
            Die Rezepte konnten nicht geladen werden. Blockiert der Browser den Speicher, etwa im
            privaten Modus?
          </p>
        </StatusMessage>
      )}
      {recipes.status === 'ready' &&
        (recipes.data.length > 0 ? (
          <Collection recipes={recipes.data} />
        ) : (
          <StatusMessage>
            <p>Noch keine Rezepte.</p>
            <div className={styles.emptyActions}>
              <Link to="/neu" className={cx(button.button, button.primary)}>
                Erstes Rezept anlegen
              </Link>
              <Link to="/import" className={button.button}>
                Per AI importieren
              </Link>
              <Link to="/einstellungen" className={button.button}>
                Backup einspielen
              </Link>
            </div>
          </StatusMessage>
        ))}
    </>
  )
}

function Collection({ recipes }: { recipes: Recipe[] }) {
  const [view, setView] = useState(rememberedView)
  useEffect(() => {
    rememberedView = view
  }, [view])

  const change = (changes: Partial<View>) => setView((current) => ({ ...current, ...changes }))

  // Gewählte Filter bleiben sichtbar, auch wenn kein Rezept sie mehr trägt.
  const tags = collectTags([...recipes, view])
  const categories = CATEGORIES.filter(
    (category) =>
      category === view.category || recipes.some((recipe) => recipe.category === category),
  )
  const results = sortRecipes(filterRecipes(recipes, view), view.sort)
  const filtered = Boolean(
    view.query || view.category || view.tags.length > 0 || view.favoritesOnly,
  )
  const selected = new Set(view.tags.map((tag) => tag.toLowerCase()))

  return (
    <>
      <search className={styles.controls}>
        <div className={styles.searchRow}>
          <input
            type="search"
            className={cx(form.input, styles.search)}
            aria-label="Rezepte durchsuchen"
            placeholder="Titel, Zutat oder Tag"
            enterKeyHint="search"
            value={view.query}
            onChange={(event) => change({ query: event.target.value })}
            // Gesucht wird schon beim Tippen; Enter räumt auf dem Handy die Tastatur weg.
            onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
          />
          <Select
            wrapperClassName={styles.sort}
            aria-label="Sortierung"
            value={view.sort}
            onChange={(event) => change({ sort: event.target.value as SortOrder })}
          >
            {SORT_ORDERS.map((order) => (
              <option key={order} value={order}>
                {SORT_LABELS[order]}
              </option>
            ))}
          </Select>
        </div>

        <ul className={cx(chip.list, styles.filters)} aria-label="Filter">
          <li>
            <button
              type="button"
              className={chip.chip}
              aria-pressed={view.favoritesOnly}
              onClick={() => change({ favoritesOnly: !view.favoritesOnly })}
            >
              <Heart size={16} aria-hidden="true" />
              Favoriten
            </button>
          </li>
          {categories.map((category) => (
            <li key={`category-${category}`}>
              <button
                type="button"
                className={chip.chip}
                aria-pressed={view.category === category}
                onClick={() =>
                  change({ category: view.category === category ? undefined : category })
                }
              >
                {category}
              </button>
            </li>
          ))}
          {tags.map((tag) => {
            const active = selected.has(tag.toLowerCase())
            return (
              <li key={`tag-${tag}`}>
                <button
                  type="button"
                  className={chip.chip}
                  aria-pressed={active}
                  onClick={() =>
                    change({
                      tags: active
                        ? view.tags.filter((other) => other.toLowerCase() !== tag.toLowerCase())
                        : [...view.tags, tag],
                    })
                  }
                >
                  #{tag}
                </button>
              </li>
            )
          })}
        </ul>
      </search>

      <div className={styles.countRow}>
        <p role="status">{filtered && `${results.length} von ${recipes.length} Rezepten`}</p>
        {/* Gewählte Chips können auf dem Handy aus dem Bild gewischt sein. */}
        {filtered && results.length > 0 && (
          <button type="button" className={button.button} onClick={() => change(NO_FILTER)}>
            Filter zurücksetzen
          </button>
        )}
      </div>

      {results.length > 0 ? (
        <ul className={styles.grid}>
          {results.map((recipe) => (
            <li key={recipe.id}>
              <RecipeCard recipe={recipe} />
            </li>
          ))}
        </ul>
      ) : (
        <StatusMessage>
          <p>Keine Treffer.</p>
          <button type="button" className={button.button} onClick={() => change(NO_FILTER)}>
            Filter zurücksetzen
          </button>
        </StatusMessage>
      )}
    </>
  )
}
