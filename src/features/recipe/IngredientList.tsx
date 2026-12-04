import type { IngredientGroup } from '../../domain/recipe'
import { formatQuantity } from '../../domain/scaling'
import styles from './IngredientList.module.css'

export function IngredientList({ groups }: { groups: IngredientGroup[] }) {
  return groups.map((group, groupIndex) => (
    <div key={groupIndex} className={styles.group}>
      {group.name && <h3 className={styles.groupName}>{group.name}</h3>}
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
