import "server-only";
import { checkAnswer, getQuestion, placeUnlisted } from "./krillion-bank";
import { findAnswer, key } from "./krillion";

/**
 * A right answer that isn't on a question's list, checked on Wikipedia.
 * The typed text is searched, and the top results are taken only when the
 * article's short description fits the question (a dog breed for "Name a
 * dog breed", "City in California, United States" for a California city)
 * and its title is close to what was typed. Its rarity comes from the same
 * page views and language count the lists were scored with.
 */

// Wikimedia asks automated clients to say who they are.
const UA = "Trailmates-Krillion/1.0 (https://github.com/jacobfishel/Friend-planner)";
const TIMEOUT = 3000;
type Found = { answer: string; tier: ReturnType<typeof placeUnlisted>["tier"]; share: number; lookedUp: true };
const cache = new Map<string, Found | null>();

/** How likely people are to say it; the same formula as scripts/krillion/build.mjs. */
export const popularity = (views: number, links: number) =>
  (Math.sqrt(Math.max(views, 30)) * Math.pow(Math.max(links, 1), 0.7)) ** 1.8;

type Page = {
  title: string;
  index?: number;
  description?: string;
  pageprops?: { wikibase_item?: string; disambiguation?: string };
  pageviews?: Record<string, number | null>;
};

async function getJson(url: string) {
  const res = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(TIMEOUT) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

/** "Irvine, California" and "Mercury (planet)" are typed as "Irvine" and "Mercury". */
export function shortTitle(title: string) {
  return title.replace(/\s*\(.*\)$/, "").split(",")[0].trim();
}

/** Whether a short description fits a question's words, and its group's words when it has a group. */
export function fits(description: string, [words, group]: [string[], string[]?]) {
  const d = description.toLowerCase();
  const has = (w: string) => d.includes(w.toLowerCase());
  return words.some(has) && (!group || group.some(has));
}

export async function lookupAnswer(id: string, typed: string): Promise<Found | null> {
  const q = getQuestion(id);
  if (!q?.look || key(typed).length < 3) return null;
  const cacheKey = `${id}|${key(typed)}`;
  if (cache.has(cacheKey)) return cache.get(cacheKey) ?? null;

  let found: Found | null = null;
  try {
    const params = new URLSearchParams({
      action: "query", format: "json", formatversion: "2", redirects: "1",
      generator: "search", gsrsearch: typed, gsrlimit: "6", gsrnamespace: "0",
      prop: "description|pageprops|pageviews", ppprop: "wikibase_item|disambiguation", pvipdays: "60",
    });
    const j = await getJson(`https://en.wikipedia.org/w/api.php?${params}`);
    const pages = ((j.query?.pages ?? []) as Page[]).sort((a, b) => (a.index ?? 99) - (b.index ?? 99));
    const page = pages.find(
      (p) =>
        p.pageprops?.disambiguation === undefined &&
        p.description &&
        fits(p.description, q.look!) &&
        findAnswer([{ names: [shortTitle(p.title), p.title] }], typed),
    );
    if (page) {
      // Already on the list under another spelling: that answer, as listed.
      const listed = checkAnswer(id, shortTitle(page.title));
      if (listed) found = { ...listed, lookedUp: true };
      else {
        const views = Object.values(page.pageviews ?? {}).reduce<number>((a, b) => a + (b ?? 0), 0);
        let links = 1;
        const qid = page.pageprops?.wikibase_item;
        if (qid) {
          const w = await getJson(
            `https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=sitelinks&ids=${qid}`,
          ).catch(() => null);
          const sitelinks = w?.entities?.[qid]?.sitelinks ?? {};
          links = Object.keys(sitelinks).filter((s) => s.endsWith("wiki") && s !== "commonswiki" && s !== "specieswiki").length;
        }
        found = { answer: shortTitle(page.title), ...placeUnlisted(q, popularity(views, links)), lookedUp: true };
      }
    }
  } catch (e) {
    console.error("krillion lookup", e);
    return null; // Wikipedia slow or down: don't cache, just count it as not found.
  }
  if (cache.size > 2000) cache.clear();
  cache.set(cacheKey, found);
  return found;
}
