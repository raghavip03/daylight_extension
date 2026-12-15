# Daylight

A personal Chrome New Tab dashboard for small, consistent progress toward career,
academic and learning goals. Single-user, local-first, no accounts.

## Technology stack

- React 19, TypeScript (strict), Vite 8
- Tailwind CSS v4 (via `@tailwindcss/vite`, tokens in `src/index.css`)
- Lucide React icons
- KaTeX for typesetting math (bundled locally, including its fonts)
- Chrome Extension Manifest V3
- oxlint (the linter shipped with the current Vite React template)
- Task API (`server/`): Python 3.12, FastAPI, Pydantic, Anthropic SDK (Claude Opus 5.5), deployed on Render

## Prerequisites

- Node.js 20.19+ or 22.12+ (developed on Node 22)
- npm
- Google Chrome

## Installation

```bash
npm install
```

## Development

```bash
npm run dev       # Vite dev server with hot reload, open the printed localhost URL
npm run lint      # oxlint
npm run build     # type-check (tsc -b) + production build into dist/
npm run preview   # serve the production build locally
```

`npm run dev` is for normal UI work in a regular browser tab. The Chrome extension
always loads the built `dist/` folder and never needs a dev server.

## Task API (server)

The Task of the Day comes from a small FastAPI service in `server/` that calls Claude.
The Anthropic API key lives only there. Run it locally or deploy it to Render. Both are
covered step by step in [server/README.md](server/README.md):

```bash
cd server && python3 -m venv .venv && .venv/bin/pip install -r requirements-dev.txt
.venv/bin/python -m pytest -q          # backend tests (no network, no cost)
```

Then open a new tab → Task of the Day → **Connect**, and paste the API address and the
`DAYLIGHT_API_TOKEN`. Chrome asks to allow access to that host.

## Install from the Chrome Web Store (recommended for several computers)

Daylight is published as an **unlisted** item: install it from its link on each computer,
and it updates itself. Data syncs between computers with Chrome sync. The API token is
entered once per computer. Publishing steps are in [store/LISTING.md](store/LISTING.md).

To publish an update: `npm run package -- patch`, then upload `release/daylight-<version>.zip`
in the developer console.

## Install as a Chrome extension (development)

1. Run `npm install` if dependencies are not installed.
2. Run `npm run build`.
3. Open Chrome.
4. Navigate to `chrome://extensions`.
5. Enable **Developer mode**.
6. Click **Load unpacked**.
7. Select this repository's `dist` directory.
8. Open a new tab to view Daylight.

After making changes:

1. Run `npm run build` again.
2. Navigate to `chrome://extensions`.
3. Click reload on the Daylight extension.
4. Open a new tab.

To see Daylight when Chrome starts, go to **Chrome Settings → On startup → Open the New Tab page**.

> Chrome shows a one-time "Change back to Google?" prompt when an extension overrides
> the new tab page. Choose **Keep it**.

## Repository structure

```text
public/manifest.json           Chrome MV3 manifest (copied into dist/ on build)
public/icons/                  Extension icons (rendered from store/icon.svg)
store/                         Web Store listing guide, screenshots, promo tile, icon source
scripts/package.mjs            npm run package: version bump, build, zip into release/
scripts/gen_coding.py          Writes coding.json after running every exercise to verify it
src/
  components/                  App shell and shared UI
    Dashboard.tsx              Page layout
    Header.tsx                 Greeting + date
    SearchBar.tsx              Google search
    Card.tsx                   Shared card container
    SyncNotice.tsx             Note when data is too large to sync
  features/
    companies/CompaniesCard.tsx, CompanyRow.tsx, companiesStore.ts
    colleges/CollegesCard.tsx, CollegeForm.tsx, collegesStore.ts
    math/DailyMathCard.tsx     Container: progress + today's lesson
    math/LessonPractice.tsx    Answer form, hint, worked solution
    math/mathEngine.ts         Daily progression (pure)
    math/answerCheck.ts        Answer checking by type and form
    math/expression.ts         Safe expression parser/evaluator
    math/curriculum.ts         Loads and validates curriculum.json
    math/Tex.tsx, MathText.tsx, WorkedSolution.tsx
    ai-task/AITaskCard.tsx     Task of the Day: connect, task, complete/skip, errors
    ai-task/ConnectForm.tsx    API address + access token
    ai-task/taskEngine.ts      Daily task rules (pure)
    ai-task/taskStore.ts       Storage keys + cross-tab generation claim + context loading
    ai-task/taskContext.ts     Personal context sent with a task request (pure)
    ai-task/PreferencesForm.tsx, labels.ts
    coding/DailyCodingCard.tsx Daily Coding: today's exercise, answer, review thread
    coding/AnswerForm.tsx, CodingPractice.tsx, CodeBlock.tsx, CodeText.tsx
    coding/codingEngine.ts     Daily progression + spaced review (pure)
    coding/codingCheck.ts      Exact answer checks (pure)
    coding/exercises.ts        Loads and validates coding.json
    coding/codingStore.ts, reviewRequest.ts
    notes/NotesPanel.tsx       Notes side panel: today's note + earlier days
    notes/notesStore.ts        Per-day note keys, recent notes, sync pruning
  data/
    colleges.json              Initial programs (deadlines unknown → null)
    curriculum.json            Math lessons (Algebra I, 33 lessons)
    coding.json                Coding exercises (generated by scripts/gen_coding.py)
  services/storage.ts          chrome.storage local + sync / localStorage, versioning, validation
  services/taskApi.ts          Client for the Daylight API
  hooks/useStorage.ts          Persistent React state with cross-tab sync
  hooks/useNow.ts              Current time / local date, refreshed each minute
  types/index.ts               Shared domain models
  utils/validate.ts            Runtime guards + safe URL normalisation
  utils/date.ts                Local-calendar date helpers
  App.tsx, main.tsx, index.css
server/                        FastAPI + Claude task API (own venv, tests, README)
render.yaml                    Render blueprint for server/
docs/                          PRODUCT, ARCHITECTURE, ROADMAP, PRIVACY
AGENTS.md                      Instructions for coding agents
CLAUDE.md                      Points to AGENTS.md
.github/copilot-instructions.md
```

