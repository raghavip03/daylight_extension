import collegesData from '../../data/colleges.json'
import type { StorageKey } from '../../services/storage'
import { COLLEGE_STATUSES, type College, type CollegeStatus } from '../../types'
import { daysUntil } from '../../utils/date'
import { isDateKey, isOneOf, isOptionalString, isRecord, parseArray } from '../../utils/validate'

export const COLLEGE_STATUS_LABELS: Record<CollegeStatus, string> = {
  'not-started': 'Not started',
  'in-progress': 'In progress',
  submitted: 'Submitted',
  'decision-received': 'Decision received',
}

function parseCollege(raw: unknown): College | undefined {
  if (!isRecord(raw)) return undefined
  const { id, name, program, deadline, applicationUrl, status, notes } = raw
  if (typeof id !== 'string' || typeof name !== 'string' || typeof program !== 'string') return undefined
  if (deadline !== null && !isDateKey(deadline)) return undefined
  if (!isOneOf(COLLEGE_STATUSES, status)) return undefined
  if (!isOptionalString(applicationUrl) || !isOptionalString(notes)) return undefined
  return { id, name, program, deadline, applicationUrl, status, notes }
}

export const COLLEGES_KEY: StorageKey<College[]> = {
  name: 'colleges',
  version: 1,
  sync: true,
  parse: (raw) => parseArray(raw, parseCollege),
}

// The seed file is validated with the same parser as stored data, so a typo
// in colleges.json fails loudly at startup instead of rendering bad data.
const seed = parseArray(collegesData, parseCollege)
if (seed === undefined) {
  throw new Error('src/data/colleges.json does not match the College model')
}
export const DEFAULT_COLLEGES: College[] = seed

/**
 * Upcoming deadlines first (soonest at the top), then unknown deadlines,
 * then deadlines that have passed. Ties keep their original order.
 */
export function sortByDeadline(colleges: College[], today: Date = new Date()): College[] {
  const rank = (college: College): [number, number] => {
    if (college.deadline === null) return [1, 0]
    const days = daysUntil(college.deadline, today)
    if (days === null) return [1, 0]
    return days >= 0 ? [0, days] : [2, -days]
  }
  return colleges
    .map((college, index) => ({ college, index, rank: rank(college) }))
    .sort((a, b) => a.rank[0] - b.rank[0] || a.rank[1] - b.rank[1] || a.index - b.index)
    .map((entry) => entry.college)
}
