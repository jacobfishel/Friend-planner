/**
 * Krillion: answer a trivia question, and the rarer your answer the deeper the
 * lure sinks. Deeper water gives better odds of rare fish.
 *
 * Shared by the game (in the browser) and the server, which works out the
 * coins itself so nobody can claim more than a fish is worth.
 */

// ---------------------------------------------------------------- answers

/** How rare an answer is, from what most people say (0) to almost nobody (4). */
export type AnswerTier = 0 | 1 | 2 | 3 | 4;

export const ANSWER_TIERS: { name: string; share: string; color: string }[] = [
  { name: "Common answer", share: "One of the answers most people give", color: "#e8f1f2" },
  { name: "Uncommon answer", share: "Fewer people think of this one", color: "#8fe3a8" },
  { name: "Rare answer", share: "Only a few people say this", color: "#7cc4ff" },
  { name: "Very rare answer", share: "Hardly anyone says this", color: "#c79bff" },
  { name: "Legendary answer", share: "Almost nobody says this", color: "#ffd25e" },
];

/** Lowercase letters and digits only, with a trailing plural trimmed. */
export function key(text: string) {
  const plain = text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/^(a|an|the|some) /, "")
    .replace(/ /g, "");
  if (plain.endsWith("ies") && plain.length > 4) return plain.slice(0, -3) + "y";
  if (/(ches|shes|xes|ses|oes)$/.test(plain) && plain.length > 4) return plain.slice(0, -2);
  if (plain.endsWith("s") && !plain.endsWith("ss") && plain.length > 3) return plain.slice(0, -1);
  return plain;
}

function close(a: string, b: string, limit: number) {
  if (Math.abs(a.length - b.length) > limit) return false;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++)
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = row;
  }
  return prev[b.length] <= limit;
}

/** Finds a typed answer among the names given, forgiving plurals and small typos. */
export function findAnswer<T extends { names: string[] }>(items: T[], typed: string): T | null {
  const k = key(typed);
  if (k.length < 2) return null;
  const keyed = items.map((item) => ({ item, keys: item.names.map(key) }));
  const pick = (test: (nk: string, name: string) => boolean) =>
    keyed.find(({ keys, item }) => keys.some((nk, i) => test(nk, item.names[i])))?.item;
  const typos = (n: number) => (n >= 11 ? 3 : n >= 7 ? 2 : n >= 4 ? 1 : 0);
  // Exact, then a typo or two, then the start of a long name ("chihuah"),
  // then one whole word of it ("golden" for golden retriever), then a name
  // inside a longer answer ("a granny smith apple").
  return (
    pick((nk) => nk === k) ??
    pick((nk) => typos(Math.min(nk.length, k.length)) > 0 && close(k, nk, typos(Math.min(nk.length, k.length)))) ??
    // The first words of a longer name ("golden" for Golden Retriever), but not
    // just the start of one word ("cake" isn't Cakewalk).
    (k.length >= 4
      ? pick((_, name) => {
          const words = name.split(/[\s-]+/).map(key);
          for (let m = 1; m < words.length; m++) {
            const lead = words.slice(0, m).join("");
            if (lead.length >= 4 && (lead === k || (lead.length >= 5 && close(k, lead, typos(lead.length))))) return true;
          }
          return false;
        })
      : undefined) ??
    (k.length >= 4 ? pick((_, name) => name.split(/[\s-]+/).some((w) => { const wk = key(w); return wk.length >= 4 && (wk === k || (wk.length >= 5 && close(k, wk, typos(wk.length)))); })) : undefined) ??
    (k.length >= 6 ? longestInside(keyed, k) : undefined) ??
    null
  );
}

function longestInside<T>(keyed: { item: T; keys: string[] }[], k: string) {
  let best: { item: T; len: number } | undefined;
  for (const { item, keys } of keyed)
    for (const nk of keys)
      if (nk.length >= 4 && k.includes(nk) && (!best || nk.length > best.len)) best = { item, len: nk.length };
  return best?.item;
}

/**
 * An answer's tier comes from how many answers are more popular than it:
 * the answers making up the top half of everything people say are common,
 * the next quarter uncommon, and so on down to the last 5 percent.
 */
