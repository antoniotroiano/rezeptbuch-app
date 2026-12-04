import type { RecipeSource } from '../domain/recipe'

interface Comparable {
  title: string
  source?: RecipeSource
}

const TRACKING_PARAMS = /^(utm_.+|igsh|igshid|fbclid|gclid)$/i

const titleKey = (title: string) => title.normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim()

/** Zwei Schreibweisen desselben Links (www, Schrägstrich, Tracking) sollen gleich sein. */
function linkKey(url: string): string {
  const { hostname, pathname, searchParams } = new URL(url)
  const host = hostname.replace(/^www\./, '')
  // Bei Instagram bestimmt allein der Pfad den Beitrag.
  if (host === 'instagram.com') searchParams.forEach((_, key) => searchParams.delete(key))
  const params = [...searchParams]
    .filter(([key]) => !TRACKING_PARAMS.test(key))
    .map(([key, value]) => `${key}=${value}`)
    .sort()
  return `${host}${pathname.replace(/\/+$/, '')}?${params.join('&')}`
}

export interface Duplicate<T> {
  match: T
  reason: 'link' | 'title'
}

/** Sucht ein Rezept mit gleichem Link oder gleichem Titel; der Link zählt mehr. */
export function findDuplicate<T extends Comparable>(
  candidate: Comparable,
  others: T[],
): Duplicate<T> | undefined {
  const url = candidate.source?.url
  if (url) {
    const key = linkKey(url)
    const match = others.find((other) => other.source?.url && linkKey(other.source.url) === key)
    if (match) return { match, reason: 'link' }
  }
  const title = titleKey(candidate.title)
  const match = others.find((other) => titleKey(other.title) === title)
  return match && { match, reason: 'title' }
}
