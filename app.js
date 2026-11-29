/* global Logic, TRACKS, PROJECTS */
const { schedule, dueIds, localDay, bumpStreak, isStale, matches, validProgress, shuffle } = Logic;
const KEY = "devcoach:v1";
const $ = (id) => document.getElementById(id);

const DEFAULTS = { done: {}, cards: {}, ms: {}, streak: null, last: null, level: "all" };
let state = { ...DEFAULTS };
try { Object.assign(state, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch { /* corrupt or blocked storage: start fresh */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage blocked: progress lives for this tab only */ } };
const touch = () => { state.streak = bumpStreak(state.streak, localDay(Date.now())); save(); };

const LEVELS = { noob: "0-2 yrs", mid: "2-5 yrs", senior: "5-8 yrs", guru: "8+ yrs" };
const rank = (l) => Object.keys(LEVELS).indexOf(l.level);
for (const t of TRACKS) t.lessons.sort((a, b) => rank(a) - rank(b)); // stable: keeps authored order within a level
const lessons = TRACKS.flatMap((t) => t.lessons.map((l) => ({ ...l, track: t })));
const byId = Object.fromEntries(lessons.map((l) => [l.id, l]));
const projects = TRACKS.flatMap((t) => PROJECTS[t.id].map((p) => ({ ...p, track: t })));
const projectById = Object.fromEntries(projects.map((p) => [p.id, p]));
const questionOf = (qid) => { const [id, i] = qid.split(":"); return byId[id] && byId[id].quiz[i] ? { lesson: byId[id], q: byId[id].quiz[i] } : null; };
const due = () => dueIds(state.cards, Date.now()).filter(questionOf);
const msDone = (p) => (state.ms[p.id] || []).filter(Boolean).length;

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const fmt = (s) => esc(s).replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
const month = (ym) => { const [y, m] = ym.split("-"); return `${"jan feb mar apr may jun jul aug sep oct nov dec".split(" ")[m - 1]} ${y}`; };
const extLink = (kind, label, url) => `<li><a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a><span class="done-tag">${esc(kind)}</span></li>`;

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
  const cur = byId[currentId] || projectById[currentId];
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
  const projDone = projects.filter((p) => msDone(p) === p.milestones.length).length;
  $("lesson-meta").textContent = "";
  return `<p class="empty-title">pick one bite_</p>
    <p class="dimtext">Five-minute bites, one idea at a time. Misses come back for review in 1, 3, 7 and 21 days.</p>
    <div class="row" style="margin-top:22px">
      ${last && !state.done[last.id] ? `<a class="btn primary big" href="#/b/${last.id}">continue: ${esc(last.title)}</a>` : ""}
      <button class="btn big${last && !state.done[last.id] ? "" : " primary"}" data-act="random" type="button">random bite <kbd>r</kbd></button>
      ${n ? `<a class="btn big" href="#/review">review ${n} due</a>` : ""}
      <a class="btn big" href="#/interview">interview drill</a>
    </div>
    ${levelPicker()}
    <div class="stats">
      <div><b>${doneCount}/${lessons.length}</b><span>bites done</span></div>
      <div><b>${projDone}/${projects.length}</b><span>projects finished</span></div>
      <div><b>${state.streak ? state.streak.count : 0}</b><span>day streak (last ${state.streak ? esc(state.streak.last) : "never"})</span></div>
      <div><b>${Object.keys(state.cards).length}</b><span>questions in review</span></div>
    </div>
    <span class="label">how to use it</span>
    <ol class="chunks reading">
      <li><span class="n">01</span><span>Open a track on the left and start with <strong>the path</strong>: what to learn at each level from noob to guru. Or hit <strong>random bite</strong> when you can't choose.</span></li>
      <li><span class="n">02</span><span>Press <strong>space</strong> to reveal the next idea. Number keys answer the quiz. <strong>/</strong> searches everything.</span></li>
      <li><span class="n">03</span><span>Build to learn: each level of each track has a <a class="btn" href="#/projects">capstone project</a> with milestones to tick off.</span></li>
      <li><span class="n">04</span><span>Books, courses, docs and practice sites are in the <a class="btn" href="#/library">library</a>. Use <strong>copy deep-dive prompt</strong> on any bite to catch up on what changed.</span></li>
    </ol>
    <span class="label">your progress</span>
    <p class="dimtext" style="font-size:13px">Progress lives in this browser. Export it to move between devices.</p>
    <div class="row" style="margin-top:12px">
      <button class="btn" data-act="export" type="button">export progress</button>
      <label class="btn filebtn">import progress<input class="vh" id="import" type="file" accept="application/json,.json"></label>
    </div>
    ${ui.importMsg ? `<p class="${ui.importErr ? "err" : "why"}" role="status">${esc(ui.importMsg)}</p>` : ""}`;
}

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

