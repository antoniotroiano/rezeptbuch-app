import { describe, expect, it } from 'vitest'
import { parseServings, swipeStep } from './cooking'

describe('parseServings', () => {
  it('nimmt die Portionen aus der URL und sonst die des Rezepts', () => {
    expect(parseServings('6', 4)).toBe(6)
    expect(parseServings(null, 4)).toBe(4)
    expect(parseServings('', 4)).toBe(4)
    expect(parseServings('viele', 4)).toBe(4)
  })

  it('hält auch unsinnige Zahlen bei mindestens einer ganzen Portion', () => {
    expect(parseServings('0', 4)).toBe(1)
    expect(parseServings('-3', 4)).toBe(1)
    expect(parseServings('2.6', 4)).toBe(3)
  })
})

describe('swipeStep', () => {
  it('blättert beim Wischen nach links vor und nach rechts zurück', () => {
    expect(swipeStep(-80, 10)).toBe(1)
    expect(swipeStep(80, -10)).toBe(-1)
  })

  it('ignoriert Tippen und senkrechtes Scrollen', () => {
    expect(swipeStep(-20, 0)).toBe(0)
    expect(swipeStep(-60, 90)).toBe(0)
  })
})
