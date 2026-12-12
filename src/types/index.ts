/**
 * Shared domain models for Daylight.
 *
 * These are the initial contracts described in docs/ARCHITECTURE.md. Phase 1
 * only uses a subset of the fields; the rest are reserved for later phases.
 */

export const COMPANY_STATUSES = ['interested', 'applied', 'interviewing', 'closed'] as const
export type CompanyStatus = (typeof COMPANY_STATUSES)[number]

export interface Company {
  id: string
  name: string
  careersUrl?: string
  status?: CompanyStatus
}

export const COLLEGE_STATUSES = ['not-started', 'in-progress', 'submitted', 'decision-received'] as const
export type CollegeStatus = (typeof COLLEGE_STATUSES)[number]

export interface College {
  id: string
  name: string
  program: string
  /** Local calendar date (YYYY-MM-DD), or null when not yet verified. */
  deadline: string | null
  applicationUrl?: string
  status: CollegeStatus
  notes?: string
}

/** How a lesson's answer is checked. Values are plain-text math (e.g. "-3/4", "x^2 + x - 12"). */
export type LessonAnswer =
  /** A single value. Fractions, decimals and roots are compared numerically. */
  | { kind: 'number'; value: string }
  /** Several values in any order, e.g. the solutions of a quadratic. */
  | { kind: 'set'; values: string[] }
  /** An ordered pair (x, y), e.g. the solution of a system. */
  | { kind: 'pair'; values: [string, string] }
  /**
   * An algebraic expression, compared by evaluating both at sample points.
   * `form` additionally requires the answer to be written a certain way.
   */
  | { kind: 'expression'; value: string; form?: 'simplified' | 'expanded' | 'factored' }
  /** A single-variable inequality such as "x < -3". */
  | { kind: 'inequality'; value: string }

export interface MathLesson {
  id: string
  /** Course, e.g. "Algebra I". */
  topic: string
  subtopic: string
  /** 1 (warm-up) to 3 (stretch) within its course. */
  difficulty: number
  /** Short idea behind the lesson. Text fields may contain inline $LaTeX$. */
  concept: string
  /** Plain-text instruction, e.g. "Solve for $x$." */
  question: string
  /** Optional LaTeX for the math itself, typeset with KaTeX. */
  expression?: string
  answer: LessonAnswer
  /** Optional LaTeX shown before the answer box, e.g. "x =". */
  answerLabel?: string
  hint: string
  explanation: string
  /** LaTeX lines of the worked solution. */
  solutionSteps: string[]
}

export interface MathProgress {
  currentLessonId: string
  completedLessonIds: string[]
  /** Local calendar date (YYYY-MM-DD) the current lesson was completed. */
  lastCompletedDate: string | null
}

export const TASK_CATEGORIES = ['career', 'college', 'research', 'learning'] as const
export type TaskCategory = (typeof TASK_CATEGORIES)[number]

export type TaskStatus = 'pending' | 'completed' | 'skipped'

export interface DailyTask {
  id: string
  title: string
  category: TaskCategory
  action: string
  estimatedMinutes: number
  reason?: string
  resourceUrl?: string
  /** Local calendar date (YYYY-MM-DD) the task was generated. */
  createdDate: string
  status: TaskStatus
  completedDate?: string
}

/** Where the extension gets AI tasks from. Stored only in chrome.storage.local. */
export interface AiBackendConfig {
  /** API base URL, e.g. https://daylight-api.onrender.com */
  url: string
  /** Access token for the Daylight API (not the LLM key, which stays on the server). */
  token: string
}

export interface TaskErrorInfo {
  /** Epoch ms. */
  at: number
  kind: 'unauthorized' | 'rate-limited' | 'server' | 'network' | 'invalid-response' | 'permission'
  message: string
}

/** A finished task, kept so new tasks don't repeat it. */
export interface TaskHistoryEntry {
  title: string
  category: TaskCategory
  status: 'completed' | 'skipped'
  /** Local date (YYYY-MM-DD) the task was given. */
  date: string
}

export const CATEGORY_WEIGHTS = ['less', 'normal', 'more'] as const
export type CategoryWeight = (typeof CATEGORY_WEIGHTS)[number]

export const MAX_MINUTES_OPTIONS = [5, 10, 15] as const
export type MaxMinutes = (typeof MAX_MINUTES_OPTIONS)[number]

/** How the person wants tasks chosen. Stored only in chrome.storage.local. */
export interface TaskPreferences {
  categories: Record<TaskCategory, CategoryWeight>
  maxMinutes: MaxMinutes
}

/** Personal context sent with a task request. Built by features/ai-task/taskContext.ts. */
export interface TaskContextPayload {
  companies: { name: string; status?: CompanyStatus }[]
  colleges: { name: string; program: string; deadline: string | null; status: CollegeStatus }[]
  recentTasks: TaskHistoryEntry[]
  preferences: TaskPreferences
}

/** Persisted Task of the Day state. */
export interface DailyTaskState {
  task: DailyTask | null
  /** Earlier tasks, newest first (the current task is not included). */
  history: TaskHistoryEntry[]
  /** Local date (YYYY-MM-DD) of the last successful generation. */
  lastGeneratedDate: string | null
  /** Set while a tab is generating, so other tabs wait instead of calling the API too. */
  generation: { startedAt: number; tab: string } | null
  lastError: TaskErrorInfo | null
}
