/**
 * The only module that touches browser storage.
 *
 * - Inside the extension it uses chrome.storage.local, and for keys marked
 *   `sync`, also chrome.storage.sync so the data follows the person's Chrome
 *   profile to other computers.
 * - Under `npm run dev` / `vite preview` (a normal web page, where
 *   chrome.storage does not exist) it falls back to localStorage, without sync.
 *
 * Every value is stored in an envelope carrying a schema version, so future
 * shape changes can be migrated explicitly instead of guessed at.
 *
 * Sync design (docs/ARCHITECTURE.md → Storage → Sync):
 * - Writes go to `local` immediately, so this computer never loses data and tabs
 *   stay in step. A short debounce later copies the newest local value to `sync`,
 *   which keeps typing within Chrome's sync write limits.
 * - Reads take whichever copy (local or sync) was saved most recently. A value that
 *   arrives from another computer is newer, so it wins; local data that was never
 *   synced (e.g. from before sync existed) is newer than nothing, so it is uploaded.
 * - A value too large for one sync item stays local only and is reported through
 *   `subscribeSyncIssues`.
 */

/** Validates unknown stored data, returning a typed value or undefined. */
export type Parser<T> = (raw: unknown) => T | undefined

export interface StorageKey<T> {
  name: string
  version: number
  parse: Parser<T>
  /**
   * Upgrades data written by an older schema version. Return undefined when
   * the data cannot be migrated; it is then backed up and treated as missing.
   */
  migrate?: (data: unknown, fromVersion: number) => unknown
  /** Also keep a copy in chrome.storage.sync, shared by the person's computers. */
  sync?: boolean
}

interface Envelope {
  schemaVersion: number
  data: unknown
  /** Identifies the tab that wrote the value, so a tab can ignore its own echoes. */
  writer: string
  updatedAt: string
}

type Area = 'local' | 'sync'

interface StorageBackend {
  /** False for localStorage, which has no sync area. */
  readonly supportsSync: boolean
  read(area: Area, name: string): Promise<unknown>
  write(area: Area, name: string, value: unknown): Promise<void>
  remove(area: Area, name: string): Promise<void>
  /** All stored names in an area. */
  names(area: Area): Promise<string[]>
  /** Calls back whenever `name` changes in any area. */
  subscribe(name: string, onChange: () => void): () => void
}

const STORAGE_PREFIX = 'daylight:'

/** Unique per page load. */
export const TAB_ID = crypto.randomUUID()

/** How long to wait after the last write before copying a value to sync. */
const SYNC_DEBOUNCE_MS = 1500
/** If a sync write fails (e.g. the per-minute write limit), try again after this long. */
const SYNC_RETRY_MS = 60_000
/** chrome.storage.sync.QUOTA_BYTES_PER_ITEM is 8192 (key + JSON value). Keep a margin. */
export const SYNC_ITEM_LIMIT_BYTES = 8000

function hasChromeStorage(): boolean {
  return typeof chrome !== 'undefined' && chrome.storage?.local !== undefined
}

const chromeBackend: StorageBackend = {
  supportsSync: true,
  async read(area, name) {
    const result = await chrome.storage[area].get(name)
    return result[name]
  },
  async write(area, name, value) {
    await chrome.storage[area].set({ [name]: value })
  },
  async remove(area, name) {
    await chrome.storage[area].remove(name)
  },
  async names(area) {
    return Object.keys(await chrome.storage[area].get(null))
  },
  subscribe(name, onChange) {
    const listener = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if ((area === 'local' || area === 'sync') && name in changes) onChange()
    }
    chrome.storage.onChanged.addListener(listener)
    return () => chrome.storage.onChanged.removeListener(listener)
  },
}

const localStorageBackend: StorageBackend = {
  supportsSync: false,
  async read(_area, name) {
    const text = window.localStorage.getItem(name)
    if (text === null) return undefined
    try {
      return JSON.parse(text) as unknown
    } catch (error) {
      console.warn(`[storage] "${name}" is not valid JSON`, error)
      return text
    }
  },
  async write(_area, name, value) {
    window.localStorage.setItem(name, JSON.stringify(value))
  },
  async remove(_area, name) {
    window.localStorage.removeItem(name)
  },
  async names() {
    return Array.from({ length: window.localStorage.length }, (_, i) => window.localStorage.key(i) ?? '')
  },
  subscribe(name, onChange) {
    // The `storage` event only fires in *other* tabs, which is what we want.
    const listener = (event: StorageEvent) => {
      if (event.storageArea === window.localStorage && event.key === name) onChange()
    }
    window.addEventListener('storage', listener)
    return () => window.removeEventListener('storage', listener)
  },
}

function backend(): StorageBackend {
  return hasChromeStorage() ? chromeBackend : localStorageBackend
}

function storageName(key: StorageKey<unknown>): string {
  return STORAGE_PREFIX + key.name
}

function isEnvelope(raw: unknown): raw is Envelope {
  return (
    typeof raw === 'object' &&
    raw !== null &&
    'schemaVersion' in raw &&
    typeof raw.schemaVersion === 'number' &&
    'data' in raw
  )
}

