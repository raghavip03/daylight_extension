import {
  CODING_VERDICTS,
  TASK_CATEGORIES,
  type AiBackendConfig,
  type CodeReviewRequest,
  type CodingReview,
  type DailyTask,
  type TaskContextPayload,
  type TaskErrorInfo,
} from '../types'
import { isDateKey, isOneOf, isRecord } from '../utils/validate'

/**
 * Client for the Daylight task API (server/). The access token lives only in
 * chrome.storage.local; the LLM API key never leaves the server.
 */

export type TaskApiErrorKind = TaskErrorInfo['kind']

export class TaskApiError extends Error {
  readonly kind: TaskApiErrorKind

  constructor(kind: TaskApiErrorKind, message: string) {
    super(message)
    this.kind = kind
  }
}

// Free hosting tiers can take ~30-60s to wake up, so be patient.
const REQUEST_TIMEOUT_MS = 90_000

/**
 * Normalizes the API address. Requires https, except for a local server
 * (localhost / 127.0.0.1) during development. Returns undefined if invalid.
 */
export function normalizeBackendUrl(input: string): string | undefined {
  try {
    const url = new URL(input.trim())
    const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1'
    if (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) return undefined
    if (url.username || url.password || url.search || url.hash) return undefined
    return `${url.origin}${url.pathname.replace(/\/+$/, '')}`
  } catch {
    return undefined
  }
}

/**
 * Inside the extension, asks Chrome for access to this one host (declared as an
 * optional host permission, so nothing is granted at install time). Needs a
 * user gesture, so call it from a click/submit handler. No-op outside Chrome.
 */
export async function requestHostAccess(backendUrl: string): Promise<void> {
  if (typeof chrome === 'undefined' || !chrome.permissions?.request) return
  const { protocol, hostname } = new URL(backendUrl)
  const granted = await chrome.permissions.request({ origins: [`${protocol}//${hostname}/*`] })
  if (!granted) throw new TaskApiError('permission', 'Chrome permission to reach the API was not granted.')
}

async function call(config: AiBackendConfig, path: string, init: RequestInit = {}): Promise<Response> {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
  let response: Response
  try {
    response = await fetch(`${config.url}${path}`, {
      ...init,
      headers: { Authorization: `Bearer ${config.token}`, ...(init.headers ?? {}) },
      signal: controller.signal,
      credentials: 'omit',
    })
  } catch (error) {
    const timedOut = error instanceof DOMException && error.name === 'AbortError'
    throw new TaskApiError('network', timedOut ? 'The API took too long to respond.' : "Couldn't reach the API.")
  } finally {
    window.clearTimeout(timer)
  }

  if (response.ok) return response
  const detail = await response
    .json()
    .then((body: unknown) => (isRecord(body) && typeof body.detail === 'string' ? body.detail : undefined))
    .catch(() => undefined)
  if (response.status === 401) throw new TaskApiError('unauthorized', 'The API rejected the access token.')
  if (response.status === 429) throw new TaskApiError('rate-limited', detail ?? 'Too many requests. Try again later.')
  if (response.status === 422) {
    // Usually an API deployed before this extension version: redeploy the server.
    throw new TaskApiError('server', "The API didn't accept the request. It may need redeploying to match this version.")
  }
  throw new TaskApiError('server', detail ?? `The API returned an error (${response.status}).`)
}

export async function checkConnection(config: AiBackendConfig): Promise<void> {
  await call(config, '/v1/auth/check')
}

function parseTaskResponse(raw: unknown): DailyTask | undefined {
  if (!isRecord(raw)) return undefined
  const { id, title, category, action, estimatedMinutes, reason, createdDate } = raw
  const isText = (value: unknown, max: number): value is string =>
    typeof value === 'string' && value.trim().length > 0 && value.length <= max
  if (!isText(id, 100) || !isText(title, 200) || !isText(action, 600) || !isText(reason, 400)) return undefined
  if (!isOneOf(TASK_CATEGORIES, category)) return undefined
  if (typeof estimatedMinutes !== 'number' || !Number.isInteger(estimatedMinutes) || estimatedMinutes < 1 || estimatedMinutes > 60) {
    return undefined
  }
  if (!isDateKey(createdDate)) return undefined
  return {
    id,
    title,
    category,
    action,
    estimatedMinutes,
    reason,
    createdDate,
    status: 'pending',
  }
}

/**
 * Asks the API for today's task. `today` is the local date key (YYYY-MM-DD);
 * `context` is the personal snapshot from buildTaskContext.
 */
export async function requestDailyTask(
  config: AiBackendConfig,
  today: string,
  context: TaskContextPayload,
): Promise<DailyTask> {
  const response = await call(config, '/v1/tasks/daily', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ date: today, context }),
  })
  const task = parseTaskResponse(await response.json().catch(() => undefined))
  if (!task) throw new TaskApiError('invalid-response', 'The API returned a task in an unexpected format.')
  return task
}

function parseReviewResponse(raw: unknown): CodingReview | undefined {
  if (!isRecord(raw) || !isOneOf(CODING_VERDICTS, raw.verdict)) return undefined
  const { feedback, followUp } = raw
  if (typeof feedback !== 'string' || feedback.trim() === '' || feedback.length > 2000) return undefined
  if (followUp !== null && followUp !== undefined && (typeof followUp !== 'string' || followUp.length > 600)) return undefined
  return { verdict: raw.verdict, feedback, followUp: typeof followUp === 'string' && followUp.trim() !== '' ? followUp : null }
}

/** Asks the API to review a Daily Coding answer. */
export async function requestCodeReview(config: AiBackendConfig, body: CodeReviewRequest): Promise<CodingReview> {
  const response = await call(config, '/v1/coding/review', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const review = parseReviewResponse(await response.json().catch(() => undefined))
  if (!review) throw new TaskApiError('invalid-response', 'The API returned a review in an unexpected format.')
  return review
}
