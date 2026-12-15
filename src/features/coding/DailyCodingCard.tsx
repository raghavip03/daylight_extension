import { useCallback, useEffect, useMemo } from 'react'
import { CircleCheck, Code } from 'lucide-react'
import Card from '../../components/Card'
import { useToday } from '../../hooks/useNow'
import { useStorage } from '../../hooks/useStorage'
import type { CodingExercise, CodingSession, CodingVerdict } from '../../types'
import { AI_BACKEND_KEY } from '../ai-task/taskStore'
import CodeBlock from './CodeBlock'
import { completeExercise, FIRST_REVIEW_DAYS, INITIAL_CODING_PROGRESS, REPEAT_REVIEW_DAYS, resolveDailyCoding } from './codingEngine'
import { CODING_PROGRESS_KEY, CODING_SESSION_KEY, sessionKey } from './codingStore'
import CodeText from './CodeText'
import CodingPractice from './CodingPractice'
import { EXERCISES } from './exercises'

const KIND_LABELS: Record<CodingExercise['kind'], string> = {
  choice: 'Pick one',
  fill: 'Fill in the code',
  predict: 'Predict the output',
  write: 'Write it',
}

function ExercisePrompt({ exercise, review }: { exercise: CodingExercise; review: boolean }) {
  return (
    <div className="flex flex-col gap-3">
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs tracking-wide text-ink-faint uppercase">
        <span>{exercise.topic}</span>
        <span aria-hidden="true">·</span>
        <span>{KIND_LABELS[exercise.kind]}</span>
        {review && (
          <span className="rounded-full bg-clay-soft px-2 py-0.5 tracking-normal text-clay normal-case">Back for review</span>
        )}
      </p>
      <h3 className="text-lg text-ink">{exercise.title}</h3>
      <p className="text-ink-muted">
        <CodeText>{exercise.prompt}</CodeText>
      </p>
      {exercise.code && <CodeBlock code={exercise.code} />}
    </div>
  )
}

export default function DailyCodingCard() {
  const today = useToday()
  const [stored, setProgress, status] = useStorage(CODING_PROGRESS_KEY, INITIAL_CODING_PROGRESS)
  const [session, setSession, sessionStatus] = useStorage(CODING_SESSION_KEY, null)
  const [config, , configStatus] = useStorage(AI_BACKEND_KEY, null)
  const { daily, progress } = useMemo(() => resolveDailyCoding(stored, EXERCISES, today), [stored, today])
  const ready = status === 'ready' && sessionStatus === 'ready' && configStatus === 'ready'

  // Save an advance (a new day after answering). Resolving is idempotent, so several
  // tabs doing this at once all write the same value. Before the first answer nothing
  // is saved: defaults are never written on load.
  useEffect(() => {
    if (status === 'ready' && stored.current !== null && progress !== stored) {
      setProgress((prev) => resolveDailyCoding(prev, EXERCISES, today).progress)
    }
  }, [status, progress, stored, setProgress, today])

  const exerciseId = daily.status === 'finished' ? null : daily.exercise.id
  const onComplete = useCallback(
    (verdict: CodingVerdict) => {
      // Resolve first, so the very first answer (nothing saved yet) is recorded too.
      if (exerciseId) {
        setProgress((prev) => completeExercise(resolveDailyCoding(prev, EXERCISES, today).progress, exerciseId, today, verdict))
      }
    },
    [exerciseId, setProgress, today],
  )
  const onSession = useCallback(
    (update: (previous: CodingSession | null) => CodingSession | null) => setSession(update),
    [setSession],
  )

  const aside =
    daily.status === 'finished' ? null : (
      <span className="rounded-full bg-sage-soft px-2.5 py-0.5 text-xs text-sage-deep">
        {daily.exercise.chapter} · {daily.position}/{daily.total}
      </span>
    )

  let body = null
  if (!ready) {
    body = null
  } else if (daily.status === 'finished') {
    body = (
      <div className="flex flex-col items-center gap-2 py-4 text-center">
        <CircleCheck aria-hidden="true" className="size-6 text-sage" strokeWidth={1.5} />
        <p className="text-ink">You've worked through all {daily.total} exercises.</p>
        <p className="text-sm text-ink-muted">
          {daily.nextReview ? `Missed ones come back for review, the next on ${daily.nextReview}.` : 'Nothing left to review. Nicely done.'}
        </p>
      </div>
    )
  } else {
    const key = sessionKey(daily.exercise.id, daily.since)
    const current = session?.key === key ? session : null
    const done = daily.status === 'completed-today'
    const missed = done && progress.reviews.find((entry) => entry.id === daily.exercise.id)
    body = (
      <div className="grid gap-6 lg:grid-cols-2 lg:gap-8">
        <ExercisePrompt exercise={daily.exercise} review={daily.review} />
        <div className="flex flex-col gap-4">
          <CodingPractice
            key={key}
            exercise={daily.exercise}
            sessionKey={key}
            session={current}
            done={done}
            config={config}
            onSession={onSession}
            onComplete={onComplete}
          />
          {done && (
            <p className="text-sm text-ink-muted" role="status">
              {missed
                ? `Done for today. This one comes back in ${daily.review ? REPEAT_REVIEW_DAYS : FIRST_REVIEW_DAYS} days so it sticks.`
                : 'Done for today. The next exercise unlocks tomorrow.'}
            </p>
          )}
        </div>
      </div>
    )
  }

  return (
    <Card title="Daily Coding" icon={Code} aside={ready ? aside : null}>
      {body}
    </Card>
  )
}
