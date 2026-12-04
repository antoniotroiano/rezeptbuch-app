import type { TextareaHTMLAttributes } from 'react'
import { cx } from './cx'
import styles from './form.module.css'

type GrowingTextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & { value: string }

/**
 * Wächst mit dem Inhalt, damit lange Texte nicht in einem kleinen Fenster gescrollt werden.
 * `rows` bleibt die Mindesthöhe. Die Höhe gibt eine unsichtbare Kopie des Textes vor,
 * ganz ohne Messen und damit ohne Sprünge beim Tippen.
 */
export function GrowingTextarea({ className, value, ...props }: GrowingTextareaProps) {
  return (
    <div className={styles.grow} data-value={value}>
      <textarea {...props} value={value} className={cx(className, styles.growInput)} />
    </div>
  )
}
