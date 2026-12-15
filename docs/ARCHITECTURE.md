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
| `src/features/ai-task/AITaskCard.tsx`, `ConnectForm.tsx` | Task of the Day UI: connect, task, complete, skip and undo, errors. |
| `src/features/ai-task/taskEngine.ts`, `taskStore.ts` | Daily task rules (pure), storage keys, cross-tab generation claim. |
| `src/services/taskApi.ts` | HTTP client for the Daylight API, URL normalization, host permission request. |
| `server/` | FastAPI + Claude task API (see "AI task generation"). |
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
- Icons: `public/icons/icon-{16,32,48,128}.png`, rendered from `store/icon.svg`.
- Permissions: `storage` (for `chrome.storage.local` and `chrome.storage.sync`). `optional_host_permissions` lists
  `https://*/*`, `http://localhost/*` and `http://127.0.0.1/*`, but **nothing is granted at
  install**. When you connect the Task of the Day, Chrome asks for that single API host only.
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
- **Same-tab updates.** Storage events don't announce a tab's own writes, so `writeValue`
  tells this tab's other subscribers of the same key directly (re-validated with `parse`),
  skipping the writer. This matters because some keys have several readers: for example
  `aiBackend` is read by the task and coding cards, and `taskPreferences` by the task card
  and the notes panel.
- `listKeyNames(prefix)` lists stored keys (local and sync); `keepLocalOnly(key)` saves the
  newest valid copy locally, then removes the synced one.

### Sync between computers
Keys marked `sync: true` (everything except `aiBackend`) also live in
`chrome.storage.sync`, which Chrome copies between computers signed in to the same profile.
Sync allows 8 KB per item and 120 writes a minute, and a remote change can arrive at any
time, so:

- **Local first.** `writeValue` saves to `local` immediately: tabs on this computer stay in
  step, and nothing is lost if sync fails.
- **Debounced upload.** About 1.5 s after the last write, the newest local value is copied
  to `sync`. Typing a name makes one sync write, not one per key. The timer re-reads both
  copies, so it never uploads a stale value. Pending uploads are flushed on `pagehide`.
  A failed upload, usually the write limit, is retried after 60 s.
- **Newest wins.** Reads compare `updatedAt` and use the most recent valid copy. A change
  from another computer is newer, so it wins and appears live through `onChanged`. Local
  data that was never synced is uploaded on first read, which is how pre-sync data moves
  over.
- **Safe fallbacks.**
  - **Newer version elsewhere.** A synced copy from a newer extension version on another
    computer can't be read here, so the local copy is used. It isn't backed up as corrupt.
  - **Corrupt local copy.** It falls back to a valid synced copy, and only valid local
    data is ever uploaded.
- **Too large.** A value over 8 KB stays local only. `subscribeSyncIssues` reports it, and
  `SyncNotice` shows a quiet line under the dashboard. Task history is capped at 14 so the
  task state stays well under the limit.
- **Not synced.** `aiBackend` holds the access token, a credential, so it is entered once
  per computer.
- **Conflicts** are last-writer-wins per key. If two computers both generate a task on the
  same morning before syncing, one extra API call happens and the later task wins.
- Sync works only between installs of the same extension id, so between copies of the
  Web Store version. Each unpacked copy has its own id.
- Under `npm run dev` (localStorage) there is no sync.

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
| Key | Defined in | Default | Synced |
| --- | --- | --- | --- |
| `companies` (v1) | `features/companies/companiesStore.ts` | five empty entries | yes |
| `colleges` (v1) | `features/colleges/collegesStore.ts` | `data/colleges.json` (validated at startup) | yes |
| `mathProgress` (v1) | `features/math/mathStore.ts` | first lesson, nothing completed | yes |
| `dailyTask` (v2) | `features/ai-task/taskStore.ts` | no task, empty history | yes |
| `taskPreferences` (v2) | `features/ai-task/taskStore.ts` | every category `normal`, 15 minutes, notes on | yes |
| `aiBackend` (v1) | `features/ai-task/taskStore.ts` | `null` (not connected) | no (credential) |
| `codingProgress` (v1) | `features/coding/codingStore.ts` | nothing saved until the first answer | yes |
| `note:YYYY-MM-DD` (v1) | `features/notes/notesStore.ts` | empty | last 7 days only |
| `codingSession` (v1) | `features/coding/codingStore.ts` | `null` | no (can outgrow a sync item) |

