import { describe, expect, it } from 'vitest'
import { detectSourceType, normalizeUrl } from './source'

describe('normalizeUrl', () => {
  it.each([
    ['instagram.com/reel/abc', 'https://instagram.com/reel/abc'],
    ['  http://example.com/a?b=1 ', 'http://example.com/a?b=1'],
  ])('%s', (input, expected) => {
    expect(normalizeUrl(input)).toBe(expected)
  })

  it.each(['javascript:alert(1)', 'Omas Buch', 'mehl', 'ftp://example.com'])(
    'lehnt „%s“ ab',
    (input) => {
      expect(normalizeUrl(input)).toBeUndefined()
    },
  )
})

describe('detectSourceType', () => {
  it('unterscheidet Instagram von anderen Seiten, auch bei ähnlichen Namen', () => {
    expect(detectSourceType('https://www.instagram.com/p/x')).toBe('instagram')
    expect(detectSourceType('https://instagr.am/p/x')).toBe('instagram')
    expect(detectSourceType('https://notinstagram.com/p/x')).toBe('web')
    expect(detectSourceType('https://example.com/instagram.com')).toBe('web')
  })
})
