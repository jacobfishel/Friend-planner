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

export type Rarity = "common" | "uncommon" | "rare" | "epic" | "legendary" | "mythic" | "secret";
export const RARITIES: Rarity[] = ["common", "uncommon", "rare", "epic", "legendary", "mythic", "secret"];
export const RARITY_COLOR: Record<Rarity, string> = {
  common: "#9aa7ad",
  uncommon: "#4fbf72",
  rare: "#3a8fe0",
  epic: "#9b5de5",
  legendary: "#f0a500",
  mythic: "#ff4fa3",
  secret: "#14d9c4",
};

export type Shape =
  | "fish" | "shark" | "hammerhead" | "sword" | "puffer" | "squid" | "ray" | "eel" | "angler" | "krill"
  | "jelly" | "crab" | "octopus" | "seahorse" | "turtle" | "whale" | "sunfish" | "boot" | "bottle" | "chest";

/**
 * How it fights once hooked. Runners make long runs, thrashers short sharp
 * ones, divers pull down hard, and lazy things (boots, chests) just hang there.
 */
export type FightStyle = "steady" | "runner" | "thrasher" | "diver" | "lazy";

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
  fight?: FightStyle;
  /** Not a fish: junk or treasure. */
  thing?: boolean;
};

export const FISH: Fish[] = [
  // common: 48%
  { id: "sardine", name: "Sardine", jp: "イワシ", odds: 10, rarity: "common", coins: 5, shape: "fish", colors: ["#5f7f99", "#dfe9ef", "#8aa3b5"], size: 0.8, spots: "#2f4a60", kg: [0.05, 0.25], fight: "thrasher" },
  { id: "mackerel", name: "Mackerel", jp: "サバ", odds: 9, rarity: "common", coins: 6, shape: "fish", colors: ["#2f6f7a", "#e6eef0", "#5d8d96"], size: 0.95, stripes: "#173f47", kg: [0.3, 1.8], fight: "thrasher" },
  { id: "snapper", name: "Red Snapper", jp: "タイ", odds: 7, rarity: "common", coins: 8, shape: "fish", colors: ["#d9534f", "#f7c6b8", "#e8806a"], size: 1.05, kg: [1, 9] },
  { id: "anchovy", name: "Anchovy", jp: "カタクチイワシ", odds: 6, rarity: "common", coins: 4, shape: "fish", colors: ["#6f8fa6", "#eef3f6", "#9db3c2"], size: 0.65, kg: [0.02, 0.06], fight: "thrasher" },
  { id: "herring", name: "Herring", jp: "ニシン", odds: 5, rarity: "common", coins: 5, shape: "fish", colors: ["#4b6f8f", "#e9eef2", "#7d98ae"], size: 0.85, kg: [0.1, 0.7] },
  { id: "boot", name: "Old Boot", jp: "古いブーツ", odds: 4, rarity: "common", coins: 1, shape: "boot", colors: ["#5a3d2b", "#7a5a43", "#3a271b"], size: 0.8, kg: [0.3, 1.2], fight: "lazy", thing: true },
  { id: "moon-jelly", name: "Moon Jelly", jp: "ミズクラゲ", odds: 4, rarity: "common", coins: 7, shape: "jelly", colors: ["#cfe3f5", "#f3f8fd", "#a9c8e6"], size: 0.9, kg: [0.1, 2], fight: "lazy" },
  { id: "crab", name: "Red Crab", jp: "カニ", odds: 3, rarity: "common", coins: 9, shape: "crab", colors: ["#d2452f", "#f3a58f", "#a8301f"], size: 0.85, kg: [0.2, 3], fight: "diver" },
  // uncommon: 28%
  { id: "puffer", name: "Pufferfish", jp: "フグ", odds: 5, rarity: "uncommon", coins: 15, shape: "puffer", colors: ["#d8b34a", "#fbf0c9", "#c79a2c"], size: 0.95, spots: "#6b5320", kg: [0.3, 2.5] },
  { id: "squid", name: "Squid", jp: "イカ", odds: 5, rarity: "uncommon", coins: 18, shape: "squid", colors: ["#e7a3b2", "#fbe4e9", "#d17d92"], size: 1.05, spots: "#b4566d", kg: [0.4, 6], fight: "runner" },
  { id: "bass", name: "Sea Bass", jp: "スズキ", odds: 4, rarity: "uncommon", coins: 20, shape: "fish", colors: ["#4d6a4f", "#e5ead9", "#6f8b6a"], size: 1.2, stripes: "#33483a", kg: [1.5, 12] },
  { id: "flounder", name: "Flounder", jp: "ヒラメ", odds: 3, rarity: "uncommon", coins: 16, shape: "fish", colors: ["#8a7456", "#efe4cf", "#a68e6d"], size: 1.1, spots: "#5e4a33", kg: [0.5, 8], fight: "diver" },
  { id: "octopus", name: "Octopus", jp: "タコ", odds: 3, rarity: "uncommon", coins: 22, shape: "octopus", colors: ["#c0553f", "#f2b8a5", "#9c3e2c"], size: 1, spots: "#f7d2c4", kg: [1, 15], fight: "diver" },
  { id: "salmon", name: "Salmon", jp: "サケ", odds: 3, rarity: "uncommon", coins: 24, shape: "fish", colors: ["#56738f", "#f4c9b3", "#7d93a8"], size: 1.25, spots: "#2d3e50", kg: [2, 30], fight: "runner" },
  { id: "clownfish", name: "Clownfish", jp: "カクレクマノミ", odds: 2.5, rarity: "uncommon", coins: 20, shape: "fish", colors: ["#ff7a1a", "#ffb36b", "#1d1d1d"], size: 0.7, stripes: "#ffffff", kg: [0.05, 0.25], fight: "thrasher" },
  { id: "seahorse", name: "Seahorse", jp: "タツノオトシゴ", odds: 2.5, rarity: "uncommon", coins: 25, shape: "seahorse", colors: ["#f0a63a", "#ffe1a8", "#d9862a"], size: 0.8, kg: [0.01, 0.05], fight: "lazy" },
  // rare: 13.5%
  { id: "swordfish", name: "Swordfish", jp: "カジキ", odds: 2.5, rarity: "rare", coins: 50, shape: "sword", colors: ["#30557d", "#cfdbe6", "#3f6c99"], size: 1.6, kg: [40, 320], fight: "runner" },
  { id: "tuna", name: "Bluefin Tuna", jp: "クロマグロ", odds: 2, rarity: "rare", coins: 60, shape: "fish", colors: ["#1d3a63", "#dfe6ee", "#e0b23a"], size: 1.6, kg: [20, 680], fight: "runner" },
  { id: "hammerhead", name: "Hammerhead", jp: "シュモクザメ", odds: 2, rarity: "rare", coins: 60, shape: "hammerhead", colors: ["#7c8c99", "#e8edf0", "#6b7c89"], size: 1.7, kg: [80, 450], fight: "thrasher" },
  { id: "manta", name: "Manta Ray", jp: "マンタ", odds: 1.5, rarity: "rare", coins: 75, shape: "ray", colors: ["#2b3a4f", "#e9eef3", "#1f2a3a"], size: 1.6, kg: [250, 1600], fight: "diver" },
  { id: "turtle", name: "Sea Turtle", jp: "ウミガメ", odds: 1.5, rarity: "rare", coins: 70, shape: "turtle", colors: ["#5d7a3a", "#d9c99a", "#7b9a4f"], size: 1.3, kg: [30, 400], fight: "diver" },
  { id: "bottle", name: "Message in a Bottle", jp: "ボトルメール", odds: 1.5, rarity: "rare", coins: 45, shape: "bottle", colors: ["#7fc7a8", "#d8f2e6", "#c8a26a"], size: 0.8, kg: [0.5, 1.5], fight: "lazy", thing: true },
  { id: "lionfish", name: "Lionfish", jp: "ミノカサゴ", odds: 1.5, rarity: "rare", coins: 55, shape: "fish", colors: ["#b0442f", "#f6dccf", "#e9a08e"], size: 1, stripes: "#fff3ea", kg: [0.3, 1.4], fight: "thrasher" },
  { id: "barracuda", name: "Barracuda", jp: "カマス", odds: 1, rarity: "rare", coins: 65, shape: "eel", colors: ["#6f8796", "#e6edf1", "#4d6371"], size: 1.4, spots: "#2f3e47", kg: [3, 50], fight: "runner" },
  // epic: 6.6%
  { id: "angler", name: "Anglerfish", jp: "チョウチンアンコウ", odds: 1.2, rarity: "epic", coins: 150, shape: "angler", colors: ["#3b2d3f", "#5b4760", "#2a1f2d"], size: 1.2, kg: [0.8, 11], fight: "diver" },
  { id: "oarfish", name: "Oarfish", jp: "リュウグウノツカイ", odds: 1, rarity: "epic", coins: 180, shape: "eel", colors: ["#c9d3dc", "#f4f7fa", "#e0384a"], size: 2, kg: [40, 270], fight: "runner" },
  { id: "sunfish", name: "Ocean Sunfish", jp: "マンボウ", odds: 0.9, rarity: "epic", coins: 170, shape: "sunfish", colors: ["#8d9aa6", "#e8edf1", "#6c7986"], size: 1.8, kg: [250, 2300], fight: "lazy" },
  { id: "ghost-shark", name: "Ghost Shark", jp: "ギンザメ", odds: 0.8, rarity: "epic", coins: 220, shape: "shark", colors: ["#b8c4e8", "#eef1fb", "#8f9fd6"], size: 1.6, spots: "#ffffff", kg: [1, 6] },
  { id: "giant-octopus", name: "Giant Pacific Octopus", jp: "ミズダコ", odds: 0.8, rarity: "epic", coins: 200, shape: "octopus", colors: ["#8e2f4f", "#e7a1b8", "#6d2039"], size: 1.7, spots: "#f4c7d6", kg: [10, 70], fight: "diver" },
  { id: "chest", name: "Treasure Chest", jp: "宝箱", odds: 0.7, rarity: "epic", coins: 250, shape: "chest", colors: ["#8a5a2b", "#c9944f", "#f0c040"], size: 1.1, kg: [20, 150], fight: "lazy", thing: true },
  { id: "blobfish", name: "Blobfish", jp: "ニュウドウカジカ", odds: 0.6, rarity: "epic", coins: 160, shape: "puffer", colors: ["#e8a6a6", "#f8d6d6", "#d38b8b"], size: 1, kg: [0.5, 4], fight: "lazy" },
  { id: "great-white", name: "Great White Shark", jp: "ホホジロザメ", odds: 0.6, rarity: "epic", coins: 240, shape: "shark", colors: ["#5f6f7c", "#f1f3f5", "#4d5b67"], size: 2, kg: [500, 2200], fight: "thrasher" },
  // legendary: 2.9%
  { id: "coelacanth", name: "Coelacanth", jp: "シーラカンス", odds: 0.45, rarity: "legendary", coins: 600, shape: "fish", colors: ["#1f3e7a", "#5b79b8", "#2b4d91"], size: 1.7, spots: "#dfe8ff", kg: [35, 95], fight: "diver" },
  { id: "whale-shark", name: "Whale Shark", jp: "ジンベエザメ", odds: 0.4, rarity: "legendary", coins: 700, shape: "shark", colors: ["#33506b", "#e3e9ee", "#2a4259"], size: 2.3, spots: "#f2f6fa", kg: [5000, 20000], fight: "runner" },
  { id: "giant-squid", name: "Giant Squid", jp: "ダイオウイカ", odds: 0.4, rarity: "legendary", coins: 750, shape: "squid", colors: ["#b8463a", "#f0b1a5", "#8f2f25"], size: 2.2, spots: "#6e1f17", kg: [100, 275], fight: "diver" },
  { id: "golden-marlin", name: "Golden Marlin", jp: "金カジキ", odds: 0.35, rarity: "legendary", coins: 800, shape: "sword", colors: ["#d99a00", "#fff1b8", "#f0b400"], size: 1.9, kg: [120, 700], fight: "runner" },
  { id: "orca", name: "Orca", jp: "シャチ", odds: 0.35, rarity: "legendary", coins: 850, shape: "whale", colors: ["#15181d", "#f5f7f9", "#15181d"], size: 2.3, kg: [2000, 6000], fight: "thrasher" },
  { id: "crystal-jelly", name: "Crystal Jellyfish", jp: "オワンクラゲ", odds: 0.35, rarity: "legendary", coins: 650, shape: "jelly", colors: ["#9ff7ff", "#e9fdff", "#5ee0ff"], size: 1.3, kg: [1, 20], fight: "lazy" },
  { id: "narwhal", name: "Narwhal", jp: "イッカク", odds: 0.3, rarity: "legendary", coins: 900, shape: "whale", colors: ["#7d8b99", "#e6ebef", "#5f6c79"], size: 2.1, spots: "#4d5966", kg: [800, 1600], fight: "runner" },
  { id: "golden-turtle", name: "Golden Turtle", jp: "金の亀", odds: 0.3, rarity: "legendary", coins: 880, shape: "turtle", colors: ["#d99a00", "#fff1b8", "#f0b400"], size: 1.5, kg: [50, 300], fight: "diver" },
  // mythic: 0.9%
  { id: "leviathan", name: "Leviathan", jp: "リヴァイアサン", odds: 0.25, rarity: "mythic", coins: 1800, shape: "eel", colors: ["#0f4c5c", "#7fe3d0", "#ff6a3d"], size: 2.6, spots: "#c9fff4", kg: [10000, 60000], fight: "runner" },
  { id: "kraken", name: "Kraken", jp: "クラーケン", odds: 0.22, rarity: "mythic", coins: 2000, shape: "octopus", colors: ["#3b1f5c", "#b78ce0", "#24113d"], size: 2.6, spots: "#e7d2ff", kg: [8000, 40000], fight: "diver" },
  { id: "sea-dragon", name: "Ryūgū Sea Dragon", jp: "竜宮の竜", odds: 0.18, rarity: "mythic", coins: 2200, shape: "seahorse", colors: ["#1f8a5b", "#bff5c9", "#ffd25e"], size: 2.2, kg: [3000, 15000], fight: "thrasher" },
  { id: "phantom-manta", name: "Phantom Manta", jp: "幻のマンタ", odds: 0.15, rarity: "mythic", coins: 2300, shape: "ray", colors: ["#5d2bd9", "#e0d4ff", "#2b0f73"], size: 2.4, kg: [1500, 4000], fight: "runner" },
  { id: "abyss-angler", name: "Abyssal Angler", jp: "深淵のアンコウ", odds: 0.1, rarity: "mythic", coins: 2400, shape: "angler", colors: ["#0b0a1f", "#2c1f5c", "#3cf0ff"], size: 1.9, kg: [50, 400], fight: "diver" },
  // secret: 0.1%
  { id: "krillion", name: "The Krillion", jp: "クリリオン", odds: 0.05, rarity: "secret", coins: 3500, shape: "krill", colors: ["#6a2cff", "#ff6ad5", "#3cf0ff"], size: 2.2, kg: [2000, 9999], fight: "runner" },
  { id: "moon-whale", name: "Moon Whale", jp: "月のクジラ", odds: 0.03, rarity: "secret", coins: 4000, shape: "whale", colors: ["#1b2a5c", "#f3f0d8", "#ffe9a3"], size: 2.8, spots: "#fff8d6", kg: [50000, 99999], fight: "diver" },
  { id: "bllardfish", name: "The Bllardfish", jp: "ブラードフィッシュ", odds: 0.02, rarity: "secret", coins: 4500, shape: "fish", colors: ["#111111", "#f5f5f5", "#e63946"], size: 1.6, stripes: "#ffd25e", kg: [7, 77], fight: "thrasher" },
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

/** Most coins one catch can be worth (the database allows up to 5,000). */
export const MAX_COINS = 5000;
/** Each fish landed in a row adds a quarter more coins, up to double. */
export const streakBonus = (streak: number) => 1 + 0.25 * Math.min(4, Math.max(0, Math.floor(streak)));
/** Setting the hook the moment it bites is worth a quarter more. */
export const PERFECT_BONUS = 1.25;
/** What a catch pays, with the answer's bonus, the streak and a perfect hook. */
export function payout(fish: Fish, tier: AnswerTier, streak = 0, perfect = false) {
  return Math.min(MAX_COINS, Math.round(coinsFor(fish, tier) * streakBonus(streak) * (perfect ? PERFECT_BONUS : 1)));
}

export function percent(odds: number) {
  const digits = odds >= 10 ? 0 : odds >= 1 ? 1 : odds >= 0.1 ? 2 : 3;
  return `${Number(odds.toFixed(digits))}%`;
}

export const oneIn = (odds: number) => `1 in ${Math.round(100 / odds).toLocaleString("en-US")}`;
