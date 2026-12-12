import type { StorageKey } from '../../services/storage'
import type { MathProgress } from '../../types'
import { isDateKey, isRecord } from '../../utils/validate'

function parseProgress(raw: unknown): MathProgress | undefined {
  if (!isRecord(raw)) return undefined
  const { currentLessonId, completedLessonIds, lastCompletedDate } = raw
  if (typeof currentLessonId !== 'string') return undefined
  if (!Array.isArray(completedLessonIds) || !completedLessonIds.every((id) => typeof id === 'string')) return undefined
  if (lastCompletedDate !== null && !isDateKey(lastCompletedDate)) return undefined
  return { currentLessonId, completedLessonIds, lastCompletedDate }
}

export const MATH_PROGRESS_KEY: StorageKey<MathProgress> = {
  name: 'mathProgress',
  version: 1,
  sync: true,
  parse: parseProgress,
}
