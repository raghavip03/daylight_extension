import { readValue, TAB_ID, type StorageKey } from '../../services/storage'
import { TASK_CATEGORIES, type AiBackendConfig, type DailyTask, type DailyTaskState, type TaskErrorInfo } from '../../types'
import { isDateKey, isOneOf, isOptionalString, isRecord } from '../../utils/validate'

function parseTask(raw: unknown): DailyTask | undefined {
  if (!isRecord(raw)) return undefined
  const { id, title, category, action, estimatedMinutes, reason, resourceUrl, createdDate, status, completedDate } = raw
  if (typeof id !== 'string' || typeof title !== 'string' || typeof action !== 'string') return undefined
  if (!isOneOf(TASK_CATEGORIES, category) || typeof estimatedMinutes !== 'number') return undefined
  if (!isOptionalString(reason) || !isOptionalString(resourceUrl) || !isDateKey(createdDate)) return undefined
  if (!isOneOf(['pending', 'completed', 'skipped'] as const, status)) return undefined
  if (completedDate !== undefined && !isDateKey(completedDate)) return undefined
  return { id, title, category, action, estimatedMinutes, reason, resourceUrl, createdDate, status, completedDate }
}

const ERROR_KINDS = ['unauthorized', 'rate-limited', 'server', 'network', 'invalid-response', 'permission'] as const

function parseError(raw: unknown): TaskErrorInfo | null | undefined {
  if (raw === null) return null
  if (!isRecord(raw) || typeof raw.at !== 'number' || typeof raw.message !== 'string') return undefined
  return isOneOf(ERROR_KINDS, raw.kind) ? { at: raw.at, kind: raw.kind, message: raw.message } : undefined
}

function parseState(raw: unknown): DailyTaskState | undefined {
  if (!isRecord(raw)) return undefined
  const task = raw.task === null ? null : parseTask(raw.task)
  if (task === undefined) return undefined
  if (raw.lastGeneratedDate !== null && !isDateKey(raw.lastGeneratedDate)) return undefined
  const generation = raw.generation
  let parsedGeneration: DailyTaskState['generation'] = null
  if (generation !== null) {
    if (!isRecord(generation) || typeof generation.startedAt !== 'number' || typeof generation.tab !== 'string') return undefined
    parsedGeneration = { startedAt: generation.startedAt, tab: generation.tab }
  }
  const lastError = parseError(raw.lastError)
  if (lastError === undefined) return undefined
  return { task, lastGeneratedDate: raw.lastGeneratedDate, generation: parsedGeneration, lastError }
}

export const DAILY_TASK_KEY: StorageKey<DailyTaskState> = { name: 'dailyTask', version: 1, parse: parseState }

function parseConfig(raw: unknown): AiBackendConfig | null | undefined {
  if (raw === null) return null
  if (!isRecord(raw) || typeof raw.url !== 'string' || typeof raw.token !== 'string') return undefined
  return { url: raw.url, token: raw.token }
}

/** `null` means not connected. */
export const AI_BACKEND_KEY: StorageKey<AiBackendConfig | null> = {
  name: 'aiBackend',
  version: 1,
  // A stored null is valid ("disconnected"); `undefined` from parse means invalid.
  parse: (raw) => parseConfig(raw),
}

/** How long to let concurrent lock writes from other tabs settle. */
const CLAIM_SETTLE_MS = 400

/**
 * chrome.storage has no compare-and-set, so two tabs can write the generation
 * lock at the same moment. After writing its claim, a tab waits for writes to
 * settle and re-reads: storage keeps the last write, so exactly one tab sees
 * its own id and goes on to call the API. The others wait for its result.
 */
export async function wonGenerationClaim(): Promise<boolean> {
  await new Promise((resolve) => window.setTimeout(resolve, CLAIM_SETTLE_MS))
  const result = await readValue(DAILY_TASK_KEY)
  return result.kind === 'ok' && result.value.generation?.tab === TAB_ID
}
