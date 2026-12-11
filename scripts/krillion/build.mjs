// Builds the Krillion question bank from the answer lists and scores.json.
//   node scripts/krillion/build.mjs
// Writes src/data/krillion-bank.json:
//   answers:   [name, aliases[], weight]          one per answer per category
//   questions: [id, text, answerIndexes[], look?]  look: [words, groupWords?]
// An answer's share of a question is its weight over the question's total, so
// the game and the question bank page work out the same rarity. `look` lets
// the game accept a right answer that isn't listed, by its Wikipedia
// description (see lookups.mjs).

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { loadCategories, parseEntry, splitList } from "./lib.mjs";
import BASE_LOOKUPS, { SKIP } from "./lookups.mjs";
import { MORE_LOOKUPS } from "./more.mjs";
const LOOKUPS = { ...BASE_LOOKUPS, ...MORE_LOOKUPS };

const scores = await readFile(new URL("./scores.json", import.meta.url), "utf8").then(JSON.parse, () => ({}));
const cats = await loadCategories();

const plainText = s => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const letters = s => plainText(s).replace(/^the /, "").replace(/[^a-z0-9]/g, "");
const article = noun => (/^[aeiou]/i.test(noun) ? "an" : "a");

/**
 * How likely people are to say an answer: well-viewed, widely translated
 * articles first. The game uses the same formula for answers it looks up.
 */
export const popularity = (views, links) => (Math.sqrt(Math.max(views, 30)) * Math.pow(Math.max(links, 1), 0.7)) ** 1.8;
function rawWeight(entry) {
  const s = scores[entry.title];
  if (!s || s.missing || s.dis) return null;
  return popularity(s.views, s.links);
}

const answers = [];
const questions = [];
const report = [];

for (const c of cats) {
  // Every answer in the category, merged when the same name shows up twice.
  const byName = new Map();
  const groupMembers = {};
  for (const [tag, [, list]] of Object.entries(c.groups)) {
    groupMembers[tag] = [];
    splitList(list).forEach((raw, pos) => {
      const e = parseEntry(raw);
      const k = letters(e.name);
      if (!k) return;
      let a = byName.get(k);
      if (!a) {
        a = { ...e, pos, raw: c.plain ? null : rawWeight(e) };
        byName.set(k, a);
      } else {
        for (const al of e.aliases) if (!a.aliases.includes(al)) a.aliases.push(al);
      }
      if (!groupMembers[tag].includes(a)) groupMembers[tag].push(a);
    });
  }
  const all = [...byName.values()];
  if (c.plain) {
    // Hand-ordered lists: a steep fall from the first answers to the last.
    for (const a of all) a.weight = Math.max(1, Math.round(4000 / (a.pos + 1.5) ** 1.15));
  } else {
    const known = all.map(a => a.raw).filter(Boolean).sort((x, y) => x - y);
    const median = known[Math.floor(known.length / 2)] ?? 100;
    report.push(`${c.id}: ${all.length} answers, ${all.length - known.length} without a score`);
    // Unscored answers get a bit under the median; the list position nudge
    // keeps hand-picked common answers near the top.
    for (const a of all) a.weight = Math.round((a.raw ?? median * 0.6) * (1 + 2 * Math.exp(-a.pos / 12)));
  }
  for (const a of all) {
    a.index = answers.length;
    answers.push([a.name, a.aliases, a.weight]);
  }

  const look = LOOKUPS[c.id];
  const add = (id, text, members, tag) => {
    if (SKIP.has(id) || members.length < 5) return;
    const q = [id, text, members.map(a => a.index)];
    if (look && (!tag || look.groups?.[tag])) q.push(tag ? [look.words, look.groups[tag]] : look.also ? [look.words, look.also] : [look.words]);
    questions.push(q);
  };
  const tags = Object.keys(c.groups).filter(t => t);
  if (!c.plain) add(c.id, `Name ${c.a ?? article(c.noun)} ${c.noun}`, all);
  for (const tag of tags) add(c.plain ? `${c.id}.${tag}` : `${c.id}.${tag}`, c.groups[tag][0], groupMembers[tag], c.plain ? undefined : tag);
}

// One question per wording: the first list wins (the Wikipedia-scored ones
// come first, and can take answers that aren't listed).
const seen = new Set();
for (let i = 0; i < questions.length; i++) {
  const k = questions[i][1].toLowerCase();
  if (seen.has(k)) questions.splice(i--, 1);
  else seen.add(k);
}

const dir = new URL("../../src/data/", import.meta.url);
await mkdir(dir, { recursive: true });
await writeFile(new URL("krillion-bank.json", dir), JSON.stringify({ answers, questions }));
console.log(report.join("\n"));
console.log(`\n${questions.length} questions (${questions.filter(q => q[3]).length} can look up unlisted answers), ${answers.length} answers`);
