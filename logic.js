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

return { DAY, schedule, dueIds, localDay, bumpStreak, isStale };
})(); // scoped so the page scripts can reuse these names
if (typeof module !== "undefined") module.exports = Logic;
