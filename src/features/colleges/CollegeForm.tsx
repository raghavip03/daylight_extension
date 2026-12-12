import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { COLLEGE_STATUSES, type College, type CollegeStatus } from '../../types'
import { isOneOf, toSafeUrl } from '../../utils/validate'
import { COLLEGE_STATUS_LABELS } from './collegesStore'

interface CollegeFormProps {
  /** Existing entry to edit; omit to add a new one. */
  initial?: College
  onSubmit: (college: College) => void
  onCancel: () => void
}

export default function CollegeForm({ initial, onSubmit, onCancel }: CollegeFormProps) {
  const [name, setName] = useState(initial?.name ?? '')
  const [program, setProgram] = useState(initial?.program ?? '')
  const [deadline, setDeadline] = useState(initial?.deadline ?? '')
  const [status, setStatus] = useState<CollegeStatus>(initial?.status ?? 'not-started')
  const [applicationUrl, setApplicationUrl] = useState(initial?.applicationUrl ?? '')
  const [notes, setNotes] = useState(initial?.notes ?? '')
  const [errors, setErrors] = useState<{ name?: boolean; url?: boolean }>({})
  const nameRef = useRef<HTMLInputElement>(null)
  const urlRef = useRef<HTMLInputElement>(null)
  const ids = {
    name: useId(),
    nameError: useId(),
    program: useId(),
    deadline: useId(),
    status: useId(),
    url: useId(),
    urlError: useId(),
    notes: useId(),
  }

  useEffect(() => {
    nameRef.current?.focus()
  }, [])

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmedName = name.trim()
    const safeUrl = applicationUrl.trim() ? toSafeUrl(applicationUrl) : undefined
    const nextErrors = { name: !trimmedName, url: Boolean(applicationUrl.trim()) && safeUrl === undefined }
    if (nextErrors.name || nextErrors.url) {
      setErrors(nextErrors)
      ;(nextErrors.name ? nameRef : urlRef).current?.focus()
      return
    }
    onSubmit({
      id: initial?.id ?? crypto.randomUUID(),
      name: trimmedName,
      program: program.trim(),
      // <input type="date"> yields a local YYYY-MM-DD key, or '' when unset.
      deadline: deadline || null,
      status,
      applicationUrl: safeUrl,
      notes: notes.trim() || undefined,
    })
  }

  function handleKeyDown(event: KeyboardEvent<HTMLFormElement>) {
    if (event.key === 'Escape') onCancel()
  }

  const labelClass = 'text-xs text-ink-muted'
  const optional = <span className="text-ink-faint">(optional)</span>

  return (
    <form
      onSubmit={handleSubmit}
      onKeyDown={handleKeyDown}
      noValidate
      aria-label={initial ? `Edit ${initial.name}` : 'Add a program'}
      className="flex flex-col gap-2.5 rounded-field border border-line bg-cream/50 p-4"
    >
      <div>
        <label htmlFor={ids.name} className={labelClass}>
          University
        </label>
        <input
          id={ids.name}
          ref={nameRef}
          type="text"
          value={name}
          onChange={(event) => {
            setName(event.target.value)
            if (errors.name) setErrors((prev) => ({ ...prev, name: false }))
          }}
          placeholder="e.g. University of Texas at Austin"
          autoComplete="off"
          aria-invalid={Boolean(errors.name)}
          aria-describedby={errors.name ? ids.nameError : undefined}
          className="field mt-1 text-sm"
        />
        {errors.name && (
          <p id={ids.nameError} className="mt-1 text-xs text-clay">
            Enter a university name.
          </p>
        )}
      </div>
      <div>
        <label htmlFor={ids.program} className={labelClass}>
          Program {optional}
        </label>
        <input
          id={ids.program}
          type="text"
          value={program}
          onChange={(event) => setProgram(event.target.value)}
          placeholder="e.g. Online MS in Computer Science"
          autoComplete="off"
          className="field mt-1 text-sm"
        />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label htmlFor={ids.deadline} className={labelClass}>
            Deadline {optional}
          </label>
          <input
            id={ids.deadline}
            type="date"
            value={deadline}
            onChange={(event) => setDeadline(event.target.value)}
            className="field mt-1 text-sm"
          />
        </div>
        <div>
          <label htmlFor={ids.status} className={labelClass}>
            Status
          </label>
          <select
            id={ids.status}
            value={status}
            onChange={(event) => {
              const value = event.target.value
              if (isOneOf(COLLEGE_STATUSES, value)) setStatus(value)
            }}
            className="field mt-1 text-sm"
          >
            {COLLEGE_STATUSES.map((option) => (
              <option key={option} value={option}>
                {COLLEGE_STATUS_LABELS[option]}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div>
        <label htmlFor={ids.url} className={labelClass}>
          Application link {optional}
        </label>
        <input
          id={ids.url}
          ref={urlRef}
          type="url"
          inputMode="url"
          value={applicationUrl}
          onChange={(event) => {
            setApplicationUrl(event.target.value)
            if (errors.url) setErrors((prev) => ({ ...prev, url: false }))
          }}
          placeholder="e.g. gradapply.example.edu"
          autoComplete="off"
          aria-invalid={Boolean(errors.url)}
          aria-describedby={errors.url ? ids.urlError : undefined}
          className="field mt-1 text-sm"
        />
        {errors.url && (
          <p id={ids.urlError} className="mt-1 text-xs text-clay">
            Enter a web address, like gradapply.example.edu
          </p>
        )}
      </div>
      <div>
        <label htmlFor={ids.notes} className={labelClass}>
          Notes {optional}
        </label>
        <textarea
          id={ids.notes}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          rows={2}
          className="field mt-1 resize-y text-sm"
        />
      </div>
      <div className="mt-1 flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-full px-3 py-1.5 text-sm text-ink-muted transition-colors hover:bg-line/60"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="rounded-full bg-sage-deep px-4 py-1.5 text-sm font-medium text-white transition-colors hover:bg-ink"
        >
          {initial ? 'Save' : 'Add'}
        </button>
      </div>
    </form>
  )
}
