# Rezeptbuch-App

Eigene Web-App als einzige Quelle für Rezepte. Der vollständige Plan mit Datenmodell,
Funktionsumfang und Arbeitspaketen steht in [docs/plan/rezeptbuch-plan.md](docs/plan/rezeptbuch-plan.md).

## Arbeitsweise

- Je Session genau **ein Arbeitspaket** aus dem Plan, nichts aus späteren Paketen.
- Am Ende: `npm run test`, `npm run lint` und `npm run build` grün, Status-Checkliste im Plan abhaken.
- **Commit und Push macht ausschließlich der Nutzer.** Nie selbst committen oder pushen, auch wenn
  der Plan oder sein Startprompt „Commit“ nennt.

## Befehle

| Befehl           | Zweck                            |
| ---------------- | -------------------------------- |
| `npm run dev`    | Entwicklungsserver               |
| `npm run test`   | Unit Tests (Vitest, einmalig)    |
| `npm run lint`   | ESLint und Prettier-Prüfung      |
| `npm run format` | Prettier anwenden                |
| `npm run build`  | Typprüfung und Produktions-Build |

Benötigt Node ≥ 22.22.

## Stack

- TypeScript (`strict`), React, Vite
- React Router mit Hash-Routing (`createHashRouter`, GitHub Pages)
- Zod: Schemas sind die einzige Quelle der Wahrheit, Typen per `z.infer`
- CSS Modules + CSS Custom Properties, kein UI-Kit; Icons aus `lucide-react`
- Schriften selbst gehostet über `@fontsource-variable` (Inter für UI, Newsreader für Titel)
- IndexedDB über `idb`
- Vitest, ESLint, Prettier; Speicher-Tests mit `fake-indexeddb`, Komponententests mit Testing Library
  und `jsdom` (je Datei per `// @vitest-environment jsdom`)
- TypeScript bleibt auf 6.0, solange `typescript-eslint` TypeScript 7 nicht unterstützt
- PWA über `vite-plugin-pwa`; Icons in `public/` (Quelle
  `docs/icon/rezeptbuch-icon-master.png`; `maskable-512.png` und `apple-touch-icon.png` sind randlos). Eine neue Version lädt sich
  selbst; neue Seiten mit ungespeicherten Eingaben in `src/app/appUpdate.ts` berücksichtigen.
- Deployment auf GitHub Pages: [docs/deployment.md](docs/deployment.md). Die App liegt unter einem
  Unterpfad (`base` in `vite.config.ts`), auch beim lokalen Entwickeln.

## Ordnerstruktur

```
src/
  domain/     Schemas, Typen und reine Logik (ohne React, ohne Browser-APIs)
  storage/    RecipeRepository-Interface und Implementierungen
  import/     AI-Import: Schema, Parser, Prompt
  backup/     Export und Import aller Daten
  features/   library, recipe, editor, cooking, import, settings
  ui/         wiederverwendbare Bausteine
  styles/     tokens.css, global.css
  app/        Router, Layout, Provider
```

**Kernprinzip:** Die UI spricht nur mit dem `RecipeRepository`-Interface, nie direkt mit IndexedDB.

## Konventionen

- Oberfläche und Kommentare auf Deutsch, Bezeichner im Code auf Englisch.
- Farben, Abstände, Radien und Dauern nur über Tokens aus `src/styles/tokens.css`.
  Farben als `light-dark(hell, dunkel)`.
- Mobile-first-Bedienbarkeit: Touch-Ziele ≥ 44 px, sichtbarer Fokus, `prefers-reduced-motion`.
- Hover nur hinter `(hover: hover) and (pointer: fine)`, dazu ein `:active`-Zustand.
- Jede Seite benennt den Tab mit `useDocumentTitle`.
- `Ingredient.amountMax` ergänzt das Datenmodell des Plans um Bereiche („2-3 Eier“).

## Tests

Getestet wird **Logik mit echtem Fehlerrisiko**, nicht Framework-Verhalten oder triviale Getter.
Bewusst nicht: reines Styling, Router-Konfiguration, Snapshot-Tests ganzer Seiten.
Tests liegen neben dem Code (`name.test.ts` bzw. `name.test.tsx`).
