import type { DailyTask, DailyTaskState, TaskErrorInfo, TaskHistoryEntry } from '../../types'

/**
 * Task of the Day rules (docs/PRODUCT.md). Pure functions, no React or storage.
 *
 * - At most one new task per local day, generated on the first visit that needs one.
 * - An unfinished task stays until it is completed or skipped, however many days pass.
 * - No backlog: a missed day never produces extra tasks.
 * - The API is never called on every new tab: the task is cached in storage, other
 *   tabs wait while one tab generates, and failures back off before retrying.
 */

export const EMPTY_TASK_STATE: DailyTaskState = {
  task: null,
  history: [],
  lastGeneratedDate: null,
  generation: null,
  lastError: null,
}

/**
 * How many finished tasks to keep: all of them are sent to the API, and the
 * whole state must stay small enough for one chrome.storage.sync item.
 */
export const HISTORY_LIMIT = 14

/** A tab that crashed mid-generation releases its lock after this long. */
export const GENERATION_LOCK_MS = 120_000
/** After a failure, wait this long before retrying automatically (the user can retry sooner). */
export const ERROR_BACKOFF_MS = 10 * 60_000

export type TaskDecision = 'show' | 'generate' | 'wait' | 'backoff'

export function needsNewTask(state: DailyTaskState, today: string): boolean {
  // `>=` also covers a clock moved backwards: never generate twice for a day.
  if (state.lastGeneratedDate !== null && state.lastGeneratedDate >= today) return false
  return state.task === null || state.task.status !== 'pending'
}

export function decide(state: DailyTaskState, today: string, now: number): TaskDecision {
  if (!needsNewTask(state, today)) return 'show'
  if (state.generation && now - state.generation.startedAt < GENERATION_LOCK_MS) return 'wait'
  if (state.lastError) {
    // A bad token or missing permission won't fix itself: wait for the user to reconnect.
    if (state.lastError.kind === 'unauthorized' || state.lastError.kind === 'permission') return 'backoff'
    if (now - state.lastError.at < ERROR_BACKOFF_MS) return 'backoff'
  }
  return 'generate'
}

export function startGeneration(state: DailyTaskState, now: number, tab: string): DailyTaskState {
  return { ...state, generation: { startedAt: now, tab } }
}

/** The history entry for a finished task, or undefined if it is still pending. */
export function toHistoryEntry(task: DailyTask): TaskHistoryEntry | undefined {
  if (task.status === 'pending') return undefined
  return { title: task.title, category: task.category, status: task.status, date: task.createdDate }
}

export function finishGeneration(state: DailyTaskState, task: DailyTask, today: string): DailyTaskState {
  // If another tab already saved today's task, keep it so every tab shows the same one.
  if (state.lastGeneratedDate === today && state.task) return { ...state, generation: null }
  const finished = state.task ? toHistoryEntry(state.task) : undefined
  const history = finished ? [finished, ...state.history].slice(0, HISTORY_LIMIT) : state.history
  return { task, history, lastGeneratedDate: today, generation: null, lastError: null }
}

export function failGeneration(state: DailyTaskState, error: Omit<TaskErrorInfo, 'at'>, now: number): DailyTaskState {
  return { ...state, generation: null, lastError: { ...error, at: now } }
}

export function setTaskStatus(state: DailyTaskState, status: DailyTask['status'], today: string): DailyTaskState {
  if (!state.task) return state
  return {
    ...state,
    task: { ...state.task, status, completedDate: status === 'completed' ? today : undefined },
  }
}
