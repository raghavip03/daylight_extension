import { NotebookPen } from 'lucide-react'
import { useNow } from '../hooks/useNow'
import { NOTES_TOGGLE_ID } from '../features/notes/NotesPanel'
import { formatLongDate, getGreeting } from '../utils/date'

const NAME = 'Raghavi'

interface HeaderProps {
  notesOpen: boolean
  onToggleNotes: () => void
}

export default function Header({ notesOpen, onToggleNotes }: HeaderProps) {
  const now = useNow()

  return (
    <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="font-serif text-3xl tracking-tight text-ink sm:text-4xl">
          {getGreeting(now)}, {NAME}.
        </h1>
        <p className="mt-2 text-ink-muted">Small steps, meaningful progress.</p>
      </div>
      <div className="flex flex-col gap-2 sm:items-end sm:pb-1">
        <button
          id={NOTES_TOGGLE_ID}
          type="button"
          onClick={onToggleNotes}
          aria-expanded={notesOpen}
          aria-controls="notes-panel"
          className="inline-flex items-center gap-1.5 self-start rounded-full border border-line bg-surface px-3 py-1 text-sm text-ink-muted transition-colors hover:border-sage hover:text-sage-deep sm:self-end"
        >
          <NotebookPen aria-hidden="true" className="size-4" strokeWidth={1.75} />
          Notes
        </button>
        <p className="text-sm text-ink-muted">
          <time dateTime={now.toISOString()}>{formatLongDate(now)}</time>
        </p>
      </div>
    </header>
  )
}
