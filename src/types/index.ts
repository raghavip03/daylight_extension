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

export const CODING_KINDS = ['choice', 'fill', 'predict', 'write'] as const
/** choice: pick one option. fill: type the missing piece (____). predict: type the output. write: write a function. */
export type CodingKind = (typeof CODING_KINDS)[number]

/** One Daily Coding exercise (src/data/coding.json, generated and verified by scripts/gen_coding.py). */
export interface CodingExercise {
  id: string
  /** Cracking the Coding Interview chapter, e.g. "Arrays and Strings". */
  chapter: string
  /** Pattern or fundamental, e.g. "Two pointers". */
  topic: string
  kind: CodingKind
  title: string
  /** Instructions. Text in `backticks` is shown as code. */
  prompt: string
  /** Python shown with the exercise. For `fill`, contains one ____ blank. */
  code?: string
  /** For `choice`: the options, one of which equals `answer`. */
  options?: string[]
  /** choice: the right option. fill: the missing piece. predict: the exact output. write: a reference solution. */
  answer: string
  /** For `fill`: other ways of writing the answer that are also accepted. */
  accepted?: string[]
  hint: string
  explanation: string
}

export const CODING_VERDICTS = ['correct', 'partly', 'incorrect'] as const
export type CodingVerdict = (typeof CODING_VERDICTS)[number]

export interface CodingProgress {
  /** Today's exercise. `since` is the local date it became current; `review` means it's a missed one coming back. */
  current: { id: string; review: boolean; since: string } | null
  /** Local date the current exercise was answered, or null while it's still open. */
  currentDoneDate: string | null
  /** Exercises answered at least once, in the order they were done. */
  doneIds: string[]
  /** Missed exercises and the local date they come back. */
  reviews: { id: string; due: string }[]
}

export interface CodingReview {
  verdict: CodingVerdict
  feedback: string
  followUp: string | null
}

/** One answer in today's conversation: the main answer first, then answers to follow-ups. */
export interface CodingTurn {
  answer: string
  /** null until the review arrives (or if it failed and can be retried). */
  review: CodingReview | null
}

/** Today's attempt at the current exercise. Stored on this computer only. */
export interface CodingSession {
  /** `${exerciseId}@${since}`: a new attempt (e.g. a later review) starts a new session. */
  key: string
  /** The exact local check of the main answer. */
  localCheck: 'correct' | 'incorrect' | 'unchecked'
  turns: CodingTurn[]
}

/** Body of POST /v1/coding/review (server/app/coding.py). */
export interface CodeReviewRequest {
  exercise: {
    title: string
    chapter: string
    topic: string
    kind: CodingKind
    prompt: string
    code?: string
    options?: string[]
    referenceAnswer: string
    explanation: string
  }
  /** Earlier turns today: the main answer, then any follow-ups answered. */
  history: { answer: string; feedback: string; followUp: string | null }[]
  answer: string
  localCheck: CodingSession['localCheck']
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
  /** Send the last week's daily notes with task requests. */
  useNotes: boolean
}

/** Personal context sent with a task request. Built by features/ai-task/taskContext.ts. */
export interface TaskContextPayload {
  companies: { name: string; status?: CompanyStatus }[]
  colleges: { name: string; program: string; deadline: string | null; status: CollegeStatus }[]
  recentTasks: TaskHistoryEntry[]
  /** Category weights and time limit; `useNotes` stays in the extension. */
  preferences: Omit<TaskPreferences, 'useNotes'>
  /** The last week's notes, newest first. Empty when notes are turned off. */
  notes: { date: string; text: string }[]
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
