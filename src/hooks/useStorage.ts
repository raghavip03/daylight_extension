import { useCallback, useEffect, useRef, useState } from 'react'
import { readValue, subscribeValue, writeValue, type StorageKey } from '../services/storage'

export type StorageStatus = 'loading' | 'ready'

/**
 * Persistent state backed by services/storage.
 *
 * - Starts in `loading` and shows nothing from storage until the first read
 *   finishes. `setValue` is ignored while loading, so defaults can never be
 *   written over data that simply hasn't been read yet.
 * - `defaultValue` is used when nothing is stored (or the stored value is
 *   invalid). Defaults are *not* written back until the user changes something.
 * - Changes made in other open tabs, and by other components using the same key in
 *   this tab, are applied live.
 */
export function useStorage<T>(key: StorageKey<T>, defaultValue: T) {
  const [value, setState] = useState<T>(defaultValue)
  const [status, setStatus] = useState<StorageStatus>('loading')
  // Latest value for functional updates without side effects inside setState.
  const valueRef = useRef(value)
  const statusRef = useRef(status)
  // Defaults are captured once; callers often pass fresh object literals.
  const defaultRef = useRef(defaultValue)
  // Identifies this hook to storage, so other components using the same key in this
  // tab hear about its writes (and it doesn't hear its own).
  const subscriberRef = useRef(Symbol('useStorage'))

  useEffect(() => {
    let cancelled = false
    const apply = (next: T) => {
      valueRef.current = next
      setState(next)
    }

    const unsubscribe = subscribeValue(
      key,
      (next) => {
        if (!cancelled && statusRef.current === 'ready') apply(next ?? defaultRef.current)
      },
      subscriberRef.current,
    )

    readValue(key)
      .then((result) => {
        if (cancelled) return
        if (result.kind === 'ok') apply(result.value)
        statusRef.current = 'ready'
        setStatus('ready')
      })
      .catch((error: unknown) => {
        // Reading failed outright (not just invalid data). Stay in loading so
        // nothing gets overwritten, and make the failure visible.
        console.error(`[useStorage] could not read "${key.name}"`, error)
      })

    return () => {
      cancelled = true
      unsubscribe()
    }
  }, [key])

  const setValue = useCallback(
    (update: (previous: T) => T) => {
      if (statusRef.current !== 'ready') {
        console.warn(`[useStorage] ignored write to "${key.name}" before it finished loading`)
        return
      }
      const next = update(valueRef.current)
      valueRef.current = next
      setState(next)
      writeValue(key, next, subscriberRef.current).catch((error: unknown) => {
        console.error(`[useStorage] could not save "${key.name}"`, error)
      })
    },
    [key],
  )

  return [value, setValue, status] as const
}
