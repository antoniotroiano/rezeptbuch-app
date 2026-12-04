import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useBlocker, useLocation, useNavigate } from 'react-router'
import { useRepository } from '../../app/repository'
import { useDocumentTitle } from '../../app/useDocumentTitle'
import { CATEGORIES, SOURCE_TYPES, type Recipe } from '../../domain/recipe'
import {
  buildRecipe,
  createDraft,
  type DraftErrors,
  type RecipeDraft,
} from '../../domain/recipeDraft'
import { detectSourceType, normalizeUrl } from '../../domain/source'
import button from '../../ui/button.module.css'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { cx } from '../../ui/cx'
import { Field } from '../../ui/Field'
import form from '../../ui/form.module.css'
import { Select } from '../../ui/Select'
import { SOURCE_LABELS } from '../recipe/labels'
import { useStoredImage } from '../recipe/useStoredImage'
import styles from './EditorForm.module.css'
import { IngredientPreview } from './IngredientPreview'
import { PhotoField } from './PhotoField'
import { TagInput } from './TagInput'

/** Nachbearbeiten ohne zu speichern, etwa in der Import-Vorschau. */
interface Review {
  photo?: Blob
  onApply: (recipe: Recipe, photo: Blob | undefined) => void
  onCancel: () => void
}

interface EditorFormProps {
  existing?: Recipe
  /** Vorbelegung für ein neues Rezept, etwa aus einer Suche ohne Treffer. */
  initialTitle?: string
  knownTags: string[]
  review?: Review
}

