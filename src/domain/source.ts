import { sourceSchema, type RecipeSource } from './recipe'

const HAS_SCHEME = /^[a-z][a-z\d+.-]*:/i
const LOOKS_LIKE_DOMAIN = /^[^\s/]+\.[a-z]{2,}(?=$|[/?#:])/i

/**
 * Ergänzt bei „instagram.com/reel/…“ das fehlende https://.
 * Liefert `undefined`, wenn daraus kein http(s)-Link wird.
 */
export function normalizeUrl(input: string): string | undefined {
  const value = input.trim()
  if (/\s/.test(value)) return undefined
  const url = !HAS_SCHEME.test(value) && LOOKS_LIKE_DOMAIN.test(value) ? `https://${value}` : value
  const result = sourceSchema.shape.url.safeParse(url)
  return result.success ? result.data : undefined
}

/** Wie `normalizeUrl`, findet den Link aber auch in geteiltem Text („Schau mal https://…“). */
export function findUrl(input: string): string | undefined {
  const embedded = /https?:\/\/[^\s<>"„“]+/i.exec(input)?.[0].replace(/[.,;:!?)\]]+$/, '')
  return normalizeUrl(input) ?? (embedded ? normalizeUrl(embedded) : undefined)
}

/** `url` muss ein gültiger Link sein, siehe `normalizeUrl`. */
export function detectSourceType(url: string): RecipeSource['type'] {
  const host = new URL(url).hostname.toLowerCase()
  const isInstagram =
    host === 'instagr.am' || host === 'instagram.com' || host.endsWith('.instagram.com')
  return isInstagram ? 'instagram' : 'web'
}
