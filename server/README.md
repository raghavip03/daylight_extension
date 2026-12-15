# Daylight API

A small FastAPI service that generates the Task of the Day with Claude
(`claude-opus-5-5`). It is single-user and holds the Anthropic API key, so
the extension never sees it.

## Endpoints

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `POST` | `/v1/coding/review` | Bearer token | Reviews a Daily Coding answer: `{verdict, feedback, followUp}`. |
| `POST` | `/v1/tasks/daily` | Bearer token | Body `{"date": "YYYY-MM-DD", "context": {…}}` (local date; `context` optional). Returns one task. |
| `GET` | `/v1/auth/check` | Bearer token | `204` if the token is valid (used by the Connect form). |
| `GET` | `/healthz` | none | Liveness probe. Reveals nothing. |

Request `context` (camelCase; unknown fields and anything over the limits get `422`):

```json
{ "companies":   [{ "name": "…", "status": "interested | applied | interviewing | closed" }],
  "colleges":    [{ "name": "…", "program": "…", "deadline": "2027-03-01 | null",
                    "status": "not-started | in-progress | submitted | decision-received" }],
  "recentTasks": [{ "title": "…", "category": "career", "status": "completed | skipped", "date": "2026-12-10" }],
  "notes":       [{ "date": "2026-12-14", "text": "the person's own daily note" }],
  "preferences": { "categories": { "career": "more | normal | less", "…": "…" }, "maxMinutes": 5 } }
```

Limits: 50 companies, 20 colleges, 14 recent tasks, 7 notes of up to 2,000 characters;
names up to 100–120 characters. Notes are rendered in a `<notes>` block marked as data.

Response:

```json
{ "id": "…", "title": "…", "category": "career | college | research | learning",
  "action": "…", "estimatedMinutes": 10, "reason": "…", "createdDate": "2026-12-11" }
```

## Safeguards

- **Access token.** Every paid endpoint requires `Authorization: Bearer $DAYLIGHT_API_TOKEN`,
  compared in constant time. The server refuses to start without a token of 32 or more
  characters, or without `ANTHROPIC_API_KEY`.
- **Spending limits.** At most `GENERATIONS_PER_HOUR` (default 5) and `GENERATIONS_PER_DAY`
  (default 10) generations, with `429` and `Retry-After` beyond that. Code reviews have a
  separate budget, `REVIEWS_PER_HOUR` (default 20) and `REVIEWS_PER_DAY` (default 40), so
  practice can never use up the daily task. Repeated bad tokens
  are limited to 10 per minute. Counters are in memory, so **run a single instance**;
  a restart resets them.
- **Validated output.** Claude returns structured JSON (`output_config.format` via
  `messages.parse`), which Pydantic then checks: 5–15 minutes, length limits, a known
  category, and no links (Phase 4 gives the model no URLs, so any link would be invented).
  An invalid result or a refusal gets one retry, then a `502` with a readable message.
- **Refusals** use server-side `fallbacks: "default"`, so a policy decline is retried on
  Anthropic's recommended fallback model.
- **Interactive docs** (`/docs`, `/openapi.json`) are off unless `ENABLE_DOCS=1`.
- **CORS** is off unless `ALLOWED_ORIGINS` is set. The extension doesn't need it because it
  uses a host permission. Set it to `http://localhost:5173` for `npm run dev`.

## Run locally

```bash
cd server
python3 -m venv .venv
.venv/bin/pip install -r requirements-dev.txt
cp .env.example .env        # fill in ANTHROPIC_API_KEY and DAYLIGHT_API_TOKEN
set -a; . ./.env; set +a
.venv/bin/uvicorn app.main:get_app --factory --host 127.0.0.1 --port 8787
```

Then use **Connect** on the Task of the Day card, with `http://127.0.0.1:8787` and your token.

## Tests

```bash
cd server && .venv/bin/python -m pytest -q
```

The tests use fake generators and a fake SDK client, so they make no network calls and cost nothing.

## Deploy to Render

1. Push this repository to GitHub.
2. In Render: **New → Blueprint**, pick the repository. Render reads `render.yaml`.
3. When prompted, paste your `ANTHROPIC_API_KEY`. `DAYLIGHT_API_TOKEN` is generated for you.
4. Deploy, then copy the service URL (e.g. `https://daylight-api.onrender.com`) and the
   generated `DAYLIGHT_API_TOKEN` (Environment tab).
5. In a new tab: Task of the Day → **Connect** → paste both → **Connect**. Chrome then asks to
   allow access to that one host.

Notes:
- The free plan sleeps when idle, so the first request of the day can take up to about a
  minute. The extension waits up to 90 seconds.
- **Rotate the token:** change `DAYLIGHT_API_TOKEN` in Render, then **Connection** → reconnect
  in the extension.
- **Cost:** one generation per day (bounded by the caps above) at Claude Opus 5.5 pricing.
  Set a monthly spend limit in the Anthropic Console as a backstop.

## Daily Coding reviews

`POST /v1/coding/review` takes the exercise (from the extension's bundled, verified set), the
answer, the extension's exact check result and today's earlier turns, and returns:

```json
{ "verdict": "correct | partly | incorrect", "feedback": "2–4 sentences", "followUp": "one question, or null" }
```

- **Limits on what's sent.** Every field has a length cap, and there are at most 3 earlier
  turns (the main answer plus 3 follow-ups a day). Unknown fields get a `422`.
- **The exact check wins.** For multiple-choice and predict-the-output exercises, the
  extension's check decides the main answer's verdict, whatever the model says.
- **Answers are data, not instructions.** The exercise and conversation go to the model as
  JSON inside tags, with `</` escaped so text can't close a tag. Feedback with links is
  rejected and retried.
- Runs at `effort: "low"` for quick replies, with the same server-side fallback as tasks.
  A review costs roughly a cent; with the default cap of 40 a day, the worst case is well
  under a dollar a day.

