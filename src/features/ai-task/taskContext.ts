import type { College, Company, DailyTaskState, TaskContextPayload, TaskPreferences } from '../../types'
import { NOTE_CONTEXT_LENGTH, RECENT_NOTE_DAYS, type NoteEntry } from '../notes/notesStore'
import { sortByDeadline } from '../colleges/collegesStore'
import { HISTORY_LIMIT, toHistoryEntry } from './taskEngine'

/**
 * Builds the personal context sent with a task request (docs/ARCHITECTURE.md).
 * Pure: no storage or network.
 *
 * Only what task selection needs is sent: no URLs, notes or ids. The limits
 * mirror the server's (server/app/models.py), which rejects anything larger,
 * so lists are trimmed here, most relevant items first.
 */

export const CONTEXT_LIMITS = {
  companies: 50,
  companyName: 100,
  colleges: 20,
  collegeName: 120,
  program: 120,
  recentTasks: HISTORY_LIMIT,
  taskTitle: 200,
} as const

export interface TaskContextInput {
  companies: Company[]
  colleges: College[]
  state: DailyTaskState
  preferences: TaskPreferences
  /** Recent non-empty notes, newest first (already filtered by date). */
  notes?: NoteEntry[]
  today: Date
}

/** Trims to `max` characters, counting by code point so emoji are never split. */
function clip(text: string, max: number): string {
  return Array.from(text.trim()).slice(0, max).join('')
}

export function buildTaskContext({ companies, colleges, state, preferences, notes = [], today }: TaskContextInput): TaskContextPayload {
  const namedCompanies = companies.filter((company) => company.name.trim() !== '')
  // Closed companies go last, so they are the first dropped when over the limit.
  const orderedCompanies = [
    ...namedCompanies.filter((company) => company.status !== 'closed'),
    ...namedCompanies.filter((company) => company.status === 'closed'),
  ]

  // Soonest deadlines first; passed deadlines last.
  const orderedColleges = sortByDeadline(
    colleges.filter((college) => college.name.trim() !== ''),
    today,
  )

  // The current task, once finished, is the most recent entry; it moves into history only after the new task arrives.
  const current = state.task ? toHistoryEntry(state.task) : undefined
  const recent = current ? [current, ...state.history] : state.history

  return {
    companies: orderedCompanies.slice(0, CONTEXT_LIMITS.companies).map((company) => ({
      name: clip(company.name, CONTEXT_LIMITS.companyName),
      ...(company.status ? { status: company.status } : {}),
    })),
    colleges: orderedColleges.slice(0, CONTEXT_LIMITS.colleges).map((college) => ({
      name: clip(college.name, CONTEXT_LIMITS.collegeName),
      program: clip(college.program, CONTEXT_LIMITS.program),
      deadline: college.deadline,
      status: college.status,
    })),
    recentTasks: recent.slice(0, CONTEXT_LIMITS.recentTasks).map((task) => ({
      ...task,
      title: clip(task.title, CONTEXT_LIMITS.taskTitle),
    })),
    preferences: { categories: preferences.categories, maxMinutes: preferences.maxMinutes },
    notes: preferences.useNotes
      ? notes
          .filter((note) => note.text.trim() !== '')
          .slice(0, RECENT_NOTE_DAYS)
          .map((note) => ({ date: note.date, text: clip(note.text, NOTE_CONTEXT_LENGTH) }))
      : [],
  }
}
