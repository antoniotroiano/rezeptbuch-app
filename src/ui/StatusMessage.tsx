import type { ReactNode } from 'react'
import styles from './StatusMessage.module.css'

/** Leerer Zustand, Ladefehler oder „nicht gefunden“. */
export function StatusMessage({ children }: { children: ReactNode }) {
  return <div className={styles.status}>{children}</div>
}
