import { useMemo } from 'react'
import { parseIngredients } from '../../domain/ingredientParser'
import { IngredientList } from '../recipe/IngredientList'
import { Preview } from './Preview'

export function IngredientPreview({ text }: { text: string }) {
  const groups = useMemo(() => parseIngredients(text), [text])
  if (groups.length === 0) return null

  const items = groups.flatMap((group) => group.items)
  const withoutAmount = items.filter((item) => item.amount === undefined).length

  return (
    <Preview
      label="Erkannte Zutaten"
      summary={
        <>
          {items.length === 1 ? '1 Zutat' : `${items.length} Zutaten`} erkannt
          {withoutAmount > 0 && `, ${withoutAmount} ohne Menge`}
        </>
      }
    >
      <IngredientList groups={groups} headingLevel={2} />
    </Preview>
  )
}
