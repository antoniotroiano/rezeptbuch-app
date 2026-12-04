import { Monitor, Moon, Sun } from 'lucide-react'
import { useEffect, useState } from 'react'
import { applyTheme, loadTheme, saveTheme, syncThemeColor, THEMES, type Theme } from './theme'
import styles from './ThemeToggle.module.css'

const OPTIONS = {
  system: { label: 'System', Icon: Monitor },
  light: { label: 'Hell', Icon: Sun },
  dark: { label: 'Dunkel', Icon: Moon },
} satisfies Record<Theme, unknown>

export function ThemeToggle() {
  const [theme, setTheme] = useState(loadTheme)
  const { label, Icon } = OPTIONS[theme]
  const next = THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length] ?? 'system'
  const description = `Darstellung: ${label}. Wechseln zu ${OPTIONS[next].label}`

  useEffect(() => {
    applyTheme(theme)
    syncThemeColor()

    const systemScheme = window.matchMedia('(prefers-color-scheme: dark)')
    systemScheme.addEventListener('change', syncThemeColor)
    return () => systemScheme.removeEventListener('change', syncThemeColor)
  }, [theme])

  return (
    <button
      type="button"
      className={styles.toggle}
      aria-label={description}
      title={description}
      onClick={() => {
        saveTheme(next)
        setTheme(next)
      }}
    >
      <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
    </button>
  )
}
