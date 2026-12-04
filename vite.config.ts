import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

// GitHub Pages liefert unter /<repo-name>/ aus. Die Action übergibt den Pfad als BASE_PATH
// (leer bei eigener Domain); lokal gilt der Standardwert.
const base = `${process.env.BASE_PATH ?? '/rezeptbuch-app'}/`

export default defineConfig({
  base,
  // Für die Anzeige in den Einstellungen; GITHUB_SHA setzt nur die Action.
  define: {
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
    __BUILD_COMMIT__: JSON.stringify(process.env.GITHUB_SHA?.slice(0, 7) ?? 'lokal'),
  },
  plugins: [
    react(),
    VitePWA({
      // Eine neue Version übernimmt sofort. Wann die offene Seite neu lädt, entscheidet
      // src/app/appUpdate.ts, damit keine Eingabe verloren geht.
      registerType: 'autoUpdate',
      // Die Icons erfasst schon `globPatterns`, sonst stünden sie doppelt im Cache.
      includeManifestIcons: false,
      manifest: {
        name: 'Rezeptbuch',
        short_name: 'Rezeptbuch',
        description: 'Eigene Rezepte sammeln, finden und kochen.',
        lang: 'de',
        display: 'standalone',
        // Wie --color-bg (hell) in tokens.css.
        background_color: '#f6f7f9',
        theme_color: '#f6f7f9',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Von den Schriften nur die lateinischen Teile vorab laden.
        globPatterns: ['**/*.{js,css,html,svg,png}', '**/*-latin-*.woff2'],
      },
    }),
  ],
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
  },
})
