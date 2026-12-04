import { Undo2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { useRepository } from '../../app/repository'
import { setUnsavedWork } from '../../app/unsavedWork'
import { useDocumentTitle } from '../../app/useDocumentTitle'
import { useRecipes } from '../../app/useRecipes'
import type { Recipe } from '../../domain/recipe'
import { tagsByUse } from '../../domain/tags'
import { correctionRequest } from '../../import/correctionRequest'
import { findDuplicate } from '../../import/findDuplicate'
import { parseImport, toRecipe } from '../../import/parseImport'
import {
  EMPTY_IMPORT,
  readImport,
  writeImport,
  type ImportEntry,
  type ImportState,
} from '../../storage/importStore'
import type { RecipeRepository } from '../../storage/RecipeRepository'
import button from '../../ui/button.module.css'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { cx } from '../../ui/cx'
import form from '../../ui/form.module.css'
import { EditorForm } from '../editor/EditorForm'
import { AnswerSection, ERRORS_ID } from './AnswerSection'
import { CopyButton } from './CopyButton'
import pageHeading from '../../ui/pageHeading.module.css'
import styles from './ImportPage.module.css'
import { PreviewCard, type DuplicateHint } from './PreviewCard'
import { PromptSection } from './PromptSection'

// Im Arbeitsspeicher bleiben auch die Fotos; ein Neuladen übersteht nur, was der importStore hält.
const remembered = new WeakMap<RecipeRepository, ImportState>()

const PREVIEW_ID = 'import-preview'
const cardId = (recipeId: string) => `import-card-${recipeId}`
const undoId = (recipeId: string) => `import-undo-${recipeId}`

const count = (n: number) => (n === 1 ? '1 Rezept' : `${n} Rezepte`)

export function ImportPage() {
  const repository = useRepository()
  const navigate = useNavigate()
  const location = useLocation()
  const recipes = useRecipes()
  const existing = recipes.status === 'ready' ? recipes.data : []

  const [initial] = useState(() => {
    const kept = remembered.get(repository)
    if (kept) return { state: kept, restored: false }
    const stored = readImport()
    return { state: stored ?? EMPTY_IMPORT, restored: stored !== undefined }
  })
  const [state, setState] = useState<ImportState>(initial.state)
  const [restored, setRestored] = useState(initial.restored)
  // An den Verlaufseintrag gebunden: Ein Klick auf „Import“ führt aus dem Editor zurück.
  const [editing, setEditing] = useState<{ id: string; locationKey: string }>()
  /** Neue Vorschau, die erst nach Rückfrage die bearbeitete ersetzt. */
  const [replacement, setReplacement] = useState<ImportState>()
  const [confirmReset, setConfirmReset] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string>()
  const savingRef = useRef(false)
  // Wohin nach dem nächsten Rendern gescrollt und fokussiert wird.
  const focusTarget = useRef<{ id: string; block: ScrollLogicalPosition }>(undefined)
  const { text, entries, errors, rejected } = state
  const kept = entries.filter((entry) => !entry.discarded)

  useEffect(() => {
    remembered.set(repository, state)
    const stored = writeImport(state)
    // Neu laden darf die App sich nur, wenn dabei nichts verloren geht.
    setUnsavedWork('import', !stored || state.entries.some((entry) => entry.photo !== undefined))
  }, [repository, state])

  const edited =
    editing?.locationKey === location.key
      ? entries.find((entry) => entry.recipe.id === editing.id)
      : undefined
  useDocumentTitle(edited ? 'Import nachbearbeiten' : 'Import')

  useEffect(() => {
    const target = focusTarget.current
    if (!target || edited) return
    const element = document.getElementById(target.id)
    if (!element) return
    focusTarget.current = undefined
    element.focus({ preventScroll: true })
    // jsdom kennt kein scrollIntoView.
    element.scrollIntoView?.({ block: target.block })
  })

  const change = (changes: Partial<ImportState>) =>
    setState((current) => ({ ...current, ...changes }))

  function changeEntry(id: string, changes: Partial<ImportEntry>) {
    setState((current) => ({
      ...current,
      changed: true,
      entries: current.entries.map((entry) =>
        entry.recipe.id === id ? { ...entry, ...changes } : entry,
      ),
    }))
  }

  function show(next: ImportState) {
    setState(next)
    setReplacement(undefined)
    setRestored(false)
    focusTarget.current = { id: PREVIEW_ID, block: 'start' }
  }

  function preview(input: string) {
    setSaveError(undefined)
    const result = parseImport(input)
    if (!result.ok) {
      // Eine bestehende Vorschau bleibt: Ein Fehlversuch darf nichts wegnehmen.
      change({ text: input, errors: result.errors })
      focusTarget.current = { id: ERRORS_ID, block: 'nearest' }
      return
    }
    const now = new Date().toISOString()
    const next: ImportState = {
      text: input,
      previewed: input,
      errors: [],
      rejected: result.rejected ?? [],
      changed: false,
      entries: result.recipes.map((imported, index) => ({
        recipe: toRecipe(imported, crypto.randomUUID(), now),
        discarded: false,
        servingsAssumed: result.withoutServings?.includes(index) ?? false,
        photoLost: false,
      })),
    }
    if (state.changed && entries.length > 0) {
      change({ text: input, errors: [] })
      setReplacement(next)
    } else show(next)
  }

  function reset() {
    setState(EMPTY_IMPORT)
    setRestored(false)
    setConfirmReset(false)
    setSaveError(undefined)
  }

  async function saveAll() {
    if (savingRef.current || kept.length === 0) return
    savingRef.current = true
    setSaving(true)
    setSaveError(undefined)

    const now = new Date().toISOString()
    const saved = new Set<string>()
    try {
      for (const { recipe, photo } of kept) {
        const imageId = photo ? await repository.saveImage(photo) : undefined
        await repository.save({ ...recipe, imageId, createdAt: now })
        saved.add(recipe.id)
      }
    } catch (error) {
      console.error(error)
      // Gespeichertes verschwindet aus der Vorschau, damit nichts doppelt entsteht.
      setState((current) => ({
        ...current,
        entries: current.entries.filter((entry) => !saved.has(entry.recipe.id)),
      }))
      setSaveError(
        `${saved.size} von ${count(kept.length)} gespeichert. Vielleicht ist der Speicher des Browsers voll.`,
      )
      setSaving(false)
      savingRef.current = false
      return
    }

    remembered.delete(repository)
    writeImport(EMPTY_IMPORT)
    setUnsavedWork('import', false)
    const [first] = kept
    await navigate(
      kept.length === 1 && first ? `/rezept/${encodeURIComponent(first.recipe.id)}` : '/',
    )
  }

  if (edited) {
    return (
      <EditorForm
        key={edited.recipe.id}
        existing={edited.recipe}
        knownTags={tagsByUse([...existing, ...entries.map((entry) => entry.recipe)])}
        review={{
          photo: edited.photo,
          onApply: (recipe, photo) => {
            changeEntry(recipe.id, {
              recipe,
              photo,
              photoLost: edited.photoLost && !photo,
              servingsAssumed: edited.servingsAssumed && recipe.servings === edited.recipe.servings,
            })
            setEditing(undefined)
          },
          onCancel: () => setEditing(undefined),
        }}
      />
    )
  }

  const duplicateOf = (recipe: Recipe, index: number): DuplicateHint | undefined => {
    const stored = findDuplicate(recipe, existing)
    if (stored) return { ...stored, stored: true }
    const earlier = findDuplicate(
      recipe,
      entries
        .slice(0, index)
        .filter((entry) => !entry.discarded)
        .map((entry) => entry.recipe),
    )
    return earlier && { ...earlier, stored: false }
  }

  return (
    <div className={styles.page}>
      <h1 className={pageHeading.heading}>Import</h1>
      {restored && (
        <p className={styles.notice} role="status">
          Dein angefangener Import ist wieder da.
        </p>
      )}
      <PromptSection />

      <AnswerSection
        text={text}
        errors={errors}
        hasPreview={entries.length > 0}
        outdated={text !== state.previewed}
        disabled={saving}
        onChange={(value) => change({ text: value, errors: [] })}
        onImport={preview}
        onReset={() => (entries.length > 0 ? setConfirmReset(true) : reset())}
      />

      {entries.length > 0 && (
        <section className={styles.section} aria-labelledby={PREVIEW_ID}>
          <h2
            id={PREVIEW_ID}
            className={styles.sectionTitle}
            tabIndex={-1}
            aria-describedby="import-count"
          >
            3. Prüfen und speichern
          </h2>
          <p id="import-count" className={styles.muted} role="status">
            {count(entries.length)} erkannt.
            {rejected.length > 0 && ' Nicht alles ließ sich lesen.'}
          </p>
          {rejected.length > 0 && (
            <div className={styles.problems}>
              <div className={styles.errors}>
                <p>Nicht übernommen:</p>
                <ul>
                  {rejected.map((problem, index) => (
                    <li key={index}>{problem}</li>
                  ))}
                </ul>
              </div>
              <CopyButton
                key={rejected.join('\n')}
                text={correctionRequest(rejected)}
                label="Fehler für die AI kopieren"
                failedMessage="Kopieren nicht möglich. Bitte die Meldung selbst an die AI weitergeben."
              />
            </div>
          )}

          {entries.map((entry, index) => {
            const { id, title } = entry.recipe
            if (entry.discarded) {
              return (
                <div key={id} className={styles.discarded}>
                  <p>„{title}“ verworfen.</p>
                  <button
                    id={undoId(id)}
                    type="button"
                    className={button.button}
                    disabled={saving}
                    onClick={() => {
                      changeEntry(id, { discarded: false })
                      focusTarget.current = { id: cardId(id), block: 'nearest' }
                    }}
                  >
                    <Undo2 size={18} aria-hidden="true" />
                    Rückgängig
                  </button>
                </div>
              )
            }
            return (
              <PreviewCard
                key={id}
                id={cardId(id)}
                recipe={entry.recipe}
                photo={entry.photo}
                photoLost={entry.photoLost && !entry.photo}
                servingsAssumed={entry.servingsAssumed}
                duplicate={duplicateOf(entry.recipe, index)}
                open={entries.length === 1}
                disabled={saving}
                onEdit={() => {
                  setEditing({ id, locationKey: location.key })
                  focusTarget.current = { id: cardId(id), block: 'start' }
                }}
                onRemove={() => {
                  changeEntry(id, { discarded: true })
                  focusTarget.current = { id: undoId(id), block: 'nearest' }
                }}
              />
            )
          })}

          <div className={styles.saveBar}>
            {saveError && (
              <p className={cx(form.error, styles.saveError)} role="alert">
                {saveError}
              </p>
            )}
            {kept.length > 0 ? (
              <button
                type="button"
                className={cx(button.button, button.primary)}
                disabled={saving}
                onClick={() => void saveAll()}
              >
                {saving
                  ? 'Speichert …'
                  : kept.length === 1
                    ? 'Rezept speichern'
                    : `${kept.length} Rezepte speichern`}
              </button>
            ) : (
              <p className={styles.muted}>Alles verworfen, es gibt nichts zu speichern.</p>
            )}
          </div>
        </section>
      )}

      {replacement && (
        <ConfirmDialog
          title="Vorschau ersetzen?"
          message="Deine Änderungen und verworfenen Rezepte gehen dabei verloren."
          confirmLabel="Ersetzen"
          cancelLabel="Behalten"
          onConfirm={() => show(replacement)}
          onCancel={() => setReplacement(undefined)}
        />
      )}
      {confirmReset && (
        <ConfirmDialog
          title="Import verwerfen?"
          message="Die eingefügte Antwort und die Vorschau werden gelöscht."
          confirmLabel="Verwerfen"
          cancelLabel="Behalten"
          onConfirm={reset}
          onCancel={() => setConfirmReset(false)}
        />
      )}
    </div>
  )
}
