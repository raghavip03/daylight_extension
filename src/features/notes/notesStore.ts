import { keepLocalOnly, listKeyNames, readValue, type StorageKey } from '../../services/storage'
import { addDays } from '../../utils/date'
import { isDateKey } from '../../utils/validate'

/**
 * Daily notes: one storage key per local day ("note:YYYY-MM-DD"), holding plain text.
 *
 * Chrome sync allows 8 KB per item and about 100 KB in total, so each note is capped and
 * only the last week syncs between computers. Older notes stay on every computer that
 * already has them (see keepLocalOnly).
 */

export const NOTE_PREFIX = 'note:'
/** Per-day limit; 4000 plain characters stays under sync's 8 KB per item. */
export const MAX_NOTE_LENGTH = 4000
/** Notes from the last this-many days (today included) sync and go to the task. */
export const RECENT_NOTE_DAYS = 7
/** What the task request allows per note (server/app/models.py). */
export const NOTE_CONTEXT_LENGTH = 2000

export interface NoteEntry {
  date: string
  text: string
}

function isRecent(date: string, today: string): boolean {
  return date > addDays(today, -RECENT_NOTE_DAYS)
}

const keys = new Map<string, StorageKey<string>>()

/**
 * The storage key for one day's note. Keys are cached so React effects see a stable
 * object. A note syncs while it's recent; after that it's kept on this computer only.
 */
export function noteKey(date: string, today: string): StorageKey<string> {
  const sync = isRecent(date, today)
  const id = `${date}|${sync}`
  let key = keys.get(id)
  if (!key) {
    key = { name: NOTE_PREFIX + date, version: 1, sync, parse: (raw) => (typeof raw === 'string' ? raw : undefined) }
    keys.set(id, key)
  }
  return key
}

/** Dates that have a stored note, newest first. */
export async function listNoteDates(): Promise<string[]> {
  const names = await listKeyNames(NOTE_PREFIX)
  return names
    .map((name) => name.slice(NOTE_PREFIX.length))
    .filter(isDateKey)
    .sort()
    .reverse()
}

/** Reads notes for the given dates, skipping blank ones. */
export async function readNotes(dates: string[], today: string): Promise<NoteEntry[]> {
  const entries = await Promise.all(
    dates.map(async (date) => {
      const result = await readValue(noteKey(date, today))
      return result.kind === 'ok' && result.value.trim() !== '' ? { date, text: result.value } : null
    }),
  )
  return entries.filter((entry): entry is NoteEntry => entry !== null)
}

/** The last week's non-empty notes (today included), newest first. */
export async function loadRecentNotes(today: string): Promise<NoteEntry[]> {
  const dates = (await listNoteDates()).filter((date) => date <= today && isRecent(date, today))
  return readNotes(dates, today)
}

/** Takes notes older than a week out of sync, keeping them on this computer. */
export async function pruneOldNotesFromSync(today: string): Promise<void> {
  const old = (await listNoteDates()).filter((date) => !isRecent(date, today))
  await Promise.all(old.map((date) => keepLocalOnly(noteKey(date, today))))
}
