/* global TRACKS, FLASHCARDS, STORY_PROMPTS, MOCKS, state, ui, $, esc, fmt, picker, levelPicker, quizBlock, questionOf, schedule, shuffle, touch, route, Logic */
// Interview prep views: hub with timed drill, flashcards, story bank. Loaded before app.js; shares its globals.
/* ---------- interview prep ---------- */
let ivTimer = null;
const stopIvTimer = () => { clearInterval(ivTimer); ivTimer = null; };
const ivSeconds = () => (state.ivTime === "off" ? 0 : Number(state.ivTime));
const FC_CATS = ["all", ...new Set(FLASHCARDS.map((c) => c.cat))];
const fcDue = () => FLASHCARDS.filter((c) => state.fc[c.id] && state.fc[c.id].due <= Date.now()).length;
const fcLearned = () => FLASHCARDS.filter((c) => state.fc[c.id] && state.fc[c.id].box >= 4).length;
const storiesFilled = () => STORY_PROMPTS.filter((p) => (state.stories[p.id] || "").trim()).length;

function interview() {
  if (ui.mode !== "interview") ui = { mode: "interview", started: false };
  if (!ui.started) {
    $("lesson-meta").textContent = "";
    const iv = TRACKS.find((t) => t.id === "interview");
    return `<h1 class="headline">interview prep</h1>
      <p class="sub">For fullstack loops: drills, flashcards, your story bank, and AI mock interviews. Bites are in the <a class="btn" href="#/t/${iv.id}">${esc(iv.name)}</a> track.</p>
      <span class="label lav">timed drill</span>
      <p class="reading">Random multiple-choice questions from every bite. Misses go into your review queue.</p>
      ${levelPicker("level")}
      ${picker("ivcount", "questions", IV_COUNTS, state.ivCount)}
      ${picker("ivtime", "time each", IV_TIMES, state.ivTime, "s")}
      <div class="row" style="margin-top:18px"><button class="btn primary big" id="ivstart" data-act="ivstart" type="button">start drill <kbd>space</kbd></button></div>
      <span class="label lav">flashcards</span>
      <p class="reading">${FLASHCARDS.length} open questions with model answers: answer out loud, reveal, grade yourself. Spaced like reviews.</p>
      <p class="dimtext" style="font-size:13px">${fcDue()} due · ${fcLearned()} learned · ${FLASHCARDS.length - Object.keys(state.fc).length} new</p>
      <div class="row" style="margin-top:12px"><a class="btn big" href="#/flashcards">open flashcards</a></div>
      <span class="label lav">story bank</span>
      <p class="reading">Prepare STAR stories once, reuse them in every behavioral round. Saved only in this browser.</p>
      <p class="dimtext" style="font-size:13px">${storiesFilled()}/${STORY_PROMPTS.length} written</p>
      <div class="row" style="margin-top:12px"><a class="btn big" href="#/stories">open story bank</a></div>
      <span class="label lav">mock interviews with ai</span>
      <p class="reading">Copy a prompt into your AI assistant for a realistic mock round with scored feedback.</p>
      <ul class="sources">${MOCKS.map((m) => `<li><button class="btn" data-act="mock" data-id="${m.id}" type="button">${ui.copied === m.id ? "copied" : "copy"}</button> <span style="margin-left:8px">${esc(m.title)}</span></li>`).join("")}</ul>
      ${ui.promptText ? `<p class="why">Clipboard isn't available here; copy it from below.</p><textarea readonly rows="8" class="plain">${esc(ui.promptText)}</textarea>` : ""}`;
  }
  $("lesson-meta").textContent = `${Math.min(ui.idx + 1, ui.qs.length)}/${ui.qs.length} · ${ui.score} right`;
  if (ui.idx >= ui.qs.length) {
    const missed = ui.missed.map(questionOf);
    return `<p class="empty-title">${ui.score}/${ui.qs.length}_</p>
      <p class="dimtext">${ui.score === ui.qs.length ? "Clean sweep." : "The ones you missed are in your review queue for tomorrow."}</p>
      ${missed.length ? `<span class="label">brush up on</span><ul class="sources">${missed.map(({ lesson: l }) => `<li><a href="#/b/${l.id}">${esc(l.title)}</a><span class="done-tag">${l.level}</span></li>`).join("")}</ul>` : ""}
      <div class="row" style="margin-top:22px"><button class="btn primary big" id="ivstart" data-act="ivstart" type="button">again <kbd>space</kbd></button>
        <button class="btn big" data-act="ivhub" type="button">change settings</button></div>`;
  }
  const { lesson: l, q } = questionOf(ui.qs[ui.idx]);
  const timed = ivSeconds() > 0;
  return `<p class="sub">${esc(l.track.name)} · ${l.level}</p>
    ${timed ? `<div class="ivbar" aria-hidden="true"><i id="ivbar" style="width:${ui.picked == null ? 100 : 0}%"></i></div>
    <p class="dimtext" id="ivtime" style="font-size:12px;margin-bottom:12px">${ui.picked == null ? `${ivSeconds()}s` : ""}</p>` : ""}
    ${quizBlock(q, ui.picked, "iv", ui.seed)}
    ${ui.picked != null ? `<div class="row"><button class="btn primary big" id="ivnext" data-act="ivnext" type="button">next <kbd>space</kbd></button></div>` : ""}`;
}

