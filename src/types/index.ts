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

export interface MathLesson {
  id: string
  topic: string
  subtopic: string
  difficulty: number
  concept: string
  /** Plain-text instruction, e.g. "Solve for x." */
  question: string
  /** Optional LaTeX for the math itself, typeset with KaTeX. */
  expression?: string
  answer: string
  hint?: string
  explanation: string
  /** Optional LaTeX lines shown one per row once the lesson is solved. */
  solutionSteps?: string[]
}

export interface MathProgress {
  currentLessonId: string
  completedLessonIds: string[]
  /** Local calendar date (YYYY-MM-DD) the current lesson was completed. */
  lastCompletedDate: string | null
}

export type TaskCategory = 'career' | 'college' | 'research' | 'learning'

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
