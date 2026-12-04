import type { ReactNode } from 'react'
import { DisclosureSummary } from '../../ui/DisclosureSummary'
import styles from './Preview.module.css'

interface PreviewProps {
  label: string
  summary: ReactNode
  children: ReactNode
}

/** Was aus einem Textfeld erkannt wird: erst als Zahl, auf Wunsch als Liste. */
export function Preview({ label, summary, children }: PreviewProps) {
  return (
    <section className={styles.preview} aria-label={label}>
      <details>
        <DisclosureSummary className={styles.summary}>
          <span>{summary}</span>
        </DisclosureSummary>
        <div className={styles.list}>{children}</div>
      </details>
    </section>
  )
}
