import { useEffect, useMemo } from 'react'
import { Calculator, CircleCheck } from 'lucide-react'
import Card from '../../components/Card'
import { useToday } from '../../hooks/useNow'
import { useStorage } from '../../hooks/useStorage'
import type { MathLesson } from '../../types'
import { LESSONS } from './curriculum'
import LessonPractice from './LessonPractice'
import { completeLesson, initialProgress, resolveDailyLesson } from './mathEngine'
import { MATH_PROGRESS_KEY } from './mathStore'
import MathText from './MathText'
import Tex from './Tex'
import WorkedSolution from './WorkedSolution'

const INITIAL_PROGRESS = initialProgress(LESSONS)

function LessonPrompt({ lesson, muted = false }: { lesson: MathLesson; muted?: boolean }) {
  return (
    <div className={muted ? 'opacity-70' : ''}>
      <p className="text-xs tracking-wide text-ink-faint uppercase">{lesson.subtopic}</p>
      {!muted && (
        <p className="mt-2 text-sm text-ink-muted">
          <MathText>{lesson.concept}</MathText>
        </p>
      )}
      <p className="mt-3 text-ink">
        <MathText>{lesson.question}</MathText>
      </p>
      {lesson.expression && (
        <div className="mt-3 overflow-x-auto rounded-field border border-line bg-cream/60 px-4 py-4 text-center text-[1.3rem] text-ink">
          <Tex display>{lesson.expression}</Tex>
        </div>
      )}
    </div>
  )
}

export default function DailyMathCard() {
  const today = useToday()
  const [stored, setProgress, status] = useStorage(MATH_PROGRESS_KEY, INITIAL_PROGRESS)
  const { daily, progress } = useMemo(() => resolveDailyLesson(stored, LESSONS, today), [stored, today])

  // Save an advance (new day after a solved lesson). Resolving is idempotent,
  // so several tabs doing this at once all write the same value.
  useEffect(() => {
    if (status === 'ready' && progress !== stored) {
      setProgress((prev) => resolveDailyLesson(prev, LESSONS, today).progress)
    }
  }, [status, progress, stored, setProgress, today])

  const aside =
    daily.status === 'finished' ? null : (
      <span className="rounded-full bg-sage-soft px-2.5 py-0.5 text-xs text-sage-deep">
        {daily.lesson.topic} · {daily.position}/{daily.total}
      </span>
    )

  return (
    <Card title="Daily Math" icon={Calculator} aside={status === 'ready' ? aside : null}>
      {status === 'loading' ? null : daily.status === 'finished' ? (
        <div className="flex flex-1 flex-col justify-center gap-2 text-center">
          <CircleCheck aria-hidden="true" className="mx-auto size-6 text-sage" strokeWidth={1.5} />
          <p className="text-ink">You've finished all {daily.total} lessons.</p>
          <p className="text-sm text-ink-muted">More courses, Algebra II and beyond, are on the way.</p>
        </div>
      ) : daily.status === 'completed-today' ? (
        <>
          <LessonPrompt lesson={daily.lesson} muted />
          <div className="mt-4 rounded-field bg-sage-soft p-3 text-sage-deep" role="status">
            <p className="flex items-center gap-1.5 font-medium">
              <CircleCheck aria-hidden="true" className="size-4" strokeWidth={1.75} />
              Solved. Nicely done.
            </p>
            <div className="mt-2">
              <WorkedSolution lesson={daily.lesson} />
            </div>
          </div>
          <p className="mt-auto pt-4 text-sm text-ink-muted">
            {daily.position < daily.total
              ? 'Your next lesson unlocks tomorrow.'
              : "That was the last lesson for now. More are on the way."}
          </p>
        </>
      ) : (
        <>
          <LessonPrompt lesson={daily.lesson} />
          <LessonPractice
            key={daily.lesson.id}
            lesson={daily.lesson}
            onSolved={() => setProgress((prev) => completeLesson(prev, daily.lesson.id, today))}
          />
        </>
      )}
    </Card>
  )
}
