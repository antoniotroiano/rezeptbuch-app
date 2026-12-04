import { describe, expect, it } from 'vitest'
import { addTags, collectTags } from './tags'

describe('addTags', () => {
  it('trennt an Kommas, verwirft Doppelte und nutzt die bekannte Schreibweise', () => {
    expect(addTags(['Pasta'], 'pasta, , Vegetarisch,schnell', ['vegetarisch'])).toEqual([
      'Pasta',
      'vegetarisch',
      'schnell',
    ])
  })
})

describe('collectTags', () => {
  it('sammelt ohne Doppelte und sortiert deutsch', () => {
    const recipes = [{ tags: ['Zimt', 'Äpfel'] }, { tags: ['zimt', 'Brot'] }]

    expect(collectTags(recipes)).toEqual(['Äpfel', 'Brot', 'Zimt'])
  })
})
