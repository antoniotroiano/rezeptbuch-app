import { BackupSection } from './BackupSection'
import styles from './SettingsPage.module.css'

export function SettingsPage() {
  return (
    <div className={styles.page}>
      <h1 className={styles.heading}>Einstellungen</h1>
      <BackupSection />
    </div>
  )
}
