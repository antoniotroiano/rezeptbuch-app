import 'fake-indexeddb/auto'
import { describe, expect, it, vi } from 'vitest'
import { recipeSchema } from '../domain/recipe'
import { IndexedDbRecipeRepository } from './IndexedDbRecipeRepository'
import { saveWithPhoto } from './saveWithPhoto'

const now = new Date().toISOString()
const recipe = recipeSchema.parse({ id: 'a', title: 'Suppe', createdAt: now, updatedAt: now })

describe('saveWithPhoto', () => {
  it('lässt kein Foto liegen, wenn das Rezept nicht gespeichert wird', async () => {
    const repository = new IndexedDbRecipeRepository(crypto.randomUUID())
    const saveImage = vi.spyOn(repository, 'saveImage')
    vi.spyOn(repository, 'save').mockRejectedValue(new Error('voll'))

    await expect(saveWithPhoto(repository, recipe, new Blob(['bild']))).rejects.toThrow('voll')

    const imageId = (await saveImage.mock.results[0]?.value) as string
    expect(await repository.getImage(imageId)).toBeUndefined()
  })
})
