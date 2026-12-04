import { describe, expect, it } from 'vitest'
import { AI_PROMPT, AI_PROMPT_EXAMPLE } from './aiPrompt'
import { importRecipeSchema } from './importSchema'
import { parseImport } from './parseImport'

describe('AI-Prompt', () => {
  it('enthält ein Beispiel, das der Import unverändert annimmt', () => {
    // Unbekannte Felder würden verworfen und fielen im Vergleich auf.
    expect(parseImport(AI_PROMPT)).toEqual({ ok: true, recipes: [AI_PROMPT_EXAMPLE] })
  })

  it('zeigt im Beispiel jedes Feld, das der Import annimmt', () => {
    for (const field of Object.keys(importRecipeSchema.shape)) {
      expect(AI_PROMPT).toContain(`"${field}":`)
    }
  })
})
