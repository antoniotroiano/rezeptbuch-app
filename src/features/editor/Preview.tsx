import { ChevronDown } from 'lucide-react'
import type { ReactNode } from 'react'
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
      <details className={styles.details}>
        <summary className={styles.summary}>
          <span>{summary}</span>
          <ChevronDown className={styles.chevron} size={20} aria-hidden="true" />
        </summary>
        <div className={styles.list}>{children}</div>
      </details>
    </section>
  )
}
