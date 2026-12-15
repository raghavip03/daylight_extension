import { useId, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Lightbulb } from 'lucide-react'
import type { CodingExercise } from '../../types'
import CodeText from './CodeText'
import { MAX_ANSWER_LENGTH } from './reviewRequest'

export interface SubmittedAnswer {
  /** What the local check compares (the chosen option, the typed piece or output). */
  checkInput: string
  /** What's shown in the conversation and sent for review. */
  answer: string
}

const PLACEHOLDERS = {
  fill: 'The missing piece, e.g. len(nums) - 1',
  predict: 'Exactly what it prints',
  write: 'def solution(...):\n    ...',
} as const

const mono = 'field font-mono text-sm'

/**
 * Textareas for code: Tab inserts four spaces. Press Escape first to move focus
 * with Tab instead (the usual code-editor convention, so keyboard users aren't trapped).
 */
function useCodeTab() {
  const [tabMovesFocus, setTabMovesFocus] = useState(false)
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Escape') {
      setTabMovesFocus(true)
      return
    }
    if (event.key !== 'Tab' || tabMovesFocus || event.shiftKey) return
    event.preventDefault()
    const el = event.currentTarget
    el.setRangeText('    ', el.selectionStart, el.selectionEnd, 'end')
    el.dispatchEvent(new Event('input', { bubbles: true }))
  }
  return { onKeyDown, onFocus: () => setTabMovesFocus(false) }
}

interface AnswerFormProps {
  exercise: CodingExercise
  onSubmit: (submitted: SubmittedAnswer) => void
}

/** Today's answer. Remount (key by exercise and day) to reset. */
export default function AnswerForm({ exercise, onSubmit }: AnswerFormProps) {
  const [choice, setChoice] = useState<string | null>(null)
  const [reasoning, setReasoning] = useState('')
  const [text, setText] = useState('')
  const [showHint, setShowHint] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const ids = { input: useId(), reasoning: useId(), error: useId(), group: useId() }
  const codeTab = useCodeTab()

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (exercise.kind === 'choice') {
      if (!choice) {
        setError('Pick one of the options first.')
        return
      }
      const why = reasoning.trim()
      onSubmit({ checkInput: choice, answer: `I picked: ${choice}${why ? `\nWhy: ${why}` : ''}` })
      return
    }
    if (text.trim() === '') {
      setError(exercise.kind === 'write' ? 'Write your code first.' : 'Type your answer first.')
      return
    }
    onSubmit({ checkInput: text, answer: text.trimEnd() })
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3" noValidate>
      {exercise.kind === 'choice' && exercise.options ? (
        <>
          <p id={ids.group} className="text-sm text-ink-muted">
            Your answer
          </p>
          <div role="radiogroup" aria-labelledby={ids.group} aria-describedby={ids.error} className="flex flex-col gap-2">
            {exercise.options.map((option) => (
              <label
                key={option}
                className="flex cursor-pointer items-start gap-3 rounded-field border border-line bg-surface px-3 py-2.5 text-sm text-ink transition-colors hover:border-sage has-checked:border-sage-deep has-checked:bg-sage-soft has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-sage"
              >
                <input
                  type="radio"
                  name={`choice-${exercise.id}`}
                  value={option}
                  checked={choice === option}
                  onChange={() => {
                    setChoice(option)
                    setError(null)
                  }}
                  className="mt-0.5 accent-sage-deep"
                />
                <span>
                  <CodeText>{option}</CodeText>
                </span>
              </label>
            ))}
          </div>
          <label htmlFor={ids.reasoning} className="mt-1 text-sm text-ink-muted">
            Why this one? <span className="text-ink-faint">(optional, but it makes the feedback better)</span>
          </label>
          <textarea
            id={ids.reasoning}
            value={reasoning}
            onChange={(event) => setReasoning(event.target.value)}
            rows={2}
            maxLength={1000}
            className="field text-sm"
          />
        </>
      ) : (
        <>
          <label htmlFor={ids.input} className="text-sm text-ink-muted">
            {exercise.kind === 'fill' ? 'The missing piece' : exercise.kind === 'predict' ? 'What it prints' : 'Your code'}
          </label>
          {exercise.kind === 'fill' ? (
            <input
              id={ids.input}
              type="text"
              value={text}
              onChange={(event) => {
                setText(event.target.value)
                setError(null)
              }}
              placeholder={PLACEHOLDERS.fill}
              maxLength={MAX_ANSWER_LENGTH}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              aria-describedby={ids.error}
              className={mono}
            />
          ) : (
            <textarea
              id={ids.input}
              value={text}
              onChange={(event) => {
                setText(event.target.value)
                setError(null)
              }}
              {...(exercise.kind === 'write' ? codeTab : {})}
              placeholder={PLACEHOLDERS[exercise.kind === 'predict' ? 'predict' : 'write']}
              rows={exercise.kind === 'write' ? 10 : 2}
              maxLength={MAX_ANSWER_LENGTH}
              autoCapitalize="off"
              spellCheck={false}
              aria-describedby={ids.error}
              className={mono}
            />
          )}
          {exercise.kind === 'write' && (
            <p className="text-xs text-ink-faint">
              Write it as you would in an interview. Tab indents; press Esc, then Tab, to move on.
            </p>
          )}
        </>
      )}

      <p id={ids.error} role="alert" className="min-h-0 text-sm text-clay empty:hidden">
        {error}
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="submit"
          className="rounded-field bg-sage-deep px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-ink"
        >
          {exercise.kind === 'write' ? 'Submit for review' : 'Check'}
        </button>
        {!showHint && (
          <button
            type="button"
            onClick={() => setShowHint(true)}
            className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-sm text-ink-muted transition-colors hover:bg-sage-soft hover:text-sage-deep"
          >
            <Lightbulb aria-hidden="true" className="size-4" strokeWidth={1.75} />
            Show hint
          </button>
        )}
      </div>
      {showHint && (
        <p className="rounded-field bg-cream p-3 text-sm text-ink-muted">
          <CodeText>{exercise.hint}</CodeText>
        </p>
      )}
    </form>
  )
}