function savedAt(raw: unknown): string {
  return isEnvelope(raw) && typeof raw.updatedAt === 'string' ? raw.updatedAt : ''
}

function usesSync(key: StorageKey<unknown>): boolean {
  return key.sync === true && backend().supportsSync
}

export type ReadResult<T> =
  | { kind: 'missing' }
  | { kind: 'ok'; value: T; writer: string | undefined }
  | { kind: 'invalid'; reason: string; newerSchema?: boolean }

/** Unwraps, migrates and validates a raw stored value. Pure: never writes. */
function decode<T>(key: StorageKey<T>, raw: unknown): ReadResult<T> {
  if (raw === undefined) return { kind: 'missing' }
  if (!isEnvelope(raw)) return { kind: 'invalid', reason: 'not a Daylight storage envelope' }

  let data = raw.data
  if (raw.schemaVersion > key.version) {
    return {
      kind: 'invalid',
      reason: `written by newer schema v${raw.schemaVersion} (expected v${key.version})`,
      newerSchema: true,
    }
  }
  if (raw.schemaVersion < key.version) {
    if (!key.migrate) {
      return { kind: 'invalid', reason: `no migration from v${raw.schemaVersion} to v${key.version}` }
    }
    data = key.migrate(data, raw.schemaVersion)
  }

  const value = key.parse(data)
  if (value === undefined) return { kind: 'invalid', reason: 'failed validation' }
  return { kind: 'ok', value, writer: typeof raw.writer === 'string' ? raw.writer : undefined }
}

interface Resolved<T> {
  result: ReadResult<T>
  /** The raw value the result came from (for backups). */
  raw: unknown
  /** True when the result is the local copy, valid and newer than the synced one, so it should be uploaded. */
  localAhead: boolean
}

/**
 * Picks the value to use: the most recently saved valid copy. A copy written by a
 * newer extension version on another computer can't be read here, so an older
 * readable copy is used instead.
 */
async function resolve<T>(key: StorageKey<T>): Promise<Resolved<T>> {
  const name = storageName(key)
  const local = await backend().read('local', name)
  if (!usesSync(key)) return { result: decode(key, local), raw: local, localAhead: false }

  const synced = await backend().read('sync', name)
  const localAhead = local !== undefined && (synced === undefined || savedAt(local) > savedAt(synced))
  // Newest first; on a tie, local (this computer's own write) comes first.
  const candidates = savedAt(synced) > savedAt(local) ? [synced, local] : [local, synced]
  let firstProblem: Resolved<T> | undefined
  for (const raw of candidates) {
    const result = decode(key, raw)
    // Only a valid local copy is ever uploaded, so corrupt data never spreads to other computers.
    if (result.kind === 'ok') return { result, raw, localAhead: localAhead && raw === local }
    if (result.kind === 'invalid' && !firstProblem) firstProblem = { result, raw, localAhead: false }
  }
  if (firstProblem) return firstProblem
  return { result: { kind: 'missing' }, raw: undefined, localAhead: false }
}

/**
 * Reads a key. Invalid data is copied to a timestamped backup key before
 * being reported, so a later write of defaults never destroys it for good.
 * Data written by a newer extension version is not backed up: it isn't
 * corrupt, and that computer still has it.
 */
export async function readValue<T>(key: StorageKey<T>): Promise<ReadResult<T>> {
  const name = storageName(key)
  const { result, raw, localAhead } = await resolve(key)
  if (result.kind === 'invalid' && !result.newerSchema) {
    const backupName = `${name}:invalid-backup:${new Date().toISOString()}`
    console.warn(`[storage] "${name}" ${result.reason}; using defaults. Original saved as "${backupName}".`)
    await backend().write('local', backupName, raw)
  }
  if (localAhead) scheduleSync(name)
  return result
}

/**
 * Subscribers in this tab, by storage name. Storage change events only reach other
 * tabs (this tab's own writes are filtered out by `writer`), so two components using
 * the same key in one tab are told about each other's writes here.
 */
const sameTabListeners = new Map<string, Set<{ subscriber: symbol; notify: (value: unknown) => void }>>()

/**
 * Saves a value. `subscriber` identifies the component writing it (see subscribeValue),
 * so other subscribers in this tab are notified and the writer itself is not.
 */
export async function writeValue<T>(key: StorageKey<T>, value: T, subscriber?: symbol): Promise<void> {
  const envelope: Envelope = {
    schemaVersion: key.version,
    data: value,
    writer: TAB_ID,
    updatedAt: new Date().toISOString(),
  }
  const name = storageName(key)
  for (const listener of sameTabListeners.get(name) ?? []) {
    if (listener.subscriber !== subscriber) listener.notify(value)
  }
  await backend().write('local', name, envelope)
  if (usesSync(key)) scheduleSync(name)
}

/**
 * Notifies `onChange` when another tab, another computer (via sync), or another
 * part of the extension changes the key. Changes written by this tab are
 * filtered out.
 */
