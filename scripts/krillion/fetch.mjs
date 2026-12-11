// Looks up how well known every answer is, and saves it to scores.json.
//   node scripts/krillion/fetch.mjs
// For each answer's Wikipedia article: English page views over the last 60
// days, and how many Wikipedia languages have an article on it (Wikidata
// sitelinks). Only article titles are sent; nothing about any user.

import { readFile, writeFile } from "node:fs/promises";
import { loadCategories, parseEntry, splitList } from "./lib.mjs";

const UA = "trailmates-krillion-data/1.0";
const OUT = new URL("./scores.json", import.meta.url);
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function getJson(url) {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(url, { headers: { "User-Agent": UA } });
      if (res.status === 429 || res.status >= 500) { const wait = Number(res.headers.get("retry-after")) || 0; if (wait) await sleep(wait * 1000); throw new Error(`HTTP ${res.status}`); }
      return await res.json();
    } catch (e) {
      if (attempt >= 8) throw e;
      await sleep(Math.min(60000, 2000 * 2 ** attempt));
    }
  }
}

// Wikipedia: follow redirects, get the Wikidata id, disambiguation flag and views.
async function lookupPages(titles) {
  const out = new Map();
  for (let i = 0; i < titles.length; i += 50) {
    const batch = titles.slice(i, i + 50);
    let cont = {};
    const pages = new Map();
    let map = new Map(batch.map(t => [t, t]));
    do {
      const params = new URLSearchParams({
        action: "query", format: "json", formatversion: "2", redirects: "1",
        prop: "pageprops|pageviews", ppprop: "wikibase_item|disambiguation",
        pvipdays: "60", titles: batch.join("|"), ...cont,
      });
      const j = await getJson(`https://en.wikipedia.org/w/api.php?${params}`);
      await sleep(400);
      const q = j.query ?? {};
      for (const n of q.normalized ?? []) for (const [k, v] of map) if (v === n.from) map.set(k, n.to);
      for (const r of q.redirects ?? []) for (const [k, v] of map) if (v === r.from) map.set(k, r.to);
      for (const p of q.pages ?? []) {
        const prev = pages.get(p.title) ?? { views: 0 };
        const views = p.pageviews ? Object.values(p.pageviews).reduce((a, b) => a + (b || 0), 0) : 0;
        pages.set(p.title, {
          title: p.title,
          missing: !!p.missing || !!p.invalid,
          dis: p.pageprops?.disambiguation !== undefined,
          q: p.pageprops?.wikibase_item ?? prev.q,
          views: Math.max(prev.views, views),
        });
      }
      cont = j.continue ? Object.fromEntries(Object.entries(j.continue).filter(([k]) => k !== "continue")) : null;
      if (cont && !Object.keys(cont).length) cont = null;
    } while (cont);
    for (const [input, final] of map) out.set(input, pages.get(final) ?? { title: final, missing: true, views: 0 });
    process.stdout.write(`\rpages ${Math.min(i + 50, titles.length)}/${titles.length}`);
    await sleep(1000);
  }
  process.stdout.write("\n");
  return out;
}

// Wikidata: how many language editions link to each item.
async function lookupLinks(ids) {
  const out = new Map();
  for (let i = 0; i < ids.length; i += 50) {
    const batch = ids.slice(i, i + 50);
    const j = await getJson(`https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=sitelinks&ids=${batch.join("|")}`);
    for (const [id, e] of Object.entries(j.entities ?? {})) {
      const links = Object.keys(e.sitelinks ?? {}).filter(s => s.endsWith("wiki") && s !== "commonswiki" && s !== "specieswiki").length;
      out.set(id, links);
    }
    process.stdout.write(`\rlinks ${Math.min(i + 50, ids.length)}/${ids.length}`);
    await sleep(1000);
  }
  process.stdout.write("\n");
  return out;
}

const cats = await loadCategories();
let old = {};
try { old = JSON.parse(await readFile(OUT, "utf8")); } catch {}

// Every answer's article title, with a fallback guess if it's ambiguous.
const wanted = new Map(); // title -> retry title
for (const c of cats) if (!c.plain) for (const [, [, list]] of Object.entries(c.groups)) {
  for (const raw of splitList(list)) {
    const e = parseEntry(raw);
    if (!wanted.has(e.title)) wanted.set(e.title, `${e.name} (${c.retry ?? c.noun.split(" ").at(-1)})`);
  }
}
const todo = [...wanted.keys()].filter(t => !old[t] || process.argv.includes("--all"));
console.log(`${wanted.size} titles, ${todo.length} to look up`);

const first = await lookupPages(todo);
const retry = [...first].filter(([, p]) => p.missing || p.dis).map(([t]) => wanted.get(t));
console.log(`${retry.length} missing or ambiguous; trying "(noun)" versions`);
const second = await lookupPages(retry);

const result = { ...old };
for (const t of todo) {
  let p = first.get(t);
  const r = second.get(wanted.get(t));
  if ((p.missing || p.dis) && r && !r.missing && !r.dis) p = r;
  result[t] = { title: p.title, q: p.q ?? null, views: p.views, ...(p.missing ? { missing: true } : {}), ...(p.dis ? { dis: true } : {}) };
}
const ids = [...new Set(todo.map(t => result[t].q).filter(Boolean))];
const links = await lookupLinks(ids);
for (const t of todo) result[t].links = result[t].q ? links.get(result[t].q) ?? 0 : 0;

const sorted = Object.fromEntries(Object.entries(result).sort(([a], [b]) => a.localeCompare(b)));
await writeFile(OUT, JSON.stringify(sorted, null, 0).replace(/\},"/g, '},\n"'));
const bad = Object.entries(result).filter(([, v]) => v.missing || v.dis);
console.log(`saved ${Object.keys(result).length}; ${bad.length} still missing or ambiguous`);
await writeFile(new URL("./unresolved.txt", import.meta.url), bad.map(([t, v]) => `${t}\t${v.missing ? "missing" : "ambiguous"}`).join("\n"));
