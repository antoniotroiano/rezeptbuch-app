import { useDocumentTitle } from '../../app/useDocumentTitle'
import { formatDateTime } from '../recipe/format'
import { AppearanceSection } from './AppearanceSection'
import { BackupSection } from './BackupSection'
import pageHeading from '../../ui/pageHeading.module.css'
import styles from './SettingsPage.module.css'

export function SettingsPage() {
  useDocumentTitle('Einstellungen')

  return (
    <div className={styles.page}>
      <h1 className={pageHeading.heading}>Einstellungen</h1>
      <BackupSection />
      <AppearanceSection />
      {/* Zeigt, welcher Stand gerade läuft; die Kennung entspricht dem Commit auf GitHub. */}
      <p className={styles.muted}>
        App-Stand: {formatDateTime(__BUILD_TIME__)} · {__BUILD_COMMIT__}
      </p>
    </div>
  )
}
