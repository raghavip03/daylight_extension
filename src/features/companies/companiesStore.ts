import type { StorageKey } from '../../services/storage'
import { COMPANY_STATUSES, type Company } from '../../types'
import { isOneOf, isOptionalString, isRecord, parseArray } from '../../utils/validate'

export function createCompany(name = ''): Company {
  return { id: crypto.randomUUID(), name }
}

function parseCompany(raw: unknown): Company | undefined {
  if (!isRecord(raw)) return undefined
  const { id, name, careersUrl, status } = raw
  if (typeof id !== 'string' || typeof name !== 'string' || !isOptionalString(careersUrl)) return undefined
  if (status !== undefined && !isOneOf(COMPANY_STATUSES, status)) return undefined
  return { id, name, careersUrl, status }
}

export const COMPANIES_KEY: StorageKey<Company[]> = {
  name: 'companies',
  version: 1,
  sync: true,
  parse: (raw) => parseArray(raw, parseCompany),
}

const INITIAL_FIELD_COUNT = 5

export function defaultCompanies(): Company[] {
  return Array.from({ length: INITIAL_FIELD_COUNT }, () => createCompany())
}
