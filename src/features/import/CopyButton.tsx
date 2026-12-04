import { Check, Copy } from 'lucide-react'
import { useState } from 'react'
import button from '../../ui/button.module.css'
import form from '../../ui/form.module.css'
import styles from './ImportPage.module.css'

interface CopyButtonProps {
  text: string
  label: string
  failedMessage: string
  onFail?: () => void
}

export function CopyButton({ text, label, failedMessage, onFail }: CopyButtonProps) {
  const [status, setStatus] = useState<'copied' | 'failed'>()

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setStatus('copied')
    } catch (error) {
      // Ohne HTTPS oder ohne Erlaubnis gibt es keine Zwischenablage.
      console.error(error)
      setStatus('failed')
      onFail?.()
    }
  }

  const Icon = status === 'copied' ? Check : Copy

  return (
    <>
      <div className={styles.actions}>
        <button type="button" className={button.button} onClick={() => void copy()}>
          <Icon size={18} aria-hidden="true" />
          {label}
        </button>
        <p className={styles.status} role="status">
          {status === 'copied' && 'Kopiert.'}
        </p>
      </div>
      {status === 'failed' && (
        <p className={form.error} role="alert">
          {failedMessage}
        </p>
      )}
    </>
  )
}
