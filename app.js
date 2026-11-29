/* global Logic, TRACKS */
const { schedule, dueIds, localDay, bumpStreak, isStale } = Logic;
const KEY = "devcoach:v1";
const $ = (id) => document.getElementById(id);

let state = { done: {}, cards: {}, streak: null, last: null, level: "all" };
try { Object.assign(state, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch { /* corrupt or blocked storage: start fresh */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage blocked: progress lives for this tab only */ } };
const touch = () => { state.streak = bumpStreak(state.streak, localDay(Date.now())); save(); };

const LEVELS = { noob: "0-2 yrs", mid: "2-5 yrs", senior: "5-8 yrs", guru: "8+ yrs" };
const rank = (l) => Object.keys(LEVELS).indexOf(l.level);
for (const t of TRACKS) t.lessons.sort((a, b) => rank(a) - rank(b)); // stable: keeps authored order within a level
const lessons = TRACKS.flatMap((t) => t.lessons.map((l) => ({ ...l, track: t })));
const byId = Object.fromEntries(lessons.map((l) => [l.id, l]));
const questionOf = (qid) => { const [id, i] = qid.split(":"); return byId[id] && byId[id].quiz[i] ? { lesson: byId[id], q: byId[id].quiz[i] } : null; };
const due = () => dueIds(state.cards, Date.now()).filter(questionOf);

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const fmt = (s) => esc(s).replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
const month = (ym) => { const [y, m] = ym.split("-"); return `${"jan feb mar apr may jun jul aug sep oct nov dec".split(" ")[m - 1]} ${y}`; };

let ui = {}; // per-view, not persisted

/* ---------- header + tracks ---------- */
function renderChrome(currentId, trackId) {
  const doneCount = lessons.filter((l) => state.done[l.id]).length;
  const n = due().length;
  const streak = state.streak && state.streak.last >= localDay(Date.now() - Logic.DAY) ? state.streak.count : 0;
  $("stats").textContent = `${streak} day streak`;
  $("review-link").textContent = `review ${n}`;
  $("review-link").classList.toggle("primary", n > 0);
  $("overall").textContent = `${doneCount}/${lessons.length} done`;
  const cur = byId[currentId];
  $("tracks").innerHTML = TRACKS.map((t, i) => {
    const d = t.lessons.filter((l) => state.done[l.id]).length;
    const open = cur ? cur.track === t : t.id === trackId;
    return `<li><details class="track"${open ? " open" : ""}>
      <summary><span class="num">${String(i + 1).padStart(2, "0")}</span><span class="name">${esc(t.name)}</span><span class="count">${d}/${t.lessons.length}</span>
      <span class="bar"><i style="width:${(100 * d) / t.lessons.length}%"></i></span></summary>
      <ul class="lessons"><li><a href="#/t/${t.id}"${t.id === trackId ? ' aria-current="page"' : ""}>the path: noob to guru</a></li>
        ${t.lessons.map((l) => `<li><a href="#/b/${l.id}"${l.id === currentId ? ' aria-current="page"' : ""}>${esc(l.title)}</a><span class="done-tag">${l.level}${state.done[l.id] ? " · done" : ""}</span></li>`).join("")}</ul>
    </details></li>`;
  }).join("");
}

/* ---------- views ---------- */
function home() {
  const n = due().length;
  const last = byId[state.last];
  const doneCount = lessons.filter((l) => state.done[l.id]).length;
  $("lesson-meta").textContent = "";
  return `<p class="empty-title">pick one bite_</p>
    <p class="dimtext">Five-minute bites, one idea at a time. Misses come back for review in 1, 3, 7 and 21 days.</p>
    <div class="row" style="margin-top:22px">
      ${last && !state.done[last.id] ? `<a class="btn primary big" href="#/b/${last.id}">continue: ${esc(last.title)}</a>` : ""}
      <button class="btn big${last && !state.done[last.id] ? "" : " primary"}" data-act="random" type="button">random bite <kbd>r</kbd></button>
      ${n ? `<a class="btn big" href="#/review">review ${n} due</a>` : ""}
    </div>
    ${levelPicker()}
    <div class="stats">
      <div><b>${doneCount}/${lessons.length}</b><span>bites done</span></div>
      <div><b>${state.streak ? state.streak.count : 0}</b><span>day streak (last ${state.streak ? esc(state.streak.last) : "never"})</span></div>
      <div><b>${Object.keys(state.cards).length}</b><span>questions in review</span></div>
      <div><b>${TRACKS.length}</b><span>tracks</span></div>
    </div>
    <span class="label">how to use it</span>
    <ol class="chunks reading">
      <li><span class="n">00</span><span>All books, courses, docs and practice sites are in the <a class="btn" href="#/library">library</a>, filterable by level. Each bite also lists its own reading.</span></li>
      <li><span class="n">01</span><span>Open a track on the left and start with <strong>the path</strong>: what to learn at each level from noob to guru, with the best materials. Or hit <strong>random bite</strong> when you can't choose.</span></li>
      <li><span class="n">02</span><span>Press <strong>space</strong> to reveal the next idea. Number keys answer the quiz.</span></li>
      <li><span class="n">03</span><span>Do the 15-minute task. Building beats reading.</span></li>
      <li><span class="n">04</span><span>Every bite shows when it was last checked. Use <strong>copy deep-dive prompt</strong> to get today's state of the art from your AI assistant.</span></li>
    </ol>`;
}

const extLink = (kind, label, url) => `<li><a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a><span class="done-tag">${esc(kind)}</span></li>`;

function materials(l) {
  const own = new Set(l.sources.map((s) => s.url));
  const more = l.track.path[l.level].links.filter(([, , url]) => !own.has(url));
  return `<span class="label">read &amp; watch</span>
    <ul class="sources">${l.sources.map((s) => extLink("source", s.label, s.url)).join("")}</ul>
    ${more.length ? `<details class="more"><summary>${more.length} more ${l.level}-level materials for ${esc(l.track.name)}</summary>
      <ul class="sources">${more.map((x) => extLink(...x)).join("")}</ul></details>` : ""}`;
}

function library() {
  const lv = state.level === "all" ? Object.keys(LEVELS) : [state.level];
  const n = TRACKS.reduce((a, t) => a + lv.reduce((b, k) => b + t.path[k].links.length, 0), 0);
  $("lesson-meta").textContent = `${n} resources`;
  return `<h1 class="headline">library</h1>
    <p class="sub">Every curated resource, by track and level. Links open in a new tab.</p>
    ${levelPicker("level")}
    ${TRACKS.map((t) => `<span class="label lav">${esc(t.name)}</span>
      ${lv.map((k) => `<p class="dimtext lib-level">${k} · ${LEVELS[k]} · <a class="btn" href="#/t/${t.id}">the path</a></p>
        <ul class="sources">${t.path[k].links.map((x) => extLink(...x)).join("")}</ul>`).join("")}`).join("")}`;
}

function levelPicker(legend = "random bite level") {
  return `<fieldset class="picker"><legend>${legend}</legend>${["all", ...Object.keys(LEVELS)].map((o) =>
    `<label class="${o === state.level ? "on" : ""}"><input class="vh" type="radio" name="level" value="${o}"${o === state.level ? " checked" : ""}>${o}</label>`).join("")}</fieldset>`;
}

function trackPath(t) {
  const done = t.lessons.filter((l) => state.done[l.id]).length;
  $("lesson-meta").textContent = `checked ${month(t.checked)}`;
  return `<h1 class="headline">${esc(t.name)}</h1>
    <p class="sub">the path: noob to guru · ${done}/${t.lessons.length} bites done</p>
    ${Object.entries(t.path).map(([lvl, p]) => `
      <span class="label${lvl === state.level ? " lav" : ""}">${lvl} · ${LEVELS[lvl]}</span>
      <p class="reading">${fmt(p.goal)}</p>
      <ul class="sources path">
        ${t.lessons.filter((l) => l.level === lvl).map((l) => `<li><a href="#/b/${l.id}">${esc(l.title)}</a><span class="done-tag">bite${state.done[l.id] ? " · done" : ""}</span></li>`).join("")}
        ${p.links.map(([kind, label, url]) => `<li><a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a><span class="done-tag">${esc(kind)}</span></li>`).join("")}
      </ul>`).join("")}`;
}

function lesson(l) {
  if (ui.id !== l.id) ui = { id: l.id, shown: 1, answers: {}, animated: 0 };
  state.last = l.id; save();
  const total = l.chunks.length;
  const stale = isStale(l.track.checked, Date.now());
  $("lesson-meta").textContent = `${l.mins} min · checked ${month(l.track.checked)}`;
  const chunks = l.chunks.slice(0, ui.shown).map((c, i) =>
    `<li class="${i < ui.shown - 1 ? "old" : ""}" style="${i < ui.animated ? "animation:none" : ""}"><span class="n">${String(i + 1).padStart(2, "0")}</span><span>${fmt(c)}</span></li>`).join("");
  ui.animated = ui.shown;
  let html = `<h1 class="headline">${esc(l.title)}</h1>
    <p class="sub"><a class="btn" href="#/t/${l.track.id}">${esc(l.track.name)}</a> · ${l.level} (${LEVELS[l.level]})${state.done[l.id] ? " · done" : ""}</p>
    <span class="label lav">tl;dr</span><p class="tldr">${fmt(l.tldr)}</p>
    ${materials(l)}
    <span class="label">the bite</span>
    <div class="progress" aria-label="${ui.shown} of ${total} shown">${l.chunks.map((_, i) => `<i class="${i < ui.shown ? "on" : ""}"></i>`).join("")}</div>
    <ol class="chunks reading">${chunks}</ol>`;
  if (ui.shown < total) {
    return html + `<div class="row"><button class="btn primary big" id="next" data-act="next" type="button">next ${ui.shown}/${total} <kbd>space</kbd></button>
      <button class="btn big" id="all" data-act="all" type="button">show all</button></div>`;
  }
  const anim = ui.revealed ? "" : " reveal";
  ui.revealed = true;
  html += `<div class="${anim}">
    <span class="label">senior lens</span><p class="reading">${fmt(l.senior)}</p>
    <span class="label lav">check yourself</span>
    ${l.quiz.map((q, qi) => quizBlock(q, `${l.id}:${qi}`, ui.answers[qi], qi)).join("")}
    <span class="label">try it</span><p class="reading">${fmt(l.task)}</p>
    <span class="label">ai-era twist</span><p class="reading">${fmt(l.ai)}</p>
    ${stale ? `<p class="stale">Checked over 6 months ago. Things may have moved; use the deep-dive prompt to catch up.</p>` : ""}
    <div class="row" style="margin-top:30px">
      ${state.done[l.id] ? "" : `<button class="btn primary big" id="done" data-act="done" type="button">mark done <kbd>d</kbd></button>`}
      <button class="btn big" id="nextbite" data-act="nextbite" type="button">next bite</button>
      <button class="btn big" id="prompt" data-act="prompt" type="button">${ui.copied ? "copied" : "copy deep-dive prompt"}</button>
    </div>
    ${ui.promptText ? `<p class="why">Clipboard isn't available here; copy it from below.</p><textarea readonly rows="8" style="width:100%;margin-top:8px;background:#000;border:1px solid var(--line);padding:8px;font-size:13px">${esc(ui.promptText)}</textarea>` : ""}
  </div>`;
  return html;
}

function quizBlock(q, qid, picked, key) {
  const answered = picked != null;
  const opts = q.options.map((o, i) => {
    const cls = answered && i === q.answer ? "right" : answered && i === picked ? "wrong" : "";
    return `<button class="opt ${cls}" id="o-${key}-${i}" data-act="answer" data-q="${key}" data-i="${i}" type="button"${answered ? " disabled" : ""}><kbd>${i + 1}</kbd> ${fmt(o)}</button>`;
  }).join("");
  const why = answered ? `<p class="why" role="status"><b>${picked === q.answer ? "right." : "not quite; this one comes back in review tomorrow."}</b> ${fmt(q.why)}</p>` : "";
  return `<div class="q" data-qid="${qid}"><p>${fmt(q.q)}</p><div class="opts">${opts}</div>${why}</div>`;
}

function review() {
  if (!ui.review) ui = { review: true, queue: due(), idx: 0, picked: null };
  $("lesson-meta").textContent = `${Math.max(ui.queue.length - ui.idx, 0)} left`;
  if (ui.idx >= ui.queue.length) {
    const next = Object.values(state.cards).map((c) => c.due).sort((a, b) => a - b)[0];
    return `<p class="empty-title">all clear_</p>
      <p class="dimtext">${next ? `Next question comes back ${new Date(next).toLocaleString()}.` : "Nothing to review. Missed quiz questions land here."}</p>
      <div class="row" style="margin-top:22px"><button class="btn primary big" data-act="random" type="button">random bite <kbd>r</kbd></button></div>`;
  }
  const qid = ui.queue[ui.idx];
  const { lesson: l, q } = questionOf(qid);
  return `<p class="sub">${esc(l.track.name)} · <a class="btn" href="#/b/${l.id}">${esc(l.title)}</a></p>
    ${quizBlock(q, qid, ui.picked, "r")}
    ${ui.picked != null ? `<div class="row"><button class="btn primary big" id="rnext" data-act="rnext" type="button">next <kbd>space</kbd></button></div>` : ""}`;
}

/* ---------- routing ---------- */
function route() {
  const h = location.hash;
  const id = h.startsWith("#/b/") ? h.slice(4) : null;
  const track = h.startsWith("#/t/") ? TRACKS.find((t) => t.id === h.slice(4)) : null;
  if (h !== "#/review" && ui.review) ui = {};
  const focused = document.activeElement && document.activeElement.id;
  $("view").innerHTML = h === "#/review" ? review() : h === "#/library" ? library() : byId[id] ? lesson(byId[id]) : track ? trackPath(track) : home();
  renderChrome(byId[id] ? id : null, track ? track.id : null);
  const f = focused && $(focused);
  if (f && !f.disabled) f.focus();
}

function go(hash) {
  if (location.hash === hash) route(); else location.hash = hash;
}

function randomBite() {
  const atLevel = lessons.filter((l) => state.level === "all" || l.level === state.level);
  const pool = atLevel.filter((l) => !state.done[l.id] && l.id !== state.last);
  const list = pool.length ? pool : atLevel;
  window.scrollTo(0, 0);
  go(`#/b/${list[Math.floor(Math.random() * list.length)].id}`);
}

function deepDivePrompt(l) {
  return `I'm a software developer (3 to 8 years of experience). Help me go deeper on "${l.title}" (${l.track.name}). Today is ${localDay(Date.now())}.
My notes were last checked ${month(l.track.checked)}:
- ${l.tldr}
${l.chunks.map((c) => "- " + c.replace(/\*\*/g, "")).join("\n")}

1. Tell me what has changed since then, with sources and dates.
2. Correct anything in my notes that is outdated or wrong.
3. Then quiz me with 3 hard, realistic scenario questions, one at a time, and wait for each answer.`;
}

const actions = {
  random: randomBite,
  next() { ui.shown++; route(); },
  all() { ui.shown = byId[ui.id].chunks.length; route(); },
  answer(el) {
    const i = Number(el.dataset.i);
    if (ui.review) {
      if (ui.picked != null) return;
      ui.picked = i;
      const qid = ui.queue[ui.idx];
      const next = schedule(state.cards[qid], i === questionOf(qid).q.answer, Date.now());
      if (next) state.cards[qid] = next; else delete state.cards[qid];
    } else {
      const k = Number(el.dataset.q);
      if (ui.answers[k] != null) return;
      ui.answers[k] = i;
      if (i !== byId[ui.id].quiz[k].answer) state.cards[`${ui.id}:${k}`] = schedule(null, false, Date.now());
    }
    touch(); route();
  },
  rnext() { ui.idx++; ui.picked = null; route(); },
  done() {
    state.done[ui.id] = true; touch();
    const l = byId[ui.id];
    const next = l.track.lessons.find((x) => !state.done[x.id]);
    window.scrollTo(0, 0);
    go(next ? `#/b/${next.id}` : "#/");
  },
  nextbite: randomBite,
  async prompt() {
    const text = deepDivePrompt(byId[ui.id]);
    try { await navigator.clipboard.writeText(text); ui.copied = true; } catch { ui.promptText = text; }
    route();
  },
};

document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-act]");
  if (el && actions[el.dataset.act]) actions[el.dataset.act](el);
});

