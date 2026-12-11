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
| `src/features/companies/` | Editable company list. |
| `src/features/colleges/` | Program list seeded from `data/colleges.json`, with add (`AddCollegeForm.tsx`) and remove. |
| `src/features/math/DailyMathCard.tsx` | Math UI only. |
| `src/features/math/mathEngine.ts` | Lesson selection and answer checking. Pure logic, no React. |
| `src/features/math/Tex.tsx` | Renders LaTeX with KaTeX (`throwOnError: false`, includes MathML for screen readers). |
| `src/features/ai-task/` | Task of the Day UI. |
| `src/data/*.json` | Static seed data. |
| `src/types/index.ts` | Shared domain models. |
| `src/utils/date.ts` | Local-calendar date helpers (`toLocalDateKey`, `daysUntil`, greeting, formatting). |

Rules:

- Feature logic that is not presentation (answer checking, progression, date math)
  lives in plain `.ts` modules so it can be tested without React.
- UI components do not access storage directly (see Storage below).
- State is local to each card. There is no global store and none is needed yet.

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

- The string unions are exported as named types so the UI can build exhaustive
  `Record<…, label>` maps.
- `MathLesson` gained two optional LaTeX fields. `expression` is the math to typeset,
  so `question` is now just the plain-text instruction ("Solve for x."). `solutionSteps`
  holds the worked steps, shown one per line once the lesson is solved.

All "date" fields (`deadline`, `lastCompletedDate`, `createdDate`, `completedDate`) are
**local calendar date keys** in `YYYY-MM-DD` format, produced by `toLocalDateKey`.
Never use `toISOString()` for these, because it is UTC and can be off by one day.

JSON imports widen string unions to `string`. `CollegesCard` narrows `status` with a
type guard, and invalid values fall back to `not-started` instead of using a cast.

## Chrome extension configuration

- `public/manifest.json` is copied unchanged into `dist/` by Vite.
- `chrome_url_overrides.newtab` → `index.html`.
- Permissions: `storage` only. It is reserved for Phase 2 and is the only permission ever planned.
- `vite.config.ts` sets `base: './'` so built asset URLs are relative and resolve
  under `chrome-extension://<id>/`.
- MV3 CSP compliance: all code is bundled locally. There are no remote scripts, no inline
  scripts in `index.html`, no `eval`, and no external fonts. Search is a plain navigation
  to google.com, not a fetch.

## Storage architecture (Phase 2, not yet implemented)

Planned modules:

- `src/services/storage.ts`: the only module that touches storage.
  - Uses `chrome.storage.local` when `globalThis.chrome?.storage?.local` exists.
    Otherwise it falls back to `localStorage` (the `npm run dev` case).
  - Async `get<T>(key, validate)`, `set<T>(key, value)` and `subscribe(key, cb)`.
  - Validates stored values. Missing or invalid data returns `undefined` so callers
    use defaults, and the reason is logged rather than silently swallowed.
- `src/hooks/useStorage.ts`: `useStorage<T>(key, defaultValue, validate)` returns
  `[value, setValue, status]`.
  - Starts in a `loading` state and **does not write defaults over existing data**
    before the first read completes.
  - Subscribes to `chrome.storage.onChanged` (or the `storage` event for
    `localStorage`) so several open tabs stay in sync.
- Each stored value has a top-level `schemaVersion` so future migrations are explicit.

Persisted keys (planned): `companies`, `colleges`, `mathProgress`, `currentTask`,
`taskHistory`, `preferences`. No external database.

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
| Seed data as JSON | Easy to edit by hand, and becomes the default value for storage in Phase 2. |
| Local date keys everywhere | The daily rules follow the user's calendar, not UTC. |
| `crypto.randomUUID()` ids | Stable React keys for editable lists without a dependency. |
| KaTeX for math | Standard, MIT-licensed, no runtime dependencies, no `eval` (MV3-safe), fonts bundled so it works offline. It adds about 260 kB, which is irrelevant when loading from local disk. Only bundled curriculum content is passed to it. MathLive (a math input field) is worth revisiting in Phase 3 if answers become expressions. |
