// Shared helpers for the Krillion data scripts.

export const FILES = ["more", "places", "nature", "food", "things", "culture", "everyday", "fun"];

export async function loadCategories() {
  const all = [];
  for (const f of FILES) all.push(...(await import(`./${f}.mjs`)).default);
  return all;
}

// "Name|alias|alias@Wikipedia title" -> { name, aliases, title }
export function parseEntry(raw) {
  const [names, title] = raw.trim().split("@");
  const [name, ...aliases] = names.split("|").map(s => s.trim()).filter(Boolean);
  return { name, aliases, title: (title ?? name).trim() };
}

// Places named in article titles after a comma ("Irvine, California"), so a
// list can be split on ", " without cutting those titles in two.
const REGIONS = new Set([
  "Alabama", "Alaska", "Arizona", "Arkansas", "California", "Colorado", "Connecticut", "Delaware", "Florida", "Georgia",
  "Hawaii", "Idaho", "Illinois", "Indiana", "Iowa", "Kansas", "Kentucky", "Louisiana", "Maine", "Maryland", "Massachusetts",
  "Michigan", "Minnesota", "Mississippi", "Missouri", "Montana", "Nebraska", "Nevada", "New Hampshire", "New Jersey",
  "New Mexico", "New York", "North Carolina", "North Dakota", "Ohio", "Oklahoma", "Oregon", "Pennsylvania", "Rhode Island",
  "South Carolina", "South Dakota", "Tennessee", "Texas", "Utah", "Vermont", "Virginia", "Washington", "West Virginia",
  "Wisconsin", "Wyoming", "Ontario", "Quebec", "Alberta", "British Columbia", "Manitoba", "Saskatchewan", "Nova Scotia",
  "New Brunswick", "Newfoundland and Labrador", "Bahia", "Rio Grande do Norte", "São Paulo", "Espírito Santo", "Roraima",
  "Tocantins", "Acre", "Sicily", "Spain", "England", "Somerset", "Lancashire", "Kanagawa", "Gifu", "Nagano", "Mie",
  "Yucatán", "Guanajuato", "Veracruz", "Baja California Sur", "Northern Territory", "Queensland", "New South Wales",
  "Tasmania", "Western Australia", "Victoria", "D.C.", "Seychelles", "Comoros", "Jamaica", "Bahamas", "Guyana", "Scotland", "Croatia", "Rome",
]);

/** A list's entries: "A, B@B, Texas, C" -> ["A", "B@B, Texas", "C"]. */
export function splitList(list) {
  const out = [];
  for (const piece of list.split(", ")) {
    const prev = out.at(-1);
    const title = prev?.includes("@") ? prev.split("@")[1] : null;
    if (title && !/[,(]/.test(title) && !/[@|]/.test(piece) && REGIONS.has(piece.trim())) out[out.length - 1] = `${prev}, ${piece}`;
    else out.push(piece);
  }
  return out;
}
