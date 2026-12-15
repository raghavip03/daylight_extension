# Daylight: Product

## Vision

Daylight replaces Chrome's New Tab page with a calm personal workspace. Each time a
tab opens, it offers a few small, concrete next steps toward long-term goals, with no
pressure to catch up on missed days.

It is a single-user personal tool. It will never be commercial or multi-user.

## User context

- Software engineer working in AI/ML software engineering.
- Exploring Software Engineering, AI Engineering and Forward Deployed Engineering roles.
- Applying to online CS master's programs for **Fall 2027**.
- Long-term goal: a PhD in AI/ML.
- Rebuilding math fundamentals, starting from Algebra I.
- Prefers one small actionable task over long to-do lists.
- Wants consistent habits without guilt about missed days.

This context will later be used to personalize AI-generated tasks.

## Features

### Header
A greeting based on local time ("Good morning, Raghavi."), the local date and a quiet
subtitle ("Small steps, meaningful progress.").

### Target Companies
A short list of company names, editable inline, with add and remove.
Each company can have an optional careers URL (shown as a link) and status
(`interested | applied | interviewing | closed`). These live in a collapsed details panel
so the list stays simple. Companies are saved.
Later: use as AI context. This is **not** a job-application tracker.

### Master's Applications
Programs with university, program, deadline, days remaining, application URL, status
and notes. Initial entries:

- Georgia Institute of Technology: Online MS in Computer Science
- Colorado State University: Online MS in Computer Science

Unknown deadlines are stored as `null` and shown as "Deadline TBD". **Never invent or
imply verified deadlines.**
Programs can be added, edited and removed, and are saved. The list is sorted with
upcoming deadlines first (soonest at the top), then "Deadline TBD", then deadlines that
have passed.
Later: track application completion and use as AI context.

### Daily Math
A structured curriculum, not random problems:

1. Algebra I → 2. Algebra II → 3. Precalculus → 4. Calculus I → 5. Calculus II →
6. Calculus III → 7. Linear Algebra → 8. Probability and Statistics

Each lesson has a topic, subtopic, difficulty, concept explanation, problem, expected
answer, optional hint and step-by-step explanation, plus a completion status.

#### Progression rules (implemented)

- Show exactly **one** lesson per day.
- An incomplete lesson stays visible on later days. It is never replaced.
- Missed days **do not accumulate**. There is no backlog.
- A new calendar day alone **does not** advance the curriculum.
- After the current lesson is completed, the next one unlocks on the **next local calendar day**.
- Reopening Chrome or opening more tabs never advances the curriculum.
- Progress persists across browser sessions.
- All day boundaries use the **local** calendar date, never UTC.

#### Practice experience
- Each lesson shows a short concept, the problem, and an answer box labelled with
  what to type (for example `x =`), with an example of the expected format.
- Feedback is specific where possible: "right but not factored yet", "check the
  direction of the inequality", "there are 2 solutions in total".
- A hint is always available. After two wrong answers, the full worked solution can be
  revealed, but you still type the answer to finish, so the lesson is never skipped.
- After solving, the card shows the worked solution and "Your next lesson unlocks tomorrow".
- Progress is shown as "Algebra I · 6/33". This is position, not a streak.

### Daily Coding

One short Python exercise a day for LeetCode-style interviews. It isn't about grinding
solutions: it builds pattern recognition and the small fundamentals you need to write
code fluently.

- **44 original exercises** in Cracking the Coding Interview chapter order: Big O, Arrays
  and Strings, Linked Lists, Stacks and Queues, Trees and Graphs, Bit Manipulation,
  Recursion and DP, Sorting and Searching. They are written for Daylight, not copied
  from the book.
- **Four formats, mixed:**
  - **pick the pattern or complexity**, with an optional "why",
  - **fill in the missing line or expression**,
  - **predict the output** (or spot the bug),
  - **write a small function**.
- **Exact checks where possible.** Multiple-choice and predict-the-output answers are
  checked instantly and exactly. A fill-in that matches is correct at once; anything else
  is judged by the review.
