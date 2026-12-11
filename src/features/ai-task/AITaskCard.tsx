import { useId, useState } from 'react'
import { Check, ChevronDown, Clock, Sparkles } from 'lucide-react'
import type { DailyTask, TaskCategory } from '../../types'
import { toLocalDateKey } from '../../utils/date'

const CATEGORY_LABELS: Record<TaskCategory, string> = {
  career: 'Career',
  college: "Master's Application",
  research: 'Research',
  learning: 'Learning',
}

/**
 * Phase 1: a static example task. Real generation (one task per local day,
 * via a FastAPI backend) arrives in Phase 4.
 */
const SAMPLE_TASK: DailyTask = {
  id: 'sample-recommenders',
  title: 'Identify your recommendation letter writers.',
  category: 'college',
  action:
    'Write down the names of three professors or professional mentors who could provide a strong recommendation letter.',
  estimatedMinutes: 10,
  reason: 'Recommenders need weeks of notice, so naming them early keeps your Fall 2027 timeline relaxed.',
  createdDate: toLocalDateKey(new Date()),
  status: 'pending',
}

export default function AITaskCard() {
  const [task, setTask] = useState<DailyTask>(SAMPLE_TASK)
  const headingId = useId()
  const checkboxId = useId()
  const done = task.status === 'completed'

  function toggleComplete(checked: boolean) {
    setTask((prev) =>
      checked
        ? { ...prev, status: 'completed', completedDate: toLocalDateKey(new Date()) }
        : { ...prev, status: 'pending', completedDate: undefined },
    )
  }

  return (
    <section
      aria-labelledby={headingId}
      className={`rounded-card border p-6 transition-colors sm:p-8 ${
        done ? 'border-sage/40 bg-sage-soft' : 'border-line bg-surface shadow-[0_1px_2px_rgba(46,42,38,0.04)]'
      }`}
    >
      <h2 id={headingId} className="flex items-center gap-2.5 text-sm font-medium tracking-wide text-ink-muted">
        <Sparkles aria-hidden="true" className="size-4 text-sage" strokeWidth={1.75} />
        Task of the Day
      </h2>

      {/* The action is the task: it is the checkbox label, so clicking it toggles completion. */}
      <div className="mt-5 flex items-start gap-4">
        <input
          id={checkboxId}
          type="checkbox"
          checked={done}
          onChange={(event) => toggleComplete(event.target.checked)}
          className="peer sr-only"
        />
        <label
          htmlFor={checkboxId}
          aria-hidden="true"
          className="mt-0.5 flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full border-[1.5px] border-line-strong bg-surface transition-colors hover:border-sage peer-checked:border-sage-deep peer-checked:bg-sage-deep peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-sage"
        >
          <Check className={`size-4 text-white ${done ? 'opacity-100' : 'opacity-0'}`} strokeWidth={2.5} />
        </label>

        <div className="min-w-0 flex-1">
          <label
            htmlFor={checkboxId}
            className={`block max-w-3xl cursor-pointer text-lg leading-relaxed sm:text-xl ${
              done ? 'text-ink-muted line-through decoration-sage/60' : 'text-ink'
            }`}
          >
            {task.action}
          </label>

          <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-muted">
            <span>{task.title.replace(/\.$/, '')}</span>
            <span aria-hidden="true">·</span>
            <span>{CATEGORY_LABELS[task.category]}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <Clock aria-hidden="true" className="size-3.5" strokeWidth={1.75} />
              {task.estimatedMinutes} min
            </span>
          </p>

          {task.reason && (
            <details className="group mt-3 max-w-3xl text-sm">
              <summary className="inline-flex cursor-pointer list-none items-center gap-1 rounded-full py-0.5 pr-2 text-ink-muted transition-colors select-none hover:text-sage-deep [&::-webkit-details-marker]:hidden">
                Why this?
                <ChevronDown
                  aria-hidden="true"
                  className="size-3.5 transition-transform group-open:rotate-180"
                  strokeWidth={1.75}
                />
              </summary>
              <p className="mt-1.5 text-ink-muted">{task.reason}</p>
            </details>
          )}

          <p className="mt-3 text-sm text-sage-deep empty:mt-0" aria-live="polite">
            {done ? "Done for today. That's real progress." : ''}
          </p>
        </div>
      </div>
    </section>
  )
}
