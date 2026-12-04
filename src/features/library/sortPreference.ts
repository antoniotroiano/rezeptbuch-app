import { SORT_ORDERS, type SortOrder } from '../../domain/search'

const STORAGE_KEY = 'rezeptbuch.sort'

export function loadSortOrder(): SortOrder | undefined {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    return SORT_ORDERS.find((order) => order === stored)
  } catch {
    return undefined
  }
}

export function saveSortOrder(order: SortOrder): void {
  try {
    localStorage.setItem(STORAGE_KEY, order)
  } catch {
    // Privater Modus o. Ä.: die Wahl gilt dann nur bis zum Neuladen.
  }
}
