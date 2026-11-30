// Checks every external link in the content. Writes a markdown report to links-report.md.
// Exit 1 only for links that are really broken (404/410, DNS or connection failures after a retry);
// sites that block bots (401/403/429/999) are listed as unverified, not failures.
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const { TRACKS } = require("../content.js");

const where = new Map();
const add = (url, place) => { if (!where.has(url)) where.set(url, []); where.get(url).push(place); };
for (const t of TRACKS) {
  for (const l of t.lessons) for (const s of l.sources) add(s.url, `${t.name} › ${l.title}`);
  for (const [lvl, p] of Object.entries(t.path)) for (const [, , url] of p.links) add(url, `${t.name} › path (${lvl})`);
}

const BLOCKED = new Set([401, 403, 429, 999]);
// YouTube serves 200 for deleted videos, so ask oEmbed instead (404 = gone, 401 = embedding disabled but live).
const target = (url) => /^https:\/\/www\.youtube\.com\/watch\?v=/.test(url)
  ? `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}` : url;
async function probe(url) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(target(url), { redirect: "follow", signal: AbortSignal.timeout(20000), headers: { "User-Agent": "Mozilla/5.0 (DevCoach link check)" } });
      await res.body?.cancel();
      if (res.ok) return { status: res.status, kind: "ok" };
      if (BLOCKED.has(res.status)) return { status: res.status, kind: "blocked" };
      if (res.status < 500 || attempt === 1) return { status: res.status, kind: "broken" };
    } catch (e) {
      if (attempt === 1) return { status: String(e.cause?.code || e.name), kind: "broken" };
    }
    await new Promise((r) => setTimeout(r, 3000));
  }
}

const urls = [...where.keys()];
const results = new Map();
let next = 0;
await Promise.all(Array.from({ length: 8 }, async () => {
  while (next < urls.length) { const url = urls[next++]; results.set(url, await probe(url)); }
}));

const rows = (kind) => urls.filter((u) => results.get(u).kind === kind)
  .map((u) => `- ${results.get(u).status} ${u}\n  used in: ${where.get(u).join("; ")}`).join("\n");
const broken = urls.filter((u) => results.get(u).kind === "broken");
const blocked = urls.filter((u) => results.get(u).kind === "blocked");
const report = `Checked ${urls.length} links on ${new Date().toISOString().slice(0, 10)}.

## Broken (${broken.length})
${rows("broken") || "None."}

## Could not verify, site blocks bots (${blocked.length})
${rows("blocked") || "None."}
`;
writeFileSync("links-report.md", report);
console.log(report);
process.exit(broken.length ? 1 : 0);
