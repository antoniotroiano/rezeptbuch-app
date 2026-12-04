import { Link } from 'react-router'
import { useDocumentTitle } from '../../app/useDocumentTitle'
import button from '../../ui/button.module.css'
import { StatusMessage } from '../../ui/StatusMessage'

/** Statt Rezept, Editor oder Kochmodus, wenn es das Rezept nicht gibt oder das Laden scheitert. */
export function RecipeMissing({ failed }: { failed: boolean }) {
  useDocumentTitle(failed ? 'Rezept nicht geladen' : 'Rezept nicht gefunden')

  return (
    <StatusMessage>
      <h1>{failed ? 'Das Rezept konnte nicht geladen werden.' : 'Dieses Rezept gibt es nicht.'}</h1>
      {/* Die installierte App hat keinen Knopf zum Neuladen. */}
      {failed && (
        <button type="button" className={button.button} onClick={() => window.location.reload()}>
          Erneut versuchen
        </button>
      )}
      <Link to="/">Zur Übersicht</Link>
    </StatusMessage>
  )
}
