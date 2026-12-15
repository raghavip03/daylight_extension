import type { StorageKey } from '../../services/storage'
import { CODING_VERDICTS, type CodingProgress, type CodingReview, type CodingSession, type CodingTurn } from '../../types'
import { isDateKey, isOneOf, isRecord, parseArray } from '../../utils/validate'

function parseProgress(raw: unknown): CodingProgress | undefined {
  if (!isRecord(raw)) return undefined
  const { current, currentDoneDate, doneIds, reviews } = raw
  let parsedCurrent: CodingProgress['current'] = null
  if (current !== null) {
    if (!isRecord(current) || typeof current.id !== 'string' || typeof current.review !== 'boolean' || !isDateKey(current.since)) {
      return undefined
    }
    parsedCurrent = { id: current.id, review: current.review, since: current.since }
  }
  if (currentDoneDate !== null && !isDateKey(currentDoneDate)) return undefined
  if (!Array.isArray(doneIds) || !doneIds.every((id) => typeof id === 'string')) return undefined
  const parsedReviews = parseArray(reviews, (item) =>
    isRecord(item) && typeof item.id === 'string' && isDateKey(item.due) ? { id: item.id, due: item.due } : undefined,
  )
  if (!parsedReviews) return undefined
  return { current: parsedCurrent, currentDoneDate, doneIds, reviews: parsedReviews }
}

/** Synced: progress follows you between computers. */
export const CODING_PROGRESS_KEY: StorageKey<CodingProgress> = {
  name: 'codingProgress',
  version: 1,
  sync: true,
  parse: parseProgress,
}

function parseReview(raw: unknown): CodingReview | null | undefined {
  if (raw === null) return null
  if (!isRecord(raw) || !isOneOf(CODING_VERDICTS, raw.verdict) || typeof raw.feedback !== 'string') return undefined
  if (raw.followUp !== null && typeof raw.followUp !== 'string') return undefined
  return { verdict: raw.verdict, feedback: raw.feedback, followUp: raw.followUp }
}

function parseTurn(raw: unknown): CodingTurn | undefined {
  if (!isRecord(raw) || typeof raw.answer !== 'string') return undefined
  const review = parseReview(raw.review)
  return review === undefined ? undefined : { answer: raw.answer, review }
}

function parseSession(raw: unknown): CodingSession | null | undefined {
  if (raw === null) return null
  if (!isRecord(raw) || typeof raw.key !== 'string') return undefined
  if (!isOneOf(['correct', 'incorrect', 'unchecked'] as const, raw.localCheck)) return undefined
  const turns = parseArray(raw.turns, parseTurn)
  return turns ? { key: raw.key, localCheck: raw.localCheck, turns } : undefined
}

/**
 * Today's answers and reviews. Kept on this computer only: a few reviews of code can
 * outgrow one sync item, and only progress needs to follow you.
 */
export const CODING_SESSION_KEY: StorageKey<CodingSession | null> = {
  name: 'codingSession',
  version: 1,
  parse: (raw) => parseSession(raw),
}

export function sessionKey(exerciseId: string, since: string): string {
  return `${exerciseId}@${since}`
}
