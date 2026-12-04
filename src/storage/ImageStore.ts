import type { Database } from './database'

/** Titelbilder liegen getrennt von den Rezepten, damit Listen klein bleiben. */
export class ImageStore {
  private readonly database: () => Promise<Database>

  constructor(database: () => Promise<Database>) {
    this.database = database
  }

  async save(image: Blob): Promise<string> {
    const id = crypto.randomUUID()
    const db = await this.database()
    await db.put('images', image, id)
    return id
  }

  async delete(id: string): Promise<void> {
    const db = await this.database()
    await db.delete('images', id)
  }

  async get(id: string): Promise<Blob | undefined> {
    const db = await this.database()
    return db.get('images', id)
  }
}
