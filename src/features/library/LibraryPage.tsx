import { ArrowUpDown, ChevronRight, PenLine, Plus } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { useDocumentTitle } from '../../app/useDocumentTitle'
import { useRecipes } from '../../app/useRecipes'
import { CATEGORIES, type Category, type Recipe } from '../../domain/recipe'
import { createDraft } from '../../domain/recipeDraft'
import {
  filterRecipes,
  isQuick,
  SORT_ORDERS,
  sortRecipes,
  type SortOrder,
} from '../../domain/search'
import { countTags } from '../../domain/tags'
import { removeDraft, restoreDraft } from '../../storage/draftStore'
import button from '../../ui/button.module.css'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { cx } from '../../ui/cx'
import form from '../../ui/form.module.css'
import { Select } from '../../ui/Select'
import { StatusMessage } from '../../ui/StatusMessage'
import { FilterBar } from './FilterBar'
import pageHeading from '../../ui/pageHeading.module.css'
import styles from './LibraryPage.module.css'
import { RecipeCard } from './RecipeCard'
import { loadSortOrder, saveSortOrder } from './sortPreference'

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
  quickOnly: boolean
  sort: SortOrder
}

const NO_FILTER = {
  query: '',
  category: undefined,
  tags: [],
  favoritesOnly: false,
  quickOnly: false,
}

// Überlebt den Ausflug in ein Rezept und zurück, nicht das Neuladen.
let rememberedView: View = { ...NO_FILTER, sort: 'added' }
// Ebenso die Stelle in der Liste, samt der Zahl der Rezepte zu dieser Zeit.
let rememberedPlace = { scrollY: 0, count: 0 }

function useRememberedScroll(count: number) {
  // Noch vor dem ersten Bild, damit die Liste nicht erst oben aufblitzt.
  useLayoutEffect(() => {
    // Neu Hinzugekommenes steht oben: dann auch dort beginnen.
    if (count <= rememberedPlace.count) window.scrollTo(0, rememberedPlace.scrollY)
    const remember = () => {
      rememberedPlace = { scrollY: window.scrollY, count }
    }
    remember()
    window.addEventListener('scroll', remember, { passive: true })
    // Abgemeldet, bevor die nächste Seite die Position verschiebt.
    return () => window.removeEventListener('scroll', remember)
  }, [count])
}

