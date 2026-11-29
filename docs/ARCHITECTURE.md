# Architecture

A static single-page app: classic `<script>` files sharing one global scope, hash routing, state in localStorage. No build, no framework, no runtime dependencies.

## Script load order (`index.html`)

1. `logic.js`: pure functions as a `Logic` object (also `module.exports` for `node --test`)
2. `content.js`, `projects.js`, `interview.js`: data (`TRACKS`, `PROJECTS`, `FLASHCARDS`, `STORY_PROMPTS`, `MOCKS`)
3. `interview-views.js`: interview hub, timed drill, flashcards, story bank
4. `exercises.js`, `practice-views.js`: coding exercises, placement quizzes
5. `app.js`: state, routing, core views, actions, event wiring; calls `route()` last

View files use globals from `app.js` (`state`, `ui`, `esc`, `route`...) only at call time, which is why they can load first. Top-level `const`/`let` names share one global lexical scope across files, so names must be unique.

## State

- `localStorage["devcoach:v1"]`: progress. Shape (see `DEFAULTS` in `app.js`):
  `done` (bite ids), `cards` (review schedule per `lessonId:questionIndex`), `ms` (project milestones), `fc` (flashcard schedule), `stories` (STAR text), `code` (exercise code), `ex` (passed exercises), `placed` (placement level per track), `daily` (today's counts), `streak`, `last`, and settings (`level`, `ivCount`, `ivTime`, `fcCat`).
- `localStorage["devcoach:sync"]`: optional gist sync settings (token, gist id). Never exported or synced.
- `ui`: per-view, in-memory state; reset on navigation.

Imported or pulled progress is untrusted: `validProgress()` checks the shape, `applyProgress()` copies known keys only.

## Routes

`#/` today · `#/b/<lesson>` · `#/t/<track>` (path) · `#/p/<project>` · `#/place/<track>` · `#/review` · `#/library` · `#/projects` · `#/interview` · `#/flashcards` · `#/stories` · `#/search` · `#/code` · `#/code/<exercise>`

`route()` renders the view into `#view`, re-renders the track list, restores focus, and scrolls to the content when the hash changes (on narrow screens the content comes before the track list).

## Key mechanisms

- **Spaced review** (`schedule`): a miss goes to box 0 (due tomorrow); hits move through 1, 3, 7, 21 days, then retire.
- **Quiz shuffle** (`seededOrder`): options shown in a seeded order per session; `data-i` keeps the original index.
- **Exercises**: `Logic.runExercise` is serialized into a Blob Web Worker and killed after 5 seconds.
- **Offline** (`sw.js`): precaches the shell, network-first with a 3-second fallback to cache. Bump `CACHE` and update `SHELL` when adding files.
- **Sync**: GitHub gist API with the user's own token, stored only in the browser.

## Testing

- `logic.test.js` (`node --test`): logic units, content and data shape, every exercise solution and starter.
- `scripts/smoke.mjs`: starts a static server, drives headless Chrome over the DevTools protocol (no Puppeteer), checks main flows, fake-GitHub sync, phone widths (390, 320), fonts, no third-party requests, and axe when available.
- `scripts/check-links.mjs`: checks all content links; used weekly by `.github/workflows/links.yml`.

## Deploy

`.github/workflows/pages.yml`: on push to `main`, run tests and smoke test, then upload the repo root to GitHub Pages. Actions are pinned by commit SHA.
