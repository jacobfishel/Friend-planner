// How to recognize a right answer that isn't on a list, from its Wikipedia
// short description: it needs one of the category's words, and for a group
// question one of the group's words too ("City in California, United States").
// Questions with no entry here only take answers from their list.

const FOOD = ["dish", "food", "soup", "dessert", "pastry", "bread", "sauce", "cake", "noodle", "snack", "pasta", "cuisine", "sweet", "stew", "dumpling", "salad", "sandwich", "pancake", "rice", "curry", "drink", "beverage", "condiment"];

export default {
  country: {
    words: ["country", "sovereign state", "island nation", "nation in", "state in"],
    groups: {
      africa: ["Africa"], asia: ["Asia", "Middle East"], europe: ["Europe"],
      namerica: ["North America", "Caribbean", "Central America"], samerica: ["South America"],
      oceania: ["Oceania", "Pacific", "Polynesia", "Melanesia", "Micronesia"],
    },
  },
  state: { words: ["U.S. state", "state of the United States"] },
  capital: { words: ["capital"] },
  city: {
    words: ["city", "town", "municipality", "metropolis", "borough", "county seat", "capital", "village", "commune", "suburb"],
    groups: {
      us: ["United States", "U.S."], japan: ["Japan"], canada: ["Canada"],
      uk: ["England", "Scotland", "Wales", "Northern Ireland", "United Kingdom"],
      india: ["India"], china: ["China"], mexico: ["Mexico"], australia: ["Australia"],
    },
  },
  river: { words: ["river", "tributary"] },
  mountain: { words: ["mountain", "peak", "volcano", "massif", "summit", "stratovolcano"] },
  island: { words: ["island", "archipelago", "atoll"] },
  "body-of-water": { words: ["lake", "sea", "ocean", "bay", "gulf", "strait", "lagoon", "reservoir", "sound"] },
  desert: { words: ["desert"] },
  animal: {
    words: ["species", "genus", "family of", "mammal", "bird", "fish", "reptile", "amphibian", "insect", "animal", "subspecies", "order of"],
    groups: {
      mammal: ["mammal"], bird: ["bird"], fish: ["fish", "shark", "ray"],
      reptile: ["reptile", "snake", "lizard", "turtle", "frog", "toad", "amphibian", "salamander", "crocodil", "tortoise", "gecko"],
      insect: ["insect", "beetle", "moth", "butterfly", "spider", "arachnid", "bee", "ant", "fly", "wasp", "bug"],
      dinosaur: ["dinosaur", "pterosaur", "theropod", "sauropod"],
    },
  },
  dog: { words: ["dog breed", "breed of dog"] },
  cat: { words: ["cat breed", "breed of cat", "breed of domestic cat"] },
  flower: { words: ["flower", "flowering plant", "species of plant", "genus of plant", "plant"] },
  tree: { words: ["tree", "conifer", "palm"] },
  gem: { words: ["gemstone", "mineral", "gem"] },
  element: { words: ["chemical element"] },
  fruit: { words: ["fruit", "berry", "citrus", "cultivar", "melon"] },
  vegetable: { words: ["vegetable", "edible"] },
  spice: { words: ["spice", "herb", "seasoning", "condiment"] },
  dish: {
    words: FOOD,
    groups: {
      italian: ["Italian", "Italy"], mexican: ["Mexican", "Mexico"], japanese: ["Japanese", "Japan"],
      chinese: ["Chinese", "China", "Cantonese", "Sichuan"], indian: ["Indian", "India"],
      american: ["American", "United States"], korean: ["Korean", "Korea"], thai: ["Thai", "Thailand"],
      french: ["French", "France"],
    },
  },
  dessert: { words: ["dessert", "cake", "pastry", "pudding", "confection", "cookie", "biscuit", "sweet", "pie", "ice cream", "tart"] },
  candy: { words: ["candy", "confection", "chocolate bar", "chewing gum", "brand of"] },
  drink: { words: ["drink", "beverage"], groups: { cocktail: ["cocktail"], soda: ["soft drink", "soda", "brand"], hot: ["tea", "coffee", "hot"] } },
  cheese: { words: ["cheese"] },
  fastfood: { words: ["restaurant", "fast food", "fast-food", "chain"] },
  pasta: { words: ["pasta"] },
  carbrand: { words: ["automobile", "car", "vehicle manufacturer", "automaker", "motor"] },
  instrument: { words: ["instrument"] },
  game: { words: ["board game", "card game", "tabletop game"] },
  language: { words: ["language"] },
  currency: { words: ["currency"] },
  myth: {
    words: ["god", "goddess", "deity", "mythology", "mythical", "legendary", "creature", "folklore", "spirit", "cryptid", "monster", "titan"],
    groups: { greek: ["Greek"], roman: ["Roman"], norse: ["Norse"], egyptian: ["Egyptian"], japanese: ["Japanese"], creature: ["creature", "mythical", "legendary", "folklore", "cryptid", "monster"] },
  },
  hero: { words: ["superhero", "comic", "Marvel", "DC "] },
  company: { words: ["company", "brand", "corporation", "manufacturer", "retailer"], groups: { tech: ["technology", "software", "electronics", "internet", "computer"], clothing: ["clothing", "fashion", "footwear", "apparel", "sportswear", "shoe"] } },
};

/** Questions that read badly or are too hard; the everyday lists cover them better. */
export const SKIP = new Set(["kitchen", "bathroom", "landform", "jpword", "programming", "subject"]);
