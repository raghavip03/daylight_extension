import type { CodingExercise, CodingProgress, CodingVerdict } from '../../types'
import { addDays } from '../../utils/date'

/**
 * Daily Coding progression. Pure functions, no storage or React.
 *
 * - One exercise per day, in Cracking the Coding Interview chapter order. An unanswered
 *   exercise stays until it is answered; missed days never pile up.
 * - Answering completes the day. The next exercise arrives on the next local day.
 * - A missed exercise (verdict "partly" or "incorrect") comes back 3 days later, and
 *   again every 7 days until it's answered correctly. Due reviews come before new ones.
 * - Resolving is idempotent, so several tabs (or computers) agree on today's exercise.
 */

export const FIRST_REVIEW_DAYS = 3
export const REPEAT_REVIEW_DAYS = 7

export const INITIAL_CODING_PROGRESS: CodingProgress = { current: null, currentDoneDate: null, doneIds: [], reviews: [] }

export type DailyCoding =
  | { status: 'active' | 'completed-today'; exercise: CodingExercise; review: boolean; since: string; position: number; total: number }
  | { status: 'finished'; total: number; nextReview: string | null }

function pickNext(progress: CodingProgress, exercises: CodingExercise[], today: string): CodingProgress['current'] {
  const ids = new Set(exercises.map((exercise) => exercise.id))
  const due = progress.reviews
    .filter((review) => review.due <= today && ids.has(review.id))
    .sort((a, b) => a.due.localeCompare(b.due))[0]
  if (due) return { id: due.id, review: true, since: today }
  const done = new Set(progress.doneIds)
  const next = exercises.find((exercise) => !done.has(exercise.id))
  return next ? { id: next.id, review: false, since: today } : null
}

/**
 * Works out what to show today. Returns the same `progress` object when nothing
 * changes, or an advanced copy that the caller should save.
 */
export function resolveDailyCoding(
  progress: CodingProgress,
  exercises: CodingExercise[],
  today: string,
): { daily: DailyCoding; progress: CodingProgress } {
  const total = exercises.length
  const shown = (status: 'active' | 'completed-today', current: NonNullable<CodingProgress['current']>, p: CodingProgress) => {
    const index = exercises.findIndex((exercise) => exercise.id === current.id)
    return {
      daily: { status, exercise: exercises[index], review: current.review, since: current.since, position: index + 1, total },
      progress: p,
    }
  }

  const current = progress.current
  if (current && exercises.some((exercise) => exercise.id === current.id)) {
    if (progress.currentDoneDate === null) return shown('active', current, progress)
    // `>=` also covers a clock moved backwards: never advance early.
    if (progress.currentDoneDate >= today) return shown('completed-today', current, progress)
  }

  const next = pickNext(progress, exercises, today)
  if (!next) {
    const upcoming = progress.reviews.map((review) => review.due).sort()[0] ?? null
    return { daily: { status: 'finished', total, nextReview: upcoming }, progress }
  }
  return shown('active', next, { ...progress, current: next, currentDoneDate: null })
}

/** Records today's answer to the current exercise. Anything else is ignored (idempotent). */
export function completeExercise(progress: CodingProgress, id: string, today: string, verdict: CodingVerdict): CodingProgress {
  const current = progress.current
  if (!current || current.id !== id || progress.currentDoneDate !== null) return progress
  const doneIds = progress.doneIds.includes(id) ? progress.doneIds : [...progress.doneIds, id]
  const reviews = progress.reviews.filter((review) => review.id !== id)
  if (verdict !== 'correct') {
    reviews.push({ id, due: addDays(today, current.review ? REPEAT_REVIEW_DAYS : FIRST_REVIEW_DAYS) })
  }
  return { ...progress, doneIds, reviews, currentDoneDate: today }
}
