import { FileUp } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { useRepository } from '../../app/repository'
import { setUnsavedWork } from '../../app/unsavedWork'
import { useDocumentTitle } from '../../app/useDocumentTitle'
import { useRecipes } from '../../app/useRecipes'
import type { Recipe } from '../../domain/recipe'
import { collectTags } from '../../domain/tags'
import { findDuplicate } from '../../import/findDuplicate'
import { parseImport, toRecipe } from '../../import/parseImport'
import type { RecipeRepository } from '../../storage/RecipeRepository'
import button from '../../ui/button.module.css'
import { cx } from '../../ui/cx'
import { Field } from '../../ui/Field'
import form from '../../ui/form.module.css'
import { EditorForm } from '../editor/EditorForm'
import styles from './ImportPage.module.css'
import { PreviewCard, type DuplicateHint } from './PreviewCard'
import { PromptSection } from './PromptSection'

interface Entry {
  recipe: Recipe
  photo?: Blob
}

interface ImportState {
  text: string
  entries: Entry[]
  errors: string[]
}

const EMPTY: ImportState = { text: '', entries: [], errors: [] }

// Die Vorschau überlebt den Ausflug zu einem Rezept und zurück, nicht das Neuladen.
const remembered = new WeakMap<RecipeRepository, ImportState>()

export function ImportPage() {
  const repository = useRepository()
  const navigate = useNavigate()
  const location = useLocation()
  const recipes = useRecipes()
  const existing = recipes.status === 'ready' ? recipes.data : []

  const [state, setState] = useState(() => remembered.get(repository) ?? EMPTY)
  // An den Verlaufseintrag gebunden: Ein Klick auf „Import“ führt aus dem Editor zurück.
  const [editing, setEditing] = useState<{ id: string; locationKey: string }>()
  const [saving, setSaving] = useState(false)
  const [saveFailed, setSaveFailed] = useState(false)
  const savingRef = useRef(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const { text, entries, errors } = state

  useEffect(() => {
    remembered.set(repository, state)
    // Die App soll sich nicht neu laden, solange hier etwas Angefangenes liegt.
    setUnsavedWork('import', state.text.trim() !== '' || state.entries.length > 0)
  }, [repository, state])

  const change = (changes: Partial<ImportState>) =>
    setState((current) => ({ ...current, ...changes }))

  function preview(input: string) {
    setSaveFailed(false)
    const result = parseImport(input)
    if (!result.ok) {
      change({ text: input, errors: result.errors, entries: [] })
      return
    }
    const now = new Date().toISOString()
    change({
      text: input,
      errors: [],
      entries: result.recipes.map((imported) => ({
        recipe: toRecipe(imported, crypto.randomUUID(), now),
      })),
    })
  }

  async function readFile(file: File) {
    try {
      preview(await file.text())
    } catch (error) {
      console.error(error)
      change({ errors: ['Die Datei lässt sich nicht lesen.'], entries: [] })
    }
  }

  async function saveAll() {
    if (savingRef.current || entries.length === 0) return
    savingRef.current = true
    setSaving(true)
    setSaveFailed(false)

    const now = new Date().toISOString()
    const saved = new Set<string>()
    try {
      for (const { recipe, photo } of entries) {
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
      setSaveFailed(true)
      setSaving(false)
      savingRef.current = false
      return
    }

    remembered.delete(repository)
    setUnsavedWork('import', false)
    const [first] = entries
    await navigate(
      entries.length === 1 && first ? `/rezept/${encodeURIComponent(first.recipe.id)}` : '/',
    )
  }

  const edited =
    editing?.locationKey === location.key
      ? entries.find((entry) => entry.recipe.id === editing.id)
      : undefined
  useDocumentTitle(edited ? 'Import nachbearbeiten' : 'Import')

  if (edited) {
    return (
      <EditorForm
        key={edited.recipe.id}
        existing={edited.recipe}
        knownTags={collectTags([...existing, ...entries.map((entry) => entry.recipe)])}
        review={{
          photo: edited.photo,
          onApply: (recipe, photo) => {
            change({
              entries: entries.map((entry) => (entry === edited ? { recipe, photo } : entry)),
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
      entries.slice(0, index).map((entry) => entry.recipe),
    )
    return earlier && { ...earlier, stored: false }
  }

  return (
    <div className={styles.page}>
      <h1 className={styles.heading}>Import</h1>
      <PromptSection />

      <section className={styles.section} aria-labelledby="json-heading">
        <h2 id="json-heading" className={styles.sectionTitle}>
          2. Antwort einfügen
        </h2>
        <Field label="JSON" hint="Die ganze Antwort darf hinein, auch mit Text drumherum.">
          {(control) => (
            <textarea
              {...control}
              className={cx(control.className, styles.json)}
              rows={8}
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              value={text}
              onChange={(event) => change({ text: event.target.value, errors: [] })}
            />
          )}
        </Field>
        <input
          ref={fileInput}
          type="file"
          accept=".json,.txt,application/json,text/plain"
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0]
            event.target.value = ''
            if (file) void readFile(file)
          }}
        />
        <div className={styles.actions}>
          <button
            type="button"
            className={cx(button.button, entries.length === 0 && button.primary)}
            disabled={!text.trim() || saving}
            onClick={() => preview(text)}
          >
            Vorschau anzeigen
          </button>
          <button
            type="button"
            className={button.button}
            disabled={saving}
            onClick={() => fileInput.current?.click()}
          >
            <FileUp size={18} aria-hidden="true" />
            Datei wählen
          </button>
        </div>
        {errors.length > 0 && (
          <div className={styles.errors} role="alert">
            <p>Das konnte nicht importiert werden:</p>
            <ul>
              {errors.map((error, index) => (
                <li key={index}>{error}</li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {entries.length > 0 && (
        <section className={styles.section} aria-labelledby="preview-heading">
          <h2 id="preview-heading" className={styles.sectionTitle}>
            3. Prüfen und speichern
          </h2>
          {entries.map(({ recipe, photo }, index) => (
            <PreviewCard
              key={recipe.id}
              recipe={recipe}
              photo={photo}
              duplicate={duplicateOf(recipe, index)}
              open={entries.length === 1}
              disabled={saving}
              onEdit={() => setEditing({ id: recipe.id, locationKey: location.key })}
              onRemove={() =>
                change({ entries: entries.filter((entry) => entry.recipe.id !== recipe.id) })
              }
            />
          ))}
          {saveFailed && (
            <p className={form.error} role="alert">
              Speichern fehlgeschlagen. Vielleicht ist der Speicher des Browsers voll.
            </p>
          )}
          <div className={styles.actions}>
            <button
              type="button"
              className={cx(button.button, button.primary)}
              disabled={saving}
              onClick={() => void saveAll()}
            >
              {entries.length === 1 ? 'Rezept speichern' : `${entries.length} Rezepte speichern`}
            </button>
          </div>
        </section>
      )}
    </div>
  )
}
