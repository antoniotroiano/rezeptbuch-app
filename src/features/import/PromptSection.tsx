import { ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { AI_PROMPT } from '../../import/aiPrompt'
import { cx } from '../../ui/cx'
import { CopyButton } from './CopyButton'
import styles from './ImportPage.module.css'

export function PromptSection() {
  const [open, setOpen] = useState(false)

  return (
    <section className={styles.section} aria-labelledby="prompt-heading">
      <h2 id="prompt-heading" className={styles.sectionTitle}>
        1. Prompt kopieren
      </h2>
      <p>
        Füge ihn in ChatGPT oder Claude ein und gib Rezepttext, Transkript oder Screenshot dazu.
        Einen bloßen Link kann die AI oft nicht lesen.
      </p>
      <CopyButton
        text={AI_PROMPT}
        label="Prompt kopieren"
        failedMessage="Kopieren nicht möglich. Bitte den Text unten markieren und selbst kopieren."
        // Dann muss der Text zum Markieren dastehen.
        onFail={() => setOpen(true)}
      />
      <details open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
        <summary className={styles.summary}>
          Prompt ansehen
          <ChevronDown className={styles.chevron} size={18} aria-hidden="true" />
        </summary>
        <pre
          className={cx(styles.prompt, styles.mono)}
          tabIndex={0}
          role="region"
          aria-label="Prompt-Text"
        >
          {AI_PROMPT}
        </pre>
      </details>
    </section>
  )
}
