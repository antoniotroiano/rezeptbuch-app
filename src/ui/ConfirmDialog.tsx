import { useId, useLayoutEffect, useRef } from 'react'
import button from './button.module.css'
import styles from './ConfirmDialog.module.css'
import { cx } from './cx'

interface ConfirmDialogProps {
  title: string
  message: string
  confirmLabel: string
  /** Wo „Abbrechen“ missverständlich wäre. */
  cancelLabel?: string
  onConfirm: () => void
  onCancel: () => void
}

/** Ist sichtbar, solange er gerendert wird. Der Fokus liegt zuerst auf dem Knopf, der nichts ändert. */
export function ConfirmDialog(props: ConfirmDialogProps) {
  const { title, message, confirmLabel, cancelLabel = 'Abbrechen', onConfirm, onCancel } = props
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const messageId = useId()

  // Layout-Effekt: Geschlossen werden muss, solange der Dialog noch im Dokument steht,
  // sonst kehrt der Fokus nicht zum auslösenden Knopf zurück.
  useLayoutEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])

  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-labelledby={titleId}
      // Der Fokus liegt auf einem Knopf; so wird trotzdem angesagt, was passiert.
      aria-describedby={messageId}
      onCancel={(event) => {
        event.preventDefault()
        onCancel()
      }}
    >
      <h2 id={titleId} className={styles.title}>
        {title}
      </h2>
      <p id={messageId} className={styles.message}>
        {message}
      </p>
      <div className={styles.actions}>
        <button type="button" className={button.button} onClick={onCancel}>
          {cancelLabel}
        </button>
        <button type="button" className={cx(button.button, button.danger)} onClick={onConfirm}>
          {confirmLabel}
        </button>
      </div>
    </dialog>
  )
}