document.addEventListener("change", (e) => {
  if (e.target.name !== "level") return;
  state.level = e.target.value; save(); route();
});

document.addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  const onButton = e.target.tagName === "BUTTON" || e.target.tagName === "A" || e.target.tagName === "SUMMARY";
  if (e.key === "r") return randomBite();
  if (e.key === " " && !onButton) {
    const btn = $("next") || $("rnext");
    if (btn) { e.preventDefault(); btn.click(); }
    return;
  }
  if (e.key === "d" && $("done")) return $("done").click();
  if (/^[1-4]$/.test(e.key)) {
    const open = document.querySelector(".opt:not(:disabled)");
    if (!open) return;
    const btn = document.getElementById(`o-${open.dataset.q}-${Number(e.key) - 1}`);
    if (btn) btn.click();
  }
});

/* ---------- focus timer ---------- */
let timer = null;
$("focus").addEventListener("click", () => {
  const btn = $("focus");
  if (timer) { clearInterval(timer); timer = null; btn.textContent = "focus 15m"; btn.classList.remove("on"); document.querySelector(".focusbar")?.remove(); document.title = "DevCoach"; return; }
  const end = Date.now() + 15 * 60e3;
  const bar = document.body.appendChild(Object.assign(document.createElement("div"), { className: "focusbar" }));
  btn.classList.add("on");
  const tick = () => {
    const left = Math.max(0, end - Date.now());
    const t = `${Math.floor(left / 60e3)}:${String(Math.floor(left / 1e3) % 60).padStart(2, "0")}`;
    btn.textContent = left ? `focus ${t} stop` : "break time. done";
    bar.style.width = `${(100 * left) / (15 * 60e3)}%`;
    document.title = left ? `${t} DevCoach` : "break time";
    if (!left) { clearInterval(timer); timer = -1; } // still truthy, so the next click resets
  };
  tick();
  timer = setInterval(tick, 1000);
});
$("random").addEventListener("click", randomBite);

window.addEventListener("hashchange", route);
route();
