import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { useDocumentTitle } from '../../app/useDocumentTitle'
import { useRecipe } from '../../app/useRecipes'
import { parseServings, SERVINGS_PARAM, swipeStep } from '../../domain/cooking'
import type { Recipe } from '../../domain/recipe'
import { scaleIngredients } from '../../domain/scaling'
import button from '../../ui/button.module.css'
import chip from '../../ui/chip.module.css'
import { cx } from '../../ui/cx'
import { StatusMessage } from '../../ui/StatusMessage'
import { CookingIngredients } from './CookingIngredients'
import styles from './CookingPage.module.css'
import { useWakeLock } from './useWakeLock'

export function CookingPage() {
  const { id = '' } = useParams()
  return <CookingLoader key={id} id={id} />
}

function CookingLoader({ id }: { id: string }) {
  const recipe = useRecipe(id)

  if (recipe.status === 'loading') return null
  if (recipe.status === 'error' || !recipe.data) {
    return (
      <main className={styles.missing}>
        <StatusMessage>
          <p>
            {recipe.status === 'error'
              ? 'Das Rezept konnte nicht geladen werden.'
              : 'Dieses Rezept gibt es nicht.'}
          </p>
          <Link to="/">Zur Übersicht</Link>
        </StatusMessage>
      </main>
    )
  }
  return <CookingView recipe={recipe.data} />
}

type Panel = 'steps' | 'ingredients'

function CookingView({ recipe }: { recipe: Recipe }) {
  const navigate = useNavigate()
  const location = useLocation()
  const [params] = useSearchParams()
  const servings = parseServings(params.get(SERVINGS_PARAM), recipe.servings)
  const ingredients = scaleIngredients(recipe.ingredients, recipe.servings, servings)
  const hasIngredients = ingredients.some((group) => group.items.length > 0)
  const count = recipe.steps.length

  const [index, setIndex] = useState(0)
  // Nur auf schmalen Bildschirmen sichtbar; breite zeigen beides nebeneinander.
  const [panel, setPanel] = useState<Panel>(count || !hasIngredients ? 'steps' : 'ingredients')
  const [checked, setChecked] = useState<ReadonlySet<string>>(new Set())
  const swipeStart = useRef<{ x: number; y: number }>(undefined)
  const stepScroll = useRef<HTMLDivElement>(null)

  useWakeLock()
  useDocumentTitle(recipe.title)

  // Jeder Schritt beginnt wieder oben.
  useEffect(() => {
    if (stepScroll.current) stepScroll.current.scrollTop = 0
  }, [index])

  const move = useCallback(
    (delta: number) => {
      if (!count || !delta) return
      setIndex((current) => Math.min(count - 1, Math.max(0, current + delta)))
      setPanel('steps')
    },
    [count],
  )

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      // Alt/Cmd + Pfeil bleibt die Vor-/Zurück-Navigation des Browsers.
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
      const delta = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
      if (!delta) return
      event.preventDefault()
      move(delta)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [move])

  function close() {
    // Aus der App gekommen: zurück, damit kein doppelter Eintrag im Verlauf entsteht.
    if (location.key !== 'default') void navigate(-1)
    else {
      const to = `/rezept/${encodeURIComponent(recipe.id)}${location.search}`
      void navigate(to, { replace: true })
    }
  }

  function toggle(key: string) {
    setChecked((current) => {
      const next = new Set(current)
      if (!next.delete(key)) next.add(key)
      return next
    })
  }

  function startSwipe(event: PointerEvent) {
    // Mit der Maus wird Text markiert, nicht geblättert.
    if (event.pointerType === 'mouse') return
    // Ein zweiter Finger (Zoomen) bricht die Wischgeste ab.
    swipeStart.current = event.isPrimary ? { x: event.clientX, y: event.clientY } : undefined
  }

  function endSwipe(event: PointerEvent) {
    const start = swipeStart.current
    swipeStart.current = undefined
    if (start) move(swipeStep(event.clientX - start.x, event.clientY - start.y))
  }

  const last = index === count - 1

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <button
          type="button"
          className={cx(button.button, styles.close)}
          aria-label="Kochmodus beenden"
          onClick={close}
        >
          <X size={20} aria-hidden="true" />
        </button>
        <div className={styles.heading}>
          <h1 className={styles.title}>{recipe.title}</h1>
          <p className={styles.servings}>
            {servings} {servings === 1 ? 'Portion' : 'Portionen'}
          </p>
        </div>
      </header>

      <div className={styles.switch} role="group" aria-label="Ansicht">
        {(
          [
            ['steps', 'Zubereitung'],
            ['ingredients', 'Zutaten'],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            className={cx(chip.chip, styles.switchButton)}
            aria-pressed={panel === value}
            onClick={() => setPanel(value)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className={styles.body}>
        <section
          className={cx(
            styles.panel,
            styles.ingredients,
            panel !== 'ingredients' && styles.inactive,
          )}
          aria-labelledby="cooking-ingredients"
        >
          <h2 id="cooking-ingredients" className={styles.panelTitle}>
            Zutaten
          </h2>
          {hasIngredients ? (
            <CookingIngredients groups={ingredients} checked={checked} onToggle={toggle} />
          ) : (
            <p className={styles.empty}>Noch keine Zutaten eingetragen.</p>
          )}
        </section>

        <section
          className={cx(styles.steps, panel !== 'steps' && styles.inactive)}
          aria-label="Zubereitung"
          aria-live="polite"
          onPointerDown={startSwipe}
          onPointerUp={endSwipe}
          onPointerCancel={() => (swipeStart.current = undefined)}
        >
          {/* Fokussierbar, damit sich lange Schritte auch per Tastatur scrollen lassen. */}
          <div ref={stepScroll} className={cx(styles.panel, styles.stepScroll)} tabIndex={0}>
            {/* `key` blendet jeden neuen Schritt kurz ein. */}
            <div key={index} className={styles.stepContent}>
              {count ? (
                <>
                  <p className={styles.progress}>
                    Schritt {index + 1} von {count}
                  </p>
                  <p className={styles.step}>{recipe.steps[index]}</p>
                </>
              ) : (
                <p className={styles.empty}>Noch keine Schritte eingetragen.</p>
              )}
            </div>
          </div>
        </section>
      </div>

      {count > 0 && (
        <footer className={styles.footer}>
          <button
            type="button"
            className={cx(button.button, styles.footerButton)}
            aria-disabled={index === 0}
            onClick={() => index > 0 && move(-1)}
          >
            <ArrowLeft size={20} aria-hidden="true" />
            Zurück
          </button>
          <button
            type="button"
            className={cx(button.button, button.primary, styles.footerButton)}
            onClick={() => (last ? close() : move(1))}
          >
            {last ? 'Fertig' : 'Weiter'}
            {last ? (
              <Check size={20} aria-hidden="true" />
            ) : (
              <ArrowRight size={20} aria-hidden="true" />
            )}
          </button>
        </footer>
      )}
    </main>
  )
}
