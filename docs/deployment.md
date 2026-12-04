# Deployment auf GitHub Pages

Die Action [.github/workflows/deploy.yml](../.github/workflows/deploy.yml) läuft bei jedem Push auf
`main`: installieren → lint → test → build → Pages. Veröffentlicht wird nur, wenn alles grün ist.

## Einmalig einrichten

1. Leeres GitHub-Repository `rezeptbuch-app`. Im kostenlosen Tarif gibt es Pages nur für
   öffentliche Repositories.
2. Im Repository unter **Settings → Pages → Build and deployment → Source** „GitHub Actions“ wählen,
   am besten vor dem ersten Push.
3. Committen und pushen (z. B. in GitHub Desktop).
4. Unter **Actions** den Lauf abwarten. Die App liegt dann unter
   `https://<benutzer>.github.io/rezeptbuch-app/`. War Pages beim Push noch nicht eingestellt, den
   fehlgeschlagenen Lauf mit **Re-run all jobs** wiederholen.

Den Unterpfad übernimmt die Action von GitHub; ein anderer Repository-Name funktioniert ohne
Änderung. Nur der Standardwert für lokale Builds steht in `vite.config.ts`.

## Danach prüfen

- Auf dem Handy installieren: iOS in Safari über **Teilen → Zum Home-Bildschirm**, Android in Chrome
  über **Menü → App installieren**.
- Die installierte App einmal öffnen, dann im Flugmodus erneut starten.
- Ein Rezept öffnen, auch im Kochmodus: der Bildschirm bleibt an.
- Bedienung am echten Gerät, was kein Emulator zeigt:
  - Antippen gibt sofort Rückmeldung, ohne grauen Blitz und ohne hängenbleibenden Hover.
  - Die Filter-Chips lassen sich seitlich wischen, ohne dass die Seite mitwandert.
  - Im Kochmodus lädt ein Wisch nach unten nicht neu; Querformat bleibt gut lesbar.
  - Im Editor bleibt das aktive Feld bei offener Tastatur sichtbar.

## Gut zu wissen

- Daten liegen je Adresse im Browser. Rezepte aus der lokalen Entwicklung kommen per Backup
  (Einstellungen) auf die veröffentlichte App.
- Auf iOS hat die installierte App einen eigenen Speicher, getrennt von Safari: erst installieren,
  dann Rezepte eintragen oder ein Backup einspielen.
- Nach einem Deployment holt sich die App die neue Version selbst, beim Öffnen oder Zurückkehren,
  und lädt sich in Übersicht oder Detailansicht neu. Im Editor, Kochmodus, Import und in den
  Einstellungen wartet sie, bis man die Seite verlässt. Das Symbol auf dem Home-Bildschirm muss
  dafür nicht neu angelegt werden.
- Offline testen geht nur mit dem Build (`npm run build`, dann `npm run preview`), nicht mit
  `npm run dev`.
