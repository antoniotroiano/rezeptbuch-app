import '@fontsource-variable/inter'
import '@fontsource-variable/newsreader'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import { startAutoUpdate } from './app/startAutoUpdate'
import { syncThemeColor } from './features/settings/theme'
import { requestPersistentStorage } from './storage/persistentStorage'
import './styles/tokens.css'
import './styles/global.css'

const root = document.getElementById('root')
if (!root) throw new Error('Element #root fehlt in index.html')

void requestPersistentStorage()
startAutoUpdate()
// Auch ohne Kopfzeile (Neuladen im Kochmodus) passt die Browserleiste zum Theme.
syncThemeColor()

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
