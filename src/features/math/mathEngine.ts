import type { MathLesson, MathProgress } from '../../types'

/**
 * Daily lesson progression. Pure functions, no storage or React.
 *
 * Rules (docs/PRODUCT.md):
 * - One lesson per day. An unfinished lesson stays until it is solved.
 * - Missed days never pile up, and a new day alone never advances anything.
 * - After a lesson is solved, the next one unlocks on the next local day.
 * - Resolving is idempotent, so opening more tabs never advances progress.
 *
 * Dates are local YYYY-MM-DD keys, which compare correctly as strings.
 */

export type DailyLesson =
  | { status: 'active'; lesson: MathLesson; position: number; total: number }
  | { status: 'completed-today'; lesson: MathLesson; position: number; total: number }
  | { status: 'finished'; total: number }

export function initialProgress(lessons: MathLesson[]): MathProgress {
  return { currentLessonId: lessons[0]?.id ?? '', completedLessonIds: [], lastCompletedDate: null }
}

function firstOpenIndex(lessons: MathLesson[], completed: Set<string>, from: number): number {
  const after = lessons.findIndex((lesson, i) => i >= from && !completed.has(lesson.id))
  // Wrap around to pick up anything skipped earlier (e.g. a lesson inserted later).
  return after !== -1 ? after : lessons.findIndex((lesson) => !completed.has(lesson.id))
}

/**
 * Works out what to show today. Returns the same `progress` object when
 * nothing changes, or an advanced copy that the caller should save.
 */
export function resolveDailyLesson(
  progress: MathProgress,
  lessons: MathLesson[],
  today: string,
): { daily: DailyLesson; progress: MathProgress } {
  const total = lessons.length
  const completed = new Set(progress.completedLessonIds)
  let next = progress
  let index = lessons.findIndex((lesson) => lesson.id === progress.currentLessonId)

  if (index === -1) {
    // Current lesson no longer exists (curriculum edited): resume at the first open lesson.
    index = firstOpenIndex(lessons, completed, 0)
    if (index === -1) return { daily: { status: 'finished', total }, progress }
    next = { ...progress, currentLessonId: lessons[index].id }
  }

  const current = lessons[index]
  if (completed.has(current.id)) {
    // `>=` also covers a clock moved backwards: never advance early.
    if (progress.lastCompletedDate !== null && progress.lastCompletedDate >= today) {
      return { daily: { status: 'completed-today', lesson: current, position: index + 1, total }, progress: next }
    }
    const following = firstOpenIndex(lessons, completed, index + 1)
    if (following === -1) return { daily: { status: 'finished', total }, progress: next }
    index = following
    next = { ...next, currentLessonId: lessons[index].id }
  }

  return { daily: { status: 'active', lesson: lessons[index], position: index + 1, total }, progress: next }
}

/** Marks the current lesson solved today. Any other lesson id is ignored. */
export function completeLesson(progress: MathProgress, lessonId: string, today: string): MathProgress {
  if (progress.currentLessonId !== lessonId || progress.completedLessonIds.includes(lessonId)) return progress
  return {
    currentLessonId: lessonId,
    completedLessonIds: [...progress.completedLessonIds, lessonId],
    lastCompletedDate: today,
  }
}
