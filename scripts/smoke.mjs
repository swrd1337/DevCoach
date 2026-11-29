// Browser smoke test: serves the app, drives headless Chrome over the DevTools protocol, checks the main flows,
// phone layouts, and (if axe-core is installed) accessibility. Run: node scripts/smoke.mjs
// Env: CHROME (browser binary, default chromium), AXE (path to axe.min.js, default node_modules/axe-core/axe.min.js).
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { readFile, mkdtemp, rm } from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { tmpdir } from "node:os";

const ROOT = process.cwd();
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon", ".webmanifest": "application/manifest+json", ".json": "application/json", ".woff2": "font/woff2" };
const server = createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)).replace(/^(\.\.[/\\])+/, "");
  const file = path === "/" || path === "\\" ? "index.html" : path;
  try {
    const body = await readFile(join(ROOT, file));
    res.writeHead(200, { "Content-Type": TYPES[extname(file)] || "application/octet-stream" }).end(body);
  } catch { res.writeHead(404).end(); }
}).listen(0, "127.0.0.1");
await new Promise((r) => server.once("listening", r));
const base = `http://127.0.0.1:${server.address().port}/`;

const profile = await mkdtemp(join(tmpdir(), "devcoach-smoke-"));
const chrome = spawn(process.env.CHROME || "chromium", ["--headless=new", "--disable-gpu", "--no-sandbox", "--no-first-run", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--window-size=1440,1000", "about:blank"], { stdio: "ignore" });
const portFile = join(profile, "DevToolsActivePort");
for (let i = 0; i < 100 && !existsSync(portFile); i++) await new Promise((r) => setTimeout(r, 100));
const port = readFileSync(portFile, "utf8").split("\n")[0];
const target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === "page");
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));

