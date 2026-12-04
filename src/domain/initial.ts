const graphemes = new Intl.Segmenter('de', { granularity: 'grapheme' })

// Buchstabe, Ziffer oder Emoji; Anführungszeichen, Klammern und Leerraum zählen nicht.
const MEANINGFUL = /[\p{L}\p{N}\p{Extended_Pictographic}\p{Regional_Indicator}]/u

/** Das Zeichen für den Bild-Platzhalter, ohne zusammengesetzte Emojis zu zerlegen. */
export function titleInitial(title: string): string {
  for (const { segment } of graphemes.segment(title)) {
    if (!MEANINGFUL.test(segment)) continue
    // „ß“ würde großgeschrieben zu zwei Buchstaben.
    return segment === 'ß' ? segment : segment.toLocaleUpperCase('de')
  }
  return ''
}
