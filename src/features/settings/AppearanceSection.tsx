import { Monitor, Moon, Sun } from 'lucide-react'
import { useState } from 'react'
import chip from '../../ui/chip.module.css'
import styles from './SettingsPage.module.css'
import { applyTheme, loadTheme, saveTheme, syncThemeColor, THEMES, type Theme } from './theme'

const OPTIONS = {
  system: { label: 'System', Icon: Monitor },
  light: { label: 'Hell', Icon: Sun },
  dark: { label: 'Dunkel', Icon: Moon },
} satisfies Record<Theme, unknown>

export function AppearanceSection() {
  const [theme, setTheme] = useState(loadTheme)

  function choose(next: Theme) {
    saveTheme(next)
    applyTheme(next)
    syncThemeColor()
    setTheme(next)
  }

  return (
    <section className={styles.section} aria-labelledby="appearance-heading">
      <h2 id="appearance-heading" className={styles.sectionTitle}>
        Darstellung
      </h2>
      <div className={styles.options} role="group" aria-labelledby="appearance-heading">
        {THEMES.map((value) => {
          const { label, Icon } = OPTIONS[value]
          return (
            <button
              key={value}
              type="button"
              className={chip.chip}
              aria-pressed={theme === value}
              onClick={() => choose(value)}
            >
              <Icon size={18} aria-hidden="true" />
              {label}
            </button>
          )
        })}
      </div>
      <p className={styles.muted}>„System“ folgt der Einstellung deines Geräts.</p>
    </section>
  )
}
