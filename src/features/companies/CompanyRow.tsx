import { useEffect, useId, useRef, useState } from 'react'
import { ChevronDown, ExternalLink, X } from 'lucide-react'
import { COMPANY_STATUSES, type Company, type CompanyStatus } from '../../types'
import { isOneOf, toSafeUrl } from '../../utils/validate'

const COMPANY_STATUS_LABELS: Record<CompanyStatus, string> = {
  interested: 'Interested',
  applied: 'Applied',
  interviewing: 'Interviewing',
  closed: 'Closed',
}

interface CompanyRowProps {
  company: Company
  position: number
  autoFocus: boolean
  onChange: (changes: Partial<Omit<Company, 'id'>>) => void
  onRemove: () => void
}

const iconButton =
  'flex size-8 shrink-0 items-center justify-center rounded-full text-ink-faint transition hover:bg-sage-soft hover:text-sage-deep'

export default function CompanyRow({ company, position, autoFocus, onChange, onRemove }: CompanyRowProps) {
  const [expanded, setExpanded] = useState(false)
  const nameRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (autoFocus) nameRef.current?.focus()
  }, [autoFocus])
  const ids = { name: useId(), details: useId(), url: useId(), status: useId(), urlError: useId() }
  const label = company.name.trim() || `company ${position}`
  // Stored as typed; only a validated http(s) URL is ever rendered as a link.
  const careersHref = company.careersUrl ? toSafeUrl(company.careersUrl) : undefined
  const urlInvalid = Boolean(company.careersUrl?.trim()) && careersHref === undefined

  return (
    <li className="group">
      <div className="flex items-center gap-1">
        <label htmlFor={ids.name} className="sr-only">
          Company {position}
        </label>
        <input
          id={ids.name}
          ref={nameRef}
          type="text"
          value={company.name}
          onChange={(event) => onChange({ name: event.target.value })}
          placeholder="Company name"
          autoComplete="off"
          className="field"
        />
        {careersHref && (
          <a href={careersHref} aria-label={`Open ${label} careers page`} title="Careers page" className={iconButton}>
            <ExternalLink aria-hidden="true" className="size-4" strokeWidth={1.75} />
          </a>
        )}
        <button
          type="button"
          onClick={() => setExpanded((open) => !open)}
          aria-expanded={expanded}
          aria-controls={ids.details}
          aria-label={`${expanded ? 'Hide' : 'Show'} details for ${label}`}
          className={iconButton}
        >
          <ChevronDown
            aria-hidden="true"
            className={`size-4 transition-transform ${expanded ? 'rotate-180' : ''}`}
            strokeWidth={1.75}
          />
        </button>
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${label}`}
          className={`${iconButton} opacity-60 hover:bg-clay-soft hover:text-clay hover:opacity-100 focus-visible:opacity-100 group-hover:opacity-100`}
        >
          <X aria-hidden="true" className="size-4" strokeWidth={1.75} />
        </button>
      </div>

      {!expanded && company.status && (
        <p className="mt-1 ml-3 text-xs text-sage-deep">{COMPANY_STATUS_LABELS[company.status]}</p>
      )}

      {expanded && (
        <div id={ids.details} className="mt-2 flex flex-col gap-2 rounded-field bg-cream/60 p-3">
          <div>
            <label htmlFor={ids.url} className="text-xs text-ink-muted">
              Careers page
            </label>
            <input
              id={ids.url}
              type="url"
              inputMode="url"
              value={company.careersUrl ?? ''}
              onChange={(event) => onChange({ careersUrl: event.target.value || undefined })}
              placeholder="careers.example.com"
              autoComplete="off"
              aria-invalid={urlInvalid}
              aria-describedby={urlInvalid ? ids.urlError : undefined}
              className="field mt-1 text-sm"
            />
            {urlInvalid && (
              <p id={ids.urlError} className="mt-1 text-xs text-clay">
                Enter a web address, like careers.example.com
              </p>
            )}
          </div>
          <div>
            <label htmlFor={ids.status} className="text-xs text-ink-muted">
              Status
            </label>
            <select
              id={ids.status}
              value={company.status ?? ''}
              onChange={(event) => {
                const value = event.target.value
                onChange({ status: isOneOf(COMPANY_STATUSES, value) ? value : undefined })
              }}
              className="field mt-1 text-sm"
            >
              <option value="">No status</option>
              {COMPANY_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {COMPANY_STATUS_LABELS[status]}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}
    </li>
  )
}
