import { ImagePlus, Trash2, Undo2 } from 'lucide-react'
import { useRef, useState } from 'react'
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
}

export function PhotoField(props: PhotoFieldProps) {
  const { photo, hasPhoto, busy, onBusyChange, onSelect, onRemove, onUndo } = props
  const input = useRef<HTMLInputElement>(null)
  const latest = useRef(0)
  const [error, setError] = useState<string>()

  async function choose(file: File) {
    // Bei mehrfacher Auswahl zählt nur die letzte.
    const request = ++latest.current
    setError(undefined)
    onBusyChange(true)
    try {
      const resized = await resizeImage(file)
      if (request === latest.current) onSelect(resized)
    } catch (cause) {
      console.error(cause)
      if (request === latest.current) setError('Dieses Bild lässt sich nicht lesen.')
    } finally {
      if (request === latest.current) onBusyChange(false)
    }
  }

  return (
    <div className={form.field}>
      <span className={form.label}>Foto</span>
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
        <button type="button" className={button.button} onClick={() => input.current?.click()}>
          <ImagePlus size={18} aria-hidden="true" />
          {busy ? 'Wird verkleinert …' : hasPhoto ? 'Foto ersetzen' : 'Foto wählen'}
        </button>
        {hasPhoto && (
          <button
            type="button"
            className={cx(button.button, button.danger)}
            onClick={() => {
              latest.current++
              onBusyChange(false)
              onRemove()
            }}
          >
            <Trash2 size={18} aria-hidden="true" />
            Entfernen
          </button>
        )}
        {onUndo && !hasPhoto && !busy && (
          <button type="button" className={button.button} onClick={onUndo}>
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
