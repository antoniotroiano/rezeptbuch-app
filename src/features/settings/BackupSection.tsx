import { Download, Upload } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useRepository } from '../../app/repository'
import { backupFileName, createBackup } from '../../backup/exportBackup'
import { parseBackup } from '../../backup/importBackup'
import { isBackupDue } from '../../backup/reminder'
import type { RecipeSnapshot, RestoreMode } from '../../storage/RecipeRepository'
import button from '../../ui/button.module.css'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { cx } from '../../ui/cx'
import { downloadFile } from '../../ui/downloadFile'
import form from '../../ui/form.module.css'
import { formatDate } from '../recipe/format'
import { loadLastBackup, saveLastBackup } from './lastBackup'
import styles from './SettingsPage.module.css'

interface Chosen {
  exportedAt: string
  snapshot: RecipeSnapshot
}

const count = (value: number, one: string, many: string) => `${value} ${value === 1 ? one : many}`
const recipeCount = (value: number) => count(value, 'Rezept', 'Rezepte')

export function BackupSection() {
  const repository = useRepository()
  const [stored, setStored] = useState(0)
  const [lastBackup, setLastBackup] = useState(loadLastBackup)
  const [now, setNow] = useState(() => new Date())
  const [chosen, setChosen] = useState<Chosen>()
  const [confirmReplace, setConfirmReplace] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState<string>()
  // Sperrt Doppelklicks, bevor `busy` im nächsten Rendern ankommt.
  const running = useRef(false)
  const fileInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let cancelled = false
    repository.list().then(
      (recipes) => !cancelled && setStored(recipes.length),
      (cause: unknown) => console.error(cause),
    )
    return () => {
      cancelled = true
    }
  }, [repository])

  async function run(task: () => Promise<void>, failure: string) {
    if (running.current) return
    running.current = true
    setBusy(true)
    setMessage('')
    setError(undefined)
    try {
      await task()
    } catch (cause) {
      console.error(cause)
      setError(failure)
    } finally {
      running.current = false
      setBusy(false)
    }
  }

  const exportAll = () =>
    run(async () => {
      const date = new Date()
      const backup = await createBackup(repository, date)
      const file = new Blob([JSON.stringify(backup)], { type: 'application/json' })
      downloadFile(file, backupFileName(date))
      saveLastBackup(backup.exportedAt)
      setLastBackup(backup.exportedAt)
      setNow(date)
      setMessage(`Backup mit ${count(backup.recipes.length, 'Rezept', 'Rezepten')} erstellt.`)
    }, 'Das Backup konnte nicht erstellt werden.')

  const choose = (file: File) =>
    run(async () => {
      setChosen(undefined)
      const result = parseBackup(await file.text())
      if (result.ok) setChosen(result)
      else setError(result.error)
    }, 'Die Datei lässt sich nicht lesen.')

  const restore = ({ snapshot }: Chosen, mode: RestoreMode) =>
    run(async () => {
      const written = await repository.restore(snapshot, mode)
      const unchanged = snapshot.recipes.length - written
      setStored((await repository.list()).length)
      setChosen(undefined)
      setMessage(
        `${recipeCount(written)} eingespielt.` +
          (unchanged > 0 ? ` ${recipeCount(unchanged)} schon aktuell.` : ''),
      )
    }, 'Das Backup konnte nicht eingespielt werden. Deine Rezepte sind unverändert.')

  return (
    <section className={styles.section} aria-labelledby="backup-heading">
      <h2 id="backup-heading" className={styles.sectionTitle}>
        Backup
      </h2>
      <p>
        Deine Rezepte liegen nur in diesem Browser. Ein Backup sichert sie samt Fotos in eine Datei.
      </p>
      {isBackupDue(lastBackup, now, stored) && (
        <p className={styles.reminder}>
          {lastBackup
            ? 'Dein letztes Backup ist älter als 30 Tage.'
            : 'Du hast noch kein Backup erstellt.'}
        </p>
      )}
      {lastBackup && <p className={styles.muted}>Letztes Backup: {formatDate(lastBackup)}</p>}
      <div className={styles.actions}>
        <button
          type="button"
          className={cx(button.button, button.primary)}
          disabled={busy}
          onClick={() => void exportAll()}
        >
          <Download size={18} aria-hidden="true" />
          Backup herunterladen
        </button>
        <button
          type="button"
          className={button.button}
          disabled={busy}
          onClick={() => fileInput.current?.click()}
        >
          <Upload size={18} aria-hidden="true" />
          Backup einspielen
        </button>
      </div>
      <input
        ref={fileInput}
        type="file"
        accept=".json,application/json"
        aria-label="Backup-Datei"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (file) void choose(file)
        }}
      />

      {chosen && (
        <div className={styles.chosen} role="group" aria-label="Gewähltes Backup">
          <p>
            Backup vom {formatDate(chosen.exportedAt)} mit{' '}
            {count(chosen.snapshot.recipes.length, 'Rezept', 'Rezepten')} und{' '}
            {count(chosen.snapshot.images.size, 'Foto', 'Fotos')}.
          </p>
          <p className={styles.muted}>
            Zusammenführen behält deine Rezepte und nimmt bei gleichen den neueren Stand. Ersetzen
            löscht vorher alles.
          </p>
          <div className={styles.actions}>
            <button
              type="button"
              className={button.button}
              disabled={busy}
              onClick={() => void restore(chosen, 'merge')}
            >
              Zusammenführen
            </button>
            <button
              type="button"
              className={cx(button.button, button.danger)}
              disabled={busy}
              // Bei leerem Bestand gibt es nichts zu verlieren.
              onClick={() =>
                stored > 0 ? setConfirmReplace(true) : void restore(chosen, 'replace')
              }
            >
              Ersetzen
            </button>
            <button
              type="button"
              className={button.button}
              disabled={busy}
              onClick={() => setChosen(undefined)}
            >
              Abbrechen
            </button>
          </div>
        </div>
      )}

      <p className={styles.muted} role="status">
        {message}
      </p>
      {error && (
        <p className={form.error} role="alert">
          {error}
        </p>
      )}

      {confirmReplace && chosen && (
        <ConfirmDialog
          title="Alles ersetzen?"
          message={`${recipeCount(stored)} in diesem Browser ${stored === 1 ? 'wird' : 'werden'} gelöscht und durch das Backup ersetzt.`}
          confirmLabel="Ersetzen"
          onConfirm={() => {
            setConfirmReplace(false)
            void restore(chosen, 'replace')
          }}
          onCancel={() => setConfirmReplace(false)}
        />
      )}
    </section>
  )
}
