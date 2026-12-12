import { useId, useState, type FormEvent } from 'react'
import { BookOpen, Lightbulb } from 'lucide-react'
import type { MathLesson } from '../../types'
import { ANSWER_EXAMPLES, checkAnswer, type CheckResult } from './answerCheck'
import MathText from './MathText'
import Tex from './Tex'
import WorkedSolution from './WorkedSolution'

/** Wrong answers before offering the worked solution. */
const ATTEMPTS_BEFORE_SOLUTION = 2

interface LessonPracticeProps {
  lesson: MathLesson
  onSolved: () => void
}

/** The answer form for the active lesson. Remount (key by lesson id) to reset. */
export default function LessonPractice({ lesson, onSolved }: LessonPracticeProps) {
  const [answer, setAnswer] = useState('')
  const [result, setResult] = useState<CheckResult | null>(null)
  const [wrongAttempts, setWrongAttempts] = useState(0)
  const [showHint, setShowHint] = useState(false)
  const [showSolution, setShowSolution] = useState(false)
  const inputId = useId()
  const feedbackId = useId()

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const outcome = checkAnswer(lesson.answer, answer)
    setResult(outcome)
    if (outcome.status === 'correct') onSolved()
    else if (outcome.status === 'incorrect' || outcome.status === 'wrong-form') setWrongAttempts((n) => n + 1)
  }

  const flagged = result?.status === 'incorrect' || result?.status === 'wrong-form'
  const canSeeSolution = wrongAttempts >= ATTEMPTS_BEFORE_SOLUTION

  return (
    <>
      <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-2" noValidate>
        <label htmlFor={inputId} className="text-sm text-ink-muted">
          Your answer
        </label>
        <div className="flex items-center gap-2">
          {lesson.answerLabel && (
            <span aria-hidden="true" className="shrink-0 text-ink-muted">
              <Tex>{lesson.answerLabel}</Tex>
            </span>
          )}
          <input
            id={inputId}
            type="text"
            value={answer}
            onChange={(event) => {
              setAnswer(event.target.value)
              if (result) setResult(null)
            }}
            placeholder={ANSWER_EXAMPLES[lesson.answer.kind]}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            aria-describedby={feedbackId}
            aria-invalid={flagged}
            className={`field min-w-0 ${flagged ? 'border-clay/60' : ''}`}
          />
          <button
            type="submit"
            className="h-[2.625rem] shrink-0 rounded-field bg-sage-deep px-4 text-sm font-medium text-white transition-colors hover:bg-ink"
          >
            Check
          </button>
        </div>

        <p id={feedbackId} aria-live="polite" className="min-h-5 text-sm">
          {result?.status === 'incorrect' && (
            <span className="text-clay">{result.message ?? 'Not quite. Take another look and try again.'}</span>
          )}
          {result?.status === 'wrong-form' && <span className="text-clay">{result.message}</span>}
          {result?.status === 'invalid' && <span className="text-ink-muted">{result.message}</span>}
        </p>
      </form>

      <div className="mt-auto flex flex-col gap-2 pt-1 text-sm">
        {showHint && (
          <p className="rounded-field bg-cream p-3 text-ink-muted">
            <MathText>{lesson.hint}</MathText>
          </p>
        )}
        {showSolution && (
          <div className="rounded-field bg-cream p-3 text-ink-muted">
            <WorkedSolution lesson={lesson} />
            <p className="mt-2 text-xs">Type the answer above to finish the lesson.</p>
          </div>
        )}
        <div className="flex flex-wrap gap-1">
          {!showHint && (
            <button
              type="button"
              onClick={() => setShowHint(true)}
              className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-ink-muted transition-colors hover:bg-sage-soft hover:text-sage-deep"
            >
              <Lightbulb aria-hidden="true" className="size-4" strokeWidth={1.75} />
              Show hint
            </button>
          )}
          {canSeeSolution && !showSolution && (
            <button
              type="button"
              onClick={() => setShowSolution(true)}
              className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-ink-muted transition-colors hover:bg-sage-soft hover:text-sage-deep"
            >
              <BookOpen aria-hidden="true" className="size-4" strokeWidth={1.75} />
              See worked solution
            </button>
          )}
        </div>
      </div>
    </>
  )
}
