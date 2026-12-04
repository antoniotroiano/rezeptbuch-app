import { useMemo } from 'react'
import { parseIngredients } from '../../domain/ingredientParser'
import { IngredientList } from '../recipe/IngredientList'
import styles from './IngredientPreview.module.css'

/** Zeigt, was aus dem Zutatenfeld erkannt wird. */
export function IngredientPreview({ text }: { text: string }) {
  const groups = useMemo(() => parseIngredients(text), [text])
  if (groups.length === 0) return null

  return (
    <section className={styles.preview} aria-label="Erkannte Zutaten">
      <h2 className={styles.title}>Erkannt</h2>
      <IngredientList groups={groups} />
    </section>
  )
}
