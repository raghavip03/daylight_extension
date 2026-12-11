import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import type { College } from '../../types'

interface AddCollegeFormProps {
  onAdd: (college: College) => void
  onCancel: () => void
}

export default function AddCollegeForm({ onAdd, onCancel }: AddCollegeFormProps) {
  const [name, setName] = useState('')
  const [program, setProgram] = useState('')
  const [deadline, setDeadline] = useState('')
  const [showError, setShowError] = useState(false)
  const nameRef = useRef<HTMLInputElement>(null)
  const ids = { name: useId(), program: useId(), deadline: useId(), error: useId() }

  useEffect(() => {
    nameRef.current?.focus()
  }, [])

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmedName = name.trim()
    if (!trimmedName) {
      setShowError(true)
      nameRef.current?.focus()
      return
    }
    onAdd({
      id: crypto.randomUUID(),
      name: trimmedName,
      program: program.trim(),
      // <input type="date"> yields a local YYYY-MM-DD key, or '' when unset.
      deadline: deadline || null,
      status: 'not-started',
    })
  }

  function handleKeyDown(event: KeyboardEvent<HTMLFormElement>) {
    if (event.key === 'Escape') onCancel()
  }

  return (
    <form
      onSubmit={handleSubmit}
      onKeyDown={handleKeyDown}
      noValidate
      aria-label="Add a program"
      className="flex flex-col gap-2.5 rounded-field border border-line bg-cream/50 p-4"
    >
      <div>
        <label htmlFor={ids.name} className="text-xs text-ink-muted">
          University
        </label>
        <input
          id={ids.name}
          ref={nameRef}
          type="text"
          value={name}
          onChange={(event) => {
            setName(event.target.value)
            if (showError) setShowError(false)
          }}
          placeholder="e.g. University of Texas at Austin"
          autoComplete="off"
          aria-invalid={showError}
          aria-describedby={showError ? ids.error : undefined}
          className="field mt-1"
        />
        {showError && (
          <p id={ids.error} className="mt-1 text-xs text-clay">
            Enter a university name.
          </p>
        )}
      </div>
      <div>
        <label htmlFor={ids.program} className="text-xs text-ink-muted">
          Program <span className="text-ink-faint">(optional)</span>
        </label>
        <input
          id={ids.program}
          type="text"
          value={program}
          onChange={(event) => setProgram(event.target.value)}
          placeholder="e.g. Online MS in Computer Science"
          autoComplete="off"
          className="field mt-1"
        />
      </div>
      <div>
        <label htmlFor={ids.deadline} className="text-xs text-ink-muted">
          Deadline <span className="text-ink-faint">(optional, leave blank if unknown)</span>
        </label>
        <input
          id={ids.deadline}
          type="date"
          value={deadline}
          onChange={(event) => setDeadline(event.target.value)}
          className="field mt-1"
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
          Add
        </button>
      </div>
    </form>
  )
}
