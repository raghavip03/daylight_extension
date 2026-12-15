import { useCallback, useId, useRef, useState, type FormEvent } from 'react'
import { CircleCheck, CircleDot, CircleX, RotateCw } from 'lucide-react'
import { requestCodeReview, TaskApiError } from '../../services/taskApi'
import type { AiBackendConfig, CodingExercise, CodingSession, CodingVerdict } from '../../types'
import AnswerForm, { type SubmittedAnswer } from './AnswerForm'
import CodeBlock from './CodeBlock'
import CodeText from './CodeText'
import { checkCodingAnswer } from './codingCheck'
import { buildReviewRequest, MAX_ANSWER_LENGTH } from './reviewRequest'

/** The main answer plus up to three follow-ups (matches the server). */
export const MAX_TURNS = 4

const VERDICT_STYLE: Record<CodingVerdict, { label: string; className: string; Icon: typeof CircleCheck }> = {
  correct: { label: 'Correct', className: 'bg-sage-soft text-sage-deep', Icon: CircleCheck },
  partly: { label: 'Partly right', className: 'bg-cream text-ink-muted', Icon: CircleDot },
  incorrect: { label: 'Not quite', className: 'bg-clay-soft text-clay', Icon: CircleX },
}

function VerdictChip({ verdict }: { verdict: CodingVerdict }) {
  const { label, className, Icon } = VERDICT_STYLE[verdict]
  return (
    <span className={`inline-flex items-center gap-1 self-start rounded-full px-2.5 py-0.5 text-xs font-medium ${className}`}>
      <Icon aria-hidden="true" className="size-3.5" strokeWidth={2} />
      {label}
    </span>
  )
}

/** The reference answer and explanation, shown once the main answer is in. */
function Reveal({ exercise }: { exercise: CodingExercise }) {
  return (
    <details className="group rounded-field border border-line bg-surface p-3 text-sm" open={exercise.kind !== 'write'}>
      <summary className="cursor-pointer text-ink-muted select-none group-open:mb-2">
        {exercise.kind === 'write' ? 'Reference solution' : 'Answer and explanation'}
      </summary>
      {exercise.kind === 'choice' && (
        <p className="text-ink">
          <CodeText>{exercise.answer}</CodeText>
        </p>
      )}
      {exercise.kind === 'fill' && exercise.code && <CodeBlock code={exercise.code} fill={exercise.answer} label="Completed code" />}
      {exercise.kind === 'predict' && <CodeBlock code={exercise.answer} label="Expected output" />}
      {exercise.kind === 'write' && <CodeBlock code={exercise.answer} label="Reference solution" />}
      <p className="mt-2 text-ink-muted">
        <CodeText>{exercise.explanation}</CodeText>
      </p>
    </details>
  )
}

interface CodingPracticeProps {
  exercise: CodingExercise
  sessionKey: string
  session: CodingSession | null
  /** Answered today (here or on another computer). */
  done: boolean
  config: AiBackendConfig | null
  onSession: (update: (previous: CodingSession | null) => CodingSession | null) => void
  onComplete: (verdict: CodingVerdict) => void
}

