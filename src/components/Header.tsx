import { useNow } from '../hooks/useNow'
import { formatLongDate, getGreeting } from '../utils/date'

const NAME = 'Raghavi'

export default function Header() {
  const now = useNow()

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
