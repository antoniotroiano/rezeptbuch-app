import { ChevronLeft } from 'lucide-react'
import { useEffect, useRef, useState, type MouseEvent, type RefObject } from 'react'
import { Link } from 'react-router'
import { cx } from '../../ui/cx'
import styles from './RecipeBar.module.css'
import {
  jumpToSection,
  sectionAt,
  type Section,
  type SectionMemory,
  type SectionStarts,
} from './sectionJump'

const SECTIONS: { id: Section; label: string }[] = [
  { id: 'ingredients', label: 'Zutaten' },
  { id: 'steps', label: 'Zubereitung' },
]

interface Props {
  title: string
  titleRef: RefObject<HTMLElement | null>
  /** Fehlen sie, gibt es nichts zu wechseln (nur Titel erfasst). */
  sections?: Record<Section, RefObject<HTMLElement | null>>
  onBack: (event: MouseEvent) => void
}

/**
 * Zurück zur Übersicht. Auf dem Handy ersetzt die Leiste den App-Header: Sie bleibt stehen, nennt
 * das Rezept, sobald dessen Titel aus dem Bild ist, und wechselt zwischen Zutaten und Zubereitung.
 */
export function RecipeBar({ title, titleRef, sections, onBack }: Props) {
  const bar = useRef<HTMLDivElement>(null)
  const memory = useRef<SectionMemory>({})
  const [titleGone, setTitleGone] = useState(false)
  const [current, setCurrent] = useState<Section>('ingredients')

  const barBottom = () => bar.current?.getBoundingClientRect().bottom ?? 0

  function readStarts(): SectionStarts {
    // Derselbe Abstand wie beim Fokussieren und Anspringen (Layout.module.css).
    const padding = getComputedStyle(document.documentElement).scrollPaddingTop
    const offset = parseFloat(padding) || barBottom()
    const startOf = (id: Section) =>
      (sections?.[id].current?.getBoundingClientRect().top ?? 0) + window.scrollY - offset
    return { ingredients: startOf('ingredients'), steps: startOf('steps') }
  }

  function readSection(starts: SectionStarts) {
    const end = document.documentElement.scrollHeight - window.innerHeight
    return sectionAt(window.scrollY, starts, window.scrollY >= end - 1)
  }

  useEffect(() => {
    function update() {
      const titleBottom = titleRef.current?.getBoundingClientRect().bottom
      setTitleGone(titleBottom !== undefined && titleBottom < barBottom())
      if (sections) setCurrent(readSection(readStarts()))
    }
    update()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  })

  function show(target: Section) {
    const starts = readStarts()
    const jump = jumpToSection(target, readSection(starts), window.scrollY, starts, memory.current)
    memory.current = jump.memory
    // Der Fokus geht mit, sonst führt das nächste Tab an den Seitenanfang zurück.
    sections?.[target].current?.focus({ preventScroll: true })
    // Ohne Gleiten: der Wechsel passiert beim Kochen ständig.
    window.scrollTo({ top: jump.top, behavior: 'instant' })
  }

  return (
    <div
      ref={bar}
      className={cx(styles.bar, titleGone && styles.titleGone)}
      // Layout.module.css blendet daran den App-Header aus und hält den Platz frei.
      data-context-bar={sections ? 'sections' : 'plain'}
    >
      <div className={styles.row}>
        {/* Die installierte App hat keinen Zurück-Knopf des Browsers. */}
        <Link to="/" className={styles.back} onClick={onBack}>
          <ChevronLeft size={20} aria-hidden="true" />
          <span className={styles.backLabel}>Rezepte</span>
        </Link>
        {/* Nur zur Orientierung; vorgelesen wird die Überschrift der Seite. */}
        <span className={styles.title} aria-hidden="true">
          {titleGone && title}
        </span>
      </div>
      {sections && (
        <nav className={styles.sections} aria-label="Abschnitte">
          {SECTIONS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              className={styles.section}
              aria-current={current === id ? 'location' : undefined}
              onClick={() => show(id)}
            >
              {label}
            </button>
          ))}
        </nav>
      )}
    </div>
  )
}
