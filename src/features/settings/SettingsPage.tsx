import { useDocumentTitle } from '../../app/useDocumentTitle'
import { BackupSection } from './BackupSection'
import styles from './SettingsPage.module.css'

const buildTime = new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium', timeStyle: 'short' })

export function SettingsPage() {
  useDocumentTitle('Einstellungen')

  return (
    <div className={styles.page}>
      <h1 className={styles.heading}>Einstellungen</h1>
      <BackupSection />
      {/* Zeigt, welcher Stand gerade läuft; die Kennung entspricht dem Commit auf GitHub. */}
      <p className={styles.muted}>
        App-Stand: {buildTime.format(new Date(__BUILD_TIME__))} · {__BUILD_COMMIT__}
      </p>
    </div>
  )
}
