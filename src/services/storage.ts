/**
 * The only module that touches browser storage.
 *
 * - Inside the extension it uses chrome.storage.local.
 * - Under `npm run dev` / `vite preview` (a normal web page, where
 *   chrome.storage does not exist) it falls back to localStorage.
 *
 * Every value is stored in an envelope carrying a schema version, so future
 * shape changes can be migrated explicitly instead of guessed at.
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
}

interface Envelope {
  schemaVersion: number
  data: unknown
  /** Identifies the tab that wrote the value, so a tab can ignore its own echoes. */
  writer: string
  updatedAt: string
}

interface StorageBackend {
  read(name: string): Promise<unknown>
  write(name: string, value: unknown): Promise<void>
  /** Calls back with the new raw value whenever `name` changes. */
  subscribe(name: string, onChange: (raw: unknown) => void): () => void
}

const STORAGE_PREFIX = 'daylight:'

/** Unique per page load. */
export const TAB_ID = crypto.randomUUID()

function hasChromeStorage(): boolean {
  return typeof chrome !== 'undefined' && chrome.storage?.local !== undefined
}

const chromeBackend: StorageBackend = {
  async read(name) {
    const result = await chrome.storage.local.get(name)
    return result[name]
  },
  async write(name, value) {
    await chrome.storage.local.set({ [name]: value })
  },
  subscribe(name, onChange) {
    const listener = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area === 'local' && name in changes) onChange(changes[name].newValue)
    }
    chrome.storage.onChanged.addListener(listener)
    return () => chrome.storage.onChanged.removeListener(listener)
  },
}

const localStorageBackend: StorageBackend = {
  async read(name) {
    const text = window.localStorage.getItem(name)
    if (text === null) return undefined
    try {
      return JSON.parse(text) as unknown
    } catch (error) {
      console.warn(`[storage] "${name}" is not valid JSON`, error)
      return text
    }
  },
  async write(name, value) {
    window.localStorage.setItem(name, JSON.stringify(value))
  },
  subscribe(name, onChange) {
    // The `storage` event only fires in *other* tabs, which is what we want.
    const listener = (event: StorageEvent) => {
      if (event.storageArea !== window.localStorage || event.key !== name) return
      try {
        onChange(event.newValue === null ? undefined : (JSON.parse(event.newValue) as unknown))
      } catch (error) {
        console.warn(`[storage] ignoring unparseable update for "${name}"`, error)
      }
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

export type ReadResult<T> =
  | { kind: 'missing' }
  | { kind: 'ok'; value: T; writer: string | undefined }
  | { kind: 'invalid'; reason: string }

/** Unwraps, migrates and validates a raw stored value. Pure: never writes. */
function decode<T>(key: StorageKey<T>, raw: unknown): ReadResult<T> {
  if (raw === undefined) return { kind: 'missing' }
  if (!isEnvelope(raw)) return { kind: 'invalid', reason: 'not a Daylight storage envelope' }

  let data = raw.data
  if (raw.schemaVersion > key.version) {
    return { kind: 'invalid', reason: `written by newer schema v${raw.schemaVersion} (expected v${key.version})` }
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

/**
 * Reads a key. Invalid data is copied to a timestamped backup key before
 * being reported, so a later write of defaults never destroys it for good.
 */
export async function readValue<T>(key: StorageKey<T>): Promise<ReadResult<T>> {
  const name = storageName(key)
  const raw = await backend().read(name)
  const result = decode(key, raw)
  if (result.kind === 'invalid') {
    const backupName = `${name}:invalid-backup:${new Date().toISOString()}`
    console.warn(`[storage] "${name}" ${result.reason}; using defaults. Original saved as "${backupName}".`)
    await backend().write(backupName, raw)
  }
  return result
}

export async function writeValue<T>(key: StorageKey<T>, value: T): Promise<void> {
  const envelope: Envelope = {
    schemaVersion: key.version,
    data: value,
    writer: TAB_ID,
    updatedAt: new Date().toISOString(),
  }
  await backend().write(storageName(key), envelope)
}

/**
 * Notifies `onChange` when another tab (or another part of the extension)
 * changes the key. Changes written by this tab are filtered out.
 */
export function subscribeValue<T>(key: StorageKey<T>, onChange: (value: T | undefined) => void): () => void {
  return backend().subscribe(storageName(key), (raw) => {
    const result = decode(key, raw)
    if (result.kind === 'ok') {
      if (result.writer !== TAB_ID) onChange(result.value)
    } else if (result.kind === 'missing') {
      onChange(undefined)
    } else {
      console.warn(`[storage] ignoring invalid update for "${storageName(key)}": ${result.reason}`)
    }
  })
}