export const TIER_CUTS = [0.5, 0.75, 0.88, 0.95];
export function tierFor(sharesBefore: number): AnswerTier {
  const i = TIER_CUTS.findIndex((cut) => sharesBefore < cut);
  return (i === -1 ? 4 : i) as AnswerTier;
}

/** A share of answers, like 31% or 0.04%. */
export function sharePercent(share: number) {
  const p = share * 100;
  if (p >= 10) return `${Math.round(p)}%`;
  if (p >= 1) return `${p.toFixed(1)}%`;
  if (p >= 0.01) return `${p.toFixed(2)}%`;
  return "under 0.01%";
}

// ---------------------------------------------------------------- fish

export type Rarity = "common" | "uncommon" | "rare" | "epic" | "legendary" | "mythic";
export const RARITIES: Rarity[] = ["common", "uncommon", "rare", "epic", "legendary", "mythic"];
export const RARITY_COLOR: Record<Rarity, string> = {
  common: "#9aa7ad",
  uncommon: "#4fbf72",
  rare: "#3a8fe0",
  epic: "#9b5de5",
  legendary: "#f0a500",
  mythic: "#ff4fa3",
};

export type Shape = "fish" | "shark" | "hammerhead" | "sword" | "puffer" | "squid" | "ray" | "eel" | "angler" | "krill";

export type Fish = {
  id: string;
  name: string;
  jp: string;
  /** Percent chance of this fish on a cast with a common answer. */
  odds: number;
  rarity: Rarity;
  coins: number;
  shape: Shape;
  /** Back, belly and fin colors. */
  colors: [string, string, string];
  /** How big it swims, relative to a sardine. */
  size: number;
  stripes?: string;
  spots?: string;
  /** Lightest and heaviest you can catch, in kilograms. */
  kg: [number, number];
};

export const FISH: Fish[] = [
  { id: "sardine", name: "Sardine", jp: "イワシ", odds: 24, rarity: "common", coins: 5, shape: "fish", colors: ["#5f7f99", "#dfe9ef", "#8aa3b5"], size: 0.8, spots: "#2f4a60", kg: [0.05, 0.25] },
  { id: "mackerel", name: "Mackerel", jp: "サバ", odds: 20, rarity: "common", coins: 6, shape: "fish", colors: ["#2f6f7a", "#e6eef0", "#5d8d96"], size: 0.95, stripes: "#173f47", kg: [0.3, 1.8] },
  { id: "snapper", name: "Red Snapper", jp: "タイ", odds: 16, rarity: "common", coins: 8, shape: "fish", colors: ["#d9534f", "#f7c6b8", "#e8806a"], size: 1.05, kg: [1, 9] },
  { id: "puffer", name: "Pufferfish", jp: "フグ", odds: 10, rarity: "uncommon", coins: 15, shape: "puffer", colors: ["#d8b34a", "#fbf0c9", "#c79a2c"], size: 0.95, spots: "#6b5320", kg: [0.3, 2.5] },
  { id: "squid", name: "Squid", jp: "イカ", odds: 9, rarity: "uncommon", coins: 18, shape: "squid", colors: ["#e7a3b2", "#fbe4e9", "#d17d92"], size: 1.05, spots: "#b4566d", kg: [0.4, 6] },
  { id: "bass", name: "Sea Bass", jp: "スズキ", odds: 8, rarity: "uncommon", coins: 20, shape: "fish", colors: ["#4d6a4f", "#e5ead9", "#6f8b6a"], size: 1.2, stripes: "#33483a", kg: [1.5, 12] },
  { id: "swordfish", name: "Swordfish", jp: "カジキ", odds: 4, rarity: "rare", coins: 50, shape: "sword", colors: ["#30557d", "#cfdbe6", "#3f6c99"], size: 1.6, kg: [40, 320] },
  { id: "hammerhead", name: "Hammerhead", jp: "シュモクザメ", odds: 3, rarity: "rare", coins: 60, shape: "hammerhead", colors: ["#7c8c99", "#e8edf0", "#6b7c89"], size: 1.7, kg: [80, 450] },
  { id: "manta", name: "Manta Ray", jp: "マンタ", odds: 2, rarity: "rare", coins: 75, shape: "ray", colors: ["#2b3a4f", "#e9eef3", "#1f2a3a"], size: 1.6, kg: [250, 1600] },
  { id: "angler", name: "Anglerfish", jp: "チョウチンアンコウ", odds: 1.5, rarity: "epic", coins: 150, shape: "angler", colors: ["#3b2d3f", "#5b4760", "#2a1f2d"], size: 1.2, kg: [0.8, 11] },
  { id: "oarfish", name: "Oarfish", jp: "リュウグウノツカイ", odds: 1.2, rarity: "epic", coins: 180, shape: "eel", colors: ["#c9d3dc", "#f4f7fa", "#e0384a"], size: 2, kg: [40, 270] },
  { id: "ghost-shark", name: "Ghost Shark", jp: "ギンザメ", odds: 0.8, rarity: "epic", coins: 220, shape: "shark", colors: ["#b8c4e8", "#eef1fb", "#8f9fd6"], size: 1.6, spots: "#ffffff", kg: [1, 6] },
  { id: "coelacanth", name: "Coelacanth", jp: "シーラカンス", odds: 0.25, rarity: "legendary", coins: 600, shape: "fish", colors: ["#1f3e7a", "#5b79b8", "#2b4d91"], size: 1.7, spots: "#dfe8ff", kg: [35, 95] },
  { id: "golden-marlin", name: "Golden Marlin", jp: "金カジキ", odds: 0.15, rarity: "legendary", coins: 800, shape: "sword", colors: ["#d99a00", "#fff1b8", "#f0b400"], size: 1.9, kg: [120, 700] },
  { id: "krillion", name: "The Krillion", jp: "クリリオン", odds: 0.1, rarity: "mythic", coins: 2500, shape: "krill", colors: ["#6a2cff", "#ff6ad5", "#3cf0ff"], size: 2.2, kg: [2000, 9999] },
];

