const collator = new Intl.Collator('de', { sensitivity: 'base' })

/**
 * Hängt Tags an (auch mehrere, durch Komma getrennt). Doppelte werden ohne Rücksicht
 * auf Groß-/Kleinschreibung verworfen; bekannte Tags behalten ihre Schreibweise.
 */
export function addTags(tags: string[], input: string, known: string[] = []): string[] {
  const result = [...tags]
  const seen = new Set(tags.map((tag) => tag.toLowerCase()))

  for (const part of input.split(',')) {
    const tag = part.trim()
    const key = tag.toLowerCase()
    if (!tag || seen.has(key)) continue
    seen.add(key)
    result.push(known.find((candidate) => candidate.toLowerCase() === key) ?? tag)
  }
  return result
}

/** Alle vergebenen Tags, ohne Doppelte, alphabetisch. */
export function collectTags(recipes: { tags: string[] }[]): string[] {
  return addTags([], recipes.flatMap((recipe) => recipe.tags).join(',')).sort(collator.compare)
}
