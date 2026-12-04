# Plan: Rezeptbuch-App

## Kontext
Rezepte liegen heute verstreut in Dutzenden Browser-Lesezeichen und gespeicherten Instagram-Reels. Ziel ist eine eigene, schnelle Web-App als **einzige Quelle** für Rezepte: beim Kochen oder Entdecken sofort eintragen, später nur noch dort nachschlagen. Neue Rezepte entstehen auf zwei Wegen: über eine schnelle Eingabemaske oder über einen **AI-Import** (fester Prompt + Rezepttext/Transkript → JSON → Import).

Dieser Plan wird in einer **separaten Session** umgesetzt. Der Projektordner `/Users/antoniotroiano/ClaudeCode/rezeptbuch-app` ist aktuell leer (noch kein Git-Repo).

### Getroffene Entscheidungen
| Thema | Entscheidung |
|---|---|
| Sprache/Stack | TypeScript (strict), React + Vite |
| Speicher v1 | IndexedDB (dauerhaft im Browser), über austauschbare Repository-Schnittstelle |
| Import-Format | JSON mit festem Schema (Datei oder Einfügen aus Zwischenablage) |
| Fotos | Ein Titelbild pro Rezept, clientseitig verkleinert, in IndexedDB |
| Design | Modern, elegant, ruhig; Hell + Dunkel automatisch, manuell umschaltbar |
| Extras | Portionsrechner, Kochmodus, Backup Export/Import, PWA |
| Hosting | GitHub Pages via GitHub Actions |
| v2 | Firebase: **neues Projekt im bestehenden Konto** |

---

## Tech-Stack
- **Vite + React 18/19 + TypeScript** (`strict: true`)
- **React Router** (HashRouter → keine 404-Probleme auf GitHub Pages)
- **Zod**: Schema für Rezept + Import-Validierung (eine Quelle der Wahrheit, Typen per `z.infer`)
- **idb** (kleiner Promise-Wrapper für IndexedDB)
- **Styling**: CSS Modules + CSS Custom Properties (Design-Tokens), kein UI-Kit → volle Kontrolle über den eleganten Look. Alternative falls gewünscht: Tailwind v4.
- **Icons**: lucide-react (schlicht, linienbasiert)
- **Schrift**: z. B. „Inter“ für UI + eine Serif („Fraunces“ oder „Newsreader“) für Rezepttitel — selbst gehostet über `@fontsource`
- **vite-plugin-pwa** für Manifest + Service Worker
- **Tests**: Vitest + @testing-library/react + `fake-indexeddb`
- **Qualität**: ESLint (typescript-eslint), Prettier

---

## Datenmodell (`src/domain/recipe.ts`)
```ts
Recipe {
  id: string            // crypto.randomUUID()
  title: string
  description?: string
  servings: number      // Basis für Portionsrechner
  prepMinutes?: number
  cookMinutes?: number
  ingredients: IngredientGroup[]   // z. B. "Teig", "Füllung"; meist eine Gruppe ohne Namen
  steps: string[]
  tags: string[]        // frei, z. B. "vegetarisch", "schnell", "Pasta"
  category?: 'Frühstück'|'Hauptgericht'|'Beilage'|'Dessert'|'Backen'|'Snack'|'Getränk'|'Sonstiges'
  source?: { type: 'instagram'|'web'|'buch'|'eigenes'|'sonstiges', url?: string, note?: string }
  imageId?: string      // Verweis auf Blob im Store "images"
  notes?: string        // eigene Anmerkungen ("weniger Salz")
  rating?: 1..5
  favorite: boolean
  lastCookedAt?: string
  createdAt: string; updatedAt: string
  schemaVersion: 1
}
Ingredient { amount?: number, unit?: string, name: string, note?: string }  // "2 EL Olivenöl (extra vergine)"
```
Mengen werden **strukturiert** gespeichert (Zahl + Einheit + Name), sonst funktioniert der Portionsrechner nicht. Die Eingabemaske nimmt aber Freitext entgegen und parst ihn (siehe unten).

---

## Architektur & Ordnerstruktur
```
src/
  domain/        recipe.ts (Zod-Schemas, Typen), scaling.ts, ingredientParser.ts, search.ts, units.ts
  storage/       RecipeRepository.ts (Interface), IndexedDbRecipeRepository.ts, ImageStore.ts
  import/        importSchema.ts, parseImport.ts, aiPrompt.ts (der vorgegebene Prompt als Text)
  backup/        exportBackup.ts, importBackup.ts
  features/
    library/     Übersicht, Suche, Filter
    recipe/      Detailansicht, Portionsrechner
    editor/      Eingabemaske (neu/bearbeiten)
    cooking/     Kochmodus
    import/      Import-Seite (Prompt kopieren, JSON einfügen/hochladen, Vorschau)
    settings/    Theme, Backup
  ui/            Button, Input, TagInput, Sheet, Toast, EmptyState …
  styles/        tokens.css, global.css
  app/           Router, Layout, RepositoryProvider (React Context)
```
**Kernprinzip:** UI spricht nur mit `RecipeRepository` (`list`, `get`, `save`, `delete`, `saveImage`, `getImage`). v1 = `IndexedDbRecipeRepository`, v2 = `FirestoreRecipeRepository` — die UI bleibt unverändert.

