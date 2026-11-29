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
  if (p.stories !== undefined && (!isObj(p.stories) || !Object.values(p.stories).every((v) => typeof v === "string" && v.length <= 10000))) return false;
  return true;
}

function shuffle(arr, rand = Math.random) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

return { DAY, schedule, dueIds, localDay, bumpStreak, isStale, matches, validProgress, shuffle };
})(); // scoped so the page scripts can reuse these names
if (typeof module !== "undefined") module.exports = Logic;
