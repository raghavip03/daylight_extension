import { useMemo, useState } from 'react'
import { CalendarDays, ExternalLink, GraduationCap, Pencil, Plus, X } from 'lucide-react'
import Card from '../../components/Card'
import { useStorage } from '../../hooks/useStorage'
import type { College } from '../../types'
import { daysUntil } from '../../utils/date'
import { toSafeUrl } from '../../utils/validate'
import CollegeForm from './CollegeForm'
import { COLLEGE_STATUS_LABELS, COLLEGES_KEY, DEFAULT_COLLEGES, sortByDeadline } from './collegesStore'

function describeDeadline(deadline: string | null): string {
  if (deadline === null) return 'Deadline TBD'
  const days = daysUntil(deadline)
  if (days === null) return 'Deadline TBD'
  if (days < 0) return `Deadline passed (${deadline})`
  if (days === 0) return 'Due today'
  return `${deadline} · ${days} day${days === 1 ? '' : 's'} left`
}

/** `null`: not editing; `'new'`: adding; otherwise the id being edited. */
type Editing = null | 'new' | string

const iconButton =
  'flex size-7 items-center justify-center rounded-full text-ink-faint opacity-60 transition hover:opacity-100 focus-visible:opacity-100 group-hover:opacity-100'

export default function CollegesCard() {
  const [colleges, setColleges, status] = useStorage(COLLEGES_KEY, DEFAULT_COLLEGES)
  const [editing, setEditing] = useState<Editing>(null)
  const sorted = useMemo(() => sortByDeadline(colleges), [colleges])
  const loading = status === 'loading'

  function saveCollege(college: College) {
    setColleges((prev) =>
      prev.some((c) => c.id === college.id)
        ? prev.map((c) => (c.id === college.id ? college : c))
        : [...prev, college],
    )
    setEditing(null)
  }

  function removeCollege(id: string) {
    setColleges((prev) => prev.filter((c) => c.id !== id))
  }

  return (
    <Card title="Master's Applications" icon={GraduationCap}>
      {loading ? null : sorted.length === 0 && editing !== 'new' ? (
        <p className="py-2 text-sm text-ink-muted">No programs yet. Add one to start your list.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {sorted.map((college) => {
            if (editing === college.id) {
              return (
                <li key={college.id}>
                  <CollegeForm initial={college} onSubmit={saveCollege} onCancel={() => setEditing(null)} />
                </li>
              )
            }
            const href = college.applicationUrl ? toSafeUrl(college.applicationUrl) : undefined
            return (
              <li key={college.id} className="group relative rounded-field border border-line bg-cream/50 p-4">
                <div className="absolute top-2 right-2 flex">
                  <button
                    type="button"
                    onClick={() => setEditing(college.id)}
                    aria-label={`Edit ${college.name}`}
                    className={`${iconButton} hover:bg-sage-soft hover:text-sage-deep`}
                  >
                    <Pencil aria-hidden="true" className="size-3.5" strokeWidth={1.75} />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeCollege(college.id)}
                    aria-label={`Remove ${college.name}`}
                    className={`${iconButton} hover:bg-clay-soft hover:text-clay`}
                  >
                    <X aria-hidden="true" className="size-3.5" strokeWidth={1.75} />
                  </button>
                </div>
                <p className="pr-14 font-medium text-ink">{college.name}</p>
                {college.program && <p className="mt-0.5 text-sm text-ink-muted">{college.program}</p>}
                {college.notes && (
                  <p className="mt-2 line-clamp-2 text-sm whitespace-pre-line text-ink-muted">{college.notes}</p>
                )}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 text-ink-muted">
                    <CalendarDays aria-hidden="true" className="size-3.5" strokeWidth={1.75} />
                    {describeDeadline(college.deadline)}
                  </span>
                  <span className="flex items-center gap-2">
                    {href && (
                      <a
                        href={href}
                        aria-label={`Open ${college.name} application`}
                        className="inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-sage-deep hover:bg-sage-soft"
                      >
                        Apply
                        <ExternalLink aria-hidden="true" className="size-3" strokeWidth={1.75} />
                      </a>
                    )}
                    <span className="rounded-full bg-sage-soft px-2.5 py-0.5 text-sage-deep">
                      {COLLEGE_STATUS_LABELS[college.status]}
                    </span>
                  </span>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {editing === 'new' ? (
        <div className={sorted.length > 0 ? 'mt-3' : ''}>
          <CollegeForm onSubmit={saveCollege} onCancel={() => setEditing(null)} />
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setEditing('new')}
          disabled={loading}
          className="mt-4 inline-flex items-center gap-1.5 self-start rounded-full px-3 py-1.5 text-sm text-sage-deep transition-colors hover:bg-sage-soft disabled:opacity-50"
        >
          <Plus aria-hidden="true" className="size-4" strokeWidth={1.75} />
          Add college
        </button>
      )}
    </Card>
  )
}
