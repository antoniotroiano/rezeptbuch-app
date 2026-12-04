import { ChevronDown } from 'lucide-react'
import type { ReactNode } from 'react'
import { cx } from './cx'
import styles from './disclosure.module.css'

interface DisclosureSummaryProps {
  className?: string
  children: ReactNode
}

export function DisclosureSummary({ className, children }: DisclosureSummaryProps) {
  return (
    <summary className={cx(styles.summary, className)}>
      {children}
      <ChevronDown className={styles.chevron} size={20} aria-hidden="true" />
    </summary>
  )
}
