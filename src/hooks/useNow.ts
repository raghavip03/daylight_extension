import { useEffect, useState } from 'react'
import { toLocalDateKey } from '../utils/date'

/** Current time, refreshed every minute so long-open tabs stay accurate. */
export function useNow(intervalMs = 60_000): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), intervalMs)
    return () => window.clearInterval(id)
  }, [intervalMs])
  return now
}

/** Today's local date key (YYYY-MM-DD). Changes at local midnight. */
export function useToday(): string {
  return toLocalDateKey(useNow())
}
