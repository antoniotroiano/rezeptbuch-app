import { describe, expect, it } from 'vitest'
import { addTags, collectTags, countTags, tagsByUse } from './tags'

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

describe('countTags', () => {
  it('zählt je Rezept ohne Rücksicht auf die Schreibweise und behält gewählte Tags', () => {
    const recipes = [{ tags: ['Zimt', 'Brot'] }, { tags: ['zimt'] }]

    expect(countTags(recipes, ['ZIMT', 'vegan'])).toEqual([
      { tag: 'Brot', count: 1 },
      { tag: 'vegan', count: 0 },
      { tag: 'Zimt', count: 2 },
    ])
  })
})

describe('tagsByUse', () => {
  it('stellt häufige Tags voran, bei Gleichstand alphabetisch', () => {
    const recipes = [{ tags: ['vegan', 'Pasta'] }, { tags: ['Pasta', 'Brot'] }]

    expect(tagsByUse(recipes)).toEqual(['Pasta', 'Brot', 'vegan'])
  })
})
