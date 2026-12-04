import { BookOpen, ClipboardPaste, Settings } from 'lucide-react'
import { useEffect, useRef, type MouseEvent } from 'react'
import { Link, Outlet, useLocation } from 'react-router'
import styles from './Layout.module.css'

const NAV_ITEMS = [
  // Ansehen, Anlegen und Bearbeiten eines Rezepts gehören zu den Rezepten.
  { to: '/', label: 'Rezepte', Icon: BookOpen, subpages: ['/rezept/', '/neu'] },
  { to: '/import', label: 'Import', Icon: ClipboardPaste },
  { to: '/einstellungen', label: 'Einstellungen', Icon: Settings },
]

/** „page“ ist die offene Seite selbst, „true“ der Bereich, zu dem eine Unterseite gehört. */
function currentState(pathname: string, { to, subpages }: (typeof NAV_ITEMS)[number]) {
  if (pathname === to) return 'page'
  return subpages?.some((start) => pathname.startsWith(start)) ? 'true' : undefined
}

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

  // Wie in nativen Apps: Tab und Name führen auf der offenen Liste wieder nach oben. Nur dort,
  // denn beim Import verlässt ein erneutes Tippen das Nachbearbeiten.
  function scrollUp(event: MouseEvent) {
    if (pathname !== '/') return
    event.preventDefault()
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' })
  }

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <Link to="/" className={styles.brand} onClick={scrollUp}>
            Rezeptbuch
          </Link>
          <nav className={styles.nav} aria-label="Hauptnavigation">
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={styles.navLink}
                aria-current={currentState(pathname, item)}
                onClick={item.to === '/' ? scrollUp : undefined}
              >
                <item.Icon className={styles.navIcon} aria-hidden="true" />
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
      </header>
      <main ref={main} className={styles.main} tabIndex={-1}>
        <Outlet />
      </main>
    </div>
  )
}
