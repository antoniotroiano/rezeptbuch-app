import { ImagePlus, Trash2, Undo2 } from 'lucide-react'
import { useId, useRef, useState, type MouseEvent } from 'react'
import { BlobImage } from '../../ui/BlobImage'
import button from '../../ui/button.module.css'
import { cx } from '../../ui/cx'
import form from '../../ui/form.module.css'
import styles from './PhotoField.module.css'
import { resizeImage } from './resizeImage'

interface PhotoFieldProps {
  photo: Blob | undefined
  hasPhoto: boolean
  busy: boolean
  onBusyChange: (busy: boolean) => void
  onSelect: (photo: Blob) => void
  onRemove: () => void
  /** Gesetzt, solange sich ein entferntes Foto zurückholen lässt. */
  onUndo?: () => void
  onAnnounce: (message: string) => void
}

export function PhotoField(props: PhotoFieldProps) {
  const { photo, hasPhoto, busy, onBusyChange, onSelect, onRemove, onUndo, onAnnounce } = props
  const input = useRef<HTMLInputElement>(null)
  const latest = useRef(0)
  const chooseButton = useRef<HTMLButtonElement>(null)
  const labelId = useId()
  const [error, setError] = useState<string>()

  async function choose(file: File) {
    // Bei mehrfacher Auswahl zählt nur die letzte.
    const request = ++latest.current
    setError(undefined)
    onBusyChange(true)
    onAnnounce('Foto wird verkleinert …')
    try {
      const resized = await resizeImage(file)
      if (request !== latest.current) return
      onSelect(resized)
      onAnnounce('Foto übernommen.')
    } catch (cause) {
      console.error(cause)
      if (request !== latest.current) return
      setError('Dieses Bild lässt sich nicht lesen.')
      // Den Fehler sagt schon seine eigene Meldung an.
      onAnnounce('')
    } finally {
      if (request === latest.current) onBusyChange(false)
    }
  }

  // „Entfernen“ und „Zurückholen“ verschwinden beim Auslösen; per Tastatur ginge der Fokus verloren.
  function keepFocus(event: MouseEvent) {
    if (event.detail === 0) chooseButton.current?.focus()
  }

  return (
    <div className={form.field} role="group" aria-labelledby={labelId}>
      <span id={labelId} className={form.label}>
        Foto
      </span>
      {photo && <BlobImage blob={photo} alt="Vorschau des Fotos" className={styles.preview} />}
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0]
          // Zurücksetzen, damit dieselbe Datei erneut gewählt werden kann.
          event.target.value = ''
          if (file) void choose(file)
        }}
      />
      <div className={styles.actions}>
        <button
          ref={chooseButton}
          type="button"
          className={button.button}
          onClick={() => input.current?.click()}
        >
          <ImagePlus size={18} aria-hidden="true" />
          {busy ? 'Wird verkleinert …' : hasPhoto ? 'Foto ersetzen' : 'Foto wählen'}
        </button>
        {hasPhoto && (
          <button
            type="button"
            className={cx(button.button, button.danger)}
            onClick={(event) => {
              latest.current++
              onBusyChange(false)
              onRemove()
              onAnnounce('Foto entfernt.')
              keepFocus(event)
            }}
          >
            <Trash2 size={18} aria-hidden="true" />
            Entfernen
          </button>
        )}
        {onUndo && !hasPhoto && !busy && (
          <button
            type="button"
            className={button.button}
            onClick={(event) => {
              onUndo()
              onAnnounce('Foto zurückgeholt.')
              keepFocus(event)
            }}
          >
            <Undo2 size={18} aria-hidden="true" />
            Foto zurückholen
          </button>
        )}
      </div>
      {error && (
        <p className={form.error} role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
