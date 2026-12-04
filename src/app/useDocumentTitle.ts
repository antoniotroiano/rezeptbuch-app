import { useEffect } from 'react'

const APP_NAME = 'Rezeptbuch'

/**
 * Benennt Tab, Verlauf und Screenreader-Ansage nach der Seite. Ohne Titel gilt der App-Name,
 * bei `null` bestimmt ihn jemand anderes.
 */
export function useDocumentTitle(title?: string | null) {
  useEffect(() => {
    if (title === null) return
    document.title = title ? `${title} · ${APP_NAME}` : APP_NAME
  }, [title])
}
