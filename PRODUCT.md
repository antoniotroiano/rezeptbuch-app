# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Eine Person: Wer die App baut, nutzt sie auch selbst, und sonst niemand. Die Adresse auf GitHub Pages
ist zwar öffentlich erreichbar, die App muss sich aber Fremden nicht erklären.

Die wichtigste Situation ist **Kochen am Handy**: in der Küche ein Rezept finden, Mengen ablesen und
Schritt für Schritt mitkochen. Meistens passiert das direkt in der Rezeptansicht, nicht im
Kochmodus. Stehen sich zwei Anforderungen im Weg, gewinnt diese Situation.

Daneben gibt es zwei weitere Aufgaben: einen Fund (Instagram, Webseite) schnell erfassen, bevor er
verloren geht, und in der Sammlung stöbern, um zu entscheiden, was es zu essen gibt.

## Product Purpose

Die Rezepte lagen verstreut in Browser-Lesezeichen und gespeicherten Instagram-Reels. Die App ist die
**einzige Quelle**: beim Kochen oder Entdecken sofort eintragen, später nur noch dort nachschlagen.

Gelungen ist sie, wenn neue Funde dort landen statt in Lesezeichen und beim Kochen nirgendwo anders
gesucht werden muss.

## Positioning

Ein eigenes Rezeptbuch ohne Konto und Server: Die Daten liegen im Browser des Geräts. Der AI-Import
braucht keinen API-Schlüssel, weil ein fester Prompt in ChatGPT oder Claude kopiert und die Antwort
in die App eingefügt wird.

## Operating Context

- Als PWA auf dem Home-Bildschirm installiert, auch offline nutzbar.
- Erfassen auf zwei Wegen: schnelle Eingabemaske (nur der Titel ist Pflicht) oder AI-Import aus
  Rezepttext, Transkript oder Screenshot.
- Gekocht wird meist in der Rezeptansicht; der Bildschirm bleibt dort an.
- Daneben gibt es den Kochmodus: ein Schritt pro Ansicht, Zutaten zum Abhaken, Bildschirm an.
- Backup als Datei ist der Weg, Daten zu sichern und auf ein anderes Gerät zu bringen. Auf iOS hat
  die installierte App einen eigenen Speicher, getrennt von Safari.

## Capabilities and Constraints

- Vorhanden: Bibliothek mit Suche (Titel, Zutaten, Tags), Filtern und Sortierung; Detailansicht mit
  Portionsrechner, Favorit, „Heute gekocht“ und Quellenlink; Editor mit Foto; Kochmodus; AI-Import
  mit Vorschau und Duplikat-Hinweis; Backup mit Zusammenführen oder Ersetzen; Hell und Dunkel,
  automatisch oder manuell.
- Statisches Hosting auf GitHub Pages, kein Backend. Technik und Konventionen stehen in
  [CLAUDE.md](CLAUDE.md), Datenmodell und Funktionsumfang im
  [Plan](docs/plan/rezeptbuch-plan.md).
- Die UI spricht nur mit dem `RecipeRepository`-Interface, damit sich der Speicher austauschen lässt.
- Ausblick, nicht Teil von v1: Firebase mit Login und Synchronisation. Ideen ohne Einplanung:
  Einkaufsliste, Wochenplan, Zufallsvorschlag, AI-Import per API.
- Offen: Der Test auf einem echten Handy steht noch aus (siehe
  [Deployment](docs/deployment.md)).

## Brand Commitments

- Name: **Rezeptbuch**.
- Oberfläche auf Deutsch.
- Verbindlich ausgeschlossen: Creme, Grün, Orange und Terrakotta, Pastelliges und Verspieltes.
- Nicht verbindlich: Das heutige Tintenblau und die Palette „Tinte“ sind der aktuelle Stand und
  dürfen ersetzt werden.

## Evidence on Hand

- App-Icons in `public/` (Quelle `public/favicon.svg`).
- Ein Beispielrezept im Import-Prompt (`src/import/aiPrompt.ts`).
- Echte Rezepte und Fotos liegen nur im Browser und nicht im Repository. Für Entwürfe und Tests sind
  Beispieldaten nötig, die als solche erkennbar bleiben.

## Product Principles

1. **Die Küche entscheidet.** Lesen und Bedienen beim Kochen am Handy geht vor allem anderen.
2. **Erfassen darf nichts kosten.** Ein Titel genügt, Details können später folgen.
3. **Die Daten dürfen nicht verloren gehen.** Eingaben, Updates und Speicherwechsel schützen den
   Bestand; Backup bleibt einfach.
4. **Nichts erfinden.** Beim Import fehlen unbekannte Angaben lieber, als geraten zu werden.
5. **Für eine Person gebaut.** Keine Einführung, Konten oder Funktionen für ein Publikum, das es nicht
   gibt.

## Accessibility & Inclusion

Kein besonderer Bedarf über die bestehenden Regeln hinaus: Touch-Ziele ≥ 44 px, sichtbarer Fokus,
ausreichende Kontraste, semantisches HTML, `prefers-reduced-motion`.
