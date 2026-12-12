/** Small runtime guards for validating data read from storage. */

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function isOptionalString(value: unknown): value is string | undefined {
  return value === undefined || typeof value === 'string'
}

export function isOneOf<T extends string>(options: readonly T[], value: unknown): value is T {
  return typeof value === 'string' && (options as readonly string[]).includes(value)
}

/** Parses each element; returns undefined if any element is invalid. */
export function parseArray<T>(raw: unknown, parseItem: (item: unknown) => T | undefined): T[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const items: T[] = []
  for (const item of raw) {
    const parsed = parseItem(item)
    if (parsed === undefined) return undefined
    items.push(parsed)
  }
  return items
}

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/

export function isDateKey(value: unknown): value is string {
  return typeof value === 'string' && DATE_KEY.test(value)
}

/**
 * Normalizes a user-entered web address to an absolute http(s) URL, adding
 * https:// when no scheme is given. Returns undefined for anything else
 * (including javascript: and other schemes) so it is never used as a link.
 */
export function toSafeUrl(input: string): string | undefined {
  const trimmed = input.trim()
  if (!trimmed) return undefined
  const candidate = /^[a-z][a-z\d+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`
  try {
    const url = new URL(candidate)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return undefined
    if (!url.hostname.includes('.')) return undefined
    return url.href
  } catch {
    return undefined
  }
}
