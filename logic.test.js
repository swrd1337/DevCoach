const test = require("node:test");
const assert = require("node:assert");
const L = require("./logic.js");
const { TRACKS } = require("./content.js");

const now = Date.parse("2026-11-29T10:00:00");

test("a miss goes to box 0, due tomorrow", () => {
  assert.deepStrictEqual(L.schedule(null, false, now), { box: 0, due: now + L.DAY });
  assert.deepStrictEqual(L.schedule({ box: 2, due: 0 }, false, now), { box: 0, due: now + L.DAY });
});

test("hits climb the boxes, then retire", () => {
  let c = L.schedule(null, false, now);
  c = L.schedule(c, true, now);
  assert.deepStrictEqual(c, { box: 1, due: now + 3 * L.DAY });
  c = L.schedule(c, true, now);
  c = L.schedule(c, true, now);
  assert.strictEqual(c.box, 3);
  assert.strictEqual(L.schedule(c, true, now), null);
});

test("dueIds", () => {
  assert.deepStrictEqual(L.dueIds({ a: { due: now - 1 }, b: { due: now + 1 } }, now), ["a"]);
});

test("streak counts consecutive days and resets on a gap", () => {
  let s = L.bumpStreak(null, "2026-11-28");
  assert.deepStrictEqual(s, { last: "2026-11-28", count: 1 });
  s = L.bumpStreak(s, "2026-11-29");
  assert.strictEqual(s.count, 2);
  assert.strictEqual(L.bumpStreak(s, "2026-11-29").count, 2);
  assert.strictEqual(L.bumpStreak(s, "2026-12-02").count, 1);
  assert.strictEqual(L.bumpStreak({ last: "2026-12-31", count: 4 }, "2027-01-01").count, 5);
});

test("staleness after 6 months", () => {
  assert.strictEqual(L.isStale("2026-06", now), false);
  assert.strictEqual(L.isStale("2026-05", now), false);
  assert.strictEqual(L.isStale("2026-04", now), true);
});

test("search matches all terms, case-insensitive", () => {
  assert.strictEqual(L.matches("Transactional Outbox pattern", "outbox trans"), true);
  assert.strictEqual(L.matches("Transactional Outbox pattern", "outbox kafka"), false);
  assert.strictEqual(L.matches("anything", "   "), false);
});

test("validProgress accepts what the app writes and rejects junk", () => {
  assert.strictEqual(L.validProgress({ done: { a: true }, cards: { "a:0": { box: 0, due: 1 } }, ms: { p: [true, false] } }), true);
  assert.strictEqual(L.validProgress({ done: {}, cards: {} }), true);
  assert.strictEqual(L.validProgress(null), false);
  assert.strictEqual(L.validProgress({ done: [], cards: {} }), false);
  assert.strictEqual(L.validProgress({ done: { a: "<img>" }, cards: {} }), false);
  assert.strictEqual(L.validProgress({ done: {}, cards: { x: { box: "1", due: 2 } } }), false);
  assert.strictEqual(L.validProgress({ done: {}, cards: {}, ms: { p: ["x"] } }), false);
  assert.strictEqual(L.validProgress({ done: {}, cards: {}, fc: { "js-closure": { box: 1, due: 5 } }, stories: { conflict: "S: ..." } }), true);
  assert.strictEqual(L.validProgress({ done: {}, cards: {}, stories: { conflict: 42 } }), false);
  assert.strictEqual(L.validProgress({ done: {}, cards: {}, fc: { x: { box: 1 } } }), false);
});

test("shuffle keeps every element", () => {
  const a = [1, 2, 3, 4, 5];
  assert.deepStrictEqual(L.shuffle(a).sort(), a);
  assert.deepStrictEqual(a, [1, 2, 3, 4, 5]);
});

test("projects: one per track and level, well formed", () => {
  const { PROJECTS } = require("./projects.js");
  const ids = new Set();
  for (const t of TRACKS) {
    const ps = PROJECTS[t.id];
    assert.ok(ps, `no projects for ${t.id}`);
    assert.deepStrictEqual(ps.map((p) => p.level), ["noob", "mid", "senior", "guru"], t.id);
    for (const p of ps) {
      assert.ok(!ids.has(p.id), "duplicate " + p.id); ids.add(p.id);
      assert.ok(p.title && p.brief && p.milestones.length >= 3 && p.review.length >= 2, p.id);
    }
  }
});

test("interview data is well formed", () => {
  const { FLASHCARDS, STORY_PROMPTS, MOCKS } = require("./interview.js");
  const ids = new Set();
  for (const c of FLASHCARDS) {
    assert.ok(!ids.has(c.id), "duplicate " + c.id); ids.add(c.id);
    assert.ok(c.cat && c.q && c.a.length >= 2, c.id);
  }
  assert.ok(FLASHCARDS.length >= 50);
  for (const s of STORY_PROMPTS) assert.ok(s.id && s.title && s.hint);
  for (const m of MOCKS) assert.ok(m.id && m.title && m.prompt.length > 100);
});

test("content is well formed", () => {
  const ids = new Set();
  for (const t of TRACKS) {
    assert.match(t.checked, /^\d{4}-\d{2}$/, t.id);
    assert.deepStrictEqual(Object.keys(t.path), ["noob", "mid", "senior", "guru"], t.id);
    for (const [lvl, p] of Object.entries(t.path)) {
      assert.ok(p.goal && p.links.length >= 3, `${t.id} ${lvl}`);
      for (const [kind, label, url] of p.links) assert.ok(kind && label && /^https?:\/\//.test(url), `${t.id} ${lvl} ${label}`);
    }
    for (const lvl of ["noob", "guru"]) assert.ok(t.lessons.some((l) => l.level === lvl), `${t.id} has no ${lvl} bite`);
    for (const l of t.lessons) {
      assert.ok(["noob", "mid", "senior", "guru"].includes(l.level), `${l.id} level`);
      assert.ok(!ids.has(l.id), "duplicate id " + l.id);
      ids.add(l.id);
      for (const k of ["title", "tldr", "senior", "task", "ai"]) assert.ok(l[k], `${l.id} missing ${k}`);
      assert.ok(l.chunks.length >= 3, l.id);
      assert.ok(l.sources.length >= 1, l.id);
      for (const q of l.quiz) assert.ok(q.answer >= 0 && q.answer < q.options.length, `${l.id}: ${q.q}`);
    }
  }
});