export function subscribeValue<T>(
  key: StorageKey<T>,
  onChange: (value: T | undefined) => void,
  subscriber: symbol = Symbol('subscriber'),
): () => void {
  const name = storageName(key)
  const listener = {
    subscriber,
    // Re-validated, so a listener never sees a value of the wrong shape.
    notify: (value: unknown) => onChange(key.parse(value)),
  }
  const listeners = sameTabListeners.get(name) ?? new Set()
  listeners.add(listener)
  sameTabListeners.set(name, listeners)
  const unsubscribe = backend().subscribe(name, () => {
    resolve(key)
      .then(({ result }) => {
        if (result.kind === 'ok') {
          if (result.writer !== TAB_ID) onChange(result.value)
        } else if (result.kind === 'missing') {
          onChange(undefined)
        } else {
          console.warn(`[storage] ignoring invalid update for "${storageName(key)}": ${result.reason}`)
        }
      })
      .catch((error: unknown) => console.error(`[storage] could not read update for "${storageName(key)}"`, error))
  })
  return () => {
    listeners.delete(listener)
    unsubscribe()
  }
}

/**
 * Names of stored keys (without the "daylight:" prefix) that start with `prefix`, from
 * this computer and from sync. Backups of invalid data are left out.
 */
export async function listKeyNames(prefix: string): Promise<string[]> {
  const areas: Area[] = backend().supportsSync ? ['local', 'sync'] : ['local']
  const all = (await Promise.all(areas.map((area) => backend().names(area)))).flat()
  const full = STORAGE_PREFIX + prefix
  const names = all.filter((name) => name.startsWith(full) && !name.includes(':invalid-backup:'))
  return [...new Set(names)].map((name) => name.slice(STORAGE_PREFIX.length))
}

/**
 * Stops syncing a key while keeping its data: the newest valid copy is saved locally
 * first, then the synced copy is removed. Used to keep old notes out of Chrome's small
 * sync quota. No-op outside the extension.
 */
export async function keepLocalOnly<T>(key: StorageKey<T>): Promise<void> {
  if (!backend().supportsSync) return
  const name = storageName(key)
  const synced = await backend().read('sync', name)
  if (synced === undefined) return
  const local = await backend().read('local', name)
  const syncedIsValid = decode(key, synced).kind === 'ok'
  if (syncedIsValid && (local === undefined || savedAt(synced) > savedAt(local))) {
    await backend().write('local', name, synced)
  }
  // Remove only when a valid copy is safe on this computer.
  if (decode(key, await backend().read('local', name)).kind === 'ok') await backend().remove('sync', name)
}

// ---------- copying local values to sync

const syncTimers = new Map<string, number>()

/** Keys whose value is currently too large to sync. */
const oversized = new Set<string>()
const issueListeners = new Set<(oversizedKeys: string[]) => void>()

function setOversized(name: string, isOversized: boolean): void {
  const changed = isOversized ? !oversized.has(name) : oversized.has(name)
  if (!changed) return
  if (isOversized) oversized.add(name)
  else oversized.delete(name)
  const keys = [...oversized].map((entry) => entry.slice(STORAGE_PREFIX.length))
  for (const listener of issueListeners) listener(keys)
}

/** Reports key names (without prefix) that are saved on this computer only because they are too large to sync. */
export function subscribeSyncIssues(listener: (oversizedKeys: string[]) => void): () => void {
  issueListeners.add(listener)
  listener([...oversized].map((entry) => entry.slice(STORAGE_PREFIX.length)))
  return () => issueListeners.delete(listener)
}

function scheduleSync(name: string, delay = SYNC_DEBOUNCE_MS): void {
  window.clearTimeout(syncTimers.get(name))
  syncTimers.set(
    name,
    window.setTimeout(() => {
      syncTimers.delete(name)
      void pushToSync(name)
    }, delay),
  )
}

/**
 * Copies this computer's local value to sync if it is newer. It re-reads both
 * copies first, so a timer that fires late never uploads a stale value.
 */
async function pushToSync(name: string): Promise<void> {
  try {
    const local = await backend().read('local', name)
    const synced = await backend().read('sync', name)
    if (local === undefined || (synced !== undefined && savedAt(local) <= savedAt(synced))) return
    const bytes = new TextEncoder().encode(name + JSON.stringify(local)).length
    if (bytes > SYNC_ITEM_LIMIT_BYTES) {
      console.warn(`[storage] "${name}" is ${bytes} bytes, too large to sync; it stays on this computer.`)
      setOversized(name, true)
      return
    }
    await backend().write('sync', name, local)
    setOversized(name, false)
  } catch (error) {
    // Usually Chrome's sync write limits. The local copy is safe; try again later.
    console.warn(`[storage] could not sync "${name}"; retrying later`, error)
    scheduleSync(name, SYNC_RETRY_MS)
  }
}

/** Uploads pending values right away, e.g. when the page is closing. */
export function flushPendingSync(): void {
  for (const [name, timer] of syncTimers) {
    window.clearTimeout(timer)
    syncTimers.delete(name)
    void pushToSync(name)
  }
}

if (typeof window !== 'undefined') window.addEventListener('pagehide', flushPendingSync)
