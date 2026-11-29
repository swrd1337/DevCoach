# AGENTS.md

Instructions for AI coding agents and future sessions working on DevCoach. Read this first, then the doc for what you're changing.

## What this is

A static learning app (HTML, CSS, vanilla JS), deployed to GitHub Pages from `main`. No build step, no runtime dependencies, no framework. Keep it that way unless the owner asks otherwise.

Owner context: a fullstack developer with 8 years of experience (Java + Spring backend focus), using the app for continuous learning and interview prep, preferring short ADHD-friendly formats. Content must also work for developers with 3–4 years of experience.

## Golden rules

1. **Accuracy over volume.** Every time-sensitive claim (versions, dates, incidents, laws, standards, company facts) must be verified against a primary source before it's added. If you can't verify it, leave it out or phrase it without the unverifiable detail. Never invent numbers, URLs or quotes.
2. **Every link must resolve.** Run `node scripts/check-links.mjs` after content changes. Sites that block bots (O'Reilly, LeetCode, Medium, x.com) show as "unverified"; that's fine. Anything under "Broken" must be fixed or replaced.
3. **No new dependencies or build tools.** Platform APIs first. CI-only dev tools (like axe-core for the smoke test) are acceptable.
4. **Follow the design system** in `docs/DESIGN.md`. The 2px underline is the only accent shape; no cards, boxes, pills, light mode or new colors.
5. **Escape everything rendered.** Use `esc()` for text and `fmt()` for content with inline formatting. Treat imported progress and gist data as untrusted: they pass `validProgress()` and `applyProgress()` only copies known keys.
6. **Don't break user data.** localStorage key `devcoach:v1` holds progress. Removing a lesson is safe (orphaned ids are ignored), but don't rename state keys or change their shapes without a migration.

## Before you commit

```sh
node --test                       # must pass
node scripts/smoke.mjs            # must pass (needs Chromium; AXE=path/to/axe.min.js for a11y checks)
node scripts/check-links.mjs      # 0 broken, after any content change
```

- Adding a new top-level JS file? Add it to `index.html` (order matters, see ARCHITECTURE) **and** to `SHELL` in `sw.js`, and bump `CACHE` there.
- New route or view? Add it to the phone-width overflow list and, if interactive, a flow check in `scripts/smoke.mjs`.
- Pin new GitHub Actions to a full commit SHA with a version comment.
- `links-report.md` and `node_modules/` are gitignored; don't commit them.
- Commit messages: imperative summary, then what changed and why.

## Where things live

| File | Purpose |
|---|---|
| `content.js` | `TRACKS`: tracks in learning order, lessons ("bites"), per-level paths of links |
| `projects.js` | `PROJECTS`: one capstone project per track and level |
| `interview.js` | `FLASHCARDS`, `STORY_PROMPTS`, `MOCKS` |
| `exercises.js` | `EXERCISES`: coding problems with tests and reference solutions |
| `logic.js` | pure, tested logic (scheduling, streaks, search, validation, exercise runner) |
| `app.js` | state, routing, core views, actions, sync |
| `interview-views.js`, `practice-views.js` | interview hub/flashcards/stories; exercises/placement |
| `styles.css`, `index.html`, `sw.js` | UI, shell, offline support |
| `scripts/` | smoke test and link checker |

## Content work

See `docs/CONTENT.md` for the schema, levels, and the quality bar. In short: keep bites short (4–5 chunks, one idea each), give every quiz plausible wrong answers, link primary sources, set the track's `checked` to the current `YYYY-MM` after verifying it, and keep the tracks' learning order sensible.

## Things the owner has decided

- Tracks are ordered for learning: fundamentals first, interview prep last.
- Frontend is deliberately slim ("agent era"); backend depth focuses on Java + Spring.
- Fonts are self-hosted; the site must make no third-party requests.
- The design follows the owner's Joylang project (retro terminal, dark only).
- Repo name `DevCoach`, public, MIT licensed.

Open ideas and known gaps are in `docs/ROADMAP.md`.