---

## Funktionen v1

### 1. Bibliothek (Startseite)
- Karten-Grid mit Titelbild, Titel, Zeit, Tags; ohne Bild ein ruhiger typografischer Platzhalter
- Suchfeld (Titel, Zutaten, Tags; tolerant gegenüber Umlauten/Groß-Kleinschreibung)
- Filter-Chips: Kategorie, Tags, Favoriten; Sortierung: zuletzt hinzugefügt / zuletzt gekocht / A–Z
- Prominenter „+“-Button (mobil unten rechts) → Schnelleingabe

### 2. Eingabemaske (Fokus: schnell)
- **Minimal-Pflicht: nur Titel.** Alles andere optional → ein Instagram-Fund ist in 10 Sekunden gespeichert (Titel + Link), Details später.
- Zutaten als **ein Textfeld, eine Zeile pro Zutat** („200 g Mehl“, „1/2 TL Salz“, „Salz nach Geschmack“); Parser macht daraus strukturierte Daten, Vorschau darunter zeigt die Erkennung.
- Schritte ebenfalls ein Textfeld, eine Zeile/Absatz pro Schritt.
- Link-Feld erkennt automatisch Instagram vs. Webseite.
- Tag-Eingabe mit Vorschlägen aus vorhandenen Tags.
- Foto: Upload/Kamera, wird im Browser auf ~1200 px verkleinert (Canvas → WebP/JPEG).
- Speichern mit `Cmd/Ctrl+Enter`; Warnung bei ungespeicherten Änderungen.

### 3. Detailansicht
- Zutaten links/oben, Schritte rechts/unten (responsiv)
- **Portionsrechner**: +/– bei Portionen skaliert alle Mengen, hübsch gerundet (0,5 → „½“, 1,333 → „1⅓“, g/ml sinnvoll gerundet)
- Buttons: Kochmodus, Bearbeiten, Favorit, Löschen (mit Bestätigung), Quelle öffnen
- „Heute gekocht“ setzt `lastCookedAt`

### 4. Kochmodus
- Vollbild, große Schrift, ein Schritt pro Ansicht, Wischen/Pfeiltasten
- Zutaten abhakbar (Zustand nur temporär)
- **Wake Lock API** hält Bildschirm an (wo unterstützt)

