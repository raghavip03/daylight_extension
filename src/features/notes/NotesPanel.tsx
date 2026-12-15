import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { X } from 'lucide-react'
import { useNow } from '../../hooks/useNow'
import { useStorage } from '../../hooks/useStorage'
import { formatLongDate, toLocalDateKey } from '../../utils/date'
import { DEFAULT_PREFERENCES, TASK_PREFERENCES_KEY } from '../ai-task/taskStore'
import { listNoteDates, MAX_NOTE_LENGTH, noteKey, pruneOldNotesFromSync, readNotes, type NoteEntry } from './notesStore'

/** How many earlier days to list in the panel. */
const EARLIER_DAYS_SHOWN = 30

export const NOTES_TOGGLE_ID = 'notes-toggle'

function formatDay(date: string): string {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })
}

interface NotesPanelProps {
  open: boolean
  onClose: () => void
}

/** A side panel with today's note (saved as you type) and earlier notes to read back. */
export default function NotesPanel({ open, onClose }: NotesPanelProps) {
  const now = useNow()
  const today = toLocalDateKey(now)
  const key = useMemo(() => noteKey(today, today), [today])
  const [note, setNote, status] = useStorage(key, '')
  const [preferences] = useStorage(TASK_PREFERENCES_KEY, DEFAULT_PREFERENCES)
  const [earlier, setEarlier] = useState<NoteEntry[]>([])
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const ids = { title: useId(), today: useId(), help: useId() }

  // Keep Chrome sync small: notes older than a week stay on this computer only.
  useEffect(() => {
    pruneOldNotesFromSync(today).catch((error: unknown) => console.warn('[notes] could not tidy synced notes', error))
  }, [today])

  // Load earlier notes each time the panel opens.
  useEffect(() => {
    if (!open) return
    let cancelled = false
    listNoteDates()
      .then((dates) => readNotes(dates.filter((date) => date < today).slice(0, EARLIER_DAYS_SHOWN), today))
      .then((entries) => {
        if (!cancelled) setEarlier(entries)
      })
      .catch((error: unknown) => console.error('[notes] could not load earlier notes', error))
    return () => {
      cancelled = true
    }
  }, [open, today])

  // Focus the note when the panel opens.
  useEffect(() => {
    if (open && status === 'ready') textareaRef.current?.focus()
  }, [open, status])

  function close() {
    onClose()
    document.getElementById(NOTES_TOGGLE_ID)?.focus()
  }

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === 'Escape') {
      event.stopPropagation()
      close()
    }
  }

  return (
    <aside
      id="notes-panel"
      aria-labelledby={ids.title}
      onKeyDown={handleKeyDown}
      // Visible at once on open (so focus can move in); on close, stays visible until it has slid away.
      className={`fixed inset-y-0 right-0 z-20 flex w-full max-w-md flex-col border-l border-line bg-surface shadow-[-8px_0_24px_rgba(46,42,38,0.06)] motion-safe:duration-200 ${
        open ? 'visible translate-x-0 motion-safe:transition-transform' : 'invisible translate-x-full motion-safe:transition-[transform,visibility]'
      }`}
    >
      <div className="flex items-center justify-between gap-3 border-b border-line px-6 py-4">
        <div>
          <h2 id={ids.title} className="font-serif text-xl text-ink">
            Notes
          </h2>
          <p className="text-xs text-ink-faint">{formatLongDate(now)}</p>
        </div>
        <button
          type="button"
          onClick={close}
          aria-label="Close notes"
          className="rounded-full p-1.5 text-ink-muted transition-colors hover:bg-cream hover:text-ink"
        >
          <X aria-hidden="true" className="size-5" strokeWidth={1.75} />
        </button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-6 py-5">
        <div className="flex flex-col gap-2">
          <label htmlFor={ids.today} className="text-sm text-ink-muted">
            Today
          </label>
          <textarea
            id={ids.today}
            ref={textareaRef}
            value={note}
            disabled={status !== 'ready'}
            onChange={(event) => setNote(() => event.target.value)}
            maxLength={MAX_NOTE_LENGTH}
            rows={12}
            placeholder="What did you work on? What's on your mind, what felt hard, what's next?"
            aria-describedby={ids.help}
            className="field min-h-48 resize-y text-sm leading-relaxed"
          />
          <p id={ids.help} className="flex flex-wrap justify-between gap-2 text-xs text-ink-faint">
            <span>
              {preferences.useNotes
                ? 'Saved as you type. Your last week of notes helps shape the Task of the Day.'
                : 'Saved as you type. Notes are not used for tasks (see Task of the Day → Preferences).'}
            </span>
            <span aria-hidden="true">
              {note.length}/{MAX_NOTE_LENGTH}
            </span>
          </p>
        </div>

        {earlier.length > 0 && (
          <section aria-label="Earlier notes" className="flex flex-col gap-2">
            <h3 className="text-sm text-ink-muted">Earlier</h3>
            <ul className="flex flex-col gap-2">
              {earlier.map((entry) => (
                <li key={entry.date}>
                  <details className="group rounded-field border border-line bg-cream/50 px-3 py-2 text-sm">
                    <summary className="cursor-pointer text-ink select-none">{formatDay(entry.date)}</summary>
                    <p className="mt-2 whitespace-pre-wrap text-ink-muted">{entry.text}</p>
                  </details>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </aside>
  )
}
