import { useId, useState, type FormEvent } from 'react'
import { Calculator, CircleCheck, Lightbulb } from 'lucide-react'
import Card from '../../components/Card'
import { checkAnswer, getCurrentLesson } from './mathEngine'
import Tex from './Tex'

type Feedback = 'idle' | 'empty' | 'correct' | 'incorrect'

const lesson = getCurrentLesson()

export default function DailyMathCard() {
  const [answer, setAnswer] = useState('')
  const [feedback, setFeedback] = useState<Feedback>('idle')
  const [showHint, setShowHint] = useState(false)
  const inputId = useId()
  const feedbackId = useId()

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!answer.trim()) {
      setFeedback('empty')
      return
    }
    setFeedback(checkAnswer(answer, lesson.answer) ? 'correct' : 'incorrect')
  }

  const solved = feedback === 'correct'

  return (
    <Card
      title="Daily Math"
      icon={Calculator}
      aside={<span className="rounded-full bg-sage-soft px-2.5 py-0.5 text-xs text-sage-deep">{lesson.topic}</span>}
    >
      <p className="text-xs tracking-wide text-ink-faint uppercase">{lesson.subtopic}</p>
      <p className="mt-1.5 text-sm text-ink-muted">{lesson.question}</p>

      {lesson.expression ? (
        <div className="mt-3 rounded-field border border-line bg-cream/60 px-4 py-5 text-center text-[1.35rem] text-ink">
          <Tex>{lesson.expression}</Tex>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-2" noValidate>
        <label htmlFor={inputId} className="text-sm text-ink-muted">
          Your answer
        </label>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-faint"
            >
              <Tex>x =</Tex>
            </span>
            <input
              id={inputId}
              type="text"
              inputMode="decimal"
              value={answer}
              onChange={(event) => {
                setAnswer(event.target.value)
                if (feedback !== 'idle') setFeedback('idle')
              }}
              autoComplete="off"
              aria-describedby={feedbackId}
              aria-invalid={feedback === 'incorrect'}
              className={`field pl-12 ${solved ? 'border-sage' : ''} ${feedback === 'incorrect' ? 'border-clay/60' : ''}`}
            />
          </div>
          <button
            type="submit"
            className="shrink-0 rounded-field bg-sage-deep px-4 text-sm font-medium text-white transition-colors hover:bg-ink"
          >
            Check
          </button>
        </div>

        <p id={feedbackId} aria-live="polite" className="min-h-5 text-sm">
          {feedback === 'correct' && (
            <span className="inline-flex items-center gap-1.5 text-sage-deep">
              <CircleCheck aria-hidden="true" className="size-4" strokeWidth={1.75} />
              Correct — nicely done.
            </span>
          )}
          {feedback === 'incorrect' && (
            <span className="text-clay">Not quite. Take another look and try again.</span>
          )}
          {feedback === 'empty' && <span className="text-ink-muted">Enter an answer first.</span>}
        </p>
      </form>

      <div className="mt-auto pt-1 text-sm">
        {solved ? (
          <div className="rounded-field bg-sage-soft p-3 text-sage-deep">
            <p>{lesson.explanation}</p>
            {lesson.solutionSteps && lesson.solutionSteps.length > 0 ? (
              <ol className="mt-2 flex flex-col gap-1 text-ink">
                {lesson.solutionSteps.map((step, index) => (
                  <li key={index} className="flex items-baseline gap-2">
                    <span className="w-4 text-xs text-sage-deep">{index + 1}.</span>
                    <Tex>{step}</Tex>
                  </li>
                ))}
              </ol>
            ) : null}
          </div>
        ) : lesson.hint && showHint ? (
          <p className="rounded-field bg-cream p-3 text-ink-muted">{lesson.hint}</p>
        ) : lesson.hint ? (
          <button
            type="button"
            onClick={() => setShowHint(true)}
            className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-ink-muted transition-colors hover:bg-sage-soft hover:text-sage-deep"
          >
            <Lightbulb aria-hidden="true" className="size-4" strokeWidth={1.75} />
            Show hint
          </button>
        ) : null}
      </div>
    </Card>
  )
}
