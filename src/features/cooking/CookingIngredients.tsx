import type { IngredientGroup } from '../../domain/recipe'
import { formatQuantity } from '../../domain/scaling'
import styles from './CookingIngredients.module.css'

interface CookingIngredientsProps {
  groups: IngredientGroup[]
  checked: ReadonlySet<string>
  onToggle: (key: string) => void
}

/** Zutaten zum Abhaken; der Zustand gilt nur, solange der Kochmodus offen ist. */
export function CookingIngredients({ groups, checked, onToggle }: CookingIngredientsProps) {
  return groups.map((group, groupIndex) => (
    <div key={groupIndex} className={styles.group}>
      {group.name && <h3 className={styles.groupName}>{group.name}</h3>}
      <ul className={styles.list}>
        {group.items.map((ingredient, index) => {
          const key = `${groupIndex}-${index}`
          const quantity = formatQuantity(ingredient)
          return (
            <li key={key} className={styles.item}>
              <label className={styles.label}>
                <input
                  type="checkbox"
                  className={styles.checkbox}
                  checked={checked.has(key)}
                  onChange={() => onToggle(key)}
                />
                <span className={styles.text}>
                  {quantity && (
                    <>
                      <span className={styles.quantity}>{quantity}</span>{' '}
                    </>
                  )}
                  {ingredient.name}
                  {ingredient.note && <span className={styles.note}> ({ingredient.note})</span>}
                </span>
              </label>
            </li>
          )
        })}
      </ul>
    </div>
  ))
}