export function EditorForm({ existing, initialTitle, knownTags, review }: EditorFormProps) {
  const repository = useRepository()
  const navigate = useNavigate()
  const location = useLocation()
  // Beim Nachbearbeiten eines Imports benennt die Import-Seite den Tab.
  useDocumentTitle(review ? null : existing ? 'Rezept bearbeiten' : 'Neues Rezept')

  const [initial] = useState(() => {
    const draft = createDraft(existing)
    return initialTitle ? { ...draft, title: initialTitle } : draft
  })
  const [draft, setDraft] = useState(initial)
  const [initialPhoto] = useState(review?.photo)
  // undefined: Foto unverändert, null: entfernt, sonst: neues Foto.
  const [newPhoto, setNewPhoto] = useState<Blob | null | undefined>(initialPhoto)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const [photoBusy, setPhotoBusy] = useState(false)
  const [errors, setErrors] = useState<DraftErrors>({})
  const [saveFailed, setSaveFailed] = useState(false)
  const [saving, setSaving] = useState(false)

  const storedPhoto = useStoredImage(existing?.imageId)
  const photo = newPhoto === undefined ? storedPhoto : (newPhoto ?? undefined)
  const hasPhoto = newPhoto === undefined ? existing?.imageId !== undefined : newPhoto !== null

  const formElement = useRef<HTMLFormElement>(null)
  // Refs, weil Tastenkürzel und Navigation sofort den neuen Stand brauchen.
  const savingRef = useRef(false)
  const saved = useRef(false)

  const dirty = newPhoto !== initialPhoto || JSON.stringify(draft) !== JSON.stringify(initial)
  const blocker = useBlocker(() => dirty && !saved.current)
  const blocked = blocker.state === 'blocked'

  const leave = (fallback: string) => {
    // `default` ist der erste Eintrag: Dann gibt es kein sinnvolles Zurück.
    if (location.key === 'default') void navigate(fallback, { replace: true })
    else void navigate(-1)
  }

  function set<Key extends keyof RecipeDraft>(key: Key, value: RecipeDraft[Key]) {
    setDraft((current) => ({ ...current, [key]: value }))
  }

  async function save() {
    // Ein Foto in Arbeit ginge sonst verloren, ein zweiter Klick legte doppelt an.
    if (savingRef.current || photoBusy || blocked || confirmDiscard) return

    const id = existing?.id ?? crypto.randomUUID()
    const result = buildRecipe(draft, { existing, id, now: new Date().toISOString() })
    setErrors(result.ok ? {} : result.errors)
    if (!result.ok) {
      requestAnimationFrame(() =>
        formElement.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
      )
      return
    }

    if (review) {
      review.onApply(result.recipe, newPhoto ?? undefined)
      return
    }

    savingRef.current = true
    setSaving(true)
    setSaveFailed(false)
    try {
      let { imageId } = result.recipe
      if (newPhoto) imageId = await repository.saveImage(newPhoto)
      else if (newPhoto === null) imageId = undefined
      await repository.save({ ...result.recipe, imageId })
      saved.current = true
      if (existing) leave(`/rezept/${encodeURIComponent(id)}`)
      else await navigate(`/rezept/${encodeURIComponent(id)}`, { replace: true })
    } catch (error) {
      console.error(error)
      savingRef.current = false
      setSaving(false)
      setSaveFailed(true)
    }
  }

  const saveRef = useRef(save)
  useEffect(() => {
    saveRef.current = save
  })

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Enter' || !(event.metaKey || event.ctrlKey)) return
      event.preventDefault()
      void saveRef.current()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  // Warnung beim Neuladen oder Schließen des Tabs.
  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const url = draft.sourceUrl.trim() ? normalizeUrl(draft.sourceUrl) : undefined
  const detected = url ? SOURCE_LABELS[detectSourceType(url)] : undefined

  const cancel = () => {
    if (!review) leave(existing ? `/rezept/${encodeURIComponent(existing.id)}` : '/')
    else if (dirty) setConfirmDiscard(true)
    else review.onCancel()
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    void save()
  }

  return (
    <>
      <h1 className={styles.heading}>
        {review ? 'Import nachbearbeiten' : existing ? 'Rezept bearbeiten' : 'Neues Rezept'}
      </h1>
      <form
        ref={formElement}
        className={styles.form}
        noValidate
        onSubmit={submit}
        onKeyDown={(event) => {
          // Enter in einer Zeile soll nicht versehentlich speichern und wegspringen.
          if (event.key === 'Enter' && event.target instanceof HTMLInputElement) {
            event.preventDefault()
          }
        }}
      >
        <Field label="Titel" error={errors.title}>
          {(control) => (
            <input
              {...control}
              value={draft.title}
              required
              autoFocus={!existing || review !== undefined}
              onChange={(event) => set('title', event.target.value)}
            />
          )}
        </Field>

        <Field label="Link" error={errors.sourceUrl} hint={detected && `Erkannt: ${detected}`}>
          {(control) => (
            <input
              {...control}
              type="url"
              inputMode="url"
              placeholder="https://www.instagram.com/reel/…"
              value={draft.sourceUrl}
              onChange={(event) => set('sourceUrl', event.target.value)}
            />
          )}
        </Field>

        <PhotoField
          photo={photo}
          hasPhoto={hasPhoto}
          busy={photoBusy}
          onBusyChange={setPhotoBusy}
          onSelect={setNewPhoto}
          onRemove={() => setNewPhoto(existing?.imageId ? null : undefined)}
        />

        <Field
          label="Zutaten"
          hint="Eine Zutat pro Zeile. Eine Zeile mit „:“ am Ende beginnt eine Gruppe."
        >
          {(control) => (
            <textarea
              {...control}
              rows={8}
              placeholder={'200 g Mehl\n1/2 TL Salz\nPfeffer nach Geschmack'}
              value={draft.ingredientsText}
              onChange={(event) => set('ingredientsText', event.target.value)}
            />
          )}
        </Field>
        <IngredientPreview text={draft.ingredientsText} />

        <Field label="Zubereitung" hint="Ein Schritt pro Zeile oder Absatz.">
          {(control) => (
            <textarea
              {...control}
              rows={8}
              value={draft.stepsText}
              onChange={(event) => set('stepsText', event.target.value)}
            />
          )}
        </Field>

        <div className={styles.row}>
          <Field label="Portionen" error={errors.servings}>
            {(control) => (
              <input
                {...control}
                inputMode="numeric"
                value={draft.servings}
                onChange={(event) => set('servings', event.target.value)}
              />
            )}
          </Field>
          <Field label="Vorbereitung (Min.)" error={errors.prepMinutes}>
            {(control) => (
              <input
                {...control}
                inputMode="numeric"
                value={draft.prepMinutes}
                onChange={(event) => set('prepMinutes', event.target.value)}
              />
            )}
          </Field>
          <Field label="Kochen/Backen (Min.)" error={errors.cookMinutes}>
            {(control) => (
              <input
                {...control}
                inputMode="numeric"
                value={draft.cookMinutes}
                onChange={(event) => set('cookMinutes', event.target.value)}
              />
            )}
          </Field>
        </div>

        <div className={styles.row}>
          <Field label="Kategorie">
            {(control) => (
              <Select
                {...control}
                value={draft.category}
                onChange={(event) => set('category', event.target.value as RecipeDraft['category'])}
              >
                <option value="">Keine</option>
                {CATEGORIES.map((category) => (
                  <option key={category}>{category}</option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Bewertung">
            {(control) => (
              <Select
                {...control}
                value={draft.rating}
                onChange={(event) => set('rating', event.target.value)}
              >
                <option value="">Keine</option>
                {[1, 2, 3, 4, 5].map((rating) => (
                  <option key={rating} value={rating}>
                    {'★'.repeat(rating)}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>

        <TagInput
          tags={draft.tags}
          input={draft.tagInput}
          known={knownTags}
          onChange={(tags, tagInput) => setDraft((current) => ({ ...current, tags, tagInput }))}
        />

        <Field label="Beschreibung">
          {(control) => (
            <textarea
              {...control}
              rows={2}
              value={draft.description}
              onChange={(event) => set('description', event.target.value)}
            />
          )}
        </Field>

        <Field label="Eigene Notizen">
          {(control) => (
            <textarea
              {...control}
              rows={3}
              placeholder="z. B. weniger Salz"
              value={draft.notes}
              onChange={(event) => set('notes', event.target.value)}
            />
          )}
        </Field>

        <div className={styles.row}>
          <Field label="Art der Quelle">
            {(control) => (
              <Select
                {...control}
                value={draft.sourceType}
                onChange={(event) =>
                  set('sourceType', event.target.value as RecipeDraft['sourceType'])
                }
              >
                <option value="">Automatisch</option>
                {SOURCE_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {SOURCE_LABELS[type]}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Quellenangabe">
            {(control) => (
              <input
                {...control}
                placeholder="z. B. Buchtitel, Seite"
                value={draft.sourceNote}
                onChange={(event) => set('sourceNote', event.target.value)}
              />
            )}
          </Field>
        </div>

        <div className={styles.actions}>
          {saveFailed && (
            <p className={cx(form.error, styles.actionsError)} role="alert">
              Speichern fehlgeschlagen. Vielleicht ist der Speicher des Browsers voll.
            </p>
          )}
          <button type="button" className={button.button} onClick={cancel}>
            Abbrechen
          </button>
          <button
            type="submit"
            className={cx(button.button, button.primary)}
            disabled={saving || photoBusy}
            title={`${review ? 'Übernehmen' : 'Speichern'} (Cmd/Ctrl+Enter)`}
          >
            {review ? 'Übernehmen' : 'Speichern'}
          </button>
        </div>
      </form>

      {confirmDiscard && (
        <ConfirmDialog
          title="Änderungen verwerfen?"
          message="Die Vorschau behält dann den bisherigen Stand."
          confirmLabel="Verwerfen"
          onConfirm={() => review?.onCancel()}
          onCancel={() => setConfirmDiscard(false)}
        />
      )}

      {blocked && (
        <ConfirmDialog
          title="Änderungen verwerfen?"
          message="Deine Eingaben sind noch nicht gespeichert."
          confirmLabel="Verwerfen"
          onConfirm={() => blocker.proceed()}
          onCancel={() => blocker.reset()}
        />
      )}
    </>
  )
}
