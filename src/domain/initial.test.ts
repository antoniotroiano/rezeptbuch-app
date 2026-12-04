import { describe, expect, it } from 'vitest'
import { titleInitial } from './initial'

describe('titleInitial', () => {
  it('nimmt den ersten Buchstaben groß', () => {
    expect(titleInitial('apfelkuchen')).toBe('A')
    expect(titleInitial('Đặng-Suppe')).toBe('Đ')
  })

  it('lässt zusammengesetzte Emojis ganz', () => {
    expect(titleInitial('👩🏽‍🍳 Omas Kuchen')).toBe('👩🏽‍🍳')
    expect(titleInitial('🇮🇹 Risotto')).toBe('🇮🇹')
  })

  it('überspringt Satzzeichen und Leerraum', () => {
    expect(titleInitial('  „Omas“ Kuchen')).toBe('O')
    expect(titleInitial('(5-Minuten) Brot')).toBe('5')
  })

  it('bleibt bei einem Zeichen oder leer', () => {
    expect(titleInitial('ßpezial')).toBe('ß')
    expect(titleInitial('…')).toBe('')
  })
})
