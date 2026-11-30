# Content guide

How learning content is structured, and the bar it must meet. `node --test` checks the shape; this file covers what the tests can't.

## Tracks (`content.js`)

`TRACKS` is an array in **learning order** (fundamentals first, interview prep last). Each track:

```js
{
  id: "backend-java",            // stable, used in URLs (#/t/<id>) and progress
  name: "backend: java & spring", // lowercase, shown in the UI
  checked: "2026-11",             // YYYY-MM when its facts were last verified
  lessons: [ /* bites */ ],
  path: {                         // exactly noob, mid, senior, guru
    noob: { goal: "You can ...", links: [["kind", "label", "https://..."], ...] }, // 3+ links each
    ...
  },
}
```

Path links (the library) are only popular GitHub repos (`repo`: awesome-lists, reading lists, reference code) and popular YouTube videos (`video`), as the owner prefers them to docs and articles. Aim for 2–4 repos and 2 videos per level. Pick well-known repos (check stars and that they aren't archived with `gh api repos/<owner>/<name>`) and videos from established channels or conference talks; put the channel and length in the label, e.g. `"Computerphile: TLS handshake explained (17 min)"`. A bite's `sources` keep the primary sources (official docs, specs, RFCs, papers, a company's own write-up or postmortem) plus one fitting video last; tutorial sites, books and third-party blogs are left out, or linked as their GitHub repo when they have one.

Each track needs at least one `noob` and one `guru` bite, and four projects in `projects.js` (one per level).

## Bites (lessons)

```js
{
  id: "bj-jpa",                 // globally unique, stable (progress and review cards refer to it)
  level: "mid",                 // noob | mid | senior | guru
  title: "data access: jpa, hibernate & alternatives", // lowercase
  mins: 7,
  tldr: "One or two sentences: the whole point.",
  chunks: ["4–5 short ideas, one per chunk, revealed one at a time"],
  senior: "The perspective an 8+ year engineer adds.",
  quiz: [{ q: "...", options: ["4 options"], answer: 1, why: "why the right answer is right" }],
  task: "A 10–45 minute hands-on task.",
  ai: "How AI and agents change this topic.",
  sources: [{ label: "...", url: "https://..." }], // primary sources first
  diagram: "optional plain-ASCII diagram",          // case studies, postmortems
  think: ["optional 'what would you do' questions"],
}
```

Inline formatting: `` `code` `` and `**bold**` only.

### Levels

- **noob** (0–2 years): concepts and first hands-on use.
- **mid** (2–5): production habits, common pitfalls.
- **senior** (5–8): trade-offs, scale, failure modes, leading others.
- **guru** (8+): internals, research, org-level influence.

Fit the bite to the level of the *material*, not the topic.

### Writing style

- Short, plain sentences. Each chunk is one idea a reader can hold in their head.
- Concrete over abstract: real commands, numbers, names, failure stories.
- No filler, no hype. Say what changed and why it matters.
- Diagrams use plain ASCII arrows (`->`), never Unicode arrows (the test enforces this; they render unevenly in the font).

### Quizzes

- The right answer can be at any position: options are shuffled when shown, so write them in any order.
- Wrong options must be **plausible**: things a real developer might believe. No joke answers.
- `why` explains the reasoning, not just "B is correct".
- Missed questions go into spaced review, so questions should still make sense out of context.

## Quality bar

1. **Verify time-sensitive facts** (versions, release dates, incidents, numbers, laws) against primary sources: vendor docs, release notes, official postmortems, standards. Secondary blogs only to find the primary.
2. If sources disagree or you can't verify a detail, drop the detail or state the uncertainty.
3. **Links:** prefer stable, canonical URLs. After changes, `node scripts/check-links.mjs` must show 0 broken.
4. After verifying a track, set its `checked` to the current month. Six months later the app shows a staleness note.
5. Case studies and postmortems should link the company's own write-up when it exists.

## Other content

- **Projects** (`projects.js`): `{ id, level, title, brief, milestones: [3+], review: [2+] }`, four per track.
- **Flashcards** (`interview.js`): `{ id, cat, q, a: [2+ points] }`. Categories appear automatically in the flashcard picker.
- **Mock prompts** (`interview.js`): self-contained prompts a user pastes into an AI assistant.
- **Exercises** (`exercises.js`): `fn` is the name the user's code defines; tests are expressions that must be `true`, with `eq`, `sleep` and `fail` in scope. Every `solution` must pass and every `starter` must fail (tested).

## Freshness routine

Monthly or when a track shows as stale: pick the tracks with the oldest `checked`, search for changes to every dated claim, fix and add what matters, check links, bump `checked`, run the tests, and commit with sources in the message.
