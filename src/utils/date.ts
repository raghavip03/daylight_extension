/**
 * Date helpers. Daylight's daily rules are based on the user's *local*
 * calendar day, never UTC, so avoid Date#toISOString() for date keys.
 */

export function getGreeting(date: Date): string {
  const hour = date.getHours()
  if (hour < 5) return 'Good evening'
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

export function formatLongDate(date: Date): string {
  return date.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })
}

/** Returns the local calendar date as YYYY-MM-DD. */
export function toLocalDateKey(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/**
 * Whole local calendar days from `from` until a YYYY-MM-DD date key.
 * Negative when the date has passed. Returns null for malformed input.
 */
export function daysUntil(dateKey: string, from: Date = new Date()): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey)
  if (!match) return null
  const target = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  const today = new Date(from.getFullYear(), from.getMonth(), from.getDate())
  // Math.round absorbs the 23/25-hour days around daylight-saving changes.
  return Math.round((target.getTime() - today.getTime()) / 86_400_000)
}

/** The local date key `days` after a YYYY-MM-DD key (negative goes back). Safe across DST changes. */
export function addDays(dateKey: string, days: number): string {
  const [y, m, d] = dateKey.split('-').map(Number)
  // Noon avoids landing on the wrong day when a DST change shifts the clock by an hour.
  return toLocalDateKey(new Date(y, m - 1, d + days, 12))
}
