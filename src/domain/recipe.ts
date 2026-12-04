import { z } from 'zod'

export const CATEGORIES = [
  'Frühstück',
  'Hauptgericht',
  'Beilage',
  'Dessert',
  'Backen',
  'Snack',
  'Getränk',
  'Sonstiges',
] as const

export const SOURCE_TYPES = ['instagram', 'web', 'buch', 'eigenes', 'sonstiges'] as const

export const DEFAULT_SERVINGS = 4
export const SCHEMA_VERSION = 1

const text = z.string().trim().min(1)
const minutes = z.number().int().min(0)
const timestamp = z.iso.datetime()

export const ingredientSchema = z
  .object({
    amount: z.number().positive().optional(),
    /** Obergrenze bei Bereichen wie „2-3 Eier“; `amount` ist dann die Untergrenze. */
    amountMax: z.number().positive().optional(),
    unit: text.optional(),
    name: text,
    note: text.optional(),
  })
  .refine(
    ({ amount, amountMax }) =>
      amountMax === undefined || (amount !== undefined && amountMax > amount),
    { path: ['amountMax'], message: 'Obergrenze muss größer als die Menge sein' },
  )

export const ingredientGroupSchema = z.object({
  /** z. B. „Teig“ oder „Füllung“; meist gibt es eine Gruppe ohne Namen. */
  name: text.optional(),
  items: z.array(ingredientSchema),
})

export const sourceSchema = z.object({
  type: z.enum(SOURCE_TYPES),
  // Nur http(s): der Link wird später anklickbar und kann aus fremdem JSON stammen.
  url: z.url({ protocol: /^https?$/ }).optional(),
  note: text.optional(),
})

export const recipeSchema = z.object({
  id: text,
  title: text,
  description: text.optional(),
  servings: z.number().int().min(1).default(DEFAULT_SERVINGS),
  prepMinutes: minutes.optional(),
  cookMinutes: minutes.optional(),
  ingredients: z.array(ingredientGroupSchema).default([]),
  steps: z.array(text).default([]),
  tags: z.array(text).default([]),
  category: z.enum(CATEGORIES).optional(),
  source: sourceSchema.optional(),
  imageId: text.optional(),
  notes: text.optional(),
  rating: z.number().int().min(1).max(5).optional(),
  favorite: z.boolean().default(false),
  lastCookedAt: timestamp.optional(),
  createdAt: timestamp,
  updatedAt: timestamp,
  schemaVersion: z.literal(SCHEMA_VERSION).default(SCHEMA_VERSION),
})

export type Ingredient = z.infer<typeof ingredientSchema>
export type IngredientGroup = z.infer<typeof ingredientGroupSchema>
export type RecipeSource = z.infer<typeof sourceSchema>
export type Recipe = z.infer<typeof recipeSchema>
export type Category = (typeof CATEGORIES)[number]
