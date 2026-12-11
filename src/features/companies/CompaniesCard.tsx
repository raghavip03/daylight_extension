import { useRef, useState } from 'react'
import { Building2, Plus, X } from 'lucide-react'
import Card from '../../components/Card'
import type { Company } from '../../types'

const INITIAL_FIELD_COUNT = 5

function createCompany(): Company {
  return { id: crypto.randomUUID(), name: '' }
}

/**
 * Phase 1: companies live in React state only and reset on reload.
 * Persistence via chrome.storage.local arrives in Phase 2.
 */
export default function CompaniesCard() {
  const [companies, setCompanies] = useState<Company[]>(() =>
    Array.from({ length: INITIAL_FIELD_COUNT }, createCompany),
  )
  // Focus the newly added field so adding is keyboard friendly.
  const pendingFocusId = useRef<string | null>(null)

  function updateName(id: string, name: string) {
    setCompanies((prev) => prev.map((c) => (c.id === id ? { ...c, name } : c)))
  }

  function addCompany() {
    const company = createCompany()
    pendingFocusId.current = company.id
    setCompanies((prev) => [...prev, company])
  }

  function removeCompany(id: string) {
    setCompanies((prev) => prev.filter((c) => c.id !== id))
  }

  return (
    <Card title="Target Companies" icon={Building2}>
      {companies.length === 0 ? (
        <p className="py-2 text-sm text-ink-muted">No companies yet. Add one to start your list.</p>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {companies.map((company, index) => (
            <li key={company.id} className="group flex items-center gap-1.5">
              <label htmlFor={`company-${company.id}`} className="sr-only">
                Company {index + 1}
              </label>
              <input
                id={`company-${company.id}`}
                ref={(el) => {
                  if (el && pendingFocusId.current === company.id) {
                    el.focus()
                    pendingFocusId.current = null
                  }
                }}
                type="text"
                value={company.name}
                onChange={(event) => updateName(company.id, event.target.value)}
                placeholder="Company name"
                autoComplete="off"
                className="field"
              />
              <button
                type="button"
                onClick={() => removeCompany(company.id)}
                aria-label={`Remove ${company.name.trim() || `company ${index + 1}`}`}
                className="flex size-8 shrink-0 items-center justify-center rounded-full text-ink-faint opacity-60 transition hover:bg-clay-soft hover:text-clay hover:opacity-100 focus-visible:opacity-100 group-hover:opacity-100"
              >
                <X aria-hidden="true" className="size-4" strokeWidth={1.75} />
              </button>
            </li>
          ))}
        </ul>
      )}

      <button
        type="button"
        onClick={addCompany}
        className="mt-4 inline-flex items-center gap-1.5 self-start rounded-full px-3 py-1.5 text-sm text-sage-deep transition-colors hover:bg-sage-soft"
      >
        <Plus aria-hidden="true" className="size-4" strokeWidth={1.75} />
        Add company
      </button>
    </Card>
  )
}
