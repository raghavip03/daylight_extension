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

## Install as a Chrome extension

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
src/
  components/                  App shell and shared UI
    Dashboard.tsx              Page layout
    Header.tsx                 Greeting + date
    SearchBar.tsx              Google search
    Card.tsx                   Shared card container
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
    ai-task/AITaskCard.tsx
  data/
    colleges.json              Initial programs (deadlines unknown → null)
    curriculum.json            Math lessons (Algebra I, 33 lessons)
  services/storage.ts          chrome.storage.local / localStorage, versioning, validation
  hooks/useStorage.ts          Persistent React state with cross-tab sync
  hooks/useNow.ts              Current time / local date, refreshed each minute
  types/index.ts               Shared domain models
  utils/validate.ts            Runtime guards + safe URL normalisation
  utils/date.ts                Local-calendar date helpers
  App.tsx, main.tsx, index.css
docs/                          PRODUCT, ARCHITECTURE, ROADMAP
AGENTS.md                      Instructions for coding agents
CLAUDE.md                      Points to AGENTS.md
.github/copilot-instructions.md
```

## Current status: Phase 3 complete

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
- Task of the Day: static sample task with Mark as complete

## Known limitations

- **Task of the Day completion is not saved yet.** It resets on reload. It arrives with
  task generation (Phase 4).
- Only Algebra I exists so far. After lesson 33 the card says more courses are coming.
- The "simplified" and "factored" checks are heuristics, so some partially simplified or
  partially factored answers are accepted.
- Data saved under `npm run dev` (localStorage on `localhost`) is separate from the
  extension's data (`chrome.storage.local`).
- Removing the extension deletes its saved data. There is no export or backup yet.
- The math card always shows the same sample problem. There is no curriculum progression yet.
- The Task of the Day is a static example. There is no AI generation yet.
- The production bundle is about 500 kB because of KaTeX, so Vite prints a chunk-size warning.
  This doesn't matter for an extension loaded from local disk.

## Roadmap

See [docs/ROADMAP.md](docs/ROADMAP.md). Next: FastAPI + LLM task generation (Phase 4),
personalization (Phase 5), then testing and polish (Phase 6).
