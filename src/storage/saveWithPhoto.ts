import type { Recipe } from '../domain/recipe'
import type { RecipeRepository } from './RecipeRepository'

/** Speichert ein Rezept samt neuem Foto. Scheitert das Rezept, bleibt auch das Foto nicht liegen. */
export async function saveWithPhoto(
  repository: RecipeRepository,
  recipe: Recipe,
  photo: Blob | undefined,
): Promise<Recipe> {
  if (!photo) return repository.save(recipe)
  const imageId = await repository.saveImage(photo)
  try {
    return await repository.save({ ...recipe, imageId })
  } catch (error) {
    // Das Aufräumen darf den eigentlichen Fehler nicht verdecken.
    await repository.deleteImage(imageId).catch((cause: unknown) => console.warn(cause))
    throw error
  }
}