`dailyTask` v2 added `history` (finished tasks, newest first, at most 14). Its `migrate`
upgrades v1 data by adding an empty history and keeping everything else, so a Phase 4
install keeps its current task.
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

## Notes

- **Storage.** One key per local day, `note:YYYY-MM-DD`, holding plain text (at most 4,000
  characters, under sync's 8 KB per item). `noteKey(date, today)` caches keys so React
  effects see a stable object. A key syncs only while its date is within the last 7 days,
  so reading an old note never re-uploads it.
- **Keeping sync small.** On load, `pruneOldNotesFromSync` calls `keepLocalOnly` for notes
  older than a week: their data stays on this computer and leaves Chrome sync's ~100 KB
  quota.
- **Panel** (`NotesPanel.tsx`), opened from the header's **Notes** button:
  - **Layout:** a fixed `aside` with today's note and up to 30 earlier days, which are
    read-only `details`.
  - **Opening:** it becomes visible at once, so focus can move into the note; only the
    slide animates, and only when motion is allowed.
  - **Closing:** Escape or the close button closes it and returns focus to the button.
  - **When closed:** it is `invisible`, so it can't be tabbed into.
- **In the task.** With `taskPreferences.useNotes` on (v2; v1 data migrates with notes on),
  `loadTaskContext` reads the last 7 days of non-empty notes. `buildTaskContext` sends at
  most 7, newest first, each clipped to 2,000 characters; `useNotes` itself stays in the
  extension. The server validates them (at most 7, 1–2,000 characters, unknown fields
  → `422`). It renders them in a `<notes>` block inside `<context>`, with `<` and `>`
  removed. The system prompt says to build on them when relevant, not to repeat private
  details at length, and to treat them as data.

## Daily Coding

```text
coding.json (44 exercises, CTCI order) ──► exercises.ts (validated; each must pass its own check)
codingEngine.ts: today's exercise ◄── codingProgress (synced)
answer ──► codingCheck.ts (exact) ──► completes the day for choice / predict / matching fill
       └─► POST /v1/coding/review ──► verdict + feedback + follow-up ──► codingSession (local)
```

- **Content.** `scripts/gen_coding.py` holds the exercises and writes `src/data/coding.json`,
  but only after running every one: predict snippets must print the stated output, each
  fill-in answer and accepted variant must pass tests, and each reference solution must
  pass tests. The extension then checks again at load: an exercise that doesn't accept
  its own answer is skipped.
- **Kinds.**
  - `choice`: pick an option (patterns, complexity, bug-spotting).
  - `fill`: one `____` blank.
  - `predict`: type the exact output.
  - `write`: write a function. Code can't run in an MV3 page (no `eval`), so it is judged
    by the review or your own rating.
- **Exact checks** (`codingCheck.ts`).
  - **Predict:** compares output ignoring spacing after commas and inside brackets, and
    quote style.
  - **Fill:** compares without whitespace or a trailing colon.
  - **Other correct spellings** of a fill-in go to the review, which may mark them correct.
- **Progression** (`codingEngine.ts`, pure and idempotent).
  - **Daily rules:** same as math. One exercise a day; an unanswered one carries over; the
    next one comes the following day.
  - **Spaced review:** a verdict other than correct schedules a review 3 days later
    (7 days after a missed review). Due reviews come before new exercises.
  - **First visit:** progress isn't saved until the first answer. The card resolves, then
    completes, so no defaults are written on load.
- **Completion.** Choice and predict complete the day on submit with the exact verdict. Fill
  completes at once if it matches, otherwise with the review's verdict. Write completes
  with the review's verdict. Without a review (not connected, or it failed), fill and write
  end with a self-rating.
- **Conversation.** `codingSession` holds today's turns: the main answer, then up to three
  follow-up replies, each with its review. It's keyed by `exerciseId@since`, so a later
  review of the same exercise starts fresh. It's stored locally only. A turn whose review
  didn't arrive (closed tab, error) shows **Get feedback** / **Try again**.
- **Server** (`server/app/coding.py`). A strict request model (length caps, at most 3
  earlier turns, unknown fields → `422`) with its own rate limits (`REVIEWS_PER_HOUR` /
  `REVIEWS_PER_DAY`). The data is sent as JSON inside tags with `</` escaped. Structured
  output `{verdict, feedback, follow_up}` runs at `effort: "low"`. The server enforces:
  - the exact check decides the main verdict for choice and predict,
  - no follow-up after the third,
  - no links.

  `app/claude.py` holds the call and error handling shared with task generation.

## AI task generation (implemented in Phases 4 and 5)

```text
Chrome extension (Task of the Day card)
   │  POST /v1/tasks/daily {"date": local date, "context": {...}}
   │  Authorization: Bearer <DAYLIGHT_API_TOKEN>   (token in chrome.storage.local)
   ▼
FastAPI on Render (server/)          access token · rate limits · daily cap
   │  client.beta.messages.parse(model="claude-opus-5-5",
   │      output_format=GeneratedTask, fallbacks="default")
   ▼
Claude API
   │  structured JSON → Pydantic business rules (5–15 min, no links, lengths)
   ▼
Extension caches the task in chrome.storage.local (shared by all tabs)
```

### Server (`server/`)
Details are in `server/README.md`. Summary:
- `app/main.py`: routes, bearer-token check (`hmac.compare_digest`), CORS (dev only).
  Docs endpoints are off by default.
- `app/generator.py`: `ClaudeTaskGenerator` uses typed SDK errors. A refusal, truncation or
  rule violation gets one retry, then a `GenerationError`, which becomes a `502`.
- `app/models.py`: `GeneratedTask` (what Claude fills) and `DailyTaskResponse` (stricter
  business rules, camelCase JSON).
- `app/limits.py`: in-memory sliding windows for generations per hour and per day, and for
  failed auth attempts per minute. Run a single instance.
- `app/config.py`: environment only. It fails closed without a strong token or an API key.
- Deployed with `render.yaml` on Render's native Python runtime (no Docker).

### Personal context (Phase 5)
Each request carries a small snapshot of the dashboard. It's one request with the data
attached, with no tools, retrieval or server database: the data is a few dozen items.

```text
extension: read storage → buildTaskContext (only needed fields, trimmed to limits)
server:    strict Pydantic check (extra="forbid", caps) → render_context (days-until in code)
prompt:    system = fixed profile + rules     user = date + <context>…</context> + ask
```

- **What is sent.** Companies (name, status), colleges (name, program, deadline,
  status), the 14 most recent finished tasks (title, category, done/skipped, date),
  preferences (`more | normal | less` per category, max minutes 5, 10 or 15) and, when
  enabled, the last week's notes (see Notes). Careers
  URLs, application URLs, notes and ids are never sent.
- **Read fresh.** `loadTaskContext` reads every key from storage when a task is generated,
  not from React state, so edits made in another card or tab a moment earlier are used.
- **Limits.** 50 companies, 20 colleges and 14 tasks, with per-field lengths. The extension
  trims to these (closed companies and passed deadlines drop first, and text is clipped by
  code point). The server rejects anything larger with `422` before any paid call.
- **Date math in code.** The server computes "in N days" from the request date and flags
  an unsubmitted application due within 30 days as `URGENT`. A missing deadline is shown
  as unknown, and the prompt says never to guess it.
- **Data, not instructions.** User text goes inside `<context>` tags as single lines, with
  `<` and `>` removed so it can't close a tag. The system prompt says to treat it as data.
  The output checks (no links, 5–15 minutes, lengths) apply as before.
- **Max minutes.** The generator rejects and retries a task longer than the preference.
- `context` is optional, so a date-only request from a Phase 4 extension still works.

The person's long-term goals are still a fixed profile in `app/prompt.py`.

### Extension
- `services/taskApi.ts`: `normalizeBackendUrl` (https only, http only for localhost; no
  credentials, query or hash), `requestHostAccess` (asks Chrome for exactly one host when
  connecting), `checkConnection`, `requestDailyTask`. The response is validated again on
  the client. Requests time out after 90 s to allow for free-tier cold starts.
- `features/ai-task/taskEngine.ts`: pure rules. `decide(state, today, now)` returns
  `show | generate | wait | backoff`:
  - A **pending task is always kept**, however many days pass. There is no backlog.
  - A new task is generated only when there is no task, or the last one was completed or
    skipped **and** nothing has been generated yet today (`lastGeneratedDate < today`).
  - **Cross-tab lock.** A generating tab writes `generation: {startedAt, tab}`. Other tabs
    `wait`. The lock expires after 2 minutes and is released on `pagehide`.
  - **Leader election.** chrome.storage has no compare-and-set, so after writing its claim
    a tab waits 400 ms and re-reads (`wonGenerationClaim`). Only the tab whose id
    survived calls the API. This was verified with two tabs crossing midnight together:
    one API call.
  - **Backoff.** After a failure, no automatic retry for 10 minutes. After an auth or
    permission error, no automatic retry at all until the user reconnects.
- `features/ai-task/taskStore.ts`: `dailyTask`, `aiBackend` and `taskPreferences` storage
  keys, validators, the v1→v2 migration, the claim check and `loadTaskContext`.
- `features/ai-task/taskContext.ts`: pure `buildTaskContext` (fields, ordering, limits).
- `PreferencesForm.tsx`: radio groups drawn as pills, saved on change.
- `AITaskCard.tsx`: connect form when not connected, task view with complete, skip and
  undo, a "Preparing…" state, an error with **Try again** or **Reconnect**, and a
  **Preferences** panel. When a new task arrives, the finished one moves into history.

### Secrets
- `ANTHROPIC_API_KEY` exists only in the server's environment (Render dashboard or local
  `server/.env`, which is gitignored).