export function LibraryPage() {
  const recipes = useRecipes()
  useDocumentTitle()
  // Ohne Rezepte bietet der Leerzustand das Anlegen selbst an, und ohne Speicher ginge es schief.
  // Während des Ladens bleibt der Knopf stehen, damit er nicht erst nachrückt.
  const showAdd =
    recipes.status === 'loading' || (recipes.status === 'ready' && recipes.data.length > 0)

  return (
    <>
      <div className={styles.head}>
        <h1 className={pageHeading.heading}>Rezepte</h1>
        {showAdd && (
          <Link to="/neu" className={cx(button.button, button.primary, styles.add)}>
            <Plus size={20} aria-hidden="true" />
            <span className={styles.addLabel}>Neues Rezept</span>
          </Link>
        )}
      </div>
      <DraftHint />
      {recipes.status === 'error' && (
        <StatusMessage>
          <p>
            Die Rezepte konnten nicht geladen werden. Blockiert der Browser den Speicher, etwa im
            privaten Modus?
          </p>
          <button type="button" className={button.button} onClick={() => window.location.reload()}>
            Erneut versuchen
          </button>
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

/** Das angefangene, noch nicht gespeicherte neue Rezept. */
const newRecipeDraft = () => restoreDraft(undefined, createDraft())?.draft

/**
 * Ein neues Rezept, das ohne Speichern oder Verwerfen verschwunden ist. Nach einem Abbruch
 * startet die App hier, nicht im Editor.
 */
function DraftHint() {
  const [draft] = useState(newRecipeDraft)
  if (!draft) return null

  return (
    <Link to="/neu" className={styles.draft}>
      <PenLine size={20} aria-hidden="true" />
      <span className={styles.draftText}>
        <span className={styles.draftAction}>Entwurf weiterschreiben</span>
        <span className={styles.draftTitle}>{draft.title.trim() || 'Noch ohne Titel'}</span>
      </span>
      <ChevronRight size={20} aria-hidden="true" />
    </Link>
  )
}

function Collection({ recipes }: { recipes: Recipe[] }) {
  // Die Sortierung gilt auch nach dem Neuladen, die Filter bewusst nicht.
  const [view, setView] = useState(() => ({
    ...rememberedView,
    sort: loadSortOrder() ?? rememberedView.sort,
  }))
  useRememberedScroll(recipes.length)
  useEffect(() => {
    rememberedView = view
  }, [view])

  const change = (changes: Partial<View>) => setView((current) => ({ ...current, ...changes }))

  const searchField = useRef<HTMLInputElement>(null)
  const count = useRef<HTMLParagraphElement>(null)
  // Der gedrückte Knopf verschwindet gleich; der Fokus soll nicht mit ihm verloren gehen. Er geht
  // auf die Trefferzeile, weil im Suchfeld am Handy die Tastatur aufginge.
  function reset(changes: Partial<View>) {
    count.current?.focus()
    change(changes)
  }
  // Außer bei „Suche leeren“: Dann will man gleich neu tippen.
  function clearSearch() {
    searchField.current?.focus()
    change({ query: '' })
  }

  // Gewählte Filter bleiben sichtbar, auch wenn kein Rezept sie mehr trägt.
  const categories = CATEGORIES.filter(
    (category) =>
      category === view.category || recipes.some((recipe) => recipe.category === category),
  )
  const results = sortRecipes(filterRecipes(recipes, view), view.sort)
  const hasFilters = Boolean(
    view.category || view.tags.length > 0 || view.favoritesOnly || view.quickOnly,
  )
  const filtered = hasFilters || Boolean(view.query)

  return (
    <>
      <search className={styles.controls}>
        <div className={styles.searchRow}>
          <input
            ref={searchField}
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
          {/* Auf dem Handy nur ein Symbol; die Auswahl liegt unsichtbar darüber. */}
          <div className={styles.sort} data-changed={view.sort !== 'added' || undefined}>
            <Select
              wrapperClassName={styles.sortField}
              aria-label="Sortierung"
              value={view.sort}
              onChange={(event) => {
                const sort = event.target.value as SortOrder
                saveSortOrder(sort)
                change({ sort })
              }}
            >
              {SORT_ORDERS.map((order) => (
                <option key={order} value={order}>
                  {SORT_LABELS[order]}
                </option>
              ))}
            </Select>
            <ArrowUpDown className={styles.sortIcon} size={20} aria-hidden="true" />
          </div>
        </div>

        <FilterBar
          filters={view}
          categories={categories}
          showQuick={view.quickOnly || recipes.some(isQuick)}
          tags={countTags(results, view.tags)}
          showTags={view.tags.length > 0 || recipes.some((recipe) => recipe.tags.length > 0)}
          onChange={change}
        />
      </search>

      <div className={styles.countRow}>
        {/* Die Zeile steht immer da, damit beim Filtern nichts nach unten rutscht. */}
        <p ref={count} role="status" tabIndex={-1}>
          {filtered
            ? `${results.length} von ${recipes.length} Rezepten`
            : `${recipes.length} ${recipes.length === 1 ? 'Rezept' : 'Rezepte'}`}
        </p>
        {/* Gewählte Chips können auf dem Handy aus dem Bild gewischt sein. */}
        {filtered && results.length > 0 && (
          <button
            type="button"
            className={button.button}
            aria-label="Filter zurücksetzen"
            onClick={() => reset(NO_FILTER)}
          >
            Zurücksetzen
          </button>
        )}
      </div>

      {results.length > 0 ? (
        <ul className={styles.grid}>
          {results.map((recipe) => (
            <li key={recipe.id}>
              <RecipeCard recipe={recipe} showCooked={view.sort === 'cooked'} />
            </li>
          ))}
        </ul>
      ) : (
        <NoResults
          recipes={recipes}
          query={view.query}
          hasFilters={hasFilters}
          onReset={reset}
          onClearSearch={clearSearch}
        />
      )}
    </>
  )
}

interface NoResultsProps {
  recipes: Recipe[]
  query: string
  /** Ob neben dem Suchwort auch Chips oder Tags gewählt sind. */
  hasFilters: boolean
  onReset: (changes: Partial<View>) => void
  onClearSearch: () => void
}

function NoResults({ recipes, query, hasFilters, onReset, onClearSearch }: NoResultsProps) {
  const term = query.trim()
  // Liegt es nur an den Filtern, wäre „anlegen“ ein Weg zum doppelten Rezept.
  const withoutFilters = term ? filterRecipes(recipes, { query }).length : 0
  const resetButton = (
    <button
      type="button"
      className={button.button}
      onClick={hasFilters ? () => onReset(NO_FILTER) : onClearSearch}
    >
      {hasFilters ? 'Filter zurücksetzen' : 'Suche leeren'}
    </button>
  )

  return (
    // Knapp, damit „anlegen“ auch über der Handytastatur noch zu sehen ist.
    <StatusMessage compact>
      <p>{term ? `Keine Treffer für „${term}“.` : 'Keine Treffer.'}</p>
      {withoutFilters > 0 ? (
        <>
          <p>
            Ohne die Filter{' '}
            {withoutFilters === 1 ? 'passt 1 Rezept' : `passen ${withoutFilters} Rezepte`}.
          </p>
          <button
            type="button"
            className={button.button}
            onClick={() => onReset({ ...NO_FILTER, query })}
          >
            Ohne Filter suchen
          </button>
        </>
      ) : term ? (
        <div className={styles.emptyActions}>
          <CreateLink title={term} />
          {resetButton}
        </div>
      ) : (
        resetButton
      )}
    </StatusMessage>
  )
}

/**
 * Legt ein Rezept mit dem gesuchten Titel an. Der Editor stellt einen angefangenen Entwurf wieder
 * her und überginge den Titel, deshalb wird vorher gefragt.
 */
function CreateLink({ title }: { title: string }) {
  const navigate = useNavigate()
  /** Titel des Entwurfs, der weichen müsste; er kann leer sein. */
  const [replaced, setReplaced] = useState<string>()
  const state = { title }

  function askFirst(event: MouseEvent) {
    const draft = newRecipeDraft()
    // Derselbe Titel: Dann ist der Entwurf genau das, was angelegt werden soll.
    if (!draft || draft.title.trim().toLowerCase() === title.toLowerCase()) return
    event.preventDefault()
    setReplaced(draft.title.trim())
  }

  return (
    <>
      <Link
        to="/neu"
        state={state}
        className={cx(button.button, button.primary)}
        onClick={askFirst}
      >
        „{title}“ anlegen
      </Link>
      {replaced !== undefined && (
        <ConfirmDialog
          title="Entwurf verwerfen?"
          message={`${replaced ? `Der Entwurf „${replaced}“` : 'Ein Entwurf ohne Titel'} ist noch nicht gespeichert und würde gelöscht.\nBehalten: Er steht oben unter „Entwurf weiterschreiben“.`}
          confirmLabel="Verwerfen"
          cancelLabel="Behalten"
          onConfirm={() => {
            removeDraft(undefined)
            void navigate('/neu', { state })
          }}
          onCancel={() => setReplaced(undefined)}
        />
      )}
    </>
  )
}
