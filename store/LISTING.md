# Publishing Daylight to the Chrome Web Store (unlisted)

Unlisted means only people with the link can install it. Nobody can find it by searching.
The store version updates itself on every computer where it's installed.

Everything the store asks for is in this folder:

| Store field | File |
| --- | --- |
| Package | `release/daylight-<version>.zip` (made by `npm run package`) |
| Store icon (128×128) | `public/icons/icon-128.png` |
| Screenshots (1280×800) | `store/screenshot-1-dashboard.png`, `store/screenshot-2-preferences.png` |
| Small promo tile (440×280) | `store/promo-small-440x280.png` |
| Privacy policy URL | `https://github.com/raghavip03/daylight_extension/blob/main/docs/PRIVACY.md` |

The screenshots use made-up companies and schools. `store/icon.svg` is the source for the icons.

## First upload

1. **Register.** Go to the [developer console](https://chrome.google.com/webstore/devconsole)
   with your personal Google account, pay the one-time $5 fee and verify your email.
2. **Build the zip.** Run `npm run package`, which creates `release/daylight-0.2.0.zip`.
3. **Upload.** Click **New item** and upload the zip.
4. Fill in the tabs below, then click **Submit for review**. The first review usually takes a
   few days. You'll get an email when it's done.

### Store listing tab

- **Description:**

  > Daylight replaces your new tab with a calm dashboard for steady progress on long-term
  > goals: target companies, master's applications with deadlines, one short Algebra lesson a
  > day, a search box, and one small, specific task of the day.
  >
  > The Task of the Day is written by Claude through your own Daylight API server, using the
  > companies, applications and recent tasks you've entered, so it names your real targets and
  > puts close deadlines first. Your data stays in your browser and syncs between your
  > computers with Chrome sync. There are no ads, no tracking and no analytics.
  >
  > The Task of the Day needs a Daylight API server, which you host yourself; everything else
  > works on its own.

- **Category:** Productivity (Workflow & Planning).
- **Language:** English.
- Add the icon, screenshots and promo tile from the table above.

### Privacy practices tab

- **Single purpose:**
  > A new-tab dashboard for tracking personal career and education goals, with a daily math
  > lesson and one AI-suggested task per day.
- **Permission justifications:**
  - `storage`: Saves the user's companies, applications, math progress, tasks and preferences,
    and syncs them between the user's computers with Chrome sync.
  - Host permissions (optional): The user enters the address of their own Daylight API
    server. When they connect, the extension asks for access to that one address, and uses it
    only to request the daily task. Nothing is granted at install.
- **Remote code:** No, I am not using remote code.
- **Data usage:** tick **Authentication information** (the API access token is stored
  and sent to the user's API). Your company and school names, deadlines and tasks are
  arguably personal data too. If the form shows a category that fits them, tick it; when in
  doubt, declaring more is the safe side. Then tick all three certifications (no selling, no
  unrelated use, no creditworthiness use).
- **Privacy policy URL:** the URL from the table above.

### Distribution tab

- **Visibility:** Unlisted.
- **Regions:** All regions (or just yours).

If review objects to the broad optional host permission (`https://*/*`), narrow it in
`public/manifest.json` to your API's domain, e.g. `https://*.onrender.com/*`, then repackage
and resubmit.

## After approval: install on each computer

1. Open the item's link from the developer console and click **Add to Chrome**.
2. Check that Chrome sync is on and includes **Extensions**: Settings → You and Google →
   Sync → Manage what you sync.
3. Open a new tab, go to Task of the Day → **Connect**, paste the API address and token, and
   click **Allow**. The token isn't synced, so do this once on each computer.
4. Remove the unpacked development copy from `chrome://extensions` so the two don't fight
   over the new tab.

**Moving from the unpacked copy.** The store version is a separate extension with its own
storage, so your current data doesn't carry over. Before removing the unpacked copy, re-enter
your companies and applications in the store version. Daily Math starts again at lesson 1.

## Publishing an update

1. Run `npm run package -- patch` (or `minor`). This bumps the version in `package.json` and
   `public/manifest.json`, then builds and zips.
2. Commit the version bump.
3. In the developer console, open the item → **Package** → **Upload new package**, then
   **Submit for review**. Updates usually review faster than the first submission.
4. Installed copies update automatically within about a day. To update right away, click
   **Update** at `chrome://extensions` with Developer mode on.

The API server deploys separately: after a change in `server/`, redeploy it on Render.
