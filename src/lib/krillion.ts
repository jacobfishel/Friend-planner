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
  { name: "Common answer", share: "Most people say this", color: "#e8f1f2" },
  { name: "Uncommon answer", share: "About 1 in 10 people say this", color: "#8fe3a8" },
  { name: "Rare answer", share: "About 1 in 50 people say this", color: "#7cc4ff" },
  { name: "Very rare answer", share: "About 1 in 200 people say this", color: "#c79bff" },
  { name: "Legendary answer", share: "Almost nobody says this", color: "#ffd25e" },
];

export type Question = { id: string; text: string; tiers: string[][] };

// Each line is one tier, most common first. "a|b" are two ways to say one answer.
const q = (id: string, text: string, ...tiers: string[]): Question => ({
  id,
  text,
  tiers: tiers.map((t) => t.split(",").map((a) => a.trim()).filter(Boolean)),
});

export const QUESTIONS: Question[] = [
  q("ocean", "Name something that lives in the ocean",
    "fish, shark, whale, dolphin, octopus, jellyfish|jelly fish",
    "crab, starfish|sea star, seahorse|sea horse, turtle|sea turtle, lobster, squid, seal, clownfish|clown fish, stingray|sting ray",
    "shrimp, eel, coral, manta ray|manta, sea urchin|urchin, orca|killer whale, sea lion, walrus, clam, oyster, tuna, swordfish, barracuda, anemone|sea anemone, pufferfish|blowfish|puffer, plankton, krill, penguin",
    "narwhal, manatee, sea cucumber, nudibranch, anglerfish|angler fish, hammerhead|hammerhead shark, mussel, scallop, sea otter, barnacle, sardine, marlin, beluga, kelp, seaweed, cuttlefish, hermit crab, sponge|sea sponge, moray eel|moray, sea slug, blue whale, sunfish|mola mola|mola, lionfish, humpback whale|humpback, great white|great white shark, whale shark, halibut, cod, mackerel, flounder",
    "coelacanth, oarfish, giant isopod|isopod, vampire squid, blobfish, dumbo octopus, goblin shark, frilled shark, siphonophore, sea pig, yeti crab, gulper eel, hagfish, sea butterfly, sea angel, tardigrade|water bear, mantis shrimp, leafy sea dragon|sea dragon, dugong, nautilus, horseshoe crab, sea spider, viperfish, lanternfish, sarcastic fringehead, wobbegong, chimaera|ghost shark, lamprey|sea lamprey, comb jelly, man o war|portuguese man o war, giant squid, colossal squid, greenland shark, sea snake, cookiecutter shark, barreleye",
  ),
  q("camping", "Name something you'd pack for a camping trip",
    "tent, sleeping bag, food, water, flashlight",
    "firewood|wood, matches, lighter, cooler, chair|camp chair|chairs, marshmallows|smores, bug spray|insect repellent, sunscreen, lantern, pillow",
    "first aid kit|first aid, axe|hatchet, knife|pocket knife, stove|camp stove, toilet paper, map, compass, rope, headlamp, hot dogs, blanket, water bottle, backpack, sleeping pad, tarp, jacket, snacks",
    "bear spray, water filter, cards|playing cards, guitar, hammock, rain jacket|poncho|raincoat, socks, batteries, fishing pole|fishing rod, binoculars, trash bags, paper towels, coffee, pot|pan|pots and pans, tongs, skewers, duct tape, whistle, sunglasses, hat, charger|power bank, speaker, tent stakes, multitool|multi tool, gloves, beer",
    "bear canister, trowel, carabiner, paracord, fire starter, ferro rod|firesteel, bivy, trekking poles, gaiters, mosquito net, solar charger, satellite messenger|gps, space blanket|emergency blanket, purification tablets|iodine tablets, camp shower, percolator, dutch oven, bear bell, ice axe, crampons, bandana, frisbee, harmonica, telescope, cornhole, ukulele, hammock straps, pie iron, washboard, camp table, foot powder, moleskin",
  ),
  q("japanese", "Name a Japanese food",
    "sushi, ramen, tempura, teriyaki, rice",
    "sashimi, miso soup|miso, udon, edamame, gyoza|dumplings, mochi, bento, wasabi",
    "katsu|tonkatsu|chicken katsu, onigiri|rice ball, yakitori, soba, takoyaki, matcha, curry|japanese curry, karaage, yakisoba, california roll, nori|seaweed, tofu, hibachi",
    "okonomiyaki, unagi|eel, natto, shabu shabu, sukiyaki, donburi, gyudon, katsudon, oyakodon, dango, taiyaki, dorayaki, tamagoyaki, nigiri, temaki|hand roll, pocky, ponzu, wagyu|kobe beef, sake, inari, ramune, wagashi",
    "monjayaki, chawanmushi, oden, nikujaga, kaiseki, fugu|pufferfish, uni|sea urchin, ikura|salmon roe, umeboshi, tsukemono, hiyayakko, kare pan, melonpan|melon pan, castella, warabi mochi, anmitsu, kakigori, zaru soba, hitsumabushi, tonjiru, okayu, ochazuke, shirasu, mentaiko, takuan, chikuwa, kamaboko, omurice, korokke, tamago kake gohan|tkg, sakuramochi, yatsuhashi, imagawayaki",
  ),
  q("fruit", "Name a fruit",
    "apple, banana, orange, strawberry, grape",
    "watermelon, mango, pineapple, peach, pear, cherry, blueberry, lemon, kiwi",
    "raspberry, plum, grapefruit, papaya, coconut, cantaloupe, lime, pomegranate, blackberry, apricot, nectarine, honeydew, cranberry, fig",
    "guava, passion fruit, lychee, dragon fruit|pitaya, persimmon, tangerine, clementine, date, avocado, tomato, starfruit|star fruit, jackfruit, mulberry, gooseberry, kumquat, quince, mandarin, plantain, olive",
    "durian, rambutan, mangosteen, loquat, ackee, cherimoya, salak|snake fruit, feijoa, longan, pawpaw, jabuticaba, yuzu, soursop, tamarind, breadfruit, elderberry, huckleberry, boysenberry, ugli fruit, physalis|ground cherry, sapodilla, medlar, horned melon|kiwano, buddhas hand, miracle fruit, marionberry, cloudberry, lingonberry, acerola, sea buckthorn",
  ),
  q("sport", "Name a sport",
    "football, basketball, baseball, soccer",
    "hockey|ice hockey, tennis, golf, volleyball",
    "swimming, boxing, wrestling, track|track and field, rugby, cricket, lacrosse, softball, pickleball",
    "badminton, ping pong|table tennis, surfing, skiing, snowboarding, skateboarding, bowling, cycling, gymnastics, fencing, water polo, handball, mma, archery, rowing, sailing, rock climbing|climbing, karate, judo, figure skating, diving",
    "curling, polo, sepak takraw, jai alai, hurling, kabaddi, bobsled, luge, skeleton, biathlon, squash, croquet, cornhole, darts, sumo, kendo, korfball, netball, quidditch, underwater hockey, chess boxing, ultimate frisbee|ultimate, disc golf, racquetball, bandy, shinty, pesapallo, kin ball, footvolley, teqball, cheese rolling, toe wrestling, roller derby, dodgeball, bossaball, hapkido",
  ),
  q("hero", "Name a superhero",
    "superman, batman, spider man|spiderman, iron man|ironman, wonder woman",
    "captain america, hulk|the hulk, thor, black panther, flash|the flash, wolverine, aquaman, deadpool",
    "captain marvel, black widow, green lantern, ant man|antman, doctor strange|dr strange, hawkeye, robin, green arrow, cyclops, storm, daredevil, shazam, vision, scarlet witch, star lord|starlord, groot",
    "cyborg, falcon, war machine, silver surfer, nightwing, supergirl, batgirl, catwoman, wasp, rocket|rocket raccoon, ghost rider, punisher, beast, jean grey|phoenix, gambit, rogue, nightcrawler, iceman, she hulk, ms marvel, moon knight, blue beetle, martian manhunter, mister fantastic|mr fantastic, human torch, the thing, invisible woman, hellboy, spawn, invincible, omni man",
    "squirrel girl, booster gold, plastic man, swamp thing, zatanna, raven, beast boy, starfire, static shock|static, blade, luke cage, iron fist, jessica jones, quicksilver, colossus, kitty pryde|shadowcat, cable, domino, hercules, nova, adam warlock, sentry, black bolt, namor, the tick, captain underpants, darkwing duck, frozone, mr incredible, elastigirl, sailor moon, all might, saitama|one punch man, ultraman, kamen rider",
  ),
  q("color", "Name a color",
    "red, blue, green, yellow, purple, orange, black",
    "pink, white, brown, gray|grey",
    "teal, turquoise, magenta, maroon, navy|navy blue, violet, indigo, gold, silver, beige, lavender, tan, cyan",
    "fuchsia, crimson, scarlet, coral, salmon, olive, lime, mint, aqua, burgundy, charcoal, ivory, cream, khaki, plum, peach, mustard, emerald, sapphire, ruby, amber, bronze, copper, rose, lilac, sky blue, royal blue",
    "vermilion|vermillion, chartreuse, cerulean, periwinkle, ochre, puce, mauve, taupe, sienna, umber, sepia, vermeil, celadon, cobalt, ultramarine, viridian, carmine, cinnabar, gamboge, heliotrope, wisteria, amaranth, eggplant|aubergine, mahogany, chestnut, ecru, falu red, xanadu, zaffre, coquelicot, glaucous, smaragdine, fulvous, wenge, isabelline, eburnean",
  ),
  q("country", "Name a country",
    "united states|usa|america|us|united states of america, canada, mexico, china, japan, france, england|uk|united kingdom|britain|great britain",
    "germany, italy, spain, russia, brazil, india, australia",
    "south korea|korea, philippines, ireland, egypt, argentina, greece, sweden, norway, portugal, netherlands|holland, switzerland, cuba, vietnam, thailand, south africa, israel, turkey|turkiye, poland, peru, colombia",
    "chile, new zealand, denmark, finland, iceland, belgium, austria, scotland, wales, jamaica, nigeria, kenya, morocco, ethiopia, indonesia, malaysia, singapore, pakistan, iran, iraq, saudi arabia, ukraine, venezuela, ecuador, bolivia, nepal, mongolia, north korea, taiwan, haiti, dominican republic, puerto rico, czech republic|czechia, hungary, romania, croatia",
    "liechtenstein, andorra, san marino, monaco, vatican city|vatican|holy see, tuvalu, nauru, kiribati, palau, bhutan, eswatini|swaziland, lesotho, djibouti, eritrea, burkina faso, comoros, sao tome and principe, mauritius, seychelles, maldives, brunei, east timor|timor leste, vanuatu, solomon islands, marshall islands, micronesia, suriname, guyana, belize, moldova, montenegro, north macedonia|macedonia, kyrgyzstan, tajikistan, turkmenistan, uzbekistan, kazakhstan, azerbaijan, armenia, georgia, latvia, lithuania, estonia, slovenia, slovakia, luxembourg, malta, cyprus, laos, cambodia, myanmar|burma, sri lanka, bangladesh, oman, qatar, bahrain, kuwait, jordan, lebanon, syria, yemen, sudan, south sudan, chad, niger, mali, mauritania, senegal, gambia, guinea, guinea bissau, sierra leone, liberia, ivory coast|cote divoire, ghana, togo, benin, cameroon, gabon, congo, central african republic, uganda, rwanda, burundi, tanzania, malawi, zambia, zimbabwe, mozambique, botswana, namibia, angola, madagascar, somalia, libya, tunisia, algeria, fiji, samoa, tonga, papua new guinea, paraguay, uruguay, panama, costa rica, nicaragua, honduras, el salvador, guatemala, trinidad and tobago, barbados, bahamas, grenada, dominica, saint lucia, antigua and barbuda, saint kitts and nevis, saint vincent and the grenadines, belarus, bosnia|bosnia and herzegovina, serbia, albania, kosovo, bulgaria, afghanistan, cape verde|cabo verde, equatorial guinea, united arab emirates|uae",
  ),
  q("pizza", "Name a pizza topping",
    "pepperoni, cheese|mozzarella, sausage, mushroom",
    "onion, pepper|green pepper|bell pepper, olive|black olive, bacon, ham, pineapple",
    "jalapeno, chicken, spinach, tomato, beef|ground beef, garlic, basil, anchovy",
    "artichoke, feta, salami, prosciutto, ricotta, bbq chicken, banana pepper, sun dried tomato, arugula, pesto, meatball, corn, eggplant, broccoli, parmesan, red pepper flakes|chili flakes, buffalo chicken, canadian bacon",
    "truffle, egg, potato, shrimp, clam, fig, goat cheese, caper, kimchi, gorgonzola, walnut, pickle, honey|hot honey, mac and cheese, tuna, zucchini, sardine, calamari, brussels sprout, pear, octopus, mango, chorizo, pulled pork, burrata, cauliflower, kale, pistachio, sauerkraut, dill pickle, peanut butter, squid ink, quail egg",
  ),
  q("zoo", "Name an animal you'd see at the zoo",
    "lion, tiger, elephant, giraffe, monkey, bear",
    "zebra, penguin, gorilla, panda, hippo|hippopotamus, rhino|rhinoceros, kangaroo, flamingo, snake",
    "chimpanzee|chimp, polar bear, cheetah, leopard, crocodile, alligator, seal, sea lion, koala, otter, orangutan, camel, ostrich, parrot, wolf",
    "lemur, meerkat, red panda, sloth, tapir, okapi, hyena, warthog, baboon, peacock, tortoise, komodo dragon, jaguar, bison, armadillo, porcupine, emu, gazelle, antelope, capybara, gibbon, wallaby, iguana, llama, alpaca",
    "aardvark, pangolin, binturong, fossa, kinkajou, gharial, axolotl, tamarin, mandrill, cassowary, wombat, tasmanian devil, bongo, gerenuk, serval, caracal, dik dik, takin, saiga, babirusa, quokka, echidna, platypus, hornbill, shoebill, anteater, tuatara, potoo, kiwi, okapi calf, coati, dhole, markhor, numbat",
  ),
];

