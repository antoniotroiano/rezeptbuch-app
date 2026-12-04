import styles from './EmptyPage.module.css'

interface EmptyPageProps {
  title: string
  hint: string
}

/** Platzhalter für Seiten, die noch keinen Inhalt haben. */
export function EmptyPage({ title, hint }: EmptyPageProps) {
  return (
    <>
      <h1 className={styles.title}>{title}</h1>
      <p className={styles.hint}>{hint}</p>
    </>
  )
}