export const fishById = (id: string) => FISH.find((f) => f.id === id);

/** How much more each step of rarity is favored per tier of answer depth. */
const DEPTH_BOOST = 0.18;

/** Each fish's percent chance after a cast with an answer of this tier. */
export function oddsAt(tier: AnswerTier): Map<string, number> {
  const boost = 1 + DEPTH_BOOST * tier;
  const weights = FISH.map((f) => f.odds * boost ** RARITIES.indexOf(f.rarity));
  const total = weights.reduce((a, b) => a + b, 0);
  return new Map(FISH.map((f, i) => [f.id, (weights[i] / total) * 100]));
}

/** Picks a fish for a cast, with rarer fish likelier the deeper the lure went. */
export function rollFish(tier: AnswerTier, random = Math.random): Fish {
  const odds = oddsAt(tier);
  let roll = random() * 100;
  for (const f of FISH) {
    roll -= odds.get(f.id)!;
    if (roll <= 0) return f;
  }
  return FISH[0];
}

/** How heavy this one is: most are on the small side, a few are trophies. */
export function rollWeight(fish: Fish, random = Math.random) {
  const [lo, hi] = fish.kg;
  const kg = lo + (hi - lo) * random() ** 2.2;
  return Math.min(hi, Math.max(lo, Number(kg.toPrecision(kg < 10 ? 2 : 3))));
}
/** Where a weight sits between the fish's lightest and heaviest, 0 to 1. */
export const sizeOf = (fish: Fish, kg: number) => Math.min(1, Math.max(0, (kg - fish.kg[0]) / (fish.kg[1] - fish.kg[0])));
export const formatKg = (kg: number) => (kg < 1 ? `${Math.round(kg * 1000)} g` : `${kg.toLocaleString("en-US")} kg`);

/** Bonus coins for a rarer answer. */
export const ANSWER_BONUS = [0, 2, 5, 12, 30];
export const coinsFor = (fish: Fish, tier: AnswerTier) => fish.coins + ANSWER_BONUS[tier];

export function percent(odds: number) {
  const digits = odds >= 10 ? 0 : odds >= 1 ? 1 : odds >= 0.1 ? 2 : 3;
  return `${Number(odds.toFixed(digits))}%`;
}

export const oneIn = (odds: number) => `1 in ${Math.round(100 / odds).toLocaleString("en-US")}`;