function startQuestionTimer() {
  stopIvTimer();
  const secs = ivSeconds();
  if (!secs) return;
  const end = Date.now() + secs * 1000;
  ivTimer = setInterval(() => {
    const left = Math.max(0, end - Date.now());
    const bar = $("ivbar"), time = $("ivtime");
    if (!bar) return stopIvTimer(); // navigated away
    bar.style.width = `${(100 * left) / (secs * 1000)}%`;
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
  touch(); route(); revealAnswer("iv");
}

// Flashcards: due first, then new, then the rest; session length follows the drill's question count.
function flashcards() {
  if (ui.mode !== "flashcards") {
    const now = Date.now();
    const pool = FLASHCARDS.filter((c) => state.fcCat === "all" || c.cat === state.fcCat);
    const dueCards = shuffle(pool.filter((c) => state.fc[c.id] && state.fc[c.id].due <= now));
    const fresh = shuffle(pool.filter((c) => !state.fc[c.id]));
    const rest = shuffle(pool.filter((c) => state.fc[c.id] && state.fc[c.id].due > now));
    const n = state.ivCount === "all" ? pool.length : Number(state.ivCount);
    ui = { mode: "flashcards", queue: [...dueCards, ...fresh, ...rest].slice(0, n).map((c) => c.id), idx: 0, shown: false, right: 0 };
  }
  $("lesson-meta").textContent = `${Math.min(ui.idx + 1, ui.queue.length)}/${ui.queue.length} · ${fcDue()} due`;
  const settings = `${picker("fccat", "category", FC_CATS, state.fcCat)}${picker("ivcount", "cards", IV_COUNTS, state.ivCount)}`;
  if (ui.idx >= ui.queue.length) {
    return `<p class="empty-title">${ui.queue.length ? `${ui.right}/${ui.queue.length}_` : "no cards_"}</p>
      <p class="dimtext">${ui.queue.length ? "Cards you marked 'again' come back tomorrow; the rest space out over weeks." : "Nothing in this category."}</p>
      ${settings}
      <div class="row" style="margin-top:22px"><button class="btn primary big" id="fcrestart" data-act="fcrestart" type="button">new session <kbd>space</kbd></button>
        <a class="btn big" href="#/interview">interview prep</a></div>`;
  }
  const c = FLASHCARDS.find((x) => x.id === ui.queue[ui.idx]);
  const st = state.fc[c.id];
  return `<h1 class="headline">flashcards</h1>
    ${settings}
    <p class="sub" style="margin-top:22px">${esc(c.cat)}${st ? ` · box ${st.box}` : " · new"}</p>
    <p class="tldr">${fmt(c.q)}</p>
    ${ui.shown ? `<span class="label">key points</span>
      <ol class="chunks reading">${c.a.map((x, i) => `<li><span class="n">${String(i + 1).padStart(2, "0")}</span><span>${fmt(x)}</span></li>`).join("")}</ol>
      <div class="row"><button class="btn big" id="fcagain" data-act="fcgrade" data-ok="0" type="button">again <kbd>1</kbd></button>
        <button class="btn primary big" id="fcgot" data-act="fcgrade" data-ok="1" type="button">got it <kbd>2</kbd></button></div>`
    : `<p class="dimtext" style="margin:14px 0">Answer out loud first, like in the interview.</p>
      <div class="row"><button class="btn primary big" id="fcshow" data-act="fcshow" type="button">show answer <kbd>space</kbd></button></div>`}`;
}

function stories() {
  $("lesson-meta").textContent = `${storiesFilled()}/${STORY_PROMPTS.length} written`;
  return `<h1 class="headline">story bank</h1>
    <p class="sub">Situation, Task, Action (most of it, and what <strong>you</strong> did), Result with numbers. Saved only in this browser and in your progress export.</p>
    ${STORY_PROMPTS.map((p) => `<label class="story"><span class="label">${esc(p.title)}</span>
      <span class="dimtext" style="display:block;font-size:13px;margin-bottom:8px">${esc(p.hint)}</span>
      <textarea class="plain" rows="6" maxlength="10000" data-story="${p.id}" placeholder="S: …&#10;T: …&#10;A: …&#10;R: …">${esc(state.stories[p.id] || "")}</textarea></label>`).join("")}
    <div class="row" style="margin-top:26px"><button class="btn" data-act="storyprompt" type="button">${ui.copied === "stories" ? "copied" : "copy feedback prompt with my stories"}</button>
      <a class="btn" href="#/interview">interview prep</a></div>
    ${ui.promptText ? `<p class="why">Clipboard isn't available here; copy it from below.</p><textarea readonly rows="8" class="plain">${esc(ui.promptText)}</textarea>` : ""}`;
}

async function copyText(text, key) {
  try { await navigator.clipboard.writeText(text); ui.copied = key; ui.promptText = null; } catch { ui.promptText = text; }
  route();
}

