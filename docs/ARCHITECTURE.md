# Daylight: Architecture

## Overview

Daylight is a static React single-page app, built by Vite, that runs as a Chrome
Manifest V3 extension overriding the New Tab page. In Phase 1 there is no backend and
no persistence.

## Frontend structure (feature-based)

| Path | Responsibility |
| --- | --- |
| `src/main.tsx` | Mounts React into `#root`. |
| `src/App.tsx` | Root component. Renders `Dashboard`. |
| `src/components/Dashboard.tsx` | Page layout: header, 3-card grid, search, task. |
| `src/components/Header.tsx` | Greeting and date. Re-renders each minute so long-open tabs stay correct. |
| `src/components/SearchBar.tsx` | Google search form. |
| `src/components/Card.tsx` | Shared card shell (labelled `<section>`, icon and heading). |
| `src/features/companies/` | `CompaniesCard` (list), `CompanyRow` (name, expandable careers URL and status), `companiesStore.ts` (storage key, validation, defaults). |
| `src/features/colleges/` | `CollegesCard` (list, sorted by deadline), `CollegeForm` (add and edit), `collegesStore.ts` (storage key, validation, seed data, `sortByDeadline`, status labels). |
| `src/features/math/DailyMathCard.tsx` | Container: loads progress, resolves today's lesson, and shows the active, solved-today or finished view. |
| `src/features/math/LessonPractice.tsx` | Answer form, feedback, hint, and the worked solution offered after 2 wrong answers. |
| `src/features/math/WorkedSolution.tsx`, `MathText.tsx`, `Tex.tsx` | KaTeX rendering. `MathText` renders inline `$…$` inside text. |
| `src/features/math/mathEngine.ts` | Daily progression. Pure functions, no React or storage. |
| `src/features/math/answerCheck.ts` | Checks answers by type (number, set, pair, expression, inequality) and form. |
| `src/features/math/expression.ts` | Safe expression parser and evaluator, no `eval`. |
| `src/features/math/curriculum.ts` | Loads and validates `data/curriculum.json`. |
| `src/features/math/mathStore.ts` | `mathProgress` storage key and validator. |
| `src/hooks/useNow.ts` | `useNow` / `useToday`, refreshed every minute so the date rolls over at local midnight. |
| `src/features/ai-task/` | Task of the Day UI. |
| `src/data/*.json` | Static seed data. |
| `src/types/index.ts` | Shared domain models. |
| `src/services/storage.ts`, `src/hooks/useStorage.ts` | Persistence (see below). |
| `src/utils/validate.ts` | Runtime guards for stored data, plus `toSafeUrl`. |
| `src/utils/date.ts` | Local-calendar date helpers (`toLocalDateKey`, `daysUntil`, greeting, formatting). |

Rules:

- Feature logic that is not presentation (answer checking, progression, date math)
  lives in plain `.ts` modules so it can be tested without React.
- UI components never access storage directly. They use `useStorage` with a key from their feature's `*Store.ts`.
- State is local to each card (persisted where relevant). There is no global store.

### Styling

Tailwind CSS v4 through `@tailwindcss/vite`. Design tokens are declared in
`src/index.css` under `@theme`, which generates utilities such as `bg-cream`,
`text-ink`, `border-line`, `bg-sage-soft` and `rounded-card`. There is no
`tailwind.config.js`. A small `.field` component class keeps text inputs consistent.
Fonts are system stacks only, so the extension works offline.

All text/background token pairs meet WCAG AA (4.5:1) for normal text.

## Data models

Defined in `src/types/index.ts`: `Company`, `College`, `MathLesson`, `MathProgress`,
`DailyTask`, plus status and category unions (`CompanyStatus`, `CollegeStatus`,
`TaskCategory`, `TaskStatus`). These match the initial contracts in the project brief.
Changes from the original proposal:

- `COMPANY_STATUSES` and `COLLEGE_STATUSES` are exported `as const` arrays, and the
  status types derive from them so validators and dropdowns share one list.
- `MathLesson.answer` is a typed `LessonAnswer` instead of a string:
  `number | set | pair | expression (form?: simplified, expanded or factored) | inequality`.
- `MathLesson` also has `expression` (LaTeX to typeset), `answerLabel` (LaTeX before the
  input, e.g. `x =`) and `solutionSteps` (LaTeX lines). `hint` and `solutionSteps` are
  required. `question`, `concept`, `hint` and `explanation` may contain inline `$…$` math.