### 5. AI-Import
- Seite zeigt den **vorgegebenen Prompt** mit „Kopieren“-Button.
- Ablauf: Prompt kopieren → in ChatGPT/Claude einfügen + Rezepttext, Link-Inhalt oder Reel-Transkript/Screenshot dazugeben → JSON zurückbekommen → in der App einfügen oder `.json`-Datei hochladen.
- Unterstützt **ein Rezept oder ein Array** (mehrere Lesezeichen auf einmal).
- Robust: entfernt ```json-Codeblöcke und Text drumherum, validiert mit Zod, zeigt verständliche Fehler („Zutat 3: Menge ist kein Zahlwert“).
- **Vorschau** vor dem Speichern, im Editor nachbearbeitbar; Duplikat-Hinweis bei gleichem Titel/Link.
- Prompt-Inhalt (`src/import/aiPrompt.ts`): Rolle, exaktes JSON-Schema mit Beispiel, Regeln (deutsche Sprache, metrische Einheiten bevorzugen, Mengen als Zahl, Brüche als Dezimal, unbekannte Felder weglassen statt erfinden, nur JSON ohne Erklärtext ausgeben, Quell-URL übernehmen falls vorhanden).

### 6. Backup
- Export aller Rezepte inkl. Bilder (Base64) als eine `.json`-Datei mit Datum im Dateinamen
- Import mit Wahl „zusammenführen“ oder „ersetzen“
- Dezenter Hinweis in den Einstellungen, wenn das letzte Backup > 30 Tage her ist (solange keine Cloud-DB existiert)

### 7. PWA
- Manifest, Icons, Offline-Cache der App-Shell → auf dem Handy-Homescreen installierbar
- `navigator.storage.persist()` anfragen, damit der Browser IndexedDB nicht automatisch leert

---

## Design-Richtlinien
- Editorial-Stil wie ein modernes Kochmagazin: viel Weißraum, klare Typo-Hierarchie (Serif-Titel, Sans-UI), dezente Linien statt schwerer Schatten
- Palette „Tinte“: kühles Papierweiß / blaugraues Anthrazit + **eine** Akzentfarbe, Tintenblau (Werte in `src/styles/tokens.css`); kein Creme, Grün oder Orange/Terrakotta; keine Pastell-/Verspieltheit
- Abgerundete, aber zurückhaltende Ecken (6–10 px), ruhige Mikro-Animationen (≤200 ms), `prefers-reduced-motion` respektieren
- Mobile-first; Touch-Ziele ≥ 44 px; Light/Dark über `prefers-color-scheme` + Umschalter (in localStorage gemerkt)
- Barrierefreiheit: ausreichende Kontraste, sichtbarer Fokus, semantisches HTML
- Bei der Umsetzung ggf. Skills `impeccable` / `design-taste-frontend` / `mobile-native` nutzen

---

## Unit Tests (sinnvoll, kein Blödsinn)
Getestet wird **Logik mit echtem Fehlerrisiko**, nicht Framework-Verhalten oder triviale Getter.

| Bereich | Was wird getestet |
|---|---|
| `ingredientParser` | „200 g Mehl“, „1/2 TL Salz“, „1 ½ Tassen“, „2-3 Eier“, „Salz nach Geschmack“ (ohne Menge), Komma-Dezimal „0,5 l“, Notizen in Klammern |
| `scaling` | Verdoppeln/Halbieren, Zutaten ohne Menge bleiben unverändert, Rundung & Bruchdarstellung, Portionen ≥ 1 |
| `parseImport` | gültiges Einzelrezept/Array, JSON in ```-Codeblock mit Text drumherum, fehlende Pflichtfelder → verständliche Fehlermeldung, unbekannte Felder werden ignoriert, Defaults gesetzt |
| `search` / Filter | Treffer in Zutaten & Tags, Umlaute/Groß-Klein, kombinierte Filter |
| Backup | Export → Import ergibt identische Daten (Roundtrip), Merge vs. Replace, ältere `schemaVersion` wird migriert |
| `IndexedDbRecipeRepository` | CRUD gegen `fake-indexeddb`, `updatedAt` wird gesetzt, Löschen entfernt auch das Bild |
| Komponenten (wenige, gezielt) | Editor: Speichern nur mit Titel möglich, Zutaten-Vorschau; Import-Seite: Fehler wird angezeigt, Vorschau → Speichern |
| AI-Prompt | Das Beispiel-JSON im Prompt besteht selbst die Zod-Validierung (verhindert, dass Prompt und Schema auseinanderlaufen) |

Bewusst **nicht** getestet: reines Styling, Router-Konfiguration, Snapshot-Tests ganzer Seiten.

---

## Hosting (GitHub Pages)
- Repo auf GitHub, `vite.config.ts` mit `base: '/<repo-name>/'`
- GitHub Action: install → lint → test → build → deploy auf Pages (Tests müssen grün sein)
- HashRouter, damit Deep-Links ohne Server-Rewrite funktionieren

---

## Arbeitspakete (je Paket eine eigene Session)
Jedes Paket ist in sich abgeschlossen und endet mit grünen Tests, erfolgreichem Build und einem Git-Commit. So bleibt jede Session überschaubar, und du kannst nach jedem Paket die App ausprobieren und nachsteuern.

**Startprompt für jede Session:**
> Lies `docs/plan/rezeptbuch-plan.md` und `CLAUDE.md`. Setze **Paket X** um, nichts aus späteren Paketen. Am Ende: Tests, Lint und Build grün, Status-Checkliste im Plan abhaken.

### Status
- [x] Paket 1: Fundament
- [x] Paket 2: Kern-App
- [x] Paket 3: AI-Import & Backup
- [x] Paket 4: Kochmodus, PWA & Deployment (veröffentlicht; Handy-Test steht aus, siehe [deployment.md](../deployment.md))
- [x] Paket 5: Design-Feinschliff (Mobil-Check auf echtem Gerät steht aus, siehe [deployment.md](../deployment.md))

### Paket 1: Fundament
- `git init`, Vite + React + TS (strict), ESLint/Prettier, Vitest, Ordnerstruktur
- `CLAUDE.md` mit Projektregeln (Stack, Ordnerstruktur, Testphilosophie, Verweis auf diesen Plan)
- Design-Tokens (`tokens.css`), Schriften, Layout-Gerüst, Light/Dark + Umschalter, HashRouter mit leeren Seiten
- Domain: Zod-Schema, `ingredientParser`, `scaling`, `search` **inkl. Tests**
- **Fertig wenn:** App startet mit leerem Layout in Hell und Dunkel, Domain-Tests grün