/** Lowercase letters and digits only, with a trailing plural trimmed. */
function key(text: string) {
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

/** Finds a typed answer on the question's list, forgiving plurals and small typos. */
export function matchAnswer(question: Question, typed: string): { answer: string; tier: AnswerTier } | null {
  const k = key(typed);
  if (k.length < 2) return null;
  const all = question.tiers.flatMap((answers, tier) =>
    answers.map((a) => ({ names: a.split("|"), tier: tier as AnswerTier })),
  );
  const exact = all.find((a) => a.names.some((n) => key(n) === k));
  const found =
    exact ??
    all.find((a) => a.names.some((n) => {
      const nk = key(n);
      const limit = nk.length >= 9 ? 2 : nk.length >= 5 ? 1 : 0;
      return limit > 0 && close(k, nk, limit);
    }));
  return found ? { answer: found.names[0], tier: found.tier } : null;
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
};

export const FISH: Fish[] = [
  { id: "sardine", name: "Sardine", jp: "イワシ", odds: 24, rarity: "common", coins: 5, shape: "fish", colors: ["#5f7f99", "#dfe9ef", "#8aa3b5"], size: 0.8, spots: "#2f4a60" },
  { id: "mackerel", name: "Mackerel", jp: "サバ", odds: 20, rarity: "common", coins: 6, shape: "fish", colors: ["#2f6f7a", "#e6eef0", "#5d8d96"], size: 0.95, stripes: "#173f47" },
  { id: "snapper", name: "Red Snapper", jp: "タイ", odds: 16, rarity: "common", coins: 8, shape: "fish", colors: ["#d9534f", "#f7c6b8", "#e8806a"], size: 1.05 },
  { id: "puffer", name: "Pufferfish", jp: "フグ", odds: 10, rarity: "uncommon", coins: 15, shape: "puffer", colors: ["#d8b34a", "#fbf0c9", "#c79a2c"], size: 0.95, spots: "#6b5320" },
  { id: "squid", name: "Squid", jp: "イカ", odds: 9, rarity: "uncommon", coins: 18, shape: "squid", colors: ["#e7a3b2", "#fbe4e9", "#d17d92"], size: 1.05, spots: "#b4566d" },
  { id: "bass", name: "Sea Bass", jp: "スズキ", odds: 8, rarity: "uncommon", coins: 20, shape: "fish", colors: ["#4d6a4f", "#e5ead9", "#6f8b6a"], size: 1.2, stripes: "#33483a" },
  { id: "swordfish", name: "Swordfish", jp: "カジキ", odds: 4, rarity: "rare", coins: 50, shape: "sword", colors: ["#30557d", "#cfdbe6", "#3f6c99"], size: 1.6 },
  { id: "hammerhead", name: "Hammerhead", jp: "シュモクザメ", odds: 3, rarity: "rare", coins: 60, shape: "hammerhead", colors: ["#7c8c99", "#e8edf0", "#6b7c89"], size: 1.7 },
  { id: "manta", name: "Manta Ray", jp: "マンタ", odds: 2, rarity: "rare", coins: 75, shape: "ray", colors: ["#2b3a4f", "#e9eef3", "#1f2a3a"], size: 1.6 },
  { id: "angler", name: "Anglerfish", jp: "チョウチンアンコウ", odds: 1.5, rarity: "epic", coins: 150, shape: "angler", colors: ["#3b2d3f", "#5b4760", "#2a1f2d"], size: 1.2 },
  { id: "oarfish", name: "Oarfish", jp: "リュウグウノツカイ", odds: 1.2, rarity: "epic", coins: 180, shape: "eel", colors: ["#c9d3dc", "#f4f7fa", "#e0384a"], size: 2 },
  { id: "ghost-shark", name: "Ghost Shark", jp: "ギンザメ", odds: 0.8, rarity: "epic", coins: 220, shape: "shark", colors: ["#b8c4e8", "#eef1fb", "#8f9fd6"], size: 1.6, spots: "#ffffff" },
  { id: "coelacanth", name: "Coelacanth", jp: "シーラカンス", odds: 0.25, rarity: "legendary", coins: 600, shape: "fish", colors: ["#1f3e7a", "#5b79b8", "#2b4d91"], size: 1.7, spots: "#dfe8ff" },
  { id: "golden-marlin", name: "Golden Marlin", jp: "金カジキ", odds: 0.15, rarity: "legendary", coins: 800, shape: "sword", colors: ["#d99a00", "#fff1b8", "#f0b400"], size: 1.9 },
  { id: "krillion", name: "The Krillion", jp: "クリリオン", odds: 0.1, rarity: "mythic", coins: 2500, shape: "krill", colors: ["#6a2cff", "#ff6ad5", "#3cf0ff"], size: 2.2 },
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

/** Bonus coins for a rarer answer. */
export const ANSWER_BONUS = [0, 2, 5, 12, 30];
export const coinsFor = (fish: Fish, tier: AnswerTier) => fish.coins + ANSWER_BONUS[tier];

export function percent(odds: number) {
  const digits = odds >= 10 ? 0 : odds >= 1 ? 1 : odds >= 0.1 ? 2 : 3;
  return `${Number(odds.toFixed(digits))}%`;
}

export const oneIn = (odds: number) => `1 in ${Math.round(100 / odds).toLocaleString("en-US")}`;
