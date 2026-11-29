# DevCoach

Five-minute learning bites for working developers (3 to 8+ years). No build, no dependencies.

**Run:** open `index.html` in a browser. Progress is kept in localStorage.
**Test:** `node --test` (review scheduling, streaks, staleness, content shape).

## Files
- `content.js`: all tracks and lessons. Every bite has a `level` (noob, mid, senior, guru); every track has a
  `path` with a goal and curated links per level (shown on the track's "the path" page). Add a lesson by copying one; the test checks the shape.
- `interview.js`: open-ended flashcards (self-graded, spaced), STAR story prompts, AI mock-interview prompts.
- `projects.js`: capstone projects, one per track and level, with milestones and a self-review list.
- `logic.js`: spaced review (misses return after 1, 3, 7, 21 days), streak, staleness, search, import validation.
- `sw.js` + `manifest.webmanifest`: installable, works offline. New deploys show up on the second visit.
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
