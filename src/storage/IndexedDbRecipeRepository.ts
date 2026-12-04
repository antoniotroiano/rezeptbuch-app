import { recipeSchema, type Recipe } from '../domain/recipe'
import { openDatabase, type Database } from './database'
import { ImageStore } from './ImageStore'
import type { RecipeRepository, RecipeSnapshot, RestoreMode } from './RecipeRepository'

export class IndexedDbRecipeRepository implements RecipeRepository {
  private readonly name: string
  private readonly images = new ImageStore(() => this.database())
  private connection?: Promise<Database>

  constructor(name = 'rezeptbuch') {
    this.name = name
  }

  /** Öffnet erst beim ersten Zugriff; nach einem Fehlschlag wird neu versucht. */
  private database(): Promise<Database> {
    this.connection ??= openDatabase(this.name).catch((error: unknown) => {
      this.connection = undefined
      throw error
    })
    return this.connection
  }

  async list(): Promise<Recipe[]> {
    const db = await this.database()
    return db.getAll('recipes')
  }

  async get(id: string): Promise<Recipe | undefined> {
    const db = await this.database()
    return db.get('recipes', id)
  }

  async save(recipe: Recipe): Promise<Recipe> {
    const saved = recipeSchema.parse({ ...recipe, updatedAt: new Date().toISOString() })
    const db = await this.database()
    const tx = db.transaction(['recipes', 'images'], 'readwrite')
    const previous = await tx.objectStore('recipes').get(saved.id)
    await tx.objectStore('recipes').put(saved)
    // Ein ersetztes oder entferntes Foto würde sonst für immer liegen bleiben.
    if (previous?.imageId && previous.imageId !== saved.imageId) {
      await tx.objectStore('images').delete(previous.imageId)
    }
    await tx.done
    return saved
  }

  async delete(id: string): Promise<void> {
    const db = await this.database()
    const tx = db.transaction(['recipes', 'images'], 'readwrite')
    const previous = await tx.objectStore('recipes').get(id)
    await tx.objectStore('recipes').delete(id)
    if (previous?.imageId) await tx.objectStore('images').delete(previous.imageId)
    await tx.done
  }

  async restore({ recipes, images }: RecipeSnapshot, mode: RestoreMode): Promise<number> {
    const valid = recipes.map((recipe) => recipeSchema.parse(recipe))
    const db = await this.database()
    const tx = db.transaction(['recipes', 'images'], 'readwrite')
    const recipeStore = tx.objectStore('recipes')
    const imageStore = tx.objectStore('images')
    try {
      if (mode === 'replace') {
        await recipeStore.clear()
        await imageStore.clear()
      }
      let written = 0
      for (const recipe of valid) {
        const previous = await recipeStore.get(recipe.id)
        if (previous && Date.parse(previous.updatedAt) >= Date.parse(recipe.updatedAt)) continue

        const image = recipe.imageId ? images.get(recipe.imageId) : undefined
        if (image) await imageStore.put(image, recipe.imageId)
        await recipeStore.put(recipe)
        if (previous?.imageId && previous.imageId !== recipe.imageId) {
          await imageStore.delete(previous.imageId)
        }
        written++
      }
      await tx.done
      return written
    } catch (error) {
      // Wirft schon `put` selbst, liefe die Transaktion sonst weiter und würde das
      // Leeren bei „replace“ festschreiben.
      const done = tx.done.catch(() => {})
      try {
        tx.abort()
      } catch {
        // Bereits abgebrochen.
      }
      await done
      throw error
    }
  }

  saveImage(image: Blob): Promise<string> {
    return this.images.save(image)
  }

  deleteImage(id: string): Promise<void> {
    return this.images.delete(id)
  }

  getImage(id: string): Promise<Blob | undefined> {
    return this.images.get(id)
  }
}
