# DevCoach

Five-minute learning bites for working developers, from noob to guru. Built for short attention spans: one idea at a time, a quiz, a small task, and spaced review of what you missed.

**Live:** https://swrd1337.github.io/DevCoach/ (installable, works offline)

## What's inside

| | |
|---|---|
| **17 tracks, 175 bites** | In learning order: core fundamentals, hardware & architecture, networking, languages, Java & Spring backend, frontend for the agent era, craft, system design, DevOps, security, architecture, AI integration, agents, offensive security, real-world case studies, postmortems, and fullstack interview prep. Every bite has a level (noob, mid, senior, guru). |
| **The path** | Each track has a noob-to-guru page: what you should be able to do at each level, the bites for it, and curated books, courses, docs and practice sites. |
| **Library** | All ~400 curated resources in one place, filterable by level. |
| **68 capstone projects** | One per track and level, with milestones to tick off and a self-review checklist. |
| **16 coding exercises** | Interview-style JavaScript problems with tests that run in your browser. |
| **Interview prep** | Timed multiple-choice drill (configurable count and timer), 68 open-question flashcards with model answers, a STAR story bank, and prompts for AI mock interviews. |
| **Placement quizzes** | Find your starting level per track. |
| **Today plan** | One screen, three small steps: clear reviews, 5 flashcards, one bite. |
| **Review** | Missed questions come back after 1, 3, 7 and 21 days. |

Every track shows when its facts were last checked. Use **copy deep-dive prompt** on any bite to ask your AI assistant what has changed since.

## Use it

Open the live site, or run it locally. It's plain HTML, CSS and JavaScript with no build step and no dependencies:

```sh
python3 -m http.server 8000   # then open http://localhost:8000
```

Offline mode needs http(s), so serve the folder rather than opening `index.html` as a file.

**Your data:** progress lives in your browser's localStorage. Export and import it from the home page, or optionally sync it through a secret GitHub gist with your own gist-only token (the story bank is never synced). The site makes no third-party requests: fonts are self-hosted.

**Keys:** `space` next idea, `1`–`4` answer, `r` random bite, `d` mark done, `/` search, `ctrl+enter` run code.

## Develop

```sh
node --test                  # logic, content shape, every exercise's reference solution
node scripts/smoke.mjs       # headless Chrome through every view, phone widths, axe if installed
node scripts/check-links.mjs # every external link (writes links-report.md)
```

The smoke test needs Chromium or Chrome (set `CHROME=google-chrome` to choose) and runs accessibility checks when `axe-core` is available (`npm install --no-save axe-core`, or `AXE=path/to/axe.min.js`).

Every push to `main` runs the tests and the smoke test in GitHub Actions, then deploys to GitHub Pages. A weekly workflow checks all links and keeps a `broken-links` issue up to date.

## Docs

- [AGENTS.md](AGENTS.md): rules and workflow for AI agents and future sessions (start here before changing code or content)
- [docs/CONTENT.md](docs/CONTENT.md): content schema and the quality bar for adding or updating material
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): how the app is put together
- [docs/DESIGN.md](docs/DESIGN.md): the visual design rules
- [docs/ROADMAP.md](docs/ROADMAP.md): open ideas and known gaps

## License

Code and original content: [MIT](LICENSE). Fonts in `fonts/` (JetBrains Mono, VT323) are under the SIL Open Font License; see the license files next to them. Linked resources belong to their owners.
