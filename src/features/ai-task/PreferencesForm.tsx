import { useId, type ReactNode } from 'react'
import { CATEGORY_WEIGHTS, MAX_MINUTES_OPTIONS, TASK_CATEGORIES, type TaskPreferences } from '../../types'
import { CATEGORY_LABELS, WEIGHT_LABELS } from './labels'

interface PreferencesFormProps {
  preferences: TaskPreferences
  onChange: (next: TaskPreferences) => void
  onDone: () => void
}

const pill =
  'cursor-pointer rounded-full px-3 py-1 text-sm text-ink-muted transition-colors select-none hover:text-sage-deep ' +
  'has-checked:bg-sage-deep has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-sage'

interface ChoiceGroupProps {
  label: string
  children: ReactNode
}

/** A labelled radio group drawn as a row of pills. Arrow keys move between options. */
function ChoiceGroup({ label, children }: ChoiceGroupProps) {
  const labelId = useId()
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
      <span id={labelId} className="text-sm text-ink">
        {label}
      </span>
      <div role="radiogroup" aria-labelledby={labelId} className="flex gap-1 rounded-full border border-line bg-cream p-0.5">
        {children}
      </div>
    </div>
  )
}

export default function PreferencesForm({ preferences, onChange, onDone }: PreferencesFormProps) {
  const notesId = useId()
  return (
    <div className="mt-4 max-w-xl space-y-4">
      <p className="text-sm text-ink-muted">Shape what kind of tasks you get. Changes apply from the next new task.</p>

      <div className="space-y-2.5">
        {TASK_CATEGORIES.map((category) => (
          <ChoiceGroup key={category} label={CATEGORY_LABELS[category]}>
            {CATEGORY_WEIGHTS.map((weight) => (
              <label key={weight} className={pill}>
                <input
                  type="radio"
                  name={`weight-${category}`}
                  value={weight}
                  checked={preferences.categories[category] === weight}
                  onChange={() =>
                    onChange({ ...preferences, categories: { ...preferences.categories, [category]: weight } })
                  }
                  className="sr-only"
                />
                {WEIGHT_LABELS[weight]}
              </label>
            ))}
          </ChoiceGroup>
        ))}
      </div>

      <div className="border-t border-line pt-4">
        <ChoiceGroup label="Task length, at most">
          {MAX_MINUTES_OPTIONS.map((minutes) => (
            <label key={minutes} className={pill}>
              <input
                type="radio"
                name="max-minutes"
                value={minutes}
                checked={preferences.maxMinutes === minutes}
                onChange={() => onChange({ ...preferences, maxMinutes: minutes })}
                className="sr-only"
              />
              {minutes} min
            </label>
          ))}
        </ChoiceGroup>
      </div>

      <div className="flex items-start justify-between gap-4 border-t border-line pt-4">
        <label htmlFor={notesId} className="text-sm text-ink">
          Use my notes
          <span className="mt-0.5 block text-xs text-ink-faint">
            Sends the last week of your daily notes, so tasks can build on what you've been thinking about.
          </span>
        </label>
        <input
          id={notesId}
          type="checkbox"
          role="switch"
          checked={preferences.useNotes}
          onChange={(event) => onChange({ ...preferences, useNotes: event.target.checked })}
          className="mt-1 size-4 shrink-0 accent-sage-deep"
        />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={onDone}
          className="rounded-full bg-sage-deep px-4 py-1.5 text-sm font-medium text-white transition-colors hover:bg-ink"
        >
          Done
        </button>
        <p className="text-xs text-ink-faint">
          Each new task also uses your companies, applications and recent tasks. Saved automatically.
        </p>
      </div>
    </div>
  )
}
