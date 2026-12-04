import { describe, expect, it } from 'vitest'
import { fitWithin } from './imageSize'

describe('fitWithin', () => {
  it('verkleinert an der längeren Kante, quer wie hoch', () => {
    expect(fitWithin(4000, 3000)).toEqual({ width: 1200, height: 900 })
    expect(fitWithin(3000, 4000)).toEqual({ width: 900, height: 1200 })
  })

  it('vergrößert nicht und wird nie null Pixel breit', () => {
    expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 })
    expect(fitWithin(10000, 2)).toEqual({ width: 1200, height: 1 })
  })
})