- `DAYLIGHT_API_TOKEN` is a per-person access token. The extension stores it in
  `chrome.storage.local`, which web pages can't read and which isn't synced, and only ever
  sends it to the configured API. It is never rendered in the page. If it leaks, the
  rate limits and daily cap bound the cost. Rotate it in Render.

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
| Remote backend on Render | Your choice in Phase 4: it works from any machine. Its native Python runtime avoids Docker, and the free tier is enough for one call a day. |
| Bearer token + in-memory limits | Single user and single instance. A shared secret plus hourly and daily caps bound spend without an auth system or database. |
| Optional host permission | Nothing granted at install. Exactly one host is granted when you connect. No CORS setup needed for the extension. |
| Structured outputs + Pydantic rules | The schema guarantees the shape. Pydantic enforces what the schema can't (5–15 min, no links). |
| Envelope `writer` id | Filters a tab's own `onChanged` echoes. Without it, fast typing could be reverted by stale echoes. |
| Sync: local first, debounced, newest wins | Stays within Chrome sync's write and size limits, never loses data on this computer, and needs no merge logic for a single user. |
| Token not synced | It's a credential. Entering it once per computer is a small cost. |
| Unlisted Web Store release | Auto-updates every computer and gives one extension id, which sync needs. No public listing for a personal tool. |
| Body font reset outside `@layer` | Chrome injects `body { font-size: 75% }` into extension pages. Only an unlayered rule beats it. |
| Local date keys everywhere | The daily rules follow the user's calendar, not UTC. |
| `crypto.randomUUID()` ids | Stable React keys for editable lists without a dependency. |
| KaTeX for math | Standard, MIT-licensed, no runtime dependencies, no `eval` (MV3-safe), fonts bundled so it works offline. It adds about 260 kB, which is irrelevant when loading from local disk. Only bundled curriculum content is passed to it. MathLive (a math input field) is worth revisiting in Phase 3 if answers become expressions. |
