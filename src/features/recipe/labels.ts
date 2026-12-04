import type { RecipeSource } from '../../domain/recipe'

export const SOURCE_LABELS: Record<RecipeSource['type'], string> = {
  instagram: 'Instagram',
  web: 'Webseite',
  buch: 'Buch',
  eigenes: 'Eigenes Rezept',
  sonstiges: 'Sonstiges',
}