const projectLine = (p) => `<li><a href="#/p/${p.id}">${esc(p.title)}</a><span class="done-tag">project · ${msDone(p)}/${p.milestones.length}</span></li>`;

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
        ${PROJECTS[t.id].filter((x) => x.level === lvl).map((x) => projectLine(projectById[x.id])).join("")}
        ${p.links.map((x) => extLink(...x)).join("")}
      </ul>`).join("")}`;
}

function projectList() {
  const lv = state.level === "all" ? Object.keys(LEVELS) : [state.level];
  const shown = projects.filter((p) => lv.includes(p.level));
  $("lesson-meta").textContent = `${shown.length} projects`;
  return `<h1 class="headline">capstone projects</h1>
    <p class="sub">Multi-session builds, one per track and level. Bites teach the ideas; projects make them stick.</p>
    ${levelPicker("level")}
    ${TRACKS.map((t) => {
      const ps = shown.filter((p) => p.track === t);
      return ps.length ? `<span class="label lav">${esc(t.name)}</span>
        <ul class="sources">${ps.map((p) => `<li><a href="#/p/${p.id}">${esc(p.title)}</a><span class="done-tag">${p.level} · ${msDone(p)}/${p.milestones.length}</span></li>`).join("")}</ul>` : "";
    }).join("")}`;
}

