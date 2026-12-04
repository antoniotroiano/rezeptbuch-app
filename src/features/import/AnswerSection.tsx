import { ClipboardPaste, FileUp } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { isBackup } from '../../backup/importBackup'
import { AI_PROMPT } from '../../import/aiPrompt'
import { correctionRequest } from '../../import/correctionRequest'
import button from '../../ui/button.module.css'
import { cx } from '../../ui/cx'
import { Field } from '../../ui/Field'
import form from '../../ui/form.module.css'
import { CopyButton } from './CopyButton'
import styles from './ImportPage.module.css'

export const ERRORS_ID = 'import-errors'

interface AnswerSectionProps {
  text: string
  errors: string[]
  hasPreview: boolean
  /** Der Text weicht von dem ab, aus dem die Vorschau entstanden ist. */
  outdated: boolean
  disabled: boolean
  onChange: (text: string) => void
  onImport: (text: string) => void
  onReset: () => void
}

// Das Gegenstück zu „Zum Import“, falls die Datei dort falsch landet.
const BACKUP_PROBLEM = 'Das ist ein Backup deiner Rezepte. Spiele es in den Einstellungen ein.'

const normalized = (value: string) => value.replace(/\r\n/g, '\n').trim()

export function AnswerSection(props: AnswerSectionProps) {
  const { text, errors, hasPreview, outdated, disabled, onChange, onImport, onReset } = props
  /** Warum Einfügen oder Datei nichts gebracht haben. */
  const [problem, setProblem] = useState<string>()
  const textarea = useRef<HTMLTextAreaElement>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  const empty = !text.trim()
  // Mit Fehlern führt derselbe Text nur wieder zu ihnen; nach einer Änderung geht es weiter.
  const canPreview = !empty && errors.length === 0 && (!hasPreview || outdated)

  /** Alle Wege zur Vorschau. Ein Backup mit seinen Fotos soll gar nicht erst ins Feld. */
  function submit(input: string) {
    const backup = isBackup(input)
    setProblem(backup ? BACKUP_PROBLEM : undefined)
    if (!backup) onImport(input)
  }

  async function paste() {
    setProblem(undefined)
    let pasted: string
    try {
      pasted = await navigator.clipboard.readText()
    } catch (error) {
      console.error(error)
      setProblem('Einfügen nicht erlaubt. Bitte im Feld selbst einfügen.')
      textarea.current?.focus()
      return
    }
    if (!pasted.trim()) setProblem('Die Zwischenablage ist leer.')
    // Der Prompt enthält selbst ein Beispielrezept, das sonst importiert würde.
    else if (normalized(pasted) === normalized(AI_PROMPT)) {
      setProblem('In der Zwischenablage liegt noch der Prompt. Kopiere zuerst die Antwort der AI.')
    } else submit(pasted)
  }

  async function readFile(file: File) {
    setProblem(undefined)
    try {
      submit(await file.text())
    } catch (error) {
      console.error(error)
      setProblem('Die Datei lässt sich nicht lesen.')
    }
  }

  return (
    <section className={styles.section} aria-labelledby="answer-heading">
      <h2 id="answer-heading" className={styles.sectionTitle}>
        2. Antwort einfügen
      </h2>
      <div className={styles.actions}>
        <button
          type="button"
          className={cx(button.button, empty && !hasPreview && button.primary)}
          disabled={disabled}
          onClick={() => void paste()}
        >
          <ClipboardPaste size={18} aria-hidden="true" />
          Aus Zwischenablage einfügen
        </button>
        <input
          ref={fileInput}
          type="file"
          accept=".json,.txt,application/json,text/plain"
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0]
            event.target.value = ''
            if (file) void readFile(file)
          }}
        />
        <button
          type="button"
          className={button.button}
          disabled={disabled}
          onClick={() => fileInput.current?.click()}
        >
          <FileUp size={18} aria-hidden="true" />
          Textdatei wählen
        </button>
      </div>
      {problem && (
        <p className={form.error} role="alert">
          {problem}
        </p>
      )}
      {problem === BACKUP_PROBLEM && (
        <div className={styles.actions}>
          <Link to="/einstellungen" className={button.button}>
            Zu den Einstellungen
          </Link>
        </div>
      )}

      <Field label="Antwort der AI" hint="Die ganze Antwort darf hinein, samt Begleittext.">
        {(control) => (
          <textarea
            {...control}
            ref={textarea}
            className={cx(control.className, styles.mono)}
            aria-invalid={errors.length > 0}
            aria-describedby={cx(control['aria-describedby'], errors.length > 0 && ERRORS_ID)}
            rows={5}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            value={text}
            onChange={(event) => {
              setProblem(undefined)
              onChange(event.target.value)
            }}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' || !(event.metaKey || event.ctrlKey)) return
              event.preventDefault()
              if (canPreview && !disabled) submit(text)
            }}
          />
        )}
      </Field>

      {errors.length > 0 && (
        <div id={ERRORS_ID} className={styles.problems} tabIndex={-1}>
          <div className={styles.errors} role="alert">
            <p>Das konnte nicht importiert werden:</p>
            <ul>
              {errors.map((error, index) => (
                <li key={index}>{error}</li>
              ))}
            </ul>
          </div>
          <CopyButton
            key={errors.join('\n')}
            text={correctionRequest(errors)}
            label="Fehler für die AI kopieren"
            failedMessage="Kopieren nicht möglich. Bitte die Meldung selbst an die AI weitergeben."
          />
        </div>
      )}

      {hasPreview && outdated && !empty && (
        <p className={styles.muted}>
          {errors.length > 0
            ? 'Die bisherige Vorschau unten bleibt erhalten.'
            : 'Der Text wurde seit der Vorschau geändert. Die Vorschau unten zeigt noch den alten Stand.'}
        </p>
      )}

      {(canPreview || !empty || hasPreview) && (
        <div className={styles.actions}>
          {canPreview && (
            <button
              type="button"
              className={cx(button.button, !hasPreview && button.primary)}
              disabled={disabled}
              onClick={() => submit(text)}
            >
              {hasPreview ? 'Vorschau neu erstellen' : 'Vorschau anzeigen'}
            </button>
          )}
          <button
            type="button"
            className={button.button}
            disabled={disabled}
            onClick={() => {
              setProblem(undefined)
              onReset()
            }}
          >
            Neu beginnen
          </button>
        </div>
      )}
    </section>
  )
}
