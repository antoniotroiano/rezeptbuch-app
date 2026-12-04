import { Download, TriangleAlert, Upload } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useRepository } from '../../app/repository'
import { backupFileName, createBackup } from '../../backup/exportBackup'
import { parseBackup } from '../../backup/importBackup'
import { isBackupDue } from '../../backup/reminder'
import type { RecipeSnapshot, RestoreMode } from '../../storage/RecipeRepository'
import button from '../../ui/button.module.css'
import callout from '../../ui/callout.module.css'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { cx } from '../../ui/cx'
import { nextPaint } from '../../ui/nextPaint'
import form from '../../ui/form.module.css'
import { formatDate, formatDateTime } from '../recipe/format'
import { loadLastBackup, saveLastBackup } from './lastBackup'
import { saveBackupFile } from './saveBackupFile'
import styles from './SettingsPage.module.css'

interface Chosen {
  exportedAt: string
  snapshot: RecipeSnapshot
}

/** Eine fertige Backup-Datei, die noch gespeichert werden muss. */
interface Prepared {
  file: File
  recipes: number
  exportedAt: string
}

const count = (value: number, one: string, many: string) => `${value} ${value === 1 ? one : many}`
const recipeCount = (value: number) => count(value, 'Rezept', 'Rezepte')
// Mit Uhrzeit, damit sich zwei Backups vom selben Tag unterscheiden.
const backupTime = (timestamp: string) => `${formatDateTime(timestamp)} Uhr`

function restoreMessage(written: number, unchanged: number): string {
  if (written === 0) {
    return unchanged === 1
      ? 'Nichts zu tun: Das Rezept ist schon aktuell.'
      : `Nichts zu tun: Alle ${unchanged} Rezepte sind schon aktuell.`
  }
  const done = `${recipeCount(written)} eingespielt.`
  if (unchanged === 0) return done
  return `${done} ${recipeCount(unchanged)} ${unchanged === 1 ? 'war' : 'waren'} schon aktuell.`
}

