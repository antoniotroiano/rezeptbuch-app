const REMIND_AFTER_DAYS = 30
const DAY = 24 * 60 * 60 * 1000

/** Ohne Rezepte gibt es nichts zu sichern; ein unlesbares Datum zählt als „nie“. */
export function isBackupDue(
  lastBackup: string | undefined,
  now: Date,
  recipeCount: number,
): boolean {
  if (recipeCount === 0) return false
  const last = lastBackup ? Date.parse(lastBackup) : Number.NaN
  return Number.isNaN(last) || now.getTime() - last > REMIND_AFTER_DAYS * DAY
}