- **AI review after every answer** (needs the Daylight API). Claude gives a verdict, 2–4
  sentences of specific feedback (correctness, edge cases, complexity, idiomatic Python),
  and one follow-up question. You can reply to up to three follow-ups a day; each reply
  is reviewed too.
- **The answer and explanation are always shown** after you answer, so a missed exercise
  still teaches.
- **Spaced review.** A missed or partly-right exercise comes back 3 days later, then every
  7 days until you get it right. Due reviews come before new exercises.
- **One a day, no pile-up.** It follows Daily Math's rules: an unanswered exercise stays
  until it's answered, and the next one unlocks the next day. Progress shows as
  "Arrays and Strings · 7/44", not a streak.
- **Without the API,** exact checks still work, and fill-in or write-it answers end with a
  quick self-rating (Got it / Partly / Missed it) against the reference solution.

### Notes

A side panel for daily notes, opened with the **Notes** button in the header.

- **One note per day**, saved as you type, up to 4,000 characters. Earlier days are listed
  below to read back.
- **Notes feed the Task of the Day.** With **Use my notes** on (Preferences, on by default),
  the last 7 days of notes go with each task request, so tasks can build on what you've
  been working on, thinking about or stuck on. Tasks are made on your first new tab of the
  day, so yesterday's reflections usually shape today's task.
- **Sync:** the last 7 days of notes sync between computers. Older notes stay on each
  computer that has them, which keeps within Chrome sync's small quota.
- **Panel behavior:** Escape or the close button closes it and returns focus to the
  **Notes** button.

### Google Search
Search input with an icon. Enter or the button opens
`https://www.google.com/search?q=<encoded query>`. Empty or whitespace-only input does
nothing. No Search API, no history or browsing-data permissions.

### Task of the Day
One small (5–15 minute), immediately actionable task toward career or academic goals.

Each task has a title, category (`career | college | research | learning`), specific
action, estimated minutes, a short reason, an optional link and a completion status.

**Good:** "Identify three potential recommendation letter writers." / "Write one measurable
impact statement for your resume." / "Read one paper abstract and write down one research question."
**Too vague:** "Work on your resume." / "Study ML." / "Apply to jobs."

#### Generation rules (implemented in Phases 4 and 5)

- At most one new task per local calendar day, generated on the first visit that needs one.
- Cache it. Do not call the LLM on every new tab.
- Keep an unfinished task until it is completed or explicitly skipped. No backlog.
- Avoid repeating recent tasks; a skipped task means try a different angle.
- Prefer specific tasks about the person's own companies and applications. Prioritize an
  unsubmitted application due within 30 days.
- Follow preferences: more or less of each category, and a maximum task length.
- Validate structured responses.
- **Never fabricate** job openings, deadlines or links.

Behavior details:
- Skipping today's task means nothing new until tomorrow. Skipping or finishing a task left
  over from an earlier day fetches today's task right away, since none has been generated
  today.
- Several open tabs share one task. Only one tab ever calls the API.
- If generation fails, the card says so and offers **Try again**. It won't retry
  automatically for 10 minutes. A rejected token shows **Reconnect**.
- Long-term goals are a fixed profile (in `server/app/prompt.py`). Each request also sends
  the companies, applications, recent tasks and preferences, but never URLs or notes.
- **Preferences** (link in the card header): Less / Normal / More for each category, and a
  maximum task length of 5, 10 or 15 minutes. They apply from the next new task.

## Design principles

- Calm and intentional: warm cream background, soft cards, muted sage accents, warm charcoal text.
- Generous whitespace, rounded corners, subtle borders, minimal shadows.
- Understated system typography, minimal Lucide icons, subtle hover and focus states.
- Accessible: WCAG AA contrast, labelled inputs, keyboard navigation, visible focus.
- Encouraging, never pressuring: **no streak counters**, no guilt, minimal gamification.

## Non-goals

- Multi-user support, accounts or authentication
- Commercial features or scalability work
- A full job-application CRM or automated applications
- Settings pages, sidebars or heavy navigation
- External databases (Firebase, Supabase, Postgres, etc.)
