import { readValue, TAB_ID, type StorageKey } from '../../services/storage'
import { COLLEGES_KEY, DEFAULT_COLLEGES } from '../colleges/collegesStore'
import { COMPANIES_KEY } from '../companies/companiesStore'
import { EMPTY_TASK_STATE } from './taskEngine'
import { loadRecentNotes } from '../notes/notesStore'
import { toLocalDateKey } from '../../utils/date'
import { buildTaskContext } from './taskContext'
import {
  CATEGORY_WEIGHTS,
  MAX_MINUTES_OPTIONS,
  TASK_CATEGORIES,
  type AiBackendConfig,
  type CategoryWeight,
  type DailyTask,
  type DailyTaskState,
  type MaxMinutes,
  type TaskCategory,
  type TaskContextPayload,
  type TaskErrorInfo,
  type TaskHistoryEntry,
  type TaskPreferences,
} from '../../types'
import { isDateKey, isOneOf, isOptionalString, isRecord, parseArray } from '../../utils/validate'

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

function parseHistoryEntry(raw: unknown): TaskHistoryEntry | undefined {
  if (!isRecord(raw)) return undefined
  const { title, category, status, date } = raw
  if (typeof title !== 'string' || !isOneOf(TASK_CATEGORIES, category)) return undefined
  if (!isOneOf(['completed', 'skipped'] as const, status) || !isDateKey(date)) return undefined
  return { title, category, status, date }
}

function parseState(raw: unknown): DailyTaskState | undefined {
  if (!isRecord(raw)) return undefined
  const task = raw.task === null ? null : parseTask(raw.task)
  if (task === undefined) return undefined
  const history = parseArray(raw.history, parseHistoryEntry)
  if (history === undefined) return undefined
  if (raw.lastGeneratedDate !== null && !isDateKey(raw.lastGeneratedDate)) return undefined
  const generation = raw.generation
  let parsedGeneration: DailyTaskState['generation'] = null
  if (generation !== null) {
    if (!isRecord(generation) || typeof generation.startedAt !== 'number' || typeof generation.tab !== 'string') return undefined
    parsedGeneration = { startedAt: generation.startedAt, tab: generation.tab }
  }
  const lastError = parseError(raw.lastError)
  if (lastError === undefined) return undefined
  return { task, history, lastGeneratedDate: raw.lastGeneratedDate, generation: parsedGeneration, lastError }
}

/** v1 (Phase 4) had no history. Everything else is kept as it was. */
function migrateState(data: unknown, fromVersion: number): unknown {
  if (fromVersion === 1 && isRecord(data)) return { ...data, history: [] }
  return undefined
}

export const DAILY_TASK_KEY: StorageKey<DailyTaskState> = {
  name: 'dailyTask',
  version: 2,
  sync: true,
  parse: parseState,
  migrate: migrateState,
}

export const DEFAULT_PREFERENCES: TaskPreferences = {
  categories: { career: 'normal', college: 'normal', research: 'normal', learning: 'normal' },
  maxMinutes: 15,
  useNotes: true,
}

function isMaxMinutes(value: unknown): value is MaxMinutes {
  return MAX_MINUTES_OPTIONS.some((option) => option === value)
}

function weightOf(categories: Record<string, unknown>, category: TaskCategory): CategoryWeight | undefined {
  const value = categories[category]
  return isOneOf(CATEGORY_WEIGHTS, value) ? value : undefined
}

function parsePreferences(raw: unknown): TaskPreferences | undefined {
  if (!isRecord(raw) || !isRecord(raw.categories) || !isMaxMinutes(raw.maxMinutes)) return undefined
  if (typeof raw.useNotes !== 'boolean') return undefined
  const career = weightOf(raw.categories, 'career')
  const college = weightOf(raw.categories, 'college')
  const research = weightOf(raw.categories, 'research')
  const learning = weightOf(raw.categories, 'learning')
  if (!career || !college || !research || !learning) return undefined
  return { categories: { career, college, research, learning }, maxMinutes: raw.maxMinutes, useNotes: raw.useNotes }
}

/** v1 had no notes setting: keep every choice and turn notes on (the default). */
function migratePreferences(data: unknown, fromVersion: number): unknown {
  if (fromVersion === 1 && isRecord(data)) return { ...data, useNotes: true }
  return undefined
}

export const TASK_PREFERENCES_KEY: StorageKey<TaskPreferences> = {
  name: 'taskPreferences',
  version: 2,
  sync: true,
  parse: parsePreferences,
  migrate: migratePreferences,
}

function parseConfig(raw: unknown): AiBackendConfig | null | undefined {
  if (raw === null) return null
  if (!isRecord(raw) || typeof raw.url !== 'string' || typeof raw.token !== 'string') return undefined
  return { url: raw.url, token: raw.token }
}

/** `null` means not connected. */
export const AI_BACKEND_KEY: StorageKey<AiBackendConfig | null> = {
  name: 'aiBackend',
  version: 1,
  // Not synced: the access token is a credential, entered once per computer.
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

async function readOr<T>(key: StorageKey<T>, fallback: T): Promise<T> {
  const result = await readValue(key)
  return result.kind === 'ok' ? result.value : fallback
}

/**
 * Reads the latest companies, colleges, task history, preferences and notes straight
 * from storage (not from React state, which may lag edits made in other cards
 * or tabs) and builds the context for a task request. Missing data falls back
 * to the same defaults the cards display.
 */
export async function loadTaskContext(today: Date): Promise<TaskContextPayload> {
  const [companies, colleges, state, preferences] = await Promise.all([
    readOr(COMPANIES_KEY, []),
    readOr(COLLEGES_KEY, DEFAULT_COLLEGES),
    readOr(DAILY_TASK_KEY, EMPTY_TASK_STATE),
    readOr(TASK_PREFERENCES_KEY, DEFAULT_PREFERENCES),
  ])
  // Notes are only read (and sent) when the person has them turned on.
  const notes = preferences.useNotes ? await loadRecentNotes(toLocalDateKey(today)) : []
  return buildTaskContext({ companies, colleges, state, preferences, notes, today })
}
