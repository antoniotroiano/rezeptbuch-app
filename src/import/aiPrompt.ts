import { CATEGORIES, DEFAULT_SERVINGS, SOURCE_TYPES } from '../domain/recipe'
import type { ImportedRecipe } from './importSchema'

/** Beispiel im Prompt. Ein Test stellt sicher, dass der Import es unverändert annimmt. */
export const AI_PROMPT_EXAMPLE: ImportedRecipe = {
  title: 'Zitronen-Pasta',
  description: 'Schnelle Pasta mit cremiger Zitronensoße.',
  servings: 2,
  prepMinutes: 5,
  cookMinutes: 15,
  ingredients: [
    {
      items: [
        { amount: 200, unit: 'g', name: 'Spaghetti' },
        { amount: 1, name: 'Zitrone', note: 'unbehandelt' },
        { amount: 2, amountMax: 3, unit: 'EL', name: 'Olivenöl' },
        { name: 'Salz', note: 'nach Geschmack' },
      ],
    },
    { name: 'Zum Servieren', items: [{ amount: 0.5, unit: 'Bund', name: 'Basilikum' }] },
  ],
  steps: [
    'Spaghetti in Salzwasser bissfest kochen, eine Tasse Kochwasser aufheben.',
    'Zitronenschale abreiben, Saft auspressen und beides mit dem Olivenöl verrühren.',
    'Pasta mit der Soße und etwas Kochwasser mischen, mit Basilikum servieren.',
  ],
  tags: ['Pasta', 'vegetarisch', 'schnell'],
  category: 'Hauptgericht',
  source: { type: 'web', url: 'https://example.com/zitronen-pasta' },
  notes: 'Parmesan passt gut dazu.',
}

const list = (values: readonly string[]) => values.map((value) => `"${value}"`).join(', ')

export const AI_PROMPT = `Du bist ein sorgfältiger Rezept-Assistent. Wandle das Rezept, das ich dir gebe (Text, Linkinhalt, Transkript oder Screenshot), in JSON für meine Rezept-App um.

Felder eines Rezepts (nur "title" ist Pflicht):
- title: Name des Gerichts
- description: ein bis zwei Sätze
- servings: Portionen als ganze Zahl ab 1 (ohne Angabe: ${DEFAULT_SERVINGS})
- prepMinutes, cookMinutes: Vorbereitungs- und Koch-/Backzeit in ganzen Minuten
- ingredients: Liste von Zutatengruppen, jede mit "items" und optional "name" (z. B. Teig, Füllung). Gibt es keine Abschnitte, nimm genau eine Gruppe ohne Namen.
- je Zutat: name (Pflicht), amount (Zahl größer 0), amountMax (nur bei Bereichen wie 2-3), unit (z. B. g, kg, ml, l, TL, EL, Prise), note (Zusatz wie "gehackt" oder "nach Geschmack")
- steps: Liste der Arbeitsschritte, je Eintrag ein Schritt, ohne Nummerierung
- tags: kurze Schlagwörter
- category: eine von ${list(CATEGORIES)}
- source: Objekt mit type (eines von ${list(SOURCE_TYPES)}), url und note (z. B. Buchtitel)
- notes: Tipps und Hinweise

Beispiel:
\`\`\`json
${JSON.stringify(AI_PROMPT_EXAMPLE, null, 2)}
\`\`\`

Regeln:
- Schreibe auf Deutsch und übersetze, falls nötig.
- Verwende metrische Einheiten; rechne Cups, Ounces, Fahrenheit usw. um.
- Mengen sind Zahlen, keine Texte. Brüche als Dezimalzahl (1/2 wird 0.5).
- Erfinde nichts. Lass Felder weg, zu denen die Vorlage nichts sagt.
- Übernimm die Quell-URL, falls eine vorhanden ist.
- Bei mehreren Rezepten antworte mit einer JSON-Liste solcher Objekte.
- Antworte nur mit dem JSON, ohne Erklärtext.

Hier ist das Rezept:
`
