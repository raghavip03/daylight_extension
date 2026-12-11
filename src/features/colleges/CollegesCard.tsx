import { useState } from 'react'
import { CalendarDays, GraduationCap, Plus, X } from 'lucide-react'
import Card from '../../components/Card'
import collegesData from '../../data/colleges.json'
import type { College, CollegeStatus } from '../../types'
import { daysUntil } from '../../utils/date'
import AddCollegeForm from './AddCollegeForm'

const STATUS_LABELS: Record<CollegeStatus, string> = {
  'not-started': 'Not started',
  'in-progress': 'In progress',
  submitted: 'Submitted',
  'decision-received': 'Decision received',
}

function isCollegeStatus(value: string): value is CollegeStatus {
  return value in STATUS_LABELS
}

// JSON imports widen string unions to `string`; narrow them explicitly so an
// invalid status in the data file degrades to "not-started" instead of crashing.
const INITIAL_COLLEGES: College[] = collegesData.map((entry) => ({
  ...entry,
  status: isCollegeStatus(entry.status) ? entry.status : 'not-started',
}))

function describeDeadline(deadline: string | null): string {
  if (deadline === null) return 'Deadline TBD'
  const days = daysUntil(deadline)
  if (days === null) return 'Deadline TBD'
  if (days < 0) return `Deadline passed (${deadline})`
  if (days === 0) return 'Due today'
  return `${deadline} · ${days} day${days === 1 ? '' : 's'} left`
}

/**
 * Phase 1: colleges live in React state and reset on reload.
 * Persistence and editing arrive in Phase 2.
 */
export default function CollegesCard() {
  const [colleges, setColleges] = useState<College[]>(INITIAL_COLLEGES)
  const [adding, setAdding] = useState(false)

  function addCollege(college: College) {
    setColleges((prev) => [...prev, college])
    setAdding(false)
  }

  function removeCollege(id: string) {
    setColleges((prev) => prev.filter((c) => c.id !== id))
  }

  return (
    <Card title="Master's Applications" icon={GraduationCap}>
      {colleges.length === 0 && !adding ? (
        <p className="py-2 text-sm text-ink-muted">No programs yet. Add one to start your list.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {colleges.map((college) => (
            <li key={college.id} className="group relative rounded-field border border-line bg-cream/50 p-4">
              <button
                type="button"
                onClick={() => removeCollege(college.id)}
                aria-label={`Remove ${college.name}`}
                className="absolute top-2 right-2 flex size-7 items-center justify-center rounded-full text-ink-faint opacity-60 transition hover:bg-clay-soft hover:text-clay hover:opacity-100 focus-visible:opacity-100 group-hover:opacity-100"
              >
                <X aria-hidden="true" className="size-3.5" strokeWidth={1.75} />
              </button>
              <p className="pr-6 font-medium text-ink">{college.name}</p>
              {college.program && <p className="mt-0.5 text-sm text-ink-muted">{college.program}</p>}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 text-ink-muted">
                  <CalendarDays aria-hidden="true" className="size-3.5" strokeWidth={1.75} />
                  {describeDeadline(college.deadline)}
                </span>
                <span className="rounded-full bg-sage-soft px-2.5 py-0.5 text-sage-deep">
                  {STATUS_LABELS[college.status]}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}

      {adding ? (
        <div className={colleges.length > 0 ? 'mt-3' : ''}>
          <AddCollegeForm onAdd={addCollege} onCancel={() => setAdding(false)} />
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="mt-4 inline-flex items-center gap-1.5 self-start rounded-full px-3 py-1.5 text-sm text-sage-deep transition-colors hover:bg-sage-soft"
        >
          <Plus aria-hidden="true" className="size-4" strokeWidth={1.75} />
          Add college
        </button>
      )}
    </Card>
  )
}
