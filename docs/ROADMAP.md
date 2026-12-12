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

## Phase 3: Structured math curriculum ✅

- [x] Algebra I curriculum (33 lessons), validated at startup
- [x] Progression engine following the rules in PRODUCT.md (one per day, no backlog, unlock next local day)
- [x] Persisted `MathProgress`
- [x] Answer validation: numbers and fractions, solution sets, ordered pairs, inequalities, expressions with form rules
- [x] Concept, hint and step-by-step explanation for every lesson
- [ ] Later courses: Algebra II, Precalculus, Calculus I–III, Linear Algebra, Probability & Statistics

## Phase 4: AI task generation ✅

- [x] Decided: deployed remotely (Render), with access token, rate limits and a daily cap
- [x] FastAPI service with structured outputs and Pydantic-validated responses (Claude Opus 5.5)
- [x] Server-side LLM integration. Keys only in server environment variables.
- [x] Extension: one task per local day, cached, kept until completed or skipped, one API call across tabs
- [x] Connect flow with per-host permission, skip and undo, error backoff and reconnect
- [ ] Actually deploy to Render (needs your Render and Anthropic accounts; see server/README.md)

## Phase 5: Personalization

- [ ] Send companies, colleges, deadlines and goals as context
- [ ] Task history (completed and skipped) to avoid repeats
- [ ] Deadline-aware prioritization
- [ ] Lightweight user preferences

## Phase 6: Quality and polish

- [ ] Unit tests for `mathEngine`, `answerCheck`, `expression`, `utils/date` and storage
  (Phase 3 was verified with ad-hoc scripts; these should become a real test suite)
- [ ] Component and interaction tests
- [ ] Accessibility audit (screen reader pass, reduced motion)
- [ ] Visual refinement and usability improvements