## Current status: Phase 5 complete, plus sync, Web Store packaging and Daily Coding

Implemented:

- Dashboard layout: three cards in a row on desktop, stacked on small screens
- Time-of-day greeting and local date (updates every minute)
- Target Companies: editable list with add and remove. Each row has an optional careers link
  and status in a collapsible details panel. **Saved.**
- Master's Applications: add, edit and remove programs (university, program, deadline,
  status, application link, notes), sorted by nearest deadline. **Saved.**
- Persistence: `chrome.storage.local` in the extension, `localStorage` under `npm run dev`.
  Open tabs stay in sync.
- Daily Math: a 33-lesson Algebra I curriculum, one lesson a day. Unsolved lessons carry over
  with no backlog, and the next one unlocks the day after you solve one. Answers can be
  numbers, fractions, solution sets, ordered pairs, inequalities or expressions, with form
  checks for factoring and expanding. Every lesson has a hint and worked steps. **Saved.**
- Google search: Enter or button, encoded query, ignores empty input
- Daily Coding: one Python exercise a day in Cracking the Coding Interview chapter order
  (44 original exercises): pick the pattern, fill in the code, predict the output, or write
  a function. Exact checks where possible, an AI review with up to three follow-up questions
  (needs the API), and missed exercises come back for review. **Saved and synced.**
- Notes: a side panel (header → **Notes**) for daily notes, saved as you type. The last
  week of notes goes with each task request, so tasks build on your own thinking (switch
  off in Preferences). **Saved; the last week syncs.**
- Task of the Day: one AI-generated task a day from your Daylight API (Claude). Connect
  once with the API address and token. Tasks are cached and shared across tabs. Unfinished
  tasks carry over, and you can complete, skip or undo. Failures back off politely. **Saved.**
- Personalized tasks: each request includes your companies, applications (with days until
  each deadline), recent tasks and preferences, so tasks name your actual targets, push
  urgent applications and avoid repeats. **Preferences** sets more or less of each category
  and a maximum task length. URLs and notes are never sent.
- Sync: companies, applications, math progress, tasks and preferences follow your Chrome
  profile to other computers. Local first, with a quiet note if something is too large.
- Web Store package: icons, screenshots, privacy policy ([docs/PRIVACY.md](docs/PRIVACY.md))
  and `npm run package`.

## Known limitations

- Task of the Day needs the API deployed (see [server/README.md](server/README.md)). Until
  you connect, the card shows a connect form.
- After updating the extension to Phase 5, redeploy the API (Render → Manual Deploy).
  An older server rejects the new request format, and the card says so.
- Only the 14 most recent tasks are sent, so a much older task can occasionally come back.
- Rate limits live in server memory: run one instance. A restart resets the counters.
- Daily Coding can't run your code: Chrome extensions can't execute it. Write-it answers are
  judged by the AI review, or by your own rating when the API isn't connected.
- Today's coding conversation is kept on one computer; progress syncs, the conversation doesn't.
- Only Algebra I exists so far. After lesson 33 the card says more courses are coming.
- The "simplified" and "factored" checks are heuristics, so some partially simplified or
  partially factored answers are accepted.
- Data saved under `npm run dev` (localStorage on `localhost`) is separate from the
  extension's data (`chrome.storage.local`).
- Removing the extension deletes its saved data on that computer. The synced copy stays in
  your Chrome profile. There is no export or backup file yet.
- Sync only connects installs of the same extension id, so between Web Store installs.
  An unpacked development copy has its own separate data.
- Sync is last-writer-wins per section. Editing the same section on two computers at the
  same moment keeps the later edit.
- The production bundle is about 500 kB because of KaTeX, so Vite prints a chunk-size warning.
  This doesn't matter for an extension loaded from local disk.

## Roadmap

See [docs/ROADMAP.md](docs/ROADMAP.md). Next: testing and polish (Phase 6).
