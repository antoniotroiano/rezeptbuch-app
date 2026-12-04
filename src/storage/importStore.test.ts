// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { recipeSchema } from '../domain/recipe'
import { EMPTY_IMPORT, readImport, writeImport, type ImportState } from './importStore'

afterEach(() => {
  localStorage.clear()
  vi.restoreAllMocks()
})

const now = '2026-03-01T10:00:00.000Z'
const recipe = recipeSchema.parse({ id: 'a', title: 'Suppe', createdAt: now, updatedAt: now })
const state: ImportState = {
  ...EMPTY_IMPORT,
  text: '{"title": "Suppe"}',
  entries: [{ recipe, discarded: false, servingsAssumed: true, photoLost: false }],
}

describe('importStore', () => {
  it('sichert den Stand und vermerkt ein Foto, das nicht mitkommt', () => {
    const entries = [{ ...state.entries[0]!, photo: new Blob(['x']) }]

    expect(writeImport({ ...state, entries })).toBe(true)

    expect(readImport()).toEqual({
      ...state,
      entries: [{ ...state.entries[0], photoLost: true }],
    })
  })

  it('räumt auf, wenn nichts Angefangenes mehr da ist', () => {
    writeImport(state)
    writeImport(EMPTY_IMPORT)

    expect(localStorage.length).toBe(0)
  })

  it('übergeht Unlesbares', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    localStorage.setItem('rezeptbuch.import', '{"text": 1}')

    expect(readImport()).toBeUndefined()
  })

  it('meldet, wenn sich nichts sichern lässt', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('voll')
    })

    expect(writeImport(state)).toBe(false)
  })
})
