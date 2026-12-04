import { X } from 'lucide-react'
import { useRef, useState } from 'react'
import { addTags } from '../../domain/tags'
import chip from '../../ui/chip.module.css'
import { Field } from '../../ui/Field'
import styles from './TagInput.module.css'

const MAX_SUGGESTIONS = 8

interface TagInputProps {
  tags: string[]
  input: string
  known: string[]
  onChange: (tags: string[], input: string) => void
  onAnnounce: (message: string) => void
}

export function TagInput({ tags, input, known, onChange, onAnnounce }: TagInputProps) {
  const field = useRef<HTMLInputElement>(null)
  // Erst bei Gebrauch zeigen; danach bleiben, damit beim Verlassen nichts verrutscht.
  const [used, setUsed] = useState(false)
  const selected = new Set(tags.map((tag) => tag.toLowerCase()))
  const query = input.trim().toLowerCase()
  const suggestions = known
    .filter((tag) => !selected.has(tag.toLowerCase()) && tag.toLowerCase().includes(query))
    .slice(0, MAX_SUGGESTIONS)

  function change(next: string[], nextInput: string) {
    const added = next.filter((tag) => !tags.includes(tag))
    const removed = tags.filter((tag) => !next.includes(tag))
    if (added.length > 0) onAnnounce(`Tag übernommen: ${added.join(', ')}`)
    else if (removed.length > 0) onAnnounce(`Tag entfernt: ${removed.join(', ')}`)
    onChange(next, nextInput)
  }

  const commit = (value: string) => change(addTags(tags, value, known), '')

  return (
    <div className={styles.wrapper}>
      <Field label="Tags" hint="Mit Enter oder Komma übernehmen">
        {(control) => (
          <input
            {...control}
            ref={field}
            value={input}
            onFocus={() => setUsed(true)}
            autoCapitalize="none"
            enterKeyHint="enter"
            onChange={(event) => {
              // Über onChange, weil Handytastaturen kein verlässliches keydown liefern.
              const value = event.target.value
              const comma = value.lastIndexOf(',')
              if (comma < 0) onChange(tags, value)
              else change(addTags(tags, value.slice(0, comma), known), value.slice(comma + 1))
            }}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' || event.metaKey || event.ctrlKey) return
              event.preventDefault()
              commit(input)
            }}
          />
        )}
      </Field>
      {tags.length > 0 && (
        <ul className={chip.list} aria-label="Gewählte Tags">
          {tags.map((tag) => (
            <li key={tag}>
              <button
                type="button"
                className={chip.chip}
                aria-label={`Tag ${tag} entfernen`}
                onClick={(event) => {
                  change(
                    tags.filter((other) => other !== tag),
                    input,
                  )
                  // Per Tastatur verschwände mit dem Knopf auch der Fokus.
                  if (event.detail === 0) field.current?.focus()
                }}
              >
                {tag}
                <X size={16} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {used && suggestions.length > 0 && (
        <div className={styles.suggestions}>
          <span className={styles.caption}>Vorschläge</span>
          <ul className={chip.list}>
            {suggestions.map((tag) => (
              <li key={tag}>
                <button
                  type="button"
                  className={chip.chip}
                  // Antippen soll die Handytastatur nicht schließen.
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={(event) => {
                    commit(tag)
                    if (event.detail === 0) field.current?.focus()
                  }}
                >
                  + {tag}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