All "date" fields (`deadline`, `lastCompletedDate`, `createdDate`, `completedDate`) are
**local calendar date keys** in `YYYY-MM-DD` format, produced by `toLocalDateKey`.
Never use `toISOString()` for these, because it is UTC and can be off by one day.

`colleges.json` is validated with the same parser as stored data, and a malformed seed
file throws at startup instead of rendering bad data.

## Chrome extension configuration

- `public/manifest.json` is copied unchanged into `dist/` by Vite.
- `chrome_url_overrides.newtab` → `index.html`.
- Permissions: `storage` only, used by `chrome.storage.local`.
- `vite.config.ts` sets `base: './'` so built asset URLs are relative and resolve
  under `chrome-extension://<id>/`.
- MV3 CSP compliance: all code is bundled locally. There are no remote scripts, no inline
  scripts in `index.html`, no `eval`, and no external fonts. Search is a plain navigation
  to google.com, not a fetch.

## Storage architecture (implemented in Phase 2)

```text
CompaniesCard / CollegesCard
      │  useStorage(KEY, defaults)
      ▼
hooks/useStorage.ts      loading → ready, no writes before first read, live cross-tab updates
      ▼
services/storage.ts      envelope + versioning + validation + backups
      ▼
chrome.storage.local  (extension)   │   localStorage  (npm run dev / preview)
```

### `services/storage.ts`
- The **only** module that touches storage. It uses `chrome.storage.local` when
  available and otherwise falls back to `localStorage`.
- Values are stored under `daylight:<name>` inside an envelope:
  `{ schemaVersion, data, writer, updatedAt }`.
- `StorageKey<T>` = `{ name, version, parse, migrate? }`. `parse` validates `unknown`
  data and returns a typed value or `undefined`. `migrate` upgrades older schema versions.
- **Invalid data** (bad shape, failed validation, newer schema version, or an older
  version without a migration) is copied to `daylight:<name>:invalid-backup:<ISO time>`
  and logged with `console.warn`. The caller then falls back to defaults. The original
  stays in place until the user's next edit replaces it, and the backup keeps a copy
  either way.
- `writer` is a per-page-load id. `subscribeValue` ignores changes this tab wrote, so
  `chrome.storage.onChanged` echoes can't revert fast typing.

### `hooks/useStorage.ts`
- `const [value, setValue, status] = useStorage(KEY, defaultValue)`.
- `status` is `'loading'` until the first read completes. Cards render no list while
  loading, and `setValue` is ignored (with a warning), so **defaults can never be
  written over stored data that hasn't been read yet**.
- Defaults are **not** written on load. Storage stays empty until the first edit.
  Removing every item stores `[]`, so the seed data does not come back.
- `setValue` takes an updater function `(prev) => next`. It updates state and writes
  in the background, and write failures are logged with `console.error`.
- Changes from other tabs (`chrome.storage.onChanged`, or the `storage` event for
  `localStorage`) are applied live.

### Keys
| Key | Defined in | Default |
| --- | --- | --- |
| `companies` (v1) | `features/companies/companiesStore.ts` | five empty entries |
| `colleges` (v1) | `features/colleges/collegesStore.ts` | `data/colleges.json` (validated at startup) |

| `mathProgress` (v1) | `features/math/mathStore.ts` | first lesson, nothing completed |

Planned later: `currentTask` and `taskHistory` (Phase 4/5), `preferences`.
Validators use the small guards in `utils/validate.ts`. No schema library is needed.

### URLs
User-entered URLs (`careersUrl`, `applicationUrl`) are only rendered as links after
`toSafeUrl` accepts them. It allows http(s) URLs with a dotted host and adds `https://`
when the scheme is missing. Anything else, including `javascript:`, is never linked.

## Daily math (Phase 3)

### Curriculum
`src/data/curriculum.json` is an ordered list of lessons. Phase 3 ships Algebra I with
33 lessons. Later courses are appended in order: Algebra II → Precalculus → Calculus I–III
→ Linear Algebra → Probability & Statistics. Progress is keyed by lesson **id**, so ids
must never change. Inserting or reordering lessons is safe.

