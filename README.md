# DevCoach

Five-minute learning bites for working developers (3 to 8+ years). No build, no dependencies.

**Run:** open `index.html` in a browser. Progress is kept in localStorage.
**Test:** `node --test` (logic, content shape, every exercise solution). **Smoke:** `node scripts/smoke.mjs` drives headless Chrome through every view, checks phone widths and, with axe-core installed, accessibility. CI runs both before deploying.

## Files
- `content.js`: all tracks and lessons, in suggested learning order (foundations first, interview prep last). Lessons may add a `diagram` and `think` questions (used by the case studies and postmortems). Every bite has a `level` (noob, mid, senior, guru); every track has a
  `path` with a goal and curated links per level (shown on the track's "the path" page). Add a lesson by copying one; the test checks the shape.
- `interview.js`: open-ended flashcards (self-graded, spaced), STAR story prompts, AI mock-interview prompts.
- `exercises.js` + `practice-views.js`: runnable coding exercises (run in a Web Worker with a timeout) and per-track placement quizzes.
- `interview-views.js`: interview hub, flashcards, story bank.
- `projects.js`: capstone projects, one per track and level, with milestones and a self-review list.
- `logic.js`: spaced review (misses return after 1, 3, 7, 21 days), streak, staleness, search, import validation.
- `sw.js` + `manifest.webmanifest`: installable, works offline. Network-first, so new deploys show up immediately.
- Optional sync: progress (never the story bank) can be pushed to and pulled from a secret GitHub gist with a gist-only token stored in the browser.
- `app.js`, `index.html`, `styles.css`: the UI.

## Keeping it current
Each track has `checked: "YYYY-MM"`. After 6 months the bite shows a staleness note. Re-verify the facts
(use the in-app "copy deep-dive prompt" with an AI assistant), update the text, then bump `checked`.

## Design
Follows `../joylang/docs/DESIGN.md`: dark only, black and white with one lavender accent, the 2px underline
as the only accent shape, JetBrains Mono + VT323, no cards or boxes.

## Publishing
Every push to `main` runs the tests and deploys to GitHub Pages (`.github/workflows/pages.yml`).
The repo's Pages source must be set to "GitHub Actions".

A weekly workflow (`.github/workflows/links.yml`, or `node scripts/check-links.mjs` locally) checks every external link and keeps a `broken-links` issue up to date. Fonts are self-hosted under the SIL Open Font License (`fonts/`), so the site makes no third-party requests.
