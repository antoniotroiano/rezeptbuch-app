import type { IngredientGroup } from '../../domain/recipe'
import { formatQuantity } from '../../domain/scaling'
import styles from './IngredientList.module.css'

interface IngredientListProps {
  groups: IngredientGroup[]
  /** Eine Ebene unter der Überschrift, zu der die Liste gehört. */
  headingLevel?: 2 | 3 | 4
}

export function IngredientList({ groups, headingLevel = 3 }: IngredientListProps) {
  const Heading = `h${headingLevel}` as const
  return groups.map((group, groupIndex) => (
    <div key={groupIndex} className={styles.group}>
      {group.name && <Heading className={styles.groupName}>{group.name}</Heading>}
      <ul className={styles.list}>
        {group.items.map((ingredient, index) => (
          <li key={index} className={styles.item}>
            <span className={styles.quantity}>{formatQuantity(ingredient)}</span>
            <span className={styles.name}>
              {ingredient.name}
              {ingredient.note && <span className={styles.note}> ({ingredient.note})</span>}
            </span>
          </li>
        ))}
      </ul>
    </div>
  ))
}
