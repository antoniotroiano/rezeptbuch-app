import { ChevronDown, Clock, Heart, X } from 'lucide-react'
import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import type { Category } from '../../domain/recipe'
import { QUICK_MINUTES } from '../../domain/search'
import type { TagCount } from '../../domain/tags'
import chip from '../../ui/chip.module.css'
import { cx } from '../../ui/cx'
import styles from './FilterBar.module.css'

export interface Filters {
  category?: Category
  tags: string[]
  favoritesOnly: boolean
  quickOnly: boolean
}

interface FilterBarProps {
  filters: Filters
  categories: Category[]
  showQuick: boolean
  /** Nur die Tags der aktuellen Treffer und die gewählten, damit nichts ins Leere führt. */
  tags: TagCount[]
  showTags: boolean
  onChange: (changes: Partial<Filters>) => void
}

// Wie weit die Zeile auf dem Handy gewischt war; überlebt den Ausflug in ein Rezept.
let rememberedScrollLeft = 0

export function FilterBar({
  filters,
  categories,
  showQuick,
  tags,
  showTags,
  onChange,
}: FilterBarProps) {
  const [open, setOpen] = useState(false)
  const strip = useRef<HTMLUListElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)
  const panelId = useId()

  useLayoutEffect(() => {
    if (strip.current) strip.current.scrollLeft = rememberedScrollLeft
  }, [])

  const selected = new Set(filters.tags.map((tag) => tag.toLowerCase()))
  const without = (tag: string) =>
    filters.tags.filter((other) => other.toLowerCase() !== tag.toLowerCase())

  function remove(tag: string) {
    // Der Chip verschwindet; der Fokus soll nicht mit ihm verloren gehen.
    toggle.current?.focus()
    onChange({ tags: without(tag) })
  }

  function closeOnEscape(event: KeyboardEvent) {
    if (event.key !== 'Escape' || !open) return
    setOpen(false)
    toggle.current?.focus()
  }

  return (
    <div className={styles.bar} onKeyDown={closeOnEscape}>
      <ul
        ref={strip}
        className={cx(chip.list, styles.strip)}
        aria-label="Filter"
        onScroll={(event) => {
          rememberedScrollLeft = event.currentTarget.scrollLeft
        }}
      >
        {/* Vorn, damit Auswahl und gewählte Tags ohne Wischen zu sehen sind. */}
        {showTags && (
          <li>
            <button
              ref={toggle}
              type="button"
              className={cx(chip.chip, styles.toggle)}
              aria-expanded={open}
              aria-controls={open ? panelId : undefined}
              onClick={() => setOpen(!open)}
            >
              Tags
              <ChevronDown size={16} aria-hidden="true" />
            </button>
          </li>
        )}
        {filters.tags.map((tag) => (
          <li key={`selected-${tag}`}>
            <button
              type="button"
              className={chip.chip}
              aria-label={`Filter #${tag} entfernen`}
              // Nur für die gefüllte Darstellung; die Beschriftung nennt schon die Wirkung.
              data-selected=""
              onClick={() => remove(tag)}
            >
              #{tag}
              <X size={16} aria-hidden="true" />
            </button>
          </li>
        ))}
        <li>
          <button
            type="button"
            className={chip.chip}
            aria-pressed={filters.favoritesOnly}
            onClick={() => onChange({ favoritesOnly: !filters.favoritesOnly })}
          >
            <Heart size={16} aria-hidden="true" />
            Favoriten
          </button>
        </li>
        {showQuick && (
          <li>
            <button
              type="button"
              className={chip.chip}
              aria-pressed={filters.quickOnly}
              onClick={() => onChange({ quickOnly: !filters.quickOnly })}
            >
              <Clock size={16} aria-hidden="true" />
              Bis {QUICK_MINUTES} Min.
            </button>
          </li>
        )}
        {categories.map((category) => (
          <li key={`category-${category}`}>
            <button
              type="button"
              className={chip.chip}
              aria-pressed={filters.category === category}
              onClick={() =>
                onChange({ category: filters.category === category ? undefined : category })
              }
            >
              {category}
            </button>
          </li>
        ))}
      </ul>

      {showTags && open && (
        <div id={panelId} className={styles.panel}>
          {tags.length > 0 ? (
            <ul className={chip.list} aria-label="Tags">
              {tags.map(({ tag, count }) => {
                const active = selected.has(tag.toLowerCase())
                return (
                  <li key={tag.toLowerCase()}>
                    <button
                      type="button"
                      className={chip.chip}
                      aria-pressed={active}
                      aria-label={`#${tag}, ${count} ${count === 1 ? 'Rezept' : 'Rezepte'}`}
                      onClick={() =>
                        onChange({ tags: active ? without(tag) : [...filters.tags, tag] })
                      }
                    >
                      #{tag}
                      <span className={styles.count}>{count}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className={styles.none}>Keine Tags in diesen Treffern.</p>
          )}
        </div>
      )}
    </div>
  )
}
