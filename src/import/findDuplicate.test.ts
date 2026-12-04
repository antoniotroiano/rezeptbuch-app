import { describe, expect, it } from 'vitest'
import { findDuplicate } from './findDuplicate'

const web = (url: string) => ({ type: 'web' as const, url })
const stored = [
  { title: 'Käsekuchen', source: web('https://www.instagram.com/reel/abc/?igsh=1') },
  { title: 'Video', source: web('https://youtube.com/watch?v=eins') },
]

describe('findDuplicate', () => {
  it('erkennt denselben Titel trotz anderer Schreibweise', () => {
    expect(findDuplicate({ title: '  KÄSEKUCHEN ' }, stored)?.reason).toBe('title')
    expect(findDuplicate({ title: 'Kasekuchen' }, stored)).toBeUndefined()
  })

  it('erkennt denselben Link ohne www, Schrägstrich und Tracking', () => {
    const duplicate = findDuplicate(
      { title: 'Anders', source: web('https://instagram.com/reel/abc?igsh=2') },
      stored,
    )

    expect(duplicate?.match.title).toBe('Käsekuchen')
    expect(duplicate?.reason).toBe('link')
  })

  it('hält Links mit anderem Parameter auseinander', () => {
    expect(
      findDuplicate({ title: 'Neu', source: web('https://youtube.com/watch?v=zwei') }, stored),
    ).toBeUndefined()
  })
})
