import { useState } from 'react'
import { Building2, Plus } from 'lucide-react'
import Card from '../../components/Card'
import { useStorage } from '../../hooks/useStorage'
import type { Company } from '../../types'
import CompanyRow from './CompanyRow'
import { COMPANIES_KEY, createCompany, defaultCompanies } from './companiesStore'

const DEFAULT_COMPANIES = defaultCompanies()

export default function CompaniesCard() {
  const [companies, setCompanies, status] = useStorage(COMPANIES_KEY, DEFAULT_COMPANIES)
  // The most recently added row focuses itself so adding is keyboard friendly.
  const [addedId, setAddedId] = useState<string | null>(null)
  const loading = status === 'loading'

  function updateCompany(id: string, changes: Partial<Omit<Company, 'id'>>) {
    setCompanies((prev) => prev.map((c) => (c.id === id ? { ...c, ...changes } : c)))
  }

  function addCompany() {
    const company = createCompany()
    setAddedId(company.id)
    setCompanies((prev) => [...prev, company])
  }

  function removeCompany(id: string) {
    setCompanies((prev) => prev.filter((c) => c.id !== id))
  }

  return (
    <Card title="Target Companies" icon={Building2}>
      {loading ? null : companies.length === 0 ? (
        <p className="py-2 text-sm text-ink-muted">No companies yet. Add one to start your list.</p>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {companies.map((company, index) => (
            <CompanyRow
              key={company.id}
              company={company}
              position={index + 1}
              autoFocus={addedId === company.id}
              onChange={(changes) => updateCompany(company.id, changes)}
              onRemove={() => removeCompany(company.id)}
            />
          ))}
        </ul>
      )}

      <button
        type="button"
        onClick={addCompany}
        disabled={loading}
        className="mt-4 inline-flex items-center gap-1.5 self-start rounded-full px-3 py-1.5 text-sm text-sage-deep transition-colors hover:bg-sage-soft disabled:opacity-50"
      >
        <Plus aria-hidden="true" className="size-4" strokeWidth={1.75} />
        Add company
      </button>
    </Card>
  )
}
