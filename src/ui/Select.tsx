import { ChevronDown } from 'lucide-react'
import type { ComponentProps } from 'react'
import { cx } from './cx'
import styles from './form.module.css'

interface SelectProps extends ComponentProps<'select'> {
  /** Für die Platzierung im umgebenden Layout. */
  wrapperClassName?: string
}

/** Dropdown mit eigenem Pfeil: Beim nativen lässt sich der Randabstand nicht einstellen. */
export function Select({ className, wrapperClassName, ...props }: SelectProps) {
  return (
    <span className={cx(styles.selectWrapper, wrapperClassName)}>
      <select {...props} className={cx(styles.input, styles.select, className)} />
      <ChevronDown className={styles.chevron} size={18} strokeWidth={1.75} aria-hidden="true" />
    </span>
  )
}