export function BackupSection() {
  const repository = useRepository()
  // `undefined`: noch nicht geladen oder nicht lesbar, also nie als „leer“ behandeln.
  const [stored, setStored] = useState<number>()
  const [lastBackup, setLastBackup] = useState(loadLastBackup)
  const [now, setNow] = useState(() => new Date())
  const [chosen, setChosen] = useState<Chosen>()
  // Gesetzt, wenn das Teilen noch einen zweiten Tipp braucht.
  const [prepared, setPrepared] = useState<Prepared>()
  const [confirmReplace, setConfirmReplace] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState<string>()
  // Der nächste Schritt nach Einspielen bzw. falscher Datei.
  const [next, setNext] = useState<'recipes' | 'import'>()
  // Sperrt Doppelklicks, bevor `busy` im nächsten Rendern ankommt.
  const running = useRef(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const chooseButton = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const summaryId = useId()
  // Nach Dateiwahl, Einspielen und Schließen soll der Fokus dorthin, wo es weitergeht.
  const refocus = useRef(false)

  useEffect(() => {
    if (busy || !refocus.current) return
    refocus.current = false
    const element = panel.current
    if (!element) {
      chooseButton.current?.focus()
      return
    }
    element.focus({ preventScroll: true })
    // Am kleinen Handy läge die Auswahl sonst hinter der Navigation; jsdom kennt das nicht.
    element.scrollIntoView?.({ block: 'nearest' })
  }, [busy, chosen])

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
    setNext(undefined)
    try {
      await task()
    } catch (cause) {
      console.error(cause)
      setMessage('')
      setError(failure)
    } finally {
      running.current = false
      setBusy(false)
    }
  }

  async function deliver(backup: Prepared, retry: boolean) {
    // Ohne `await` davor: der Teilen-Dialog braucht beim zweiten Tipp den frischen Klick.
    const outcome = await saveBackupFile(backup.file, retry)
    if (outcome === 'needs-tap') {
      setPrepared(backup)
      setMessage('Die Datei ist bereit. Tippe noch einmal, um sie zu speichern.')
      return
    }
    setPrepared(undefined)
    if (outcome === 'cancelled') {
      setMessage('Backup abgebrochen. Es wurde nichts gesichert.')
      return
    }
    saveLastBackup(backup.exportedAt)
    setLastBackup(backup.exportedAt)
    setNow(new Date())
    const amount = count(backup.recipes, 'Rezept', 'Rezepten')
    setMessage(
      outcome === 'shared'
        ? `Backup mit ${amount} gesichert.`
        : `Download gestartet: ${backup.file.name} mit ${amount}. Prüfe, ob die Datei angekommen ist, und bewahre sie außerhalb dieses Geräts auf.`,
    )
  }

  const exportAll = () =>
    run(async () => {
      setMessage('Backup wird erstellt …')
      await nextPaint()
      const date = new Date()
      const backup = await createBackup(repository, date)
      const file = new File([JSON.stringify(backup)], backupFileName(date), {
        type: 'application/json',
      })
      await deliver({ file, recipes: backup.recipes.length, exportedAt: backup.exportedAt }, false)
    }, 'Das Backup konnte nicht erstellt werden.')

  const saveAgain = (backup: Prepared) =>
    run(() => deliver(backup, true), 'Das Backup konnte nicht gespeichert werden.')

  function dismiss() {
    if (running.current) return
    refocus.current = true
    setChosen(undefined)
  }

  const choose = (file: File) =>
    run(async () => {
      refocus.current = true
      setChosen(undefined)
      setMessage('Datei wird geprüft …')
      await nextPaint()
      const result = parseBackup(await file.text())
      setMessage('')
      if (result.ok) setChosen(result)
      else {
        setError(result.error)
        if (result.offerImport) setNext('import')
      }
    }, 'Die Datei lässt sich nicht lesen.')

  const restore = ({ snapshot }: Chosen, mode: RestoreMode) =>
    run(async () => {
      refocus.current = true
      setMessage('Rezepte werden übernommen …')
      await nextPaint()
      const written = await repository.restore(snapshot, mode)
      const unchanged = snapshot.recipes.length - written
      // Eine vorbereitete Datei zeigt jetzt einen veralteten Stand.
      setPrepared(undefined)
      setStored((await repository.list()).length)
      setChosen(undefined)
      setMessage(restoreMessage(written, unchanged))
      setNext('recipes')
    }, 'Das Backup konnte nicht eingespielt werden. Deine Rezepte sind unverändert.')

  const due = isBackupDue(lastBackup, now, stored ?? 0)

  return (
    <section className={styles.section} aria-labelledby="backup-heading">
      <h2 id="backup-heading" className={styles.sectionTitle}>
        Backup
      </h2>
      <p>
        Deine Rezepte liegen nur in diesem Browser. Ein Backup sichert sie samt Fotos in eine Datei.
      </p>
      {due ? (
        <div className={callout.callout}>
          <TriangleAlert size={18} aria-hidden="true" />
          <p>
            {lastBackup
              ? `Dein letztes Backup vom ${formatDate(lastBackup)} ist älter als 30 Tage.`
              : 'Du hast noch kein Backup erstellt.'}
          </p>
        </div>
      ) : (
        lastBackup && <p className={styles.muted}>Letztes Backup: {formatDate(lastBackup)}</p>
      )}
      <div className={styles.actions}>
        <button
          type="button"
          className={cx(button.button, !chosen && stored !== 0 && button.primary)}
          disabled={stored === 0}
          // `aria-disabled` statt `disabled`: der Fokus bleibt; `run` sperrt Doppelklicks.
          aria-disabled={busy}
          onClick={() => void (prepared ? saveAgain(prepared) : exportAll())}
        >
          <Download size={18} aria-hidden="true" />
          {prepared ? 'Datei speichern' : 'Backup herunterladen'}
        </button>
        <button
          ref={chooseButton}
          type="button"
          className={cx(button.button, !chosen && stored === 0 && button.primary)}
          aria-disabled={busy}
          onClick={() => !running.current && fileInput.current?.click()}
        >
          <Upload size={18} aria-hidden="true" />
          Backup einspielen
        </button>
      </div>
      {stored === 0 && <p className={styles.muted}>Noch keine Rezepte zum Sichern.</p>}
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
        <div
          ref={panel}
          className={styles.chosen}
          role="group"
          aria-label="Gewähltes Backup"
          aria-describedby={summaryId}
          tabIndex={-1}
        >
          {chosen.snapshot.recipes.length === 0 ? (
            <>
              <p id={summaryId}>
                Das Backup vom {backupTime(chosen.exportedAt)} enthält keine Rezepte. Es gibt nichts
                einzuspielen.
              </p>
              <div className={styles.actions}>
                <button type="button" className={button.button} onClick={dismiss}>
                  Schließen
                </button>
              </div>
            </>
          ) : (
            <>
              <p id={summaryId}>
                Backup vom {backupTime(chosen.exportedAt)}, mit{' '}
                {count(chosen.snapshot.recipes.length, 'Rezept', 'Rezepten')} und{' '}
                {count(chosen.snapshot.images.size, 'Foto', 'Fotos')}.
              </p>
              {stored !== 0 && (
                <p className={styles.muted}>
                  Zusammenführen behält deine Rezepte und nimmt bei gleichen den neueren Stand.
                  Ersetzen löscht vorher alles.
                </p>
              )}
              <div className={styles.actions}>
                <button
                  type="button"
                  className={cx(button.button, button.primary)}
                  aria-disabled={busy}
                  onClick={() => void restore(chosen, 'merge')}
                >
                  {stored === 0 ? 'Einspielen' : 'Zusammenführen'}
                </button>
                <button
                  type="button"
                  className={cx(button.button, styles.quiet)}
                  aria-disabled={busy}
                  onClick={dismiss}
                >
                  Abbrechen
                </button>
                {/* Bei sicher leerem Bestand gibt es nichts zu ersetzen. */}
                {stored !== 0 && (
                  <button
                    type="button"
                    className={cx(button.button, button.danger, styles.apart)}
                    aria-disabled={busy}
                    onClick={() => !running.current && setConfirmReplace(true)}
                  >
                    Ersetzen
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      )}

      <p className={cx(styles.muted, styles.status)} role="status">
        {message}
      </p>
      {error && (
        <p className={form.error} role="alert">
          {error}
        </p>
      )}
      {next && (
        <div className={styles.actions}>
          <Link to={next === 'recipes' ? '/' : '/import'} className={button.button}>
            {next === 'recipes' ? 'Rezepte ansehen' : 'Zum Import'}
          </Link>
        </div>
      )}

      {confirmReplace && chosen && (
        <ConfirmDialog
          title="Alles ersetzen?"
          message={`Gelöscht: ${stored === undefined ? 'alle Rezepte' : recipeCount(stored)} in diesem Browser.\nStattdessen: ${recipeCount(chosen.snapshot.recipes.length)} aus dem Backup vom ${backupTime(chosen.exportedAt)}.`}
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