function project(p) {
  const ticks = state.ms[p.id] || [];
  const n = msDone(p);
  $("lesson-meta").textContent = `${n}/${p.milestones.length} milestones`;
  return `<h1 class="headline">${esc(p.title)}</h1>
    <p class="sub"><a class="btn" href="#/t/${p.track.id}">${esc(p.track.name)}</a> · ${p.level} (${LEVELS[p.level]}) · capstone${n === p.milestones.length ? " · finished" : ""}</p>
    <span class="label lav">the brief</span><p class="tldr">${fmt(p.brief)}</p>
    <span class="label">milestones</span>
    <div class="progress" aria-hidden="true">${p.milestones.map((_, i) => `<i class="${ticks[i] ? "on" : ""}"></i>`).join("")}</div>
    <ul class="checks reading">${p.milestones.map((m, i) => `<li><label><input type="checkbox" name="ms" data-p="${p.id}" data-i="${i}"${ticks[i] ? " checked" : ""}><span>${fmt(m)}</span></label></li>`).join("")}</ul>
    <span class="label">self-review before you call it done</span>
    <ol class="chunks reading">${p.review.map((r, i) => `<li><span class="n">${String(i + 1).padStart(2, "0")}</span><span>${fmt(r)}</span></li>`).join("")}</ol>
    <span class="label">materials for this level</span>
    <ul class="sources">${p.track.path[p.level].links.map((x) => extLink(...x)).join("")}</ul>
    <div class="row" style="margin-top:30px"><a class="btn big" href="#/projects">all projects</a><a class="btn big" href="#/t/${p.track.id}">the path</a></div>`;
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
  const capstone = PROJECTS[l.track.id].find((p) => p.level === l.level);
  html += `<div class="${anim}">
    <span class="label">senior lens</span><p class="reading">${fmt(l.senior)}</p>
    <span class="label lav">check yourself</span>
    ${l.quiz.map((q, qi) => quizBlock(q, ui.answers[qi], qi)).join("")}
    <span class="label">try it</span><p class="reading">${fmt(l.task)}</p>
    ${capstone ? `<p class="dimtext" style="font-size:13px;margin-top:8px">Bigger build at this level: <a class="btn" href="#/p/${capstone.id}">${esc(capstone.title)}</a></p>` : ""}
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

// picked: undefined = unanswered, -1 = ran out of time, otherwise the chosen option.
function quizBlock(q, picked, key) {
  const answered = picked != null;
  const opts = q.options.map((o, i) => {
    const cls = answered && i === q.answer ? "right" : answered && i === picked ? "wrong" : "";
    return `<button class="opt ${cls}" id="o-${key}-${i}" data-act="answer" data-q="${key}" data-i="${i}" type="button"${answered ? " disabled" : ""}><kbd>${i + 1}</kbd> ${fmt(o)}</button>`;
  }).join("");
  const verdict = picked === q.answer ? "right." : picked === -1 ? "time's up; this one comes back in review tomorrow." : "not quite; this one comes back in review tomorrow.";
  const why = answered ? `<p class="why" role="status"><b>${verdict}</b> ${fmt(q.why)}</p>` : "";
  return `<div class="q"><p>${fmt(q.q)}</p><div class="opts">${opts}</div>${why}</div>`;
}

function review() {
  if (ui.mode !== "review") ui = { mode: "review", queue: due(), idx: 0, picked: null };
  $("lesson-meta").textContent = `${Math.max(ui.queue.length - ui.idx, 0)} left`;
  if (ui.idx >= ui.queue.length) {
    const next = Object.values(state.cards).map((c) => c.due).sort((a, b) => a - b)[0];
    return `<p class="empty-title">all clear_</p>
      <p class="dimtext">${next ? `Next question comes back ${new Date(next).toLocaleString()}.` : "Nothing to review. Missed quiz questions land here."}</p>
      <div class="row" style="margin-top:22px"><button class="btn primary big" data-act="random" type="button">random bite <kbd>r</kbd></button></div>`;
  }
  const { lesson: l, q } = questionOf(ui.queue[ui.idx]);
  return `<p class="sub">${esc(l.track.name)} · <a class="btn" href="#/b/${l.id}">${esc(l.title)}</a></p>
    ${quizBlock(q, ui.picked, "r")}
    ${ui.picked != null ? `<div class="row"><button class="btn primary big" id="rnext" data-act="rnext" type="button">next <kbd>space</kbd></button></div>` : ""}`;
}

/* ---------- interview drill ---------- */
const IV_COUNT = 10, IV_SECONDS = 45;
let ivTimer = null;
const stopIvTimer = () => { clearInterval(ivTimer); ivTimer = null; };

function interview() {
  if (ui.mode !== "interview") ui = { mode: "interview", started: false };
  if (!ui.started) {
    $("lesson-meta").textContent = "";
    return `<h1 class="headline">interview drill</h1>
      <p class="sub">${IV_COUNT} random questions, ${IV_SECONDS} seconds each. Misses go into your review queue.</p>
      ${levelPicker("level")}
      <div class="row" style="margin-top:22px"><button class="btn primary big" id="ivstart" data-act="ivstart" type="button">start <kbd>space</kbd></button></div>`;
  }
  $("lesson-meta").textContent = `${Math.min(ui.idx + 1, ui.qs.length)}/${ui.qs.length} · ${ui.score} right`;
  if (ui.idx >= ui.qs.length) {
    const missed = ui.missed.map(questionOf);
    return `<p class="empty-title">${ui.score}/${ui.qs.length}_</p>
      <p class="dimtext">${ui.score === ui.qs.length ? "Clean sweep." : "The ones you missed are in your review queue for tomorrow."}</p>
      ${missed.length ? `<span class="label">brush up on</span><ul class="sources">${missed.map(({ lesson: l }) => `<li><a href="#/b/${l.id}">${esc(l.title)}</a><span class="done-tag">${l.level}</span></li>`).join("")}</ul>` : ""}
      <div class="row" style="margin-top:22px"><button class="btn primary big" id="ivstart" data-act="ivstart" type="button">again <kbd>space</kbd></button></div>`;
  }
  const { lesson: l, q } = questionOf(ui.qs[ui.idx]);
  return `<p class="sub">${esc(l.track.name)} · ${l.level}</p>
    <div class="ivbar" aria-hidden="true"><i id="ivbar" style="width:${ui.picked == null ? 100 : 0}%"></i></div>
    <p class="dimtext" id="ivtime" style="font-size:12px;margin-bottom:12px">${ui.picked == null ? `${IV_SECONDS}s` : ""}</p>
    ${quizBlock(q, ui.picked, "iv")}
    ${ui.picked != null ? `<div class="row"><button class="btn primary big" id="ivnext" data-act="ivnext" type="button">next <kbd>space</kbd></button></div>` : ""}`;
}

function startQuestionTimer() {
  stopIvTimer();
  const end = Date.now() + IV_SECONDS * 1000;
  ivTimer = setInterval(() => {
    const left = Math.max(0, end - Date.now());
    const bar = $("ivbar"), time = $("ivtime");
    if (!bar) return stopIvTimer(); // navigated away
    bar.style.width = `${(100 * left) / (IV_SECONDS * 1000)}%`;
    time.textContent = `${Math.ceil(left / 1000)}s`;
    if (!left) { stopIvTimer(); answerInterview(-1); }
  }, 250);
}

function answerInterview(i) {
  if (ui.picked != null) return;
  stopIvTimer();
  ui.picked = i;
  const qid = ui.qs[ui.idx];
  if (i === questionOf(qid).q.answer) ui.score++;
  else { ui.missed.push(qid); state.cards[qid] = schedule(null, false, Date.now()); }
  touch(); route();
}

/* ---------- search ---------- */
function searchView() {
  $("lesson-meta").textContent = "";
  return `<h1 class="headline">search</h1>
    <input id="q" class="search" type="search" placeholder="outbox, rag, passkeys, kubernetes probes…" autocomplete="off" aria-label="search bites, projects and resources" value="${esc(ui.q || "")}">
    <div id="results" aria-live="polite">${searchResults(ui.q || "")}</div>`;
}

function searchResults(q) {
  if (!q.trim()) return `<p class="dimtext" style="margin-top:14px">Searches every bite, project and library resource.</p>`;
  const bites = lessons.filter((l) => matches([l.title, l.tldr, l.senior, l.task, l.ai, ...l.chunks, l.track.name].join(" "), q));
  const projs = projects.filter((p) => matches([p.title, p.brief, ...p.milestones, p.track.name].join(" "), q));
  const links = TRACKS.flatMap((t) => Object.entries(t.path).flatMap(([lvl, p]) => p.links.map((x) => ({ x, lvl, t }))))
    .filter(({ x, t }) => matches(`${x[1]} ${x[0]} ${t.name}`, q));
  const seen = new Set();
  const uniqLinks = links.filter(({ x }) => !seen.has(x[2]) && seen.add(x[2]));
  if (!bites.length && !projs.length && !uniqLinks.length) return `<p class="dimtext" style="margin-top:14px">Nothing found for “${esc(q)}”.</p>`;
  return `${bites.length ? `<span class="label">bites ${bites.length}</span><ul class="sources">${bites.slice(0, 40).map((l) => `<li><a href="#/b/${l.id}">${esc(l.title)}</a><span class="done-tag">${l.level} · ${esc(l.track.name)}</span></li>`).join("")}</ul>` : ""}
    ${projs.length ? `<span class="label">projects ${projs.length}</span><ul class="sources">${projs.map(projectLine).join("")}</ul>` : ""}
    ${uniqLinks.length ? `<span class="label">resources ${uniqLinks.length}</span><ul class="sources">${uniqLinks.slice(0, 40).map(({ x, lvl }) => extLink(`${x[0]} · ${lvl}`, x[1], x[2])).join("")}</ul>` : ""}`;
}

/* ---------- routing ---------- */
function route() {
  const h = location.hash;
  const id = h.startsWith("#/b/") ? h.slice(4) : null;
  const pid = h.startsWith("#/p/") ? h.slice(4) : null;
  const track = h.startsWith("#/t/") ? TRACKS.find((t) => t.id === h.slice(4)) : null;
  if (h !== "#/review" && ui.mode === "review") ui = {};
  if (h !== "#/interview" && ui.mode === "interview") { stopIvTimer(); ui = {}; }
  const focused = document.activeElement && document.activeElement.id;
  $("view").innerHTML =
    h === "#/review" ? review()
    : h === "#/library" ? library()
    : h === "#/projects" ? projectList()
    : h === "#/interview" ? interview()
    : h === "#/search" ? searchView()
    : byId[id] ? lesson(byId[id])
    : projectById[pid] ? project(projectById[pid])
    : track ? trackPath(track)
    : home();
  renderChrome(byId[id] ? id : projectById[pid] ? pid : null, track ? track.id : null);
  const f = focused && $(focused);
  if (f && !f.disabled) f.focus();
  if (h === "#/search") $("q").focus();
}

function go(hash) {
  window.scrollTo(0, 0);
  if (location.hash === hash) route(); else location.hash = hash;
}

function randomBite() {
  const atLevel = lessons.filter((l) => state.level === "all" || l.level === state.level);
  const pool = atLevel.filter((l) => !state.done[l.id] && l.id !== state.last);
  const list = pool.length ? pool : atLevel;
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
    if (ui.mode === "interview") return answerInterview(i);
    if (ui.mode === "review") {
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
  ivstart() {
    const pool = lessons.filter((l) => state.level === "all" || l.level === state.level)
      .flatMap((l) => l.quiz.map((_, i) => `${l.id}:${i}`));
    ui = { mode: "interview", started: true, qs: shuffle(pool).slice(0, IV_COUNT), idx: 0, score: 0, missed: [], picked: null };
    route(); startQuestionTimer();
  },
  ivnext() {
    ui.idx++; ui.picked = null; route();
    if (ui.idx < ui.qs.length) startQuestionTimer();
  },
  done() {
    state.done[ui.id] = true; touch();
    const next = byId[ui.id].track.lessons.find((x) => !state.done[x.id]);
    go(next ? `#/b/${next.id}` : "#/");
  },
  nextbite: randomBite,
  async prompt() {
    const text = deepDivePrompt(byId[ui.id]);
    try { await navigator.clipboard.writeText(text); ui.copied = true; } catch { ui.promptText = text; }
    route();
  },
  export() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: `devcoach-progress-${localDay(Date.now())}.json` });
    a.click();
    URL.revokeObjectURL(a.href);
  },
};

