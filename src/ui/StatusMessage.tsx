import type { ReactNode } from 'react'
import { cx } from './cx'
import styles from './StatusMessage.module.css'

/** Leerer Zustand, Ladefehler oder „nicht gefunden“. */
export function StatusMessage({ children, compact }: { children: ReactNode; compact?: boolean }) {
  return <div className={cx(styles.status, compact && styles.compact)}>{children}</div>
}
