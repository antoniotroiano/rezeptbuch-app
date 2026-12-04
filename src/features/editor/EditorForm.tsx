import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react'
import { useBlocker, useLocation, useNavigate, Link } from 'react-router'
import { useRepository } from '../../app/repository'
import { useDocumentTitle } from '../../app/useDocumentTitle'
import { CATEGORIES, SOURCE_TYPES, type Recipe } from '../../domain/recipe'
import {
  buildRecipe,
  createDraft,
  type DraftErrors,
  hasDetails,
  readMinutes,
  readServings,
  type RecipeDraft,
  sameDraft,
} from '../../domain/recipeDraft'
import { detectSourceType, findUrl, normalizeUrl } from '../../domain/source'
import { removeDraft, restoreDraft, writeDraft } from '../../storage/draftStore'
import { saveWithPhoto } from '../../storage/saveWithPhoto'
import button from '../../ui/button.module.css'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { cx } from '../../ui/cx'
import { DisclosureSummary } from '../../ui/DisclosureSummary'
import { Field } from '../../ui/Field'
import { GrowingTextarea } from '../../ui/GrowingTextarea'
import form from '../../ui/form.module.css'
import { Select } from '../../ui/Select'
import srOnly from '../../ui/srOnly.module.css'
import { SOURCE_LABELS } from '../recipe/labels'
import { useStoredImage } from '../recipe/useStoredImage'
import styles from './EditorForm.module.css'
import { IngredientPreview } from './IngredientPreview'
import { StepPreview } from './StepPreview'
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
  useDocumentTitle(review ? null : existing ? `${existing.title} bearbeiten` : 'Neues Rezept')

  // Der Stand ohne jede Eingabe; `initial` ergänzt den Titel aus einer Suche.
  const [pristine] = useState(() => createDraft(existing))
  const [initial] = useState(() => (initialTitle ? { ...pristine, title: initialTitle } : pristine))
  // Beim Nachbearbeiten eines Imports liegt der Stand auf der Import-Seite.
  const [restored, setRestored] = useState(() =>
    review ? undefined : restoreDraft(existing?.id, initial),
  )
  const [draft, setDraft] = useState(restored?.draft ?? initial)
  // Zu, solange dort nichts steht: Zum Erfassen braucht es diese Felder nicht.
  const [detailsOpen, setDetailsOpen] = useState(() => hasDetails(draft))
  const [initialPhoto] = useState(review?.photo)
  // undefined: Foto unverändert, null: entfernt, sonst: neues Foto.
  const [newPhoto, setNewPhoto] = useState<Blob | null | undefined>(initialPhoto)
  // Was „Entfernen“ weggenommen hat, damit es sich zurückholen lässt.
  const [removedPhoto, setRemovedPhoto] = useState<{ photo: Blob | undefined }>()
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const [confirmDraftDiscard, setConfirmDraftDiscard] = useState(false)
  const [photoBusy, setPhotoBusy] = useState(false)
  const [errors, setErrors] = useState<DraftErrors>({})
  const [saveFailed, setSaveFailed] = useState(false)
  const [saving, setSaving] = useState(false)
  // Was sich ohne Fokuswechsel ändert, wird hier angesagt.
  const [announcement, setAnnouncement] = useState('')

  const storedPhoto = useStoredImage(existing?.imageId) ?? undefined
  const photo = newPhoto === undefined ? storedPhoto : (newPhoto ?? undefined)
  const hasPhoto = newPhoto === undefined ? existing?.imageId !== undefined : newPhoto !== null

  const formElement = useRef<HTMLFormElement>(null)
  // Refs, weil Tastenkürzel und Navigation sofort den neuen Stand brauchen.
  const savingRef = useRef(false)
  /** Gespeichert, übernommen oder verworfen: Jetzt wird ohne Rückfrage verlassen. */
  const done = useRef(false)

  // Erst nach dem Einhängen füllen: Eine schon volle Live-Region wird nicht vorgelesen.
  const [restoredOnMount] = useState(() => restored !== undefined)
  useEffect(() => {
    if (!restoredOnMount) return
    const timer = setTimeout(() => setAnnouncement('Dein angefangener Entwurf ist wieder da.'), 200)
    return () => clearTimeout(timer)
  }, [restoredOnMount])

  const typed = !sameDraft(draft, initial)
  const dirty = newPhoto !== initialPhoto || typed
  const blocker = useBlocker(() => dirty && !done.current)
  const blocked = blocker.state === 'blocked'

  const leave = (fallback: string) => {
    // `default` ist der erste Eintrag: Dann gibt es kein sinnvolles Zurück.
    if (location.key === 'default') void navigate(fallback, { replace: true })
    else void navigate(-1)
  }

  // Sofort sichern: Das Handy kann die App im Hintergrund ohne Vorwarnung beenden.
  // Das Foto passt nicht in diesen Speicher; vermerkt wird nur, dass es eine Änderung gab.
  const photoChanged = newPhoto !== undefined || (restored?.photoChanged ?? false)
  useEffect(() => {
    if (review || done.current) return
    if (typed) writeDraft(existing?.id, { draft, base: pristine, photoChanged })
    else removeDraft(existing?.id)
  }, [review, existing?.id, typed, draft, pristine, photoChanged])

  function discardDraft() {
    setDraft(initial)
    setNewPhoto(undefined)
    setRestored(undefined)
    setRemovedPhoto(undefined)
    setErrors({})
    setAnnouncement('')
    setConfirmDraftDiscard(false)
    // Der auslösende Knopf verschwindet mit dem Hinweis.
    requestAnimationFrame(() => formElement.current?.querySelector('textarea')?.focus())
  }

  // Die Return-Taste führt beim Erfassen weiter, statt nichts zu tun.
  function focusNext(event: ReactKeyboardEvent<HTMLElement>) {
    const { key, metaKey, ctrlKey, nativeEvent, currentTarget } = event
    if (key !== 'Enter' || metaKey || ctrlKey || nativeEvent.isComposing) return
    event.preventDefault()
    const fields = Array.from(
      formElement.current?.querySelectorAll<HTMLElement>('input:not([type=file]), textarea') ?? [],
    )
    fields[fields.indexOf(currentTarget) + 1]?.focus()
  }

  function set<Key extends keyof RecipeDraft>(key: Key, value: RecipeDraft[Key]) {
    setDraft((current) => ({ ...current, [key]: value }))
    // Die Meldung gilt dem alten Wert; geprüft wird erst wieder beim Speichern.
    setErrors((current) => {
      if (!(key in current)) return current
      return Object.fromEntries(Object.entries(current).filter(([field]) => field !== key))
    })
  }

  // Beim Verlassen des Felds zeigen, was gespeichert wird.
  function tidyLink() {
    const found = findUrl(draft.sourceUrl)
    if (found && !normalizeUrl(draft.sourceUrl)) set('sourceUrl', found)
  }

  function tidyNumber(key: 'servings' | 'prepMinutes' | 'cookMinutes') {
    const number = (key === 'servings' ? readServings : readMinutes)(draft[key])
    if (typeof number === 'number' && String(number) !== draft[key]) set(key, String(number))
  }

  async function save() {
    // Ein Foto in Arbeit ginge sonst verloren, ein zweiter Klick legte doppelt an.
    if (savingRef.current || done.current) return
    if (photoBusy || blocked || confirmDiscard || confirmDraftDiscard) return

    const id = existing?.id ?? crypto.randomUUID()
    const result = buildRecipe(draft, { existing, id, now: new Date().toISOString() })
    setErrors(result.ok ? {} : result.errors)
    if (!result.ok) {
      const { servings, prepMinutes, cookMinutes } = result.errors
      // Ein Fehler darf nicht im zugeklappten Block verschwinden.
      if (servings || prepMinutes || cookMinutes) setDetailsOpen(true)
      requestAnimationFrame(() => {
        const field = formElement.current?.querySelector<HTMLElement>('[aria-invalid="true"]')
        // Mittig, damit auch die Beschriftung zu sehen ist und nicht unter der Kopfzeile liegt.
        field?.focus({ preventScroll: true })
        field?.scrollIntoView?.({ block: 'center' })
      })
      return
    }

    if (review) {
      done.current = true
      review.onApply(result.recipe, newPhoto ?? undefined)
      return
    }

    savingRef.current = true
    setSaving(true)
    setSaveFailed(false)
    try {
      const imageId = newPhoto === null ? undefined : result.recipe.imageId
      await saveWithPhoto(repository, { ...result.recipe, imageId }, newPhoto ?? undefined)
      done.current = true
      removeDraft(existing?.id)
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

  const errorCount = Object.keys(errors).length
  const url = draft.sourceUrl.trim() ? findUrl(draft.sourceUrl) : undefined
  const detected = url ? SOURCE_LABELS[detectSourceType(url)] : undefined

  const cancelReview = () => {
    // Ein zweiter Klick ginge sonst noch einen Schritt zurück.
    if (done.current) return
    done.current = true
    review?.onCancel()
  }

  const cancel = () => {
    if (!review) leave(existing ? `/rezept/${encodeURIComponent(existing.id)}` : '/')
    else if (dirty) setConfirmDiscard(true)
    else cancelReview()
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
      <p className={srOnly.srOnly} role="status">
        {announcement}
      </p>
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
        {restored && (
          <div className={styles.restored}>
            <p>
              Dein angefangener Entwurf ist wieder da.
              {restored.photoChanged && ' Änderungen am Foto sind nicht dabei.'}
            </p>
            <button
              type="button"
              className={button.button}
              onClick={() => setConfirmDraftDiscard(true)}
            >
              Entwurf verwerfen
            </button>
          </div>
        )}

        <section className={styles.group} aria-label="Titel und Link">
          <Field
            label="Titel"
            error={errors.title}
            hint={!existing && !review && 'Der Titel genügt zum Speichern.'}
          >
            {(control) => (
              <GrowingTextarea
                {...control}
                value={draft.title}
                required
                autoFocus={!existing || review !== undefined}
                rows={1}
                enterKeyHint="next"
                // Ein Titel ist eine Zeile; eingefügte Umbrüche werden zu Leerzeichen.
                onChange={(event) => set('title', event.target.value.replace(/[\r\n]+/g, ' '))}
                onKeyDown={focusNext}
              />
            )}
          </Field>

          <Field label="Link" error={errors.sourceUrl} hint={detected && `Erkannt: ${detected}`}>
            {(control) => (
              <input
                {...control}
                type="url"
                inputMode="url"
                enterKeyHint="next"
                onKeyDown={focusNext}
                // Beim Nachbearbeiten sähen Beispiele wie importierter Inhalt aus.
                placeholder={review ? undefined : 'https://www.instagram.com/reel/…'}
                value={draft.sourceUrl}
                onChange={(event) => set('sourceUrl', event.target.value)}
                onBlur={tidyLink}
              />
            )}
          </Field>

          {!existing && !review && (
            <Link to="/import" className={styles.importLink}>
              Text oder Screenshot? Per AI importieren
            </Link>
          )}
        </section>

        <section className={styles.group} aria-label="Zutaten und Zubereitung">
          <Field
            label="Zutaten"
            hint="Eine Zutat pro Zeile. Eine Zeile mit „:“ am Ende beginnt eine Gruppe."
          >
            {(control) => (
              <GrowingTextarea
                {...control}
                rows={8}
                placeholder={review ? undefined : '200 g Mehl\n1/2 TL Salz\nPfeffer nach Geschmack'}
                value={draft.ingredientsText}
                onChange={(event) => set('ingredientsText', event.target.value)}
              />
            )}
          </Field>

          <IngredientPreview text={draft.ingredientsText} />

          <Field label="Zubereitung" hint="Ein Schritt pro Zeile.">
            {(control) => (
              <GrowingTextarea
                {...control}
                rows={8}
                value={draft.stepsText}
                onChange={(event) => set('stepsText', event.target.value)}
              />
            )}
          </Field>

          <StepPreview text={draft.stepsText} />

          <Field label="Eigene Notizen">
            {(control) => (
              <GrowingTextarea
                {...control}
                rows={3}
                placeholder={review ? undefined : 'z. B. weniger Salz'}
                value={draft.notes}
                onChange={(event) => set('notes', event.target.value)}
              />
            )}
          </Field>

          <PhotoField
            photo={photo}
            hasPhoto={hasPhoto}
            busy={photoBusy}
            onBusyChange={setPhotoBusy}
            onAnnounce={setAnnouncement}
            onSelect={(selected) => {
              setNewPhoto(selected)
              setRemovedPhoto(undefined)
            }}
            onRemove={() => {
              setRemovedPhoto({ photo: newPhoto ?? undefined })
              setNewPhoto(existing?.imageId ? null : undefined)
            }}
            onUndo={
              removedPhoto &&
              (() => {
                setNewPhoto(removedPhoto.photo)
                setRemovedPhoto(undefined)
              })
            }
          />
        </section>

        <details
          className={styles.details}
          open={detailsOpen}
          onToggle={(event) => setDetailsOpen(event.currentTarget.open)}
        >
          <DisclosureSummary>
            <span className={styles.summaryText}>
              <span className={styles.summaryTitle}>Details</span>
              <span className={form.hint}>Portionen, Zeiten, Kategorie, Tags und mehr</span>
            </span>
          </DisclosureSummary>
          <div className={styles.group}>
            <div className={styles.numbers}>
              <Field label="Portionen" error={errors.servings}>
                {(control) => (
                  <input
                    {...control}
                    inputMode="numeric"
                    value={draft.servings}
                    onChange={(event) => set('servings', event.target.value)}
                    onBlur={() => tidyNumber('servings')}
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
                    onBlur={() => tidyNumber('prepMinutes')}
                  />
                )}
              </Field>
              <Field label={'Kochen/\u200bBacken (Min.)'} error={errors.cookMinutes}>
                {(control) => (
                  <input
                    {...control}
                    inputMode="numeric"
                    value={draft.cookMinutes}
                    onChange={(event) => set('cookMinutes', event.target.value)}
                    onBlur={() => tidyNumber('cookMinutes')}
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
                    onChange={(event) =>
                      set('category', event.target.value as RecipeDraft['category'])
                    }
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
                        {rating === 1 ? '1 Stern' : `${rating} Sterne`}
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
              onAnnounce={setAnnouncement}
              onChange={(tags, tagInput) => setDraft((current) => ({ ...current, tags, tagInput }))}
            />

            <Field label="Beschreibung">
              {(control) => (
                <GrowingTextarea
                  {...control}
                  rows={2}
                  value={draft.description}
                  onChange={(event) => set('description', event.target.value)}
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
                    placeholder={review ? undefined : 'z. B. Buchtitel, Seite'}
                    value={draft.sourceNote}
                    onChange={(event) => set('sourceNote', event.target.value)}
                  />
                )}
              </Field>
            </div>
          </div>
        </details>

        <div className={styles.actions}>
          {errorCount > 0 && (
            <p className={cx(form.error, styles.actionsError)} role="alert">
              {review ? 'Nicht übernommen' : 'Nicht gespeichert'}: Bitte{' '}
              {errorCount === 1 ? '1 Feld' : `${errorCount} Felder`} prüfen.
            </p>
          )}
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
            {saving ? 'Speichert …' : review ? 'Übernehmen' : 'Speichern'}
          </button>
        </div>
      </form>

      {confirmDiscard && (
        <ConfirmDialog
          title="Änderungen verwerfen?"
          message="Die Vorschau behält dann den bisherigen Stand."
          confirmLabel="Verwerfen"
          cancelLabel="Weiter bearbeiten"
          onConfirm={cancelReview}
          onCancel={() => setConfirmDiscard(false)}
        />
      )}

      {confirmDraftDiscard && (
        <ConfirmDialog
          title="Entwurf verwerfen?"
          message={
            existing
              ? 'Das Formular zeigt dann wieder das gespeicherte Rezept.'
              : 'Die noch nicht gespeicherten Eingaben werden gelöscht.'
          }
          confirmLabel="Verwerfen"
          cancelLabel="Behalten"
          onConfirm={discardDraft}
          onCancel={() => setConfirmDraftDiscard(false)}
        />
      )}

      {blocked && (
        <ConfirmDialog
          title="Änderungen verwerfen?"
          message="Deine Eingaben sind noch nicht gespeichert."
          confirmLabel="Verwerfen"
          cancelLabel="Weiter bearbeiten"
          onConfirm={() => {
            if (!review) removeDraft(existing?.id)
            blocker.proceed()
          }}
          onCancel={() => blocker.reset()}
        />
      )}
    </>
  )
}
