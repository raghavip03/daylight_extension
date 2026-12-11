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
    companies/CompaniesCard.tsx
    colleges/CollegesCard.tsx
    math/DailyMathCard.tsx
    math/mathEngine.ts         Lesson lookup + answer checking (no UI)
    math/Tex.tsx               KaTeX rendering component
    colleges/AddCollegeForm.tsx
    ai-task/AITaskCard.tsx
  data/
    colleges.json              Initial programs (deadlines unknown → null)
    curriculum.json            Math lessons (one sample lesson in Phase 1)
  types/index.ts               Shared domain models
  utils/date.ts                Local-calendar date helpers
  App.tsx, main.tsx, index.css
docs/                          PRODUCT, ARCHITECTURE, ROADMAP
AGENTS.md                      Instructions for coding agents
CLAUDE.md                      Points to AGENTS.md
.github/copilot-instructions.md
```

## Current status: Phase 1

Implemented:

- Dashboard layout: three cards in a row on desktop, stacked on small screens
- Time-of-day greeting and local date (updates every minute)
- Target Companies: five editable fields, add and remove
- Master's Applications: Georgia Tech OMSCS and CSU Online MSCS ("Deadline TBD"), plus
  add (university, optional program, optional deadline with days remaining) and remove
- Daily Math: sample Algebra I problem (`3x + 7 = 22`) typeset with KaTeX, with answer check,
  hint and typeset solution steps
- Google search: Enter or button, encoded query, ignores empty input
- Task of the Day: static sample task with Mark as complete

## Known limitations

- **No persistence yet.** Companies, added or removed colleges, math feedback and task completion live in React
  state and **reset when the page reloads or a new tab opens**. Persistence comes in Phase 2.
- The math card always shows the same sample problem. There is no curriculum progression yet.
- The Task of the Day is a static example. There is no AI generation yet.
- Existing colleges can't be edited yet (only added or removed), and status is always "Not started".
- The production bundle is about 500 kB because of KaTeX, so Vite prints a chunk-size warning.
  This doesn't matter for an extension loaded from local disk.
- The `storage` permission is declared now for Phase 2 but is not used yet.

## Roadmap

See [docs/ROADMAP.md](docs/ROADMAP.md). In short: persistence and editing (Phase 2),
structured math curriculum (Phase 3), FastAPI + LLM task generation (Phase 4),
personalization (Phase 5), then testing and polish (Phase 6).
