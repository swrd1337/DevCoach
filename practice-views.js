/* global EXERCISES, TRACKS, LEVELS, Logic, state, ui, $, esc, fmt, save, touch, route, go, picker, quizBlock, shuffle */
// Practice views: runnable coding exercises and per-track placement quizzes. Loaded before app.js; shares its globals.

/* ---------- coding exercises ---------- */
const exById = Object.fromEntries(EXERCISES.map((x) => [x.id, x]));
const RUN_TIMEOUT_MS = 5000;

function exerciseList() {
  const lv = state.level === "all" ? Object.keys(LEVELS) : [state.level];
  const shown = EXERCISES.filter((x) => lv.includes(x.level));
  const passed = EXERCISES.filter((x) => state.ex[x.id]).length;
  $("lesson-meta").textContent = `${passed}/${EXERCISES.length} passed`;
  return `<h1 class="headline">coding exercises</h1>
    <p class="sub">Interview-style JavaScript problems with tests that run in your browser. Your code is saved here as you type.</p>
    ${picker("level", "level", ["all", ...Object.keys(LEVELS)], state.level)}
    <ul class="sources" style="margin-top:18px">${shown.map((x) => `<li><a href="#/code/${x.id}">${esc(x.title)}</a><span class="done-tag">${x.level}${state.ex[x.id] ? " · passed" : state.code[x.id] ? " · started" : ""}</span></li>`).join("")}</ul>`;
}

function exercise(x) {
  if (ui.ex !== x.id) ui = { ex: x.id, result: null, running: false };
  $("lesson-meta").textContent = `${x.level}${state.ex[x.id] ? " · passed" : ""}`;
  const r = ui.result;
  const passCount = r && r.results ? r.results.filter((t) => t.ok).length : 0;
  return `<h1 class="headline">${esc(x.title)}</h1>
    <p class="sub"><a class="btn" href="#/code">all exercises</a> · ${x.level} · define <code>${esc(x.fn)}</code></p>
    <p class="reading" style="margin:16px 0">${fmt(x.prompt)}</p>
    <label class="vh" for="editor">your solution</label>
    <p class="dimtext" style="font-size:12px">Tab indents. To leave the editor with the keyboard, press Esc, then Tab.</p>
    <textarea id="editor" class="plain code" rows="16" spellcheck="false" autocapitalize="off" autocomplete="off">${esc(state.code[x.id] ?? x.starter)}</textarea>
    <div class="row" style="margin-top:14px">
      <button class="btn primary big" id="run" data-act="run" type="button"${ui.running ? " disabled" : ""}>${ui.running ? "running…" : "run tests"} <kbd>ctrl+enter</kbd></button>
      <button class="btn big" data-act="exreset" type="button">reset to starter</button>
    </div>
    <div aria-live="polite">${r ? (r.error ? `<p class="err">${esc(r.error)}</p>` : `
      <span class="label${passCount === r.results.length ? " lav" : ""}">tests ${passCount}/${r.results.length}</span>
      <ul class="sources">${r.results.map((t) => `<li><span class="${t.ok ? "" : "err-text"}">${t.ok ? "pass" : "fail"}</span> <span style="margin-left:8px">${esc(t.name)}</span>${t.error ? `<span class="done-tag">${esc(t.error)}</span>` : ""}</li>`).join("")}</ul>`) : ""}</div>
    <details class="more" style="margin-top:22px"><summary>tests (${x.tests.length})</summary><ul class="sources">${x.tests.map((t) => `<li><code>${esc(t.expr)}</code></li>`).join("")}</ul></details>
    <details class="more"><summary>show a reference solution</summary><pre class="solution">${esc(x.solution)}</pre></details>`;
}

