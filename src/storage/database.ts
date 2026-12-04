import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { Recipe } from '../domain/recipe'

export interface RezeptbuchSchema extends DBSchema {
  recipes: { key: string; value: Recipe }
  images: { key: string; value: Blob }
}

export type Database = IDBPDatabase<RezeptbuchSchema>

export function openDatabase(name: string): Promise<Database> {
  return openDB<RezeptbuchSchema>(name, 1, {
    upgrade(db) {
      db.createObjectStore('recipes', { keyPath: 'id' })
      db.createObjectStore('images')
    },
  })
}
