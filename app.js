/* global Logic, TRACKS, PROJECTS, FLASHCARDS, STORY_PROMPTS, MOCKS, EXERCISES, exById, exerciseList, exercise, runCurrentExercise, placement, answerPlacement, interview, flashcards, stories, copyText, answerInterview, startQuestionTimer, stopIvTimer, FC_CATS */
const { schedule, dueIds, localDay, bumpStreak, isStale, matches, validProgress, shuffle, seededOrder, todayCounts } = Logic;
const KEY = "devcoach:v1";
const $ = (id) => document.getElementById(id);

const IV_COUNTS = ["5", "10", "15", "20", "30", "all"], IV_TIMES = ["30", "45", "60", "90", "off"];
const DEFAULTS = { done: {}, cards: {}, ms: {}, fc: {}, stories: {}, code: {}, ex: {}, placed: {}, daily: null, streak: null, last: null, level: "all", ivCount: "10", ivTime: "45", fcCat: "all" };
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
  const d = todayCounts(state.daily, localDay(Date.now()));
  const biteLink = last && !state.done[last.id] ? `#/b/${last.id}` : null;
  // One next action at a time: the first unfinished step gets the primary button.
  const steps = [
    { done: n === 0, text: n ? `clear ${n} due review${n > 1 ? "s" : ""}` : "no reviews due", href: "#/review", cta: "review" },
    { done: d.cards >= 5, text: `5 flashcards · ${Math.min(d.cards, 5)}/5`, href: "#/flashcards", cta: "flashcards" },
    { done: d.bites >= 1, text: `one bite · ${Math.min(d.bites, 1)}/1`, href: biteLink, cta: biteLink ? `continue: ${esc(last.title)}` : "random bite" },
  ];
  const next = steps.find((x) => !x.done);
  return `<p class="empty-title">${next ? "today_" : "done for today_"}</p>
    <p class="dimtext">${next ? "Three small steps. Do the first one; that's enough to keep the streak." : "Everything on today's list is done. Anything more is a bonus."}</p>
    <ul class="checks reading today">${steps.map((x) => `<li><span class="tick${x.done ? " on" : ""}" aria-hidden="true"></span><span${x.done ? ' class="dimtext"' : ""}>${x.text}</span><span class="done-tag">${x.done ? "done" : "to do"}</span></li>`).join("")}</ul>
    <div class="row" style="margin-top:18px">
      ${next ? (next.href ? `<a class="btn primary big" href="${next.href}">${next.cta}</a>` : `<button class="btn primary big" data-act="random" type="button">random bite <kbd>r</kbd></button>`) : `<button class="btn primary big" data-act="random" type="button">bonus bite <kbd>r</kbd></button>`}
      <a class="btn big" href="#/interview">interview prep</a>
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
    ${ui.importMsg ? `<p class="${ui.importErr ? "err" : "why"}" role="status">${esc(ui.importMsg)}</p>` : ""}
    ${syncSection()}`;
}

