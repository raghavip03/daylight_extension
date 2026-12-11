import { useEffect, useState } from 'react'
import { formatLongDate, getGreeting } from '../utils/date'

const NAME = 'Raghavi'

/** Re-renders once a minute so a tab left open overnight stays accurate. */
function useCurrentTime(intervalMs = 60_000): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), intervalMs)
    return () => window.clearInterval(id)
  }, [intervalMs])
  return now
}

export default function Header() {
  const now = useCurrentTime()

  return (
    <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="font-serif text-3xl tracking-tight text-ink sm:text-4xl">
          {getGreeting(now)}, {NAME}.
        </h1>
        <p className="mt-2 text-ink-muted">Small steps, meaningful progress.</p>
      </div>
      <p className="text-sm text-ink-muted sm:pb-1">
        <time dateTime={now.toISOString()}>{formatLongDate(now)}</time>
      </p>
    </header>
  )
}
