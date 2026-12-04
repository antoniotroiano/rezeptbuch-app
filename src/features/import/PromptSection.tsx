import { Check, Copy } from 'lucide-react'
import { useState } from 'react'
import { AI_PROMPT } from '../../import/aiPrompt'
import button from '../../ui/button.module.css'
import form from '../../ui/form.module.css'
import styles from './ImportPage.module.css'

export function PromptSection() {
  const [status, setStatus] = useState<'copied' | 'failed'>()

  async function copy() {
    try {
      await navigator.clipboard.writeText(AI_PROMPT)
      setStatus('copied')
    } catch (error) {
      // Ohne HTTPS oder ohne Erlaubnis gibt es keine Zwischenablage.
      console.error(error)
      setStatus('failed')
    }
  }

  return (
    <section className={styles.section} aria-labelledby="prompt-heading">
      <h2 id="prompt-heading" className={styles.sectionTitle}>
        1. Prompt kopieren
      </h2>
      <p>
        Füge ihn in ChatGPT oder Claude ein und gib Rezepttext, Link-Inhalt, Transkript oder
        Screenshot dazu.
      </p>
      <div className={styles.actions}>
        <button type="button" className={button.button} onClick={() => void copy()}>
          {status === 'copied' ? (
            <Check size={18} aria-hidden="true" />
          ) : (
            <Copy size={18} aria-hidden="true" />
          )}
          Prompt kopieren
        </button>
        <p className={styles.status} role="status">
          {status === 'copied' && 'Kopiert.'}
        </p>
      </div>
      {status === 'failed' && (
        <p className={form.error} role="alert">
          Kopieren nicht möglich. Bitte den Text unten markieren und selbst kopieren.
        </p>
      )}
      <pre className={styles.prompt} tabIndex={0} role="region" aria-label="Prompt-Text">
        {AI_PROMPT}
      </pre>
    </section>
  )
}