function materials(l) {
  const own = new Set(l.sources.map((s) => s.url));
  const more = l.track.path[l.level].links.filter(([, , url]) => !own.has(url));
  return `<span class="label">read &amp; watch</span>
    <ul class="sources">${l.sources.map((s) => extLink(/youtube\.com/.test(s.url) ? "video" : /^https:\/\/github\.com\//.test(s.url) ? "repo" : "source", s.label, s.url)).join("")}</ul>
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

// A small set of choices as underlined words over real radio inputs (see DESIGN.md "screen picker").
function picker(name, legend, options, current, suffix = "") {
  return `<fieldset class="picker"><legend>${legend}</legend>${options.map((o) =>
    `<label class="${o === current ? "on" : ""}"><input class="vh" type="radio" name="${name}" value="${esc(o)}"${o === current ? " checked" : ""}>${esc(o)}${o === "all" || o === "off" ? "" : suffix}</label>`).join("")}</fieldset>`;
}
const levelPicker = (legend = "random bite level") => picker("level", legend, ["all", ...Object.keys(LEVELS)], state.level);

const projectLine = (p) => `<li><a href="#/p/${p.id}">${esc(p.title)}</a><span class="done-tag">project · ${msDone(p)}/${p.milestones.length}</span></li>`;

function trackPath(t) {
  const done = t.lessons.filter((l) => state.done[l.id]).length;
  $("lesson-meta").textContent = `checked ${month(t.checked)}`;
  return `<h1 class="headline">${esc(t.name)}</h1>
    <p class="sub">the path: noob to guru · ${done}/${t.lessons.length} bites done ·
      ${state.placed[t.id] ? `placement says start at <strong>${state.placed[t.id]}</strong> · <a class="btn" href="#/place/${t.id}">retake</a>` : `<a class="btn" href="#/place/${t.id}">placement quiz: find your level</a>`}</p>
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
  if (ui.id !== l.id) ui = { id: l.id, shown: 1, answers: {}, animated: 0, seed: Math.random() };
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
    <div class="progress" role="progressbar" aria-label="ideas shown" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${ui.shown}">${l.chunks.map((_, i) => `<i class="${i < ui.shown ? "on" : ""}"></i>`).join("")}</div>
    <ol class="chunks reading">${chunks}</ol>`;
  if (ui.shown < total) {
    return html + `<div class="row"><button class="btn primary big" id="next" data-act="next" type="button">next ${ui.shown}/${total} <kbd>space</kbd></button>
      <button class="btn big" id="all" data-act="all" type="button">show all</button></div>`;
  }
  const anim = ui.revealed ? "" : " reveal";
  ui.revealed = true;
  const capstone = PROJECTS[l.track.id].find((p) => p.level === l.level);
  html += `<div class="${anim}">
    ${l.diagram ? `<span class="label">diagram</span><pre class="diagram">${esc(l.diagram)}</pre>` : ""}
    <span class="label">senior lens</span><p class="reading">${fmt(l.senior)}</p>
    ${l.think ? `<span class="label lav">what would you do?</span><ol class="chunks reading">${l.think.map((t, i) => `<li><span class="n">${String(i + 1).padStart(2, "0")}</span><span>${fmt(t)}</span></li>`).join("")}</ol>` : ""}
    <span class="label lav">check yourself</span>
    ${l.quiz.map((q, qi) => quizBlock(q, ui.answers[qi], qi, ui.seed)).join("")}
    <span class="label">try it</span><p class="reading">${fmt(l.task)}</p>
    ${capstone ? `<p class="dimtext" style="font-size:13px;margin-top:8px">Bigger build at this level: <a class="btn" href="#/p/${capstone.id}">${esc(capstone.title)}</a></p>` : ""}
    <span class="label">ai-era twist</span><p class="reading">${fmt(l.ai)}</p>
    ${stale ? `<p class="stale">Checked over 6 months ago. Things may have moved; use the deep-dive prompt to catch up.</p>` : ""}
    <div class="row" style="margin-top:30px">
      ${state.done[l.id] ? "" : `<button class="btn primary big" id="done" data-act="done" type="button">mark done <kbd>d</kbd></button>`}
      <button class="btn big" id="nextbite" data-act="nextbite" type="button">next bite</button>
      <button class="btn big" id="prompt" data-act="prompt" type="button">${ui.copied ? "copied" : "copy deep-dive prompt"}</button>
    </div>
    ${ui.promptText ? `<p class="why">Clipboard isn't available here; copy it from below.</p><textarea readonly rows="8" class="plain">${esc(ui.promptText)}</textarea>` : ""}
  </div>`;
  return html;
}

// picked: undefined = unanswered, -1 = ran out of time, otherwise the chosen option.
// Options are shown in a seeded shuffle so the right answer isn't always in the same place.
// data-i keeps the original index; ids and number keys use the displayed position.
function quizBlock(q, picked, key, seed) {
  const answered = picked != null;
  const opts = seededOrder(q.options.length, `${seed}:${q.q}`).map((i, pos) => {
    const cls = answered && i === q.answer ? "right" : answered && i === picked ? "wrong" : "";
    return `<button class="opt ${cls}" id="o-${key}-${pos}" data-act="answer" data-q="${key}" data-i="${i}" type="button"${answered ? " disabled" : ""}><kbd>${pos + 1}</kbd> ${fmt(q.options[i])}</button>`;
  }).join("");
  const verdict = picked === q.answer ? "right." : picked === -1 ? "time's up; this one comes back in review tomorrow." : "not quite; this one comes back in review tomorrow.";
  const why = answered ? `<p class="why" role="status"><b>${verdict}</b> ${fmt(q.why)}</p>` : "";
  return `<div class="q"><p>${fmt(q.q)}</p><div class="opts">${opts}</div>${why}</div>`;
}

function review() {
  if (ui.mode !== "review") ui = { mode: "review", queue: due(), idx: 0, picked: null, seed: Math.random() };
  $("lesson-meta").textContent = `${Math.max(ui.queue.length - ui.idx, 0)} left`;
  if (ui.idx >= ui.queue.length) {
    const next = Object.values(state.cards).map((c) => c.due).sort((a, b) => a - b)[0];
    return `<p class="empty-title">all clear_</p>
      <p class="dimtext">${next ? `Next question comes back ${new Date(next).toLocaleString()}.` : "Nothing to review. Missed quiz questions land here."}</p>
      <div class="row" style="margin-top:22px"><button class="btn primary big" data-act="random" type="button">random bite <kbd>r</kbd></button></div>`;
  }
  const { lesson: l, q } = questionOf(ui.queue[ui.idx]);
  return `<p class="sub">${esc(l.track.name)} · <a class="btn" href="#/b/${l.id}">${esc(l.title)}</a></p>
    ${quizBlock(q, ui.picked, "r", ui.seed)}
    ${ui.picked != null ? `<div class="row"><button class="btn primary big" id="rnext" data-act="rnext" type="button">next <kbd>space</kbd></button></div>` : ""}`;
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
  const exId = h.startsWith("#/code/") ? h.slice(7) : null;
  const placeTrack = h.startsWith("#/place/") ? TRACKS.find((t) => t.id === h.slice(8)) : null;
  if (!exId && ui.ex) ui = {};
  if (!placeTrack && ui.place) ui = {};
  if (h !== "#/review" && ui.mode === "review") ui = {};
  if (h !== "#/interview" && ui.mode === "interview") { stopIvTimer(); ui = {}; }
  if (h !== "#/flashcards" && ui.mode === "flashcards") ui = {};
  const focused = document.activeElement && document.activeElement.id;
  $("view").innerHTML =
    h === "#/review" ? review()
    : h === "#/library" ? library()
    : h === "#/projects" ? projectList()
    : h === "#/interview" ? interview()
    : h === "#/flashcards" ? flashcards()
    : h === "#/stories" ? stories()
    : h === "#/code" ? exerciseList()
    : exById[exId] ? exercise(exById[exId])
    : placeTrack ? placement(placeTrack)
    : h === "#/search" ? searchView()
    : byId[id] ? lesson(byId[id])
    : projectById[pid] ? project(projectById[pid])
    : track ? trackPath(track)
    : home();
  renderChrome(byId[id] ? id : projectById[pid] ? pid : null, track ? track.id : placeTrack ? placeTrack.id : null);
  const f = focused && $(focused);
  if (f && !f.disabled) f.focus({ preventScroll: true });
  // A new page scrolls to its content (on phones the track list sits below it); re-renders of the same page don't.
  if (h !== lastHash) {
    if (lastHash !== null) showContent();
    lastHash = h;
  }
  if (h === "#/search") $("q").focus({ preventScroll: true });
}

let lastHash = null;
const narrow = () => matchMedia("(max-width: 900px)").matches;
const motion = () => (matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");

function showContent() {
  if (narrow()) $("view").closest(".window").scrollIntoView({ block: "start" });
  else window.scrollTo(0, 0);
}

// Keeps the thing you just revealed, and the button for the next step, on screen.
function reveal(...els) {
  for (const el of els) if (el) el.scrollIntoView({ block: "nearest", behavior: motion() });
}

function go(hash) {
  if (location.hash === hash) { route(); showContent(); } else location.hash = hash;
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
  next() {
    ui.shown++; route();
    reveal(document.querySelector(".chunks li:last-child"), $("next") ? $("next").parentElement : null);
  },
  all() { ui.shown = byId[ui.id].chunks.length; route(); },
  answer(el) {
    const i = Number(el.dataset.i);
    if (ui.mode === "interview") return answerInterview(i);
    if (ui.place) return answerPlacement(i);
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
    revealAnswer(el.dataset.q);
  },
  rnext() { ui.idx++; ui.picked = null; route(); },
  ivstart() {
    const pool = lessons.filter((l) => state.level === "all" || l.level === state.level)
      .flatMap((l) => l.quiz.map((_, i) => `${l.id}:${i}`));
    ui = { mode: "interview", started: true, qs: shuffle(pool).slice(0, state.ivCount === "all" ? pool.length : Number(state.ivCount)), idx: 0, score: 0, missed: [], picked: null, seed: Math.random() };
    route(); startQuestionTimer();
  },
  ivnext() {
    ui.idx++; ui.picked = null; route();
    if (ui.idx < ui.qs.length) startQuestionTimer();
  },
  run: () => runCurrentExercise(),
  exreset() {
    if (!confirm("Replace your code with the starter?")) return;
    delete state.code[ui.ex]; save(); ui.result = null; route();
  },
  plnext() { ui.idx++; ui.picked = null; route(); },
  synctoken() {
    const token = $("gh-token").value.trim();
    if (!/^[A-Za-z0-9_]{20,255}$/.test(token)) { ui.syncMsg = "That doesn't look like a GitHub token."; ui.syncErr = true; return route(); }
    saveSync({ ...loadSync(), token }); ui.syncMsg = "Token saved in this browser."; ui.syncErr = false; route();
  },
  syncforget() { localStorage.removeItem(SYNC_KEY); ui.syncMsg = "Token forgotten. The gist itself still exists on GitHub."; ui.syncErr = false; route(); },
  syncpush: () => syncPush(),
  syncpull: () => syncPull(),
  ivhub() { ui = { mode: "interview", started: false }; route(); },
  mock(el) { const m = MOCKS.find((x) => x.id === el.dataset.id); copyText(m.prompt, m.id); },
  storyprompt() {
    const written = STORY_PROMPTS.filter((p) => (state.stories[p.id] || "").trim());
    copyText(`Act as a hiring manager for a senior fullstack role. Review my behavioral interview stories below. For each: rate structure (STAR), ownership (is it clear what I did), impact (numbers), and seniority signals; point out what an interviewer would probe; and suggest a stronger version in under 200 words.

${written.map((p) => `## ${p.title}\n${state.stories[p.id].trim()}`).join("\n\n") || "(no stories written yet)"}`, "stories");
  },
  fcshow() { ui.shown = true; route(); reveal($("fcgot") && $("fcgot").parentElement); },
  fcgrade(el) {
    const id = ui.queue[ui.idx], ok = el.dataset.ok === "1";
    // Past the last box a card is learned: keep it, far in the future, so it still counts as seen.
    // A new card you already know starts at the 3-day box rather than tomorrow.
    state.fc[id] = schedule(state.fc[id] || (ok ? { box: 0 } : null), ok, Date.now()) || { box: 4, due: Date.now() + 180 * Logic.DAY };
    if (ok) ui.right++;
    state.daily = todayCounts(state.daily, localDay(Date.now())); state.daily.cards++;
    ui.idx++; ui.shown = false; touch(); route();
  },
  fcrestart() { ui = {}; route(); },
  done() {
    state.done[ui.id] = true;
    state.daily = todayCounts(state.daily, localDay(Date.now())); state.daily.bites++;
    touch();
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

// Takes only known keys from untrusted progress data, so a crafted file or gist can't add anything else.
function applyProgress(data, { keepStories = false } = {}) {
  const stories = state.stories;
  state = { ...DEFAULTS, done: data.done, cards: data.cards, ms: data.ms || {}, fc: data.fc || {}, stories: data.stories || {},
    code: data.code || {}, ex: data.ex || {}, placed: data.placed || {},
    ivCount: IV_COUNTS.includes(data.ivCount) ? data.ivCount : "10", ivTime: IV_TIMES.includes(data.ivTime) ? data.ivTime : "45",
    fcCat: FC_CATS.includes(data.fcCat) ? data.fcCat : "all",
    streak: data.streak && typeof data.streak.last === "string" && Number.isFinite(data.streak.count) ? data.streak : null,
    last: typeof data.last === "string" ? data.last : null,
    level: ["all", ...Object.keys(LEVELS)].includes(data.level) ? data.level : "all" };
  if (keepStories) state.stories = stories;
  save();
}

async function importProgress(file) {
  let data;
  try { data = JSON.parse(await file.text()); } catch { data = null; }
  if (!validProgress(data)) { ui.importMsg = "That file isn't a DevCoach progress export."; ui.importErr = true; return route(); }
  if (!confirm("Replace the progress in this browser with the imported file?")) return;
  applyProgress(data);
  ui = { importMsg: `Imported ${Object.keys(state.done).length} finished bites and ${Object.keys(state.cards).length} review questions.` };
  route();
}

/* ---------- optional sync through a secret GitHub gist ---------- */
// The token lives only in this browser (never in exports or the gist). The story bank is never synced.
const SYNC_KEY = "devcoach:sync", GIST_FILE = "devcoach-progress.json";
const loadSync = () => { try { return JSON.parse(localStorage.getItem(SYNC_KEY) || "{}"); } catch { return {}; } };
const saveSync = (v) => localStorage.setItem(SYNC_KEY, JSON.stringify(v));

async function gh(method, path, body) {
  const res = await fetch(`https://api.github.com${path}`, {
    method,
    headers: { Authorization: `Bearer ${loadSync().token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
    body: body && JSON.stringify(body),
  });
  if (!res.ok) throw new Error(res.status === 401 ? "GitHub rejected the token (401)." : res.status === 404 ? "Gist not found, or the token can't access it (404)." : `GitHub error ${res.status}.`);
  return res.json();
}

async function syncPush() {
  const sync = loadSync();
  const content = JSON.stringify({ ...state, stories: {} }, null, 1);
  try {
    const files = { [GIST_FILE]: { content } };
    const g = sync.gistId ? await gh("PATCH", `/gists/${encodeURIComponent(sync.gistId)}`, { files })
      : await gh("POST", "/gists", { description: "DevCoach progress", public: false, files });
    saveSync({ ...sync, gistId: g.id, last: new Date().toISOString() });
    ui.syncMsg = "Pushed to your secret gist."; ui.syncErr = false;
  } catch (e) { ui.syncMsg = e.message; ui.syncErr = true; }
  route();
}

async function syncPull() {
  const sync = loadSync();
  if (!sync.gistId) { ui.syncMsg = "Nothing to pull yet: push from your other device first, then paste its gist id here."; ui.syncErr = true; return route(); }
  try {
    const g = await gh("GET", `/gists/${encodeURIComponent(sync.gistId)}`);
    const file = g.files && g.files[GIST_FILE];
    const data = file && !file.truncated ? JSON.parse(file.content) : null;
    if (!validProgress(data)) throw new Error("The gist doesn't contain valid DevCoach progress.");
    if (!confirm("Replace the progress in this browser with the gist? Your story bank stays as it is.")) return;
    applyProgress(data, { keepStories: true });
    saveSync({ ...sync, last: new Date().toISOString() });
    ui.syncMsg = "Pulled from your gist."; ui.syncErr = false;
  } catch (e) { ui.syncMsg = e.message; ui.syncErr = true; }
  route();
}

function syncSection() {
  const sync = loadSync();
  const msg = ui.syncMsg ? `<p class="${ui.syncErr ? "err" : "why"}" role="status">${esc(ui.syncMsg)}</p>` : "";
  if (!sync.token) {
    return `<span class="label">sync across devices (optional)</span>
      <p class="dimtext" style="font-size:13px">Saves progress to a secret GitHub gist. Create a fine-grained token with only the <strong>Gists: read and write</strong> permission. It's stored only in this browser. Secret gists are unlisted, not private: anyone with the link can read them. The story bank is never synced.</p>
      <div class="row" style="margin-top:10px"><input id="gh-token" class="search" style="max-width:360px;font-size:14px" type="password" autocomplete="off" placeholder="github token" aria-label="GitHub token">
        <button class="btn" data-act="synctoken" type="button">save token</button></div>${msg}`;
  }
  return `<span class="label">sync across devices</span>
    <p class="dimtext" style="font-size:13px">${sync.gistId ? `Gist <a class="btn" href="https://gist.github.com/${esc(sync.gistId)}" target="_blank" rel="noopener noreferrer">${esc(sync.gistId.slice(0, 8))}</a>` : "No gist yet: push creates one."}${sync.last ? ` · last sync ${esc(new Date(sync.last).toLocaleString())}` : ""}</p>
    <div class="row" style="margin-top:10px">
      <button class="btn" data-act="syncpush" type="button">push</button>
      <button class="btn" data-act="syncpull" type="button">pull</button>
      <button class="btn" data-act="syncforget" type="button">forget token</button>
    </div>
    <label class="dimtext" style="display:block;font-size:12px;margin-top:12px">gist id (to pull on a second device)
      <input id="gist-id" class="search" style="max-width:360px;font-size:14px;display:block" value="${esc(sync.gistId || "")}" autocomplete="off"></label>${msg}`;
}

document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-act]");
  if (el && actions[el.dataset.act]) actions[el.dataset.act](el);
});

document.addEventListener("change", (e) => {
  const t = e.target;
  if (t.name === "level") { state.level = t.value; save(); route(); }
  if (t.name === "ivcount" && IV_COUNTS.includes(t.value)) { state.ivCount = t.value; save(); if (ui.mode === "flashcards") ui = {}; route(); }
  if (t.name === "ivtime" && IV_TIMES.includes(t.value)) { state.ivTime = t.value; save(); route(); }
  if (t.name === "fccat" && FC_CATS.includes(t.value)) { state.fcCat = t.value; save(); ui = {}; route(); }
  if (t.name === "ms") {
    const p = projectById[t.dataset.p];
    const ticks = (state.ms[p.id] || p.milestones.map(() => false)).slice(0, p.milestones.length);
    ticks[Number(t.dataset.i)] = t.checked;
    state.ms[p.id] = ticks; touch(); route();
  }
  if (t.id === "import" && t.files[0]) importProgress(t.files[0]);
  if (t.id === "gist-id") {
    const id = t.value.trim();
    if (/^[0-9a-f]{20,40}$/i.test(id)) { saveSync({ ...loadSync(), gistId: id }); ui.syncMsg = "Gist id saved."; ui.syncErr = false; }
    else { ui.syncMsg = "A gist id is the hex string at the end of the gist's URL."; ui.syncErr = true; }
    route();
  }
});

document.addEventListener("input", (e) => {
  if (e.target.id === "editor" && ui.ex) { state.code[ui.ex] = e.target.value.slice(0, 20000); save(); return; }
  if (e.target.dataset.story) {
    state.stories[e.target.dataset.story] = e.target.value.slice(0, 10000); save();
    $("lesson-meta").textContent = `${storiesFilled()}/${STORY_PROMPTS.length} written`;
    return;
  }
  if (e.target.id !== "q") return;
  ui.q = e.target.value;
  $("results").innerHTML = searchResults(ui.q);
});

let editorEscaped = false;
document.addEventListener("keydown", (e) => {
  if (e.target.id !== "editor") return;
  if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); runCurrentExercise(); return; }
  if (e.key === "Escape") { editorEscaped = true; return; }
  if (e.key === "Tab" && !e.shiftKey && !editorEscaped) {
    e.preventDefault();
    const t = e.target, a = t.selectionStart;
    t.setRangeText("  ", a, t.selectionEnd, "end");
    t.dispatchEvent(new Event("input", { bubbles: true }));
  }
  if (e.key !== "Escape") editorEscaped = false;
});

document.addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  const onButton = e.target.tagName === "BUTTON" || e.target.tagName === "A" || e.target.tagName === "SUMMARY";
  if (e.key === "r") return randomBite();
  if (e.key === "/") { e.preventDefault(); return go("#/search"); }
  if (e.key === " " && !onButton) {
    const btn = $("next") || $("rnext") || $("ivnext") || $("ivstart") || $("fcshow") || $("fcrestart") || $("plnext");
    if (btn) { e.preventDefault(); btn.click(); }
    return;
  }
  if (e.key === "d" && $("done")) return $("done").click();
  if (e.key === "1" && $("fcagain")) return $("fcagain").click();
  if (e.key === "2" && $("fcgot")) return $("fcgot").click();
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
// After an answer: show the explanation and whatever button comes next.
function revealAnswer(key) {
  const q = document.getElementById(`o-${key}-0`)?.closest(".q");
  if (!q) return;
  const nextRow = q.nextElementSibling && q.nextElementSibling.classList.contains("row") ? q.nextElementSibling : null;
  reveal(q.querySelector(".why"), nextRow);
}

$("nav").addEventListener("click", (e) => {
  if (!e.target.closest("a, button")) return;
  $("nav").classList.remove("open"); $("menu").setAttribute("aria-expanded", "false");
});
$("totracks").addEventListener("click", () => $("w1").closest(".window").scrollIntoView({ block: "start", behavior: motion() }));
$("menu").addEventListener("click", () => {
  const open = $("nav").classList.toggle("open");
  $("menu").setAttribute("aria-expanded", String(open));
});
window.addEventListener("hashchange", () => { $("nav").classList.remove("open"); $("menu").setAttribute("aria-expanded", "false"); });

window.addEventListener("hashchange", route);
route();

// Offline support. Only over http(s); file:// can't register service workers.
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js");
