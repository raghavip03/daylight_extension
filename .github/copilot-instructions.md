# Copilot instructions

Before suggesting changes, read:

- `docs/PRODUCT.md`: what Daylight is, feature rules and non-goals
- `docs/ARCHITECTURE.md`: structure, data models and planned storage/backend
- `docs/ROADMAP.md`: the current phase. Do not implement future phases unprompted.

The shared engineering instructions below are copied from `AGENTS.md`. Keep the two files in sync.

---


Daylight is a single-user Chrome New Tab extension (React + TypeScript + Vite +
Tailwind v4, Manifest V3). Keep it simple, calm and maintainable.

## Before you start

- Read `docs/PRODUCT.md` and `docs/ARCHITECTURE.md` before implementing features.
- Check `docs/ROADMAP.md` and work **only within the current phase**. Do not implement
  future phases unless explicitly asked.

## How to build

- Prefer simple, maintainable solutions. Avoid premature abstraction.
- Keep business logic (progression, answer checking, date math, storage) in plain `.ts`
  modules, separate from React presentation.
- Use strict TypeScript. Do not use `any`, and do not use casts to silence errors.
  Narrow with type guards.
- Use functional components and hooks, semantic HTML, labelled inputs, keyboard support
  and visible focus states.
- Use stable ids for editable list items, never array indexes.
- Use local calendar date keys (`utils/date.ts → toLocalDateKey`) for anything daily. Never use UTC.
- Use the design tokens in `src/index.css`. Do not add new colors ad hoc, and keep the
  calm visual language (no streaks, heavy shadows, bright colors or gradients).
- Storage access goes through `src/services/storage.ts` once it exists, never directly from components.

## Hard rules

- Follow Chrome Manifest V3 rules: no remote scripts, no inline scripts, no `eval`, and
  no new permissions without justification.
- **Never expose secrets.** No API keys in frontend code, `.env` files read by Vite,
  browser storage or git.
- Preserve existing user data. Never overwrite stored data with defaults.
- Never fabricate deadlines, job openings or links.
- Do not modify unrelated files.
- Do not add dependencies without a stated justification.
- Do not commit or push without explicit permission.

## After changes

- Run `npm run lint` and `npm run build`. Both must pass.
- If `server/` changed: `cd server && .venv/bin/python -m pytest -q`. Tests must never call the real
  Anthropic API. Use the fake generator or fake client patterns in `server/tests/`.
- Report assumptions, changed files and known limitations. Do not claim tests or
  checks passed unless you ran them.
- Update the relevant docs when architecture, data models or the roadmap change.
