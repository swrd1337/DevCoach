// Pure logic: spaced review, streaks, staleness. Loaded by the page and by `node --test`.
const Logic = (() => {
const DAY = 864e5;
const BOXES = [1, 3, 7, 21]; // days until the next review per box; past the last box a card retires

// Returns the next card state, or null when the card has been learned.
function schedule(card, correct, now) {
  if (!correct) return { box: 0, due: now + DAY };
  const box = (card ? card.box : -1) + 1;
  return box >= BOXES.length ? null : { box, due: now + BOXES[box] * DAY };
}

function dueIds(cards, now) {
  return Object.keys(cards).filter((id) => cards[id].due <= now);
}

function localDay(now) {
  const d = new Date(now);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function bumpStreak(streak, today) {
  if (streak && streak.last === today) return streak;
  const yesterday = localDay(Date.parse(today + "T12:00:00") - DAY);
  return { last: today, count: streak && streak.last === yesterday ? streak.count + 1 : 1 };
}

// checked is "YYYY-MM"; content older than `months` should be re-verified.
function isStale(checked, now, months = 6) {
  const [y, m] = checked.split("-").map(Number);
  const d = new Date(now);
  return (d.getFullYear() - y) * 12 + (d.getMonth() + 1 - m) > months;
}

// Search: every whitespace-separated term must appear (case-insensitive).
function matches(text, query) {
  const t = text.toLowerCase();
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  return terms.length > 0 && terms.every((w) => t.includes(w));
}

// Imported progress comes from a user file: accept only the shape the app writes.
function validProgress(p) {
  const isObj = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
  if (!isObj(p) || !isObj(p.done) || !isObj(p.cards)) return false;
  if (!Object.values(p.done).every((v) => v === true)) return false;
  if (!Object.values(p.cards).every((c) => isObj(c) && Number.isFinite(c.box) && Number.isFinite(c.due))) return false;
  if (p.ms !== undefined && (!isObj(p.ms) || !Object.values(p.ms).every((a) => Array.isArray(a) && a.every((v) => typeof v === "boolean")))) return false;
  if (p.fc !== undefined && (!isObj(p.fc) || !Object.values(p.fc).every((c) => isObj(c) && Number.isFinite(c.box) && Number.isFinite(c.due)))) return false;
  if (p.code !== undefined && (!isObj(p.code) || !Object.values(p.code).every((v) => typeof v === "string" && v.length <= 20000))) return false;
  if (p.ex !== undefined && (!isObj(p.ex) || !Object.values(p.ex).every((v) => v === true))) return false;
  if (p.placed !== undefined && (!isObj(p.placed) || !Object.values(p.placed).every((v) => ["noob", "mid", "senior", "guru"].includes(v)))) return false;
  if (p.stories !== undefined && (!isObj(p.stories) || !Object.values(p.stories).every((v) => typeof v === "string" && v.length <= 10000))) return false;
  return true;
}

function shuffle(arr, rand = Math.random) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// Deterministic option order for a quiz question: stable across re-renders, different per session seed.
function seededOrder(n, seed) {
  let h = 2166136261;
  for (const ch of String(seed)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const rand = () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
  return shuffle([...Array(n).keys()], rand);
}

// Daily plan counters reset when the local day changes.
function todayCounts(daily, today) {
  return daily && daily.day === today ? daily : { day: today, bites: 0, cards: 0 };
}

// Runs a coding exercise. Self-contained (no outer references) because the page serializes it
// into a Web Worker; tests are expressions with `fnName`, `eq`, `sleep` and `fail` in scope.
async function runExercise(code, fnName, tests) {
  const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  // A rejected promise marked as handled, so an unfinished solution can't cause an unhandled rejection.
  const fail = (v) => { const p = Promise.reject(v); p.catch(() => {}); return p; };
  if (!/^[A-Za-z_$][\w$]*$/.test(fnName)) return { error: "bad exercise name" };
  let f;
  try { f = new Function(`${code}\n;return typeof ${fnName} === "undefined" ? undefined : ${fnName};`)(); }
  catch (e) { return { error: String(e) }; }
  if (f === undefined) return { error: `define ${fnName}` };
  const results = [];
  for (const t of tests) {
    try {
      const ok = await new Function(fnName, "eq", "sleep", "fail", `return (async () => (${t.expr}))();`)(f, eq, sleep, fail);
      results.push({ name: t.name, ok: ok === true });
    } catch (e) {
      results.push({ name: t.name, ok: false, error: String((e && e.message) || e) });
    }
  }
  return { results };
}

// Placement: a level passes with at least 75% right; start at the first level that didn't pass.
function placementLevel(byLevel) {
  const order = ["noob", "mid", "senior", "guru"];
  for (const lvl of order) {
    const r = byLevel[lvl];
    if (r && r.total && r.right / r.total < 0.75) return lvl;
  }
  return "guru";
}

return { DAY, schedule, dueIds, localDay, bumpStreak, isStale, matches, validProgress, shuffle, seededOrder, todayCounts, runExercise, placementLevel };
})(); // scoped so the page scripts can reuse these names
if (typeof module !== "undefined") module.exports = Logic;