`curriculum.ts` validates every lesson at startup. It also confirms each lesson accepts
its own canonical answer. A bad lesson is logged with `console.error` and skipped rather
than crashing the dashboard.

### Progression (`mathEngine.ts`)
`resolveDailyLesson(progress, lessons, today)` returns `active`, `completed-today` or `finished`:

1. If the current lesson isn't solved → show it (any number of days later; no backlog).
2. If it was solved today, or the clock now reads earlier → show the solved view.
3. If it was solved on an earlier day → advance to the next unsolved lesson, **one** step.

It returns the same object when nothing changes. Advancing is idempotent, so any number
of tabs can resolve and save at once. `completeLesson` only accepts the current lesson.
The card saves an advance in an effect, and nothing is written until the first answer.

### Answer checking (`answerCheck.ts`, `expression.ts`)
- A recursive-descent parser handles numbers, single-letter variables, `+ - * / ^`,
  parentheses, `sqrt`/`√`, implicit multiplication (`2x`, `3(x+1)`, `(x+1)(x-1)`) and
  Unicode math symbols. Nothing is ever `eval`'d.
- Numbers are compared numerically, so `1/2`, `0.5` and `2/4` are equal. Sets ignore
  order and report partial answers. Pairs accept `(2, 5)`, `2, 5` or `y = 5, x = 2`.
  Inequalities accept `-3 > x` for `x < -3` and point out a wrong direction or strictness.
- Expressions are compared by evaluating both at six non-integer sample points.
  Form rules then distinguish "right but not in the requested form":
  - `factored`: a product containing a grouped sum.
  - `expanded`: no grouped sum multiplied, raised to a power or negated.
  - `simplified`: no more terms or variable occurrences than the canonical answer.
  These are heuristics. For example, a partially factored `3(2x^2 + 3x)` is accepted.

## AI backend architecture (Phase 4, not yet implemented)

```text
Chrome Extension
      |
      | HTTPS request (user context)
      |
FastAPI Backend
      |
      | Structured prompt
      |
LLM Provider API
      |
      | Validated structured response (Pydantic)
      |
Chrome Extension
      |
Chrome Storage (cached task for the local day)
```

- Python, FastAPI, Pydantic models that mirror `DailyTask`.
- The backend accepts relevant context and returns exactly one validated task as JSON.
  It handles provider failures gracefully, and the extension keeps showing the cached task.
- **API keys live only in server-side environment variables.** They never go in frontend
  env vars, browser storage, source control or the extension bundle.
- Open decision before Phase 4: run the backend locally or deploy it remotely.
  A deployed backend must have access control and rate limiting. **No public
  unauthenticated endpoint may spend paid LLM credits.**
- A deployed backend will require adding its origin to `host_permissions`.

Planned location: a separate top-level `server/` directory with its own Python
environment, kept out of the extension build.

## Engineering decisions

| Decision | Reason |
| --- | --- |
| Vite + React + TS strict | Fast builds, simple static output that suits an extension. |
| oxlint instead of ESLint | It is the current Vite template's default. It is fast and needs no config. |
| Tailwind v4 `@theme` tokens | Single source of truth for the palette with no JS config file. |
| No state library | State is per-card. React state is enough. |
| Seed data as JSON | Easy to edit by hand. It is the default when storage is empty. |
| Hand-written validators | Two small models don't justify a schema library like zod. |
| Hand-written expression parser | About 250 lines with no dependency and no `eval` (required by MV3). math.js or nerdamer would add a lot of weight for features we don't use. |
| Evaluation-based equivalence | Robust to any equivalent rearrangement. Paired with explicit form rules where the form is the point of the lesson. |
| Envelope `writer` id | Filters a tab's own `onChanged` echoes. Without it, fast typing could be reverted by stale echoes. |
| Body font reset outside `@layer` | Chrome injects `body { font-size: 75% }` into extension pages. Only an unlayered rule beats it. |
| Local date keys everywhere | The daily rules follow the user's calendar, not UTC. |
| `crypto.randomUUID()` ids | Stable React keys for editable lists without a dependency. |
| KaTeX for math | Standard, MIT-licensed, no runtime dependencies, no `eval` (MV3-safe), fonts bundled so it works offline. It adds about 260 kB, which is irrelevant when loading from local disk. Only bundled curriculum content is passed to it. MathLive (a math input field) is worth revisiting in Phase 3 if answers become expressions. |