export default function CodingPractice({ exercise, sessionKey, session, done, config, onSession, onComplete }: CodingPracticeProps) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [followUpText, setFollowUpText] = useState('')
  const inFlight = useRef(false)
  const followUpId = useId()

  /** Asks for a review of the latest turn of `target` and stores it. */
  const review = useCallback(
    async (target: CodingSession) => {
      if (!config || inFlight.current) return
      inFlight.current = true
      setPending(true)
      setError(null)
      const turnIndex = target.turns.length - 1
      try {
        const result = await requestCodeReview(config, buildReviewRequest(exercise, target))
        onSession((prev) => {
          if (!prev || prev.key !== target.key || prev.turns.length !== target.turns.length) return prev
          const turns = prev.turns.map((turn, index) => (index === turnIndex ? { ...turn, review: result } : turn))
          return { ...prev, turns }
        })
        // The main answer's verdict completes the day (a no-op if it's already complete).
        if (turnIndex === 0) onComplete(result.verdict)
      } catch (caught) {
        setError(caught instanceof TaskApiError ? caught.message : 'Something went wrong while getting feedback.')
        if (!(caught instanceof TaskApiError)) console.error('[CodingPractice] unexpected error', caught)
      } finally {
        inFlight.current = false
        setPending(false)
      }
    },
    [config, exercise, onComplete, onSession],
  )

  function submitMain({ checkInput, answer }: SubmittedAnswer) {
    const localCheck = checkCodingAnswer(exercise, checkInput)
    const next: CodingSession = { key: sessionKey, localCheck, turns: [{ answer, review: null }] }
    onSession(() => next)
    // Exact checks complete the day right away; the review adds feedback and a follow-up.
    if (exercise.kind === 'choice' || exercise.kind === 'predict') onComplete(localCheck === 'correct' ? 'correct' : 'incorrect')
    else if (exercise.kind === 'fill' && localCheck === 'correct') onComplete('correct')
    void review(next)
  }

  function submitFollowUp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!session || followUpText.trim() === '') return
    const next: CodingSession = { ...session, turns: [...session.turns, { answer: followUpText.trimEnd(), review: null }] }
    onSession(() => next)
    setFollowUpText('')
    void review(next)
  }

  // Answered on another computer: progress synced, the conversation didn't.
  if (!session) {
    if (done) {
      return (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-ink-muted">You answered this one on another computer.</p>
          <Reveal exercise={exercise} />
        </div>
      )
    }
    return <AnswerForm key={sessionKey} exercise={exercise} onSubmit={submitMain} />
  }

  const last = session.turns[session.turns.length - 1]
  const awaitingReview = last.review === null
  const followUp = !awaitingReview ? last.review?.followUp : null
  const canFollowUp = Boolean(config && followUp && session.turns.length < MAX_TURNS && !pending)
  // Without a review, fill (non-matching) and write answers need your own rating to finish the day.
  const needsSelfRating = !done && session.turns.length === 1 && awaitingReview && !pending && (!config || error !== null)

  return (
    <div className="flex flex-col gap-4">
      <ol className="flex flex-col gap-4" aria-label="Your answers and feedback">
        {session.turns.map((turn, index) => (
          <li key={index} className="flex flex-col gap-2">
            <div className="rounded-field bg-cream/70 px-3 py-2">
              <p className="text-xs text-ink-faint">{index === 0 ? 'Your answer' : 'Your reply'}</p>
              <pre className="mt-1 font-mono text-[0.85rem] whitespace-pre-wrap text-ink">{turn.answer}</pre>
            </div>
            {index === 0 && session.localCheck !== 'unchecked' && exercise.kind !== 'fill' && (
              <VerdictChip verdict={session.localCheck === 'correct' ? 'correct' : 'incorrect'} />
            )}
            {index === 0 && exercise.kind === 'fill' && session.localCheck === 'correct' && <VerdictChip verdict="correct" />}
            {index === 0 && <Reveal exercise={exercise} />}
            {turn.review && (
              <div className="flex flex-col items-start gap-1.5" aria-live="polite">
                {(index > 0 || exercise.kind === 'write' || (exercise.kind === 'fill' && session.localCheck !== 'correct')) && (
                  <VerdictChip verdict={turn.review.verdict} />
                )}
                <p className="text-sm leading-relaxed text-ink">
                  <CodeText>{turn.review.feedback}</CodeText>
                </p>
                {turn.review.followUp && (
                  <p className="mt-1 border-l-2 border-sage pl-3 text-sm font-medium text-ink">
                    <span className="sr-only">Follow-up question: </span>
                    <CodeText>{turn.review.followUp}</CodeText>
                  </p>
                )}
              </div>
            )}
          </li>
        ))}
      </ol>

      {pending && (
        <p className="animate-pulse text-sm text-ink-muted" role="status">
          Reviewing your answer…
        </p>
      )}

      {!config && (
        <p className="text-sm text-ink-muted">
          Connect your Daylight API in Task of the Day to get feedback and follow-up questions.
        </p>
      )}

      {error && (
        <div className="flex flex-wrap items-center gap-2 rounded-field bg-clay-soft px-3 py-2 text-sm text-clay" role="alert">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void review(session)}
            className="inline-flex items-center gap-1 font-medium underline-offset-2 hover:underline"
          >
            <RotateCw aria-hidden="true" className="size-3.5" strokeWidth={2} />
            Try again
          </button>
        </div>
      )}

      {/* A reload or closed tab can leave a turn unreviewed: offer to finish it. */}
      {config && awaitingReview && !pending && !error && (
        <button
          type="button"
          onClick={() => void review(session)}
          className="self-start rounded-full px-2 py-1 text-sm text-sage-deep hover:bg-sage-soft"
        >
          Get feedback
        </button>
      )}

      {needsSelfRating && (
        <div className="flex flex-col gap-2 rounded-field border border-line p-3 text-sm">
          <p className="text-ink-muted">Compare with the reference above. How did you do?</p>
          <div className="flex flex-wrap gap-2">
            {(['correct', 'partly', 'incorrect'] as const).map((verdict) => (
              <button
                key={verdict}
                type="button"
                onClick={() => onComplete(verdict)}
                className="rounded-full border border-line px-3 py-1 text-ink transition-colors hover:border-sage hover:bg-sage-soft"
              >
                {verdict === 'correct' ? 'Got it' : verdict === 'partly' ? 'Partly' : 'Missed it'}
              </button>
            ))}
          </div>
        </div>
      )}

      {canFollowUp && (
        <form onSubmit={submitFollowUp} className="flex flex-col gap-2">
          <label htmlFor={followUpId} className="text-sm text-ink-muted">
            Your reply to the follow-up <span className="text-ink-faint">(optional)</span>
          </label>
          <textarea
            id={followUpId}
            value={followUpText}
            onChange={(event) => setFollowUpText(event.target.value)}
            rows={3}
            maxLength={MAX_ANSWER_LENGTH}
            spellCheck={false}
            className="field text-sm"
          />
          <button
            type="submit"
            disabled={followUpText.trim() === ''}
            className="self-start rounded-field bg-sage-deep px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-ink disabled:opacity-50"
          >
            Reply
          </button>
        </form>
      )}
    </div>
  )
}