let seq = 0;
const pending = new Map();
const pageErrors = [];
ws.onmessage = (m) => {
  const d = JSON.parse(m.data);
  if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); }
  if (d.method === "Runtime.exceptionThrown") pageErrors.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
};
const send = (method, params = {}) => new Promise((r) => { const id = ++seq; pending.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
const ev = async (expression) => {
  const r = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  if (r.result.exceptionDetails) throw new Error(`eval failed: ${expression}\n${r.result.exceptionDetails.exception?.description}`);
  return r.result.result.value;
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const open = async (hash, ms = 400) => { await ev(`location.hash = ${JSON.stringify(hash)}`); await wait(ms); };
const key = (k) => ev(`document.dispatchEvent(new KeyboardEvent("keydown", { key: ${JSON.stringify(k)}, bubbles: true }))`);
const text = (sel) => ev(`document.querySelector(${JSON.stringify(sel)})?.textContent ?? null`);
const state = () => ev(`JSON.parse(localStorage.getItem("devcoach:v1") || "{}")`);

const failures = [];
const check = (name, ok, detail = "") => { console.log(`${ok ? "ok  " : "FAIL"} ${name}${!ok && detail ? ` (${detail})` : ""}`); if (!ok) failures.push(name); };

try {
  await send("Runtime.enable");
  await send("Page.navigate", { url: base });
  for (let i = 0; i < 50 && !(await ev(`location.href.startsWith(${JSON.stringify(base)}) && !!document.getElementById("view")?.innerHTML`)); i++) await wait(100);
  await ev(`localStorage.clear()`); await send("Page.reload"); await wait(1000);

  check("home shows today plan", (await text(".empty-title")) === "today_");

  // lesson: reveal all, answer correctly via the button with the right original index
  await open("#/b/apis");
  await ev(`document.getElementById("all").click()`); await wait(100);
  await ev(`(() => { const q = document.querySelector(".q"); const btn = [...q.querySelectorAll(".opt")].find((b) => b.dataset.i === "1"); btn.click(); })()`); await wait(100);
  check("quiz marks right answer", ((await text(".why b")) || "").startsWith("right"));

  // options are shuffled: the right answer must not always be first or second on screen
  const positions = new Set();
  for (const id of ["apis", "caching", "messaging", "sql", "k8s", "auth", "mcp", "rag"]) {
    await open(`#/b/${id}`, 150); await ev(`document.getElementById("all")?.click()`); await wait(80);
    const lessonAnswer = await ev(`(() => { const btns = [...document.querySelectorAll(".q")[0].querySelectorAll(".opt")]; return btns.findIndex((b) => b.dataset.i === String(${JSON.stringify(id)} === "cloud-basics" ? 0 : 1)); })()`);
    positions.add(lessonAnswer);
  }
  check("answer position varies", positions.size >= 2, `positions ${[...positions]}`);

  await open("#/search"); await ev(`(() => { const q = document.getElementById("q"); q.value = "outbox"; q.dispatchEvent(new Event("input", { bubbles: true })); })()`); await wait(100);
  check("search finds bites", ((await text("#results .label")) || "").startsWith("bites"));

  // drill with 5 questions, no timer
  await open("#/interview");
  await ev(`document.querySelector('input[name=ivcount][value="5"]').click()`); await wait(80);
  await ev(`document.querySelector('input[name=ivtime][value="off"]').click()`); await wait(80);
  await key(" "); await wait(150);
  check("drill has no timer when off", !(await ev(`!!document.getElementById("ivbar")`)));
  for (let i = 0; i < 5; i++) { await key("1"); await wait(50); await key(" "); await wait(50); }
  check("drill finishes after 5", /\/5_$/.test((await text(".empty-title")) || ""));

  // flashcards feed the daily plan
  await open("#/flashcards");
  for (let i = 0; i < 5; i++) { await key(" "); await wait(50); await key("2"); await wait(50); }
  check("flashcards count toward today", (await state()).daily?.cards === 5);

  await open("#/p/p-design-mid"); await ev(`document.querySelector('input[name=ms]').click()`); await wait(100);
  check("project milestone persists", (await state()).ms?.["p-design-mid"]?.[0] === true);

  // coding exercise: reference solution passes; infinite loop times out
  await open("#/code/two-sum");
  await ev(`(() => { const t = document.getElementById("editor"); t.value = ${JSON.stringify("function twoSum(n, t) { const m = new Map(); for (let i = 0; i < n.length; i++) { if (m.has(t - n[i])) return [m.get(t - n[i]), i]; m.set(n[i], i); } }")}; t.dispatchEvent(new Event("input", { bubbles: true })); })()`);
  await ev(`document.getElementById("run").click()`); await wait(1500);
  check("exercise passes", (await state()).ex?.["two-sum"] === true, await text("[aria-live] .label"));
  await ev(`(() => { const t = document.getElementById("editor"); t.value = "function twoSum() { while (true) {} }"; t.dispatchEvent(new Event("input", { bubbles: true })); })()`);
  await ev(`document.getElementById("run").click()`); await wait(6000);
  check("infinite loop times out", /timed out/.test((await text(".err")) || ""));

  await open("#/place/design");
  for (let i = 0; i < 8; i++) { await key("1"); await wait(50); await key(" "); await wait(50); }
  check("placement recommends a level", /^start at /.test((await text(".empty-title")) || ""));
  check("placement saved", typeof (await state()).placed?.design === "string");

  await open("#/");
  await ev(`(() => { window.confirm = () => true; const dt = new DataTransfer(); dt.items.add(new File(['{"done":{"x":"<b>"},"cards":{}}'], "bad.json")); const i = document.getElementById("import"); i.files = dt.files; i.dispatchEvent(new Event("change", { bubbles: true })); })()`); await wait(200);
  check("bad import rejected", /isn't a DevCoach/.test((await text(".err")) || ""));

  // gist sync against a fake GitHub API (no network): push creates a gist, pull restores from it
  await ev(`(() => {
    const store = {};
    window.confirm = () => true;
    window.fetch = async (url, opts = {}) => {
      const u = new URL(url); const body = opts.body ? JSON.parse(opts.body) : null;
      if (opts.method === "POST" && u.pathname === "/gists") { store.g1 = body.files; return new Response(JSON.stringify({ id: "abc123abc123abc123abc1" })); }
      if (u.pathname.startsWith("/gists/")) {
        if (opts.method === "PATCH") { store.g1 = body.files; return new Response(JSON.stringify({ id: "abc123abc123abc123abc1" })); }
        return new Response(JSON.stringify({ files: { "devcoach-progress.json": { content: store.g1["devcoach-progress.json"].content, truncated: false } } }));
      }
      return new Response("{}", { status: 404 });
    };
    localStorage.setItem("devcoach:sync", JSON.stringify({ token: "ghp_${"x".repeat(36)}" }));
  })()`);
  await open("#/library", 100); await open("#/"); await ev(`document.querySelector('[data-act=syncpush]').click()`); await wait(300);
  const doneBefore = Object.keys((await state()).done || {}).length;
  await ev(`(() => { const s = JSON.parse(localStorage.getItem("devcoach:v1")); s.stories = { conflict: "keep me" }; localStorage.setItem("devcoach:v1", JSON.stringify(s)); })()`);
  await send("Page.reload"); await wait(800);
  await ev(`(() => { window.confirm = () => true; })()`);
  check("sync push saved gist id", await ev(`JSON.parse(localStorage.getItem("devcoach:sync")).gistId === "abc123abc123abc123abc1"`));
  check("sync push excludes token", await ev(`!localStorage.getItem("devcoach:v1").includes("ghp_")`));
  // pull with a fake fetch serving the pushed content back
  const pushed = await ev(`localStorage.getItem("devcoach:v1")`);
  await ev(`(() => { const content = ${JSON.stringify(pushed)}; window.fetch = async () => new Response(JSON.stringify({ files: { "devcoach-progress.json": { content, truncated: false } } })); })()`);
  await ev(`document.querySelector('[data-act=syncpull]').click()`); await wait(300);
  const after = await state();
  check("sync pull restores progress", Object.keys(after.done || {}).length === doneBefore);
  check("sync pull keeps local stories", after.stories?.conflict === "keep me");
  await ev(`localStorage.removeItem("devcoach:sync")`);

  // phones: no sideways overflow, menu toggles
  const routes = ["#/", "#/b/caching", "#/b/hw-caches", "#/b/net-tls", "#/b/bj-jpa", "#/b/fe-agent-ui", "#/b/cs-discord-messages", "#/b/pm-cloudflare-2025", "#/t/design", "#/library", "#/projects", "#/p/p-design-mid", "#/interview", "#/flashcards", "#/stories", "#/code", "#/code/lru-cache", "#/search", "#/review"];
  for (const width of [390, 320]) {
    await send("Emulation.setDeviceMetricsOverride", { width, height: 800, deviceScaleFactor: 2, mobile: true });
    for (const r of routes) {
      await open(r, 200);
      const over = await ev(`document.documentElement.scrollWidth - window.innerWidth`);
      check(`no overflow ${width}px ${r}`, over <= 0, `${over}px`);
    }
    // tapping a bite in the track list (below the content) must bring its content into view
    await open("#/", 200);
    await ev(`document.querySelector("#tracks details").open = true`);
    await ev(`document.querySelector("#tracks .lessons a[href^='#/b/']").scrollIntoView()`); await wait(50);
    await ev(`document.querySelector("#tracks .lessons a[href^='#/b/']").click()`); await wait(400);
    const top = await ev(`document.getElementById("view").getBoundingClientRect().top`);
    check(`opening a bite shows its content ${width}px`, top >= 0 && top < 300, `view top ${Math.round(top)}`);
    await ev(`document.getElementById("next").click()`); await wait(600);
    const nextVisible = await ev(`(() => { const r = document.getElementById("next").getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; })()`);
    check(`next button stays on screen ${width}px`, nextVisible);
    const small = await ev(`[...document.querySelectorAll(".row .btn, .opt")].filter((b) => b.offsetParent && b.getBoundingClientRect().height < 40).length`);
    check(`tap targets at least 40px ${width}px`, small === 0, `${small} small`);
    check(`menu hidden by default ${width}px`, await ev(`getComputedStyle(document.getElementById("nav")).display === "none"`));
    await ev(`document.getElementById("menu").click()`); await wait(50);
    check(`menu opens ${width}px`, await ev(`getComputedStyle(document.getElementById("nav")).display !== "none"`));
    await ev(`document.querySelector("#nav a[href='#/library']").click()`); await wait(200);
    check(`menu closes after choosing ${width}px`, await ev(`getComputedStyle(document.getElementById("nav")).display === "none"`));
  }
  await send("Emulation.clearDeviceMetricsOverride");

  // accessibility with axe-core, when available
  const axePath = process.env.AXE || join(ROOT, "node_modules/axe-core/axe.min.js");
  if (existsSync(axePath)) {
    await ev(readFileSync(axePath, "utf8"));
    for (const r of ["#/", "#/b/caching", "#/t/design", "#/library", "#/interview", "#/flashcards", "#/stories", "#/code/lru-cache", "#/p/p-design-mid", "#/place/design"]) {
      await open(r, 300);
      const v = await ev(`axe.run(document, { resultTypes: ["violations"] }).then((r) => r.violations.filter((x) => ["serious", "critical"].includes(x.impact)).map((x) => x.id + ": " + x.nodes.length))`);
      check(`axe ${r}`, v.length === 0, v.join(", "));
    }
  } else console.log("skip axe (set AXE or npm install axe-core)");

  await ev(`document.fonts.ready`);
  check("fonts load from this site", await ev(`[...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family.replace(/"/g, "")).sort().join() === "JetBrains Mono,VT323"`), await ev(`[...document.fonts].map((f) => f.family + ":" + f.status).join()`));
  check("no third-party requests", await ev(`performance.getEntriesByType("resource").every((r) => r.name.startsWith(location.origin) || r.name.startsWith("blob:"))`));
  check("no page errors", pageErrors.length === 0, pageErrors.join(" | "));
} catch (e) {
  failures.push(String(e)); console.error(e);
} finally {
  ws.close(); chrome.kill(); server.close();
  await rm(profile, { recursive: true, force: true }).catch(() => {});
}
console.log(failures.length ? `\n${failures.length} failed` : "\nall smoke checks passed");
process.exit(failures.length ? 1 : 0);