async function importProgress(file) {
  let data;
  try { data = JSON.parse(await file.text()); } catch { data = null; }
  if (!validProgress(data)) { ui.importMsg = "That file isn't a DevCoach progress export."; ui.importErr = true; return route(); }
  if (!confirm("Replace the progress in this browser with the imported file?")) return;
  // Only known keys are taken, so a crafted file can't add anything else to state.
  state = { ...DEFAULTS, done: data.done, cards: data.cards, ms: data.ms || {},
    streak: data.streak && typeof data.streak.last === "string" && Number.isFinite(data.streak.count) ? data.streak : null,
    last: typeof data.last === "string" ? data.last : null,
    level: ["all", ...Object.keys(LEVELS)].includes(data.level) ? data.level : "all" };
  save();
  ui = { importMsg: `Imported ${Object.keys(state.done).length} finished bites and ${Object.keys(state.cards).length} review questions.` };
  route();
}

document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-act]");
  if (el && actions[el.dataset.act]) actions[el.dataset.act](el);
});

document.addEventListener("change", (e) => {
  const t = e.target;
  if (t.name === "level") { state.level = t.value; save(); route(); }
  if (t.name === "ms") {
    const p = projectById[t.dataset.p];
    const ticks = (state.ms[p.id] || p.milestones.map(() => false)).slice(0, p.milestones.length);
    ticks[Number(t.dataset.i)] = t.checked;
    state.ms[p.id] = ticks; touch(); route();
  }
  if (t.id === "import" && t.files[0]) importProgress(t.files[0]);
});

document.addEventListener("input", (e) => {
  if (e.target.id !== "q") return;
  ui.q = e.target.value;
  $("results").innerHTML = searchResults(ui.q);
});

document.addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  const onButton = e.target.tagName === "BUTTON" || e.target.tagName === "A" || e.target.tagName === "SUMMARY";
  if (e.key === "r") return randomBite();
  if (e.key === "/") { e.preventDefault(); return go("#/search"); }
  if (e.key === " " && !onButton) {
    const btn = $("next") || $("rnext") || $("ivnext") || $("ivstart");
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

// Offline support. Only over http(s); file:// can't register service workers.
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js");
