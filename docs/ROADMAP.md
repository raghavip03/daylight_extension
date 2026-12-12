# Daylight: Roadmap

Only checked items are implemented.

## Phase 1: Foundation and dashboard UI ✅

- [x] Vite + React + TypeScript (strict) project, npm, package-lock
- [x] Tailwind CSS v4 with design tokens, Lucide icons
- [x] Chrome MV3 manifest overriding the New Tab page, relative-path production build
- [x] Responsive dashboard layout
- [x] Dynamic greeting and local date
- [x] Target Companies: editable, add and remove (React state only)
- [x] Master's Applications: seed data, "Deadline TBD", add and remove (React state only)
- [x] Daily Math: one sample Algebra I problem typeset with KaTeX, answer check, hint, solution steps
- [x] Google search (Enter and button, encoded, ignores empty input)
- [x] Static Task of the Day with Mark as complete
- [x] Shared TypeScript models
- [x] Documentation and coding-agent instructions

## Phase 2: Persistence, companies and colleges ✅

- [x] `services/storage.ts` (chrome.storage.local with localStorage fallback)
- [x] `hooks/useStorage.ts` (async init, no overwrite with defaults, cross-tab sync)
- [x] Storage schema versioning, validation of stored data, backup of invalid data
- [x] Persist companies. Optional careers URL and status.
- [x] Persist colleges. Edit existing entries (status, notes, URL, deadline).
- [x] Sort colleges: upcoming deadlines first, then TBD, then passed

## Phase 3: Structured math curriculum

- [ ] Curriculum data for Algebra I first, then later courses
- [ ] Progression engine following the rules in PRODUCT.md (one per day, no backlog, unlock next local day)
- [ ] Persisted `MathProgress`
- [ ] Answer validation for more answer formats (fractions, expressions)
- [ ] Hints and step-by-step explanations for every lesson

## Phase 4: AI task generation

- [ ] Decide local vs deployed backend (access control and rate limiting if deployed)
- [ ] FastAPI service with Pydantic-validated `DailyTask` responses
- [ ] Server-side LLM integration. Keys only in server environment variables.
- [ ] Extension: one task per local day, cached, kept until completed or skipped

## Phase 5: Personalization

- [ ] Send companies, colleges, deadlines and goals as context
- [ ] Task history (completed and skipped) to avoid repeats
- [ ] Deadline-aware prioritization
- [ ] Lightweight user preferences

## Phase 6: Quality and polish

- [ ] Unit tests for `mathEngine`, `utils/date` and storage
- [ ] Component and interaction tests
- [ ] Accessibility audit (screen reader pass, reduced motion)
- [ ] Visual refinement and usability improvements
