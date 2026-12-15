# Daylight privacy policy

_Last updated: December 15, 2026_

Daylight is a personal new-tab dashboard. This page explains what data it keeps and where
that data goes.

## What Daylight stores

Everything you enter stays in your own browser:

- target companies and their status and careers links
- master's applications, with deadlines, statuses, links and notes
- Daily Math progress
- the Task of the Day, your recent tasks, and your task preferences
- Daily Coding progress, and today's coding answers and feedback
- your daily notes
- the address and access token of your Daylight API, if you connect one

This data is saved with Chrome's extension storage. Everything except the API connection,
today's coding answers and notes older than a week is also saved with Chrome sync, so it appears on other computers where you're signed in to the
same Chrome profile with sync turned on. Google handles Chrome sync under
[Google's privacy policy](https://policies.google.com/privacy). The access token is never
synced; it stays on the computer where you entered it.

## What Daylight sends, and to whom

- **Your Daylight API (only if you connect one).** To create the Task of the Day, the extension
  sends a request to the API address you entered. The request contains today's date; the names
  and statuses of your target companies; the names, programs, deadlines and statuses of your
  applications; your 14 most recent tasks; your task preferences; and, unless you turn off
  **Use my notes** in the Task of the Day preferences, your daily notes from the last 7 days.
  It does **not** contain links, application notes or your Daily Math progress.
- **Daily Coding feedback (only if you connect an API).** When you answer a coding exercise,
  the exercise, your answer and today's earlier answers and feedback for it are sent to your
  Daylight API for review.
- **Anthropic.** Your Daylight API passes these requests to Anthropic's Claude API to write the
  task and the coding feedback. Anthropic processes it under its own commercial terms and privacy policy.
- **Google Search.** Searching from the search box opens Google with your query, like typing
  it into Google directly.

Chrome asks for your permission before the extension can contact your API's address. Daylight
can't reach any other website.

## What Daylight does not do

- No analytics, tracking, advertising or cookies.
- No selling or sharing of your data, and no use of it for anything except running the
  dashboard and creating your daily task.
- No remote code: everything the extension runs is included in the package.

## Deleting your data

Removing the extension deletes the data on that computer. To remove the synced copy too, clear
Chrome sync data for the extension (Chrome settings → You and Google → Sync → Review your synced
data) or reset sync. Disconnecting the API in the Task of the Day card removes the saved token.

## Contact

Questions or requests: open an issue at
<https://github.com/raghavip03/daylight_extension/issues>.
