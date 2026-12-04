import type { Recipe } from '../domain/recipe'

/** Rezepte samt Fotos (nach `imageId`), so wie sie gespeichert werden. */
export interface RecipeSnapshot {
  recipes: Recipe[]
  images: Map<string, Blob>
}

/**
 * `merge`: Vorhandenes bleibt, bei gleicher ID gewinnt der neuere Stand.
 * `replace`: Der Bestand wird vollständig ersetzt.
 */
export type RestoreMode = 'merge' | 'replace'

/** Die einzige Schnittstelle, über die die Oberfläche an Daten kommt. */
export interface RecipeRepository {
  list(): Promise<Recipe[]>
  get(id: string): Promise<Recipe | undefined>
  /** Legt an oder überschreibt; setzt `updatedAt` und liefert den gespeicherten Stand. */
  save(recipe: Recipe): Promise<Recipe>
  /** Entfernt das Rezept samt Bild. Unbekannte IDs sind kein Fehler. */
  delete(id: string): Promise<void>
  saveImage(image: Blob): Promise<string>
  /** Nur für Bilder, auf die kein Rezept zeigt. */
  deleteImage(id: string): Promise<void>
  getImage(id: string): Promise<Blob | undefined>
  /**
   * Spielt ein Backup ein: ganz oder gar nicht, IDs und Zeitstempel bleiben unverändert.
   * Liefert die Zahl der geschriebenen Rezepte.
   */
  restore(snapshot: RecipeSnapshot, mode: RestoreMode): Promise<number>
}
