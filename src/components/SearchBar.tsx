import { useState, type FormEvent } from 'react'
import { ArrowRight, Search } from 'lucide-react'

const GOOGLE_SEARCH_URL = 'https://www.google.com/search?q='

export default function SearchBar() {
  const [query, setQuery] = useState('')

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmed = query.trim()
    if (!trimmed) return
    window.location.assign(GOOGLE_SEARCH_URL + encodeURIComponent(trimmed))
  }

  return (
    <form role="search" onSubmit={handleSubmit} className="relative">
      <label htmlFor="google-search" className="sr-only">
        Search Google
      </label>
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-5 size-5 -translate-y-1/2 text-ink-faint"
        strokeWidth={1.75}
      />
      <input
        id="google-search"
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search Google"
        autoComplete="off"
        className="w-full rounded-full border border-line bg-surface py-3.5 pr-14 pl-13 text-base text-ink shadow-[0_1px_2px_rgba(46,42,38,0.04)] transition-colors placeholder:text-ink-faint hover:border-line-strong focus-visible:border-sage focus-visible:outline-offset-0"
      />
      <button
        type="submit"
        aria-label="Search"
        disabled={!query.trim()}
        className="absolute top-1/2 right-2 flex size-10 -translate-y-1/2 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-sage-soft hover:text-sage-deep disabled:pointer-events-none disabled:opacity-40"
      >
        <ArrowRight aria-hidden="true" className="size-5" strokeWidth={1.75} />
      </button>
    </form>
  )
}
