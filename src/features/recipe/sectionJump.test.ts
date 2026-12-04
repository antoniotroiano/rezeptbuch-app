import { describe, expect, it } from 'vitest'
import { jumpToSection, sectionAt } from './sectionJump'

const starts = { ingredients: 200, steps: 900 }

describe('sectionAt', () => {
  it('zählt die Zubereitung ab ihrem Anfang, auch bei gebrochenen Scrollständen', () => {
    expect(sectionAt(898, starts, false)).toBe('ingredients')
    expect(sectionAt(899.5, starts, false)).toBe('steps')
  })

  it('zählt am Seitenende die Zubereitung, auch wenn sie nicht bis oben reicht', () => {
    expect(sectionAt(600, starts, true)).toBe('steps')
    // Passt alles auf den Bildschirm, ist man trotzdem am Anfang.
    expect(sectionAt(0, starts, true)).toBe('ingredients')
  })
})

describe('jumpToSection', () => {
  it('kehrt nach dem Nachsehen einer Menge an dieselbe Stelle zurück', () => {
    const away = jumpToSection('ingredients', 'steps', 1400, starts, {})
    expect(away.top).toBe(200)

    const back = jumpToSection('steps', 'ingredients', 350, starts, away.memory)
    expect(back.top).toBe(1400)
    expect(jumpToSection('ingredients', 'steps', 1400, starts, back.memory).top).toBe(350)
  })

  it('springt beim offenen Abschnitt an dessen Anfang', () => {
    expect(jumpToSection('steps', 'steps', 1400, starts, { steps: 1200 }).top).toBe(900)
  })

  it('merkt sich nichts oberhalb der Zutaten', () => {
    const away = jumpToSection('steps', 'ingredients', 0, starts, { ingredients: 350 })
    expect(jumpToSection('ingredients', 'steps', 900, starts, away.memory).top).toBe(200)
  })

  it('verwirft eine Stelle, die nicht mehr im Abschnitt liegt', () => {
    expect(jumpToSection('ingredients', 'steps', 900, starts, { ingredients: 950 }).top).toBe(200)
    expect(jumpToSection('steps', 'ingredients', 300, starts, { steps: 600 }).top).toBe(900)
  })
})