### Paket 2: Kern-App (nach diesem Paket ist die App im Alltag nutzbar)
- `RecipeRepository`-Interface, `IndexedDbRecipeRepository`, `ImageStore` **inkl. Tests** (fake-indexeddb)
- Eingabemaske (neu/bearbeiten) mit Zutaten-Vorschau, Tags, Link-Erkennung, Foto-Verkleinerung
- Bibliothek mit Suche, Filtern, Sortierung; Detailansicht mit Portionsrechner, Favorit, „Heute gekocht“, Löschen
- Wenige gezielte Komponententests (Editor)
- **Fertig wenn:** Rezept anlegen, finden, skalieren, bearbeiten, löschen; Daten überleben Neustart des Browsers

### Paket 3: AI-Import & Backup
- `aiPrompt.ts`, `parseImport.ts` (Codeblock-Bereinigung, Einzelrezept/Array, Fehlermeldungen), Import-Seite mit Vorschau und Duplikat-Hinweis
- Backup Export/Import (Merge/Replace, Bilder als Base64), Backup-Erinnerung in den Einstellungen
- Tests: Import-Parser, Prompt-Beispiel gegen Schema, Backup-Roundtrip
- **Fertig wenn:** Echtes AI-JSON lässt sich importieren; Backup → DB leeren → Restore ergibt identische Daten

### Paket 4: Kochmodus, PWA & Deployment
- Kochmodus (Schritt-Ansicht, Zutaten abhaken, Wake Lock)
- PWA (Manifest, Icons, Service Worker), `navigator.storage.persist()`
- GitHub-Repo, Action (lint → test → build → Pages), `base`-Pfad in Vite
- **Fertig wenn:** App läuft unter der GitHub-Pages-URL, ist auf dem Handy installierbar und startet offline

### Paket 5: Design-Feinschliff
- Durchgang mit Skills `impeccable` / `mobile-native` / `break-ui`: Typografie, Abstände, leere Zustände, Mikro-Animationen, lange Titel und Grenzfälle
- Barrierefreiheit (Kontrast, Fokus, Tastatur), Mobil-Check auf echtem Gerät
- **Fertig wenn:** Keine offenen Darstellungsfehler, Lighthouse PWA/Accessibility ohne grobe Mängel

---

## Version 2: Firebase (Ausblick, nicht Teil von v1)
- **Neues Firebase-Projekt im bestehenden Google-Konto** (Spark/kostenlos). Das Limit gilt für die Anzahl der Projekte pro Konto, nicht für Apps; vor Anlage in der Konsole prüfen, wie viele Projekte frei sind (bei Bedarf Quota-Erhöhung beantragen). Ein zweites Konto ist voraussichtlich nicht nötig.
- **Firebase Auth** (Google-Login), **Firestore** für Rezepte unter `users/{uid}/recipes/{id}`, Security Rules: nur eigener `uid`
- **Bilder**: Firebase Storage benötigt inzwischen i. d. R. den Blaze-Plan (Pay-as-you-go mit Free-Kontingent) → vor v2 prüfen; Alternative: kleine komprimierte Bilder als Base64 direkt in Firestore (Dokumentlimit 1 MiB) oder Bilder lokal lassen
- `FirestoreRecipeRepository` implementiert dasselbe Interface; einmalige Migration „lokale Rezepte in Cloud übernehmen“ über die bestehende Backup-Logik
- Firestore-Offline-Persistenz ersetzt dann IndexedDB als lokalen Cache
- Firebase-Web-Config ist nicht geheim (Schutz über Security Rules + App Check), darf also im GitHub-Pages-Build liegen

### Weitere Ideen für später (nicht eingeplant)
- Einkaufsliste aus mehreren Rezepten
- Wochenplan
- „Was koche ich heute?“-Zufallsvorschlag aus Favoriten
- Direkter AI-Import per API (statt Copy-Paste) — erfordert API-Key und damit ein Backend/Proxy

---

## Verifikation (für die Umsetzungs-Session)
- `npm run test` — alle Unit Tests grün
- `npm run lint` und `npm run build` ohne Fehler
- `npm run dev` und im Browser manuell: Rezept mit nur Titel + Instagram-Link anlegen; vollständiges Rezept mit Foto anlegen; Portionen ändern; Kochmodus durchklicken; Prompt kopieren, mit echter AI ein JSON erzeugen und importieren; Backup exportieren, IndexedDB leeren, Backup importieren
- Seite neu laden / Browser neu starten → Daten bleiben erhalten
- Light/Dark sowie Mobil-Viewport (375 px) prüfen
- Nach Deployment: GitHub-Pages-URL aufrufen, PWA auf dem Handy installieren, Offline-Start testen
