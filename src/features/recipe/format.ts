const date = new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium' })
const dateTime = new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium', timeStyle: 'short' })

export function formatMinutes(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (!hours) return `${rest} Min.`
  return rest ? `${hours} Std. ${rest} Min.` : `${hours} Std.`
}

export const formatDate = (timestamp: string) => date.format(new Date(timestamp))
export const formatDateTime = (timestamp: string) => dateTime.format(new Date(timestamp))
