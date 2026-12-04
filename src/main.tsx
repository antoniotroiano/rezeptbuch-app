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
// Die Browserleiste passt zum Theme, auch wenn das Gerät später zwischen Hell und Dunkel wechselt.
syncThemeColor()
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', syncThemeColor)

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
