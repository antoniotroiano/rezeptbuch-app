import {
  Check,
  ChefHat,
  CookingPot,
  ExternalLink,
  Heart,
  Minus,
  Pencil,
  Plus,
  RotateCcw,
  Star,
  Trash2,
  Undo2,
} from 'lucide-react'
import { useRef, useState, type MouseEvent } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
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
import { useWakeLock } from '../cooking/useWakeLock'
import { formatDate, formatMinutes } from './format'
import { IngredientList } from './IngredientList'
import { RecipeBar } from './RecipeBar'
import { RecipeMissing } from './RecipeMissing'
import { SOURCE_LABELS } from './labels'
import styles from './RecipePage.module.css'
import { recallServings, rememberServings } from './servingsMemory'
import { useStoredImage } from './useStoredImage'

export function RecipePage() {
  const { id = '' } = useParams()
  return <RecipeLoader key={id} id={id} />
}

function RecipeLoader({ id }: { id: string }) {
  const recipe = useRecipe(id)

  if (recipe.status === 'loading') return null
  if (recipe.status === 'error' || !recipe.data) {
    return <RecipeMissing failed={recipe.status === 'error'} />
  }
  return <RecipeDetail initial={recipe.data} />
}

function RecipeDetail({ initial }: { initial: Recipe }) {
  const repository = useRepository()
  const navigate = useNavigate()
  const location = useLocation()
  const [recipe, setRecipe] = useState(initial)
  // Die Portionen stehen in der URL (auch für den Kochmodus) und sind zusätzlich gemerkt.
  const [params, setParams] = useSearchParams()
  const [confirmDelete, setConfirmDelete] = useState(false)
  // Die Meldung erscheint dort, wo die Aktion ausgelöst wurde.
  const [error, setError] = useState<{ at: 'top' | 'bottom'; message: string }>()
  // Angezeigt wird der gespeicherte Stand samt der Änderungen, die noch unterwegs sind.
  const latest = useRef(initial)
  const saved = useRef(initial)
  const pending = useRef<Partial<Recipe>[]>([])
  // Gespeichert wird nacheinander, damit ein Fehlschlag keine spätere Änderung verfälscht.
  const writes = useRef<Promise<unknown>>(Promise.resolve())
  // Der Stand vor „Heute gekocht“, solange die Seite offen ist.
  const [undo, setUndo] = useState<Pick<Recipe, 'lastCookedAt'>>()
  const cookedButton = useRef<HTMLButtonElement>(null)
  const moreButton = useRef<HTMLButtonElement>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const ingredientsRef = useRef<HTMLElement>(null)
  const stepsRef = useRef<HTMLElement>(null)
  const photo = useStoredImage(recipe.imageId)
  useDocumentTitle(recipe.title)

  // Schnell erfasst (nur Titel und vielleicht ein Link): dann gibt es nichts zu kochen.
  const cookable = recipe.ingredients.length > 0 || recipe.steps.length > 0
  // Gekocht wird meist in dieser Ansicht: der Bildschirm soll dabei an bleiben.
  useWakeLock(cookable)

  const servings = parseServings(
    params.get(SERVINGS_PARAM) ?? recallServings(recipe.id),
    recipe.servings,
  )
  // `state` mitnehmen, sonst vergisst der ersetzte Eintrag, woher man kam.
  const keepEntry = { replace: true, state: location.state as unknown }
  function setServings(value: number) {
    const next = clampServings(value)
    rememberServings(recipe.id, next)
    setParams({ [SERVINGS_PARAM]: String(next) }, keepEntry)
  }

  function resetServings() {
    rememberServings(recipe.id)
    setParams({}, keepEntry)
    // Der Knopf verschwindet; der Fokus bleibt bei den Portionen.
    moreButton.current?.focus()
  }

  function showCurrent() {
    latest.current = pending.current.reduce<Recipe>(
      (result, changes) => ({ ...result, ...changes }),
      saved.current,
    )
    setRecipe(latest.current)
  }

  /** Liefert, ob die Änderung gespeichert wurde. */
  function update(changes: Partial<Recipe>, at: 'top' | 'bottom') {
    pending.current.push(changes)
    showCurrent()
    setError(undefined)

    const write = writes.current.then(async () => {
      try {
        saved.current = await repository.save({ ...saved.current, ...changes })
        return true
      } catch (cause) {
        console.error(cause)
        setError({
          at,
          message: 'Die Änderung wurde nicht gespeichert. Bitte noch einmal versuchen.',
        })
        return false
      } finally {
        // Geschrieben wird der Reihe nach, also ist es immer die älteste Änderung.
        pending.current.shift()
        showCurrent()
      }
    })
    writes.current = write
    return write
  }

  async function markCooked() {
    // Ein zweiter Tipp würde den gemerkten Stand mit dem von heute überschreiben.
    if (undo) return
    setUndo({ lastCookedAt: latest.current.lastCookedAt })
    if (!(await update({ lastCookedAt: new Date().toISOString() }, 'bottom'))) setUndo(undefined)
  }

  async function undoCooked() {
    if (!undo) return
    setUndo(undefined)
    // Der Knopf „Rückgängig“ verschwindet; der Fokus soll nicht mit ihm verloren gehen.
    cookedButton.current?.focus()
    if (!(await update(undo, 'bottom'))) setUndo(undo)
  }

  // Von der Liste gekommen: im Verlauf zurück, damit dort kein doppelter Eintrag entsteht.
  function backToLibrary(event: MouseEvent) {
    const { fromLibrary } = (location.state ?? {}) as { fromLibrary?: boolean }
    // Mit Zusatztaste öffnet der Link wie gewohnt in einem neuen Tab.
    if (!fromLibrary || event.metaKey || event.ctrlKey || event.shiftKey) return
    event.preventDefault()
    void navigate(-1)
  }

  async function remove() {
    setConfirmDelete(false)
    try {
      // Ein noch ausstehendes Speichern legte das Rezept sonst wieder an.
      await writes.current
      await repository.delete(recipe.id)
      await navigate('/', { replace: true })
    } catch (cause) {
      console.error(cause)
      setError({
        at: 'bottom',
        message: 'Das Rezept wurde nicht gelöscht. Bitte noch einmal versuchen.',
      })
    }
  }

  // Oben nur die Dauer zum Entscheiden; die Aufteilung steht unten.
  const { prepMinutes, cookMinutes } = recipe
  const times = [
    prepMinutes !== undefined && `Vorbereitung ${formatMinutes(prepMinutes)}`,
    cookMinutes !== undefined && `Kochen ${formatMinutes(cookMinutes)}`,
  ].filter((time): time is string => Boolean(time))
  const total =
    prepMinutes && cookMinutes ? `Gesamt ${formatMinutes(prepMinutes + cookMinutes)}` : undefined
  const facts = [recipe.category, ...(total ? [total] : times)].filter((fact): fact is string =>
    Boolean(fact),
  )
  const ingredients = scaleIngredients(recipe.ingredients, recipe.servings, servings)
  const { source } = recipe
  const sourceLink = (className?: string) =>
    source?.url && (
      <a href={source.url} target="_blank" rel="noopener noreferrer" className={className}>
        <ExternalLink size={18} aria-hidden="true" />
        Quelle öffnen
      </a>
    )
  const notes = recipe.notes && (
    <>
      <h2 className={styles.sectionTitle}>Notizen</h2>
      <p className={styles.notes}>{recipe.notes}</p>
    </>
  )
  const errorAt = (at: 'top' | 'bottom') =>
    error?.at === at && (
      <p className={form.error} role="alert">
        {error.message}
      </p>
    )

  return (
    <article>
      <RecipeBar
        title={recipe.title}
        titleRef={titleRef}
        sections={cookable ? { ingredients: ingredientsRef, steps: stepsRef } : undefined}
        onBack={backToLibrary}
      />
      <header className={styles.header}>
        {/* `null`: Das Foto fehlt. Dann lieber kein Platzhalter als ein leerer Kasten. */}
        {recipe.imageId &&
          photo !== null &&
          (photo ? (
            <BlobImage blob={photo} alt="" className={styles.photo} />
          ) : (
            <div className={styles.photo} />
          ))}
        <div className={styles.intro}>
          <h1 ref={titleRef} className={styles.title}>
            {recipe.title}
          </h1>
          <div className={styles.meta}>
            <ul className={styles.facts}>
              {facts.map((fact) => (
                <li key={fact}>{fact}</li>
              ))}
            </ul>
            <button
              type="button"
              className={cx(button.button, styles.favorite)}
              aria-label="Favorit"
              title="Favorit"
              aria-pressed={recipe.favorite}
              onClick={() => void update({ favorite: !latest.current.favorite }, 'top')}
            >
              <Heart
                size={20}
                fill={recipe.favorite ? 'currentColor' : 'none'}
                aria-hidden="true"
              />
            </button>
          </div>
          {errorAt('top')}
        </div>
      </header>

      {cookable ? (
        <div className={styles.columns}>
          <section
            ref={ingredientsRef}
            tabIndex={-1}
            aria-labelledby="ingredients-heading"
            className={styles.ingredients}
          >
            <div className={styles.sectionHead}>
              <h2 id="ingredients-heading" className={styles.sectionTitle}>
                Zutaten
              </h2>
              {/* Umgerechnete Mengen sind sonst nicht vom Original zu unterscheiden. */}
              {ingredients.length > 0 && servings !== recipe.servings && (
                <button
                  type="button"
                  className={button.button}
                  aria-label={`Original: ${recipe.servings} wiederherstellen`}
                  onClick={resetServings}
                >
                  <RotateCcw size={18} aria-hidden="true" />
                  Original: {recipe.servings}
                </button>
              )}
            </div>
            {ingredients.length > 0 && (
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
                  ref={moreButton}
                  type="button"
                  className={button.button}
                  aria-label="Eine Portion mehr"
                  onClick={() => setServings(servings + 1)}
                >
                  <Plus size={18} aria-hidden="true" />
                </button>
              </div>
            )}
            {ingredients.length > 0 ? (
              <IngredientList groups={ingredients} />
            ) : (
              <p className={styles.empty}>Noch keine Zutaten eingetragen.</p>
            )}
          </section>

          <section ref={stepsRef} tabIndex={-1} aria-labelledby="steps-heading">
            {/* Vor den Schritten: Notizen vom letzten Mal braucht man vor dem Kochen. */}
            {notes && <section className={styles.notesSection}>{notes}</section>}
            <div>
              <div className={styles.sectionHead}>
                <h2 id="steps-heading" className={styles.sectionTitle}>
                  Zubereitung
                </h2>
                <Link
                  to={{
                    pathname: 'kochen',
                    search: servings === recipe.servings ? '' : `${SERVINGS_PARAM}=${servings}`,
                  }}
                  relative="path"
                  className={button.button}
                >
                  <CookingPot size={18} aria-hidden="true" />
                  Kochmodus
                </Link>
              </div>
              {recipe.steps.length > 0 ? (
                <ol className={styles.steps}>
                  {recipe.steps.map((step, index) => (
                    <li key={index}>{step}</li>
                  ))}
                </ol>
              ) : (
                <p className={styles.empty}>Noch keine Schritte eingetragen.</p>
              )}
            </div>
          </section>
        </div>
      ) : (
        <div className={styles.blank}>
          <p className={styles.empty}>Noch keine Zutaten und Schritte eingetragen.</p>
          <div className={styles.blankActions}>
            {sourceLink(cx(button.button, button.primary))}
            <Link
              to="bearbeiten"
              relative="path"
              className={cx(button.button, !source?.url && button.primary)}
            >
              <Pencil size={18} aria-hidden="true" />
              Zutaten ergänzen
            </Link>
          </div>
          {notes}
        </div>
      )}

      <footer className={styles.footer}>
        <div className={styles.cooked}>
          <button
            ref={cookedButton}
            type="button"
            className={cx(button.button, styles.cookedButton)}
            aria-disabled={undo !== undefined}
            onClick={() => void markCooked()}
          >
            {undo ? (
              <Check size={18} aria-hidden="true" />
            ) : (
              <ChefHat size={18} aria-hidden="true" />
            )}
            Heute gekocht
          </button>
          {undo && (
            <button type="button" className={button.button} onClick={() => void undoCooked()}>
              <Undo2 size={18} aria-hidden="true" />
              Rückgängig
            </button>
          )}
          <p className={styles.muted} role="status">
            {recipe.lastCookedAt && `Zuletzt gekocht am ${formatDate(recipe.lastCookedAt)}`}
          </p>
        </div>

        {recipe.description && <p className={styles.description}>{recipe.description}</p>}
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
        {total && <p className={styles.details}>{times.join(' · ')}</p>}
        {source && (
          <p className={styles.details}>
            Quelle: {SOURCE_LABELS[source.type]}
            {source.note && `, ${source.note}`}
          </p>
        )}

        <div className={styles.manage}>
          {cookable && (
            <>
              <Link to="bearbeiten" relative="path" className={button.button}>
                <Pencil size={18} aria-hidden="true" />
                Bearbeiten
              </Link>
              {sourceLink(button.button)}
            </>
          )}
          <div className={styles.delete}>
            <button
              type="button"
              className={cx(button.button, button.danger)}
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 size={18} aria-hidden="true" />
              Löschen
            </button>
          </div>
        </div>
        {errorAt('bottom')}
      </footer>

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