// User code runs in a throwaway Web Worker: off the page's thread, killed after a timeout (infinite loops).
function runInWorker(x, code) {
  return new Promise((resolve) => {
    const src = `${Logic.runExercise.toString()}\nself.onmessage = async (e) => postMessage(await runExercise(e.data.code, e.data.fn, e.data.tests));`;
    const url = URL.createObjectURL(new Blob([src], { type: "text/javascript" }));
    const w = new Worker(url);
    const done = (res) => { clearTimeout(t); w.terminate(); URL.revokeObjectURL(url); resolve(res); };
    const t = setTimeout(() => done({ error: `timed out after ${RUN_TIMEOUT_MS / 1000}s (an infinite loop?)` }), RUN_TIMEOUT_MS);
    w.onmessage = (e) => done(e.data);
    w.onerror = (e) => { e.preventDefault(); done({ error: e.message || "error in your code" }); };
    w.postMessage({ code, fn: x.fn, tests: x.tests });
  });
}

async function runCurrentExercise() {
  const x = exById[ui.ex];
  if (!x || ui.running) return;
  ui.running = true; route();
  const res = await runInWorker(x, state.code[x.id] ?? x.starter);
  ui.running = false; ui.result = res;
  if (res.results && res.results.length && res.results.every((t) => t.ok)) { state.ex[x.id] = true; touch(); }
  route();
  reveal(document.querySelector("[aria-live] .label, [aria-live] .err"));
}

/* ---------- placement quiz ---------- */
// Two questions per level from the track's bites; the result recommends where to start.
function placement(t) {
  if (ui.place !== t.id) {
    const qs = Object.keys(LEVELS).flatMap((lvl) =>
      shuffle(t.lessons.filter((l) => l.level === lvl).flatMap((l) => l.quiz.map((_, i) => ({ qid: `${l.id}:${i}`, lvl })))).slice(0, 2));
    ui = { place: t.id, qs, idx: 0, picked: null, byLevel: {}, seed: Math.random() };
  }
  $("lesson-meta").textContent = `${Math.min(ui.idx + 1, ui.qs.length)}/${ui.qs.length}`;
  if (ui.idx >= ui.qs.length) {
    const lvl = Logic.placementLevel(ui.byLevel);
    const first = t.lessons.find((l) => l.level === lvl);
    return `<p class="empty-title">start at ${lvl}_</p>
      <p class="dimtext">${Object.keys(LEVELS).map((k) => ui.byLevel[k] ? `${k} ${ui.byLevel[k].right}/${ui.byLevel[k].total}` : "").filter(Boolean).join(" · ")}</p>
      <div class="row" style="margin-top:22px">
        ${first ? `<a class="btn primary big" href="#/b/${first.id}">first ${lvl} bite: ${esc(first.title)}</a>` : ""}
        <a class="btn big" href="#/t/${t.id}">the path</a></div>`;
  }
  const { qid } = ui.qs[ui.idx];
  const [lid, qi] = qid.split(":");
  const l = t.lessons.find((x) => x.id === lid);
  const q = l.quiz[qi];
  return `<h1 class="headline">placement: ${esc(t.name)}</h1>
    <p class="sub">Answer honestly; skipping ahead to the right level saves you hours. Nothing here goes into review.</p>
    ${quizBlock(q, ui.picked, "pl", ui.seed)}
    ${ui.picked != null ? `<div class="row"><button class="btn primary big" id="plnext" data-act="plnext" type="button">next <kbd>space</kbd></button></div>` : ""}`;
}

function answerPlacement(i) {
  if (ui.picked != null) return;
  ui.picked = i;
  const { qid, lvl } = ui.qs[ui.idx];
  const [lid, qi] = qid.split(":");
  const q = TRACKS.find((t) => t.id === ui.place).lessons.find((x) => x.id === lid).quiz[qi];
  const r = (ui.byLevel[lvl] = ui.byLevel[lvl] || { right: 0, total: 0 });
  r.total++; if (i === q.answer) r.right++;
  if (ui.idx === ui.qs.length - 1) { state.placed[ui.place] = Logic.placementLevel(ui.byLevel); save(); }
  route(); revealAnswer("pl");
}
