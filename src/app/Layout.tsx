import { BookOpen, Download, Settings } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { ThemeToggle } from '../features/settings/ThemeToggle'
import styles from './Layout.module.css'

const NAV_ITEMS = [
  { to: '/', label: 'Rezepte', Icon: BookOpen },
  { to: '/import', label: 'Import', Icon: Download },
  { to: '/einstellungen', label: 'Einstellungen', Icon: Settings },
]

export function Layout() {
  const { pathname } = useLocation()
  const main = useRef<HTMLElement>(null)
  const previousPath = useRef(pathname)

  // Nach einem Seitenwechsel oben beginnen und den Fokus in den Inhalt setzen.
  useEffect(() => {
    if (previousPath.current === pathname) return
    previousPath.current = pathname
    window.scrollTo(0, 0)
    // Hat die neue Seite selbst schon ein Feld fokussiert (autoFocus), bleibt es dabei.
    if (!main.current?.contains(document.activeElement)) {
      main.current?.focus({ preventScroll: true })
    }
  }, [pathname])

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <Link to="/" className={styles.brand}>
            Rezeptbuch
          </Link>
          <nav className={styles.nav} aria-label="Hauptnavigation">
            {NAV_ITEMS.map(({ to, label, Icon }) => (
              <NavLink key={to} to={to} end={to === '/'} className={styles.navLink}>
                <Icon className={styles.navIcon} aria-hidden="true" />
                {label}
              </NavLink>
            ))}
          </nav>
          <ThemeToggle />
        </div>
      </header>
      <main ref={main} className={styles.main} tabIndex={-1}>
        <Outlet />
      </main>
    </div>
  )
}
