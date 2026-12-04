import { X } from 'lucide-react'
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
}

export function TagInput({ tags, input, known, onChange }: TagInputProps) {
  const selected = new Set(tags.map((tag) => tag.toLowerCase()))
  const query = input.trim().toLowerCase()
  const suggestions = known
    .filter((tag) => !selected.has(tag.toLowerCase()) && tag.toLowerCase().includes(query))
    .slice(0, MAX_SUGGESTIONS)

  const commit = (value: string) => onChange(addTags(tags, value, known), '')

  return (
    <div className={styles.wrapper}>
      <Field label="Tags" hint="Mit Enter oder Komma übernehmen">
        {(control) => (
          <input
            {...control}
            value={input}
            autoCapitalize="none"
            enterKeyHint="enter"
            onChange={(event) => {
              // Über onChange, weil Handytastaturen kein verlässliches keydown liefern.
              const value = event.target.value
              const comma = value.lastIndexOf(',')
              if (comma < 0) onChange(tags, value)
              else onChange(addTags(tags, value.slice(0, comma), known), value.slice(comma + 1))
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
                onClick={() =>
                  onChange(
                    tags.filter((other) => other !== tag),
                    input,
                  )
                }
              >
                {tag}
                <X size={16} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {suggestions.length > 0 && (
        <div className={styles.suggestions}>
          <span className={styles.caption}>Vorschläge</span>
          <ul className={chip.list}>
            {suggestions.map((tag) => (
              <li key={tag}>
                <button type="button" className={chip.chip} onClick={() => commit(tag)}>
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
