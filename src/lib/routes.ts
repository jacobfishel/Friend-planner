export type Motif = "peaks" | "canyon" | "coast" | "forest" | "lake";

export type Route = {
  slug: string;
  name: string;
  region: string;
  state: string;
  miles: number;
  nights: string;
  season: string;
  /** Months (1-12) when the route is normally in shape. */
  months: number[];
  effort: "Moderate" | "Hard" | "Very hard";
  permit: string;
  about: string;
  lat: number;
  lng: number;
  link: string;
  motif: Motif;
  /** NPS park code, used for closure alerts. */
  park?: string;
};

const span = (from: number, to: number): number[] =>
  from <= to
    ? Array.from({ length: to - from + 1 }, (_, i) => from + i)
    : [...span(from, 12), ...span(1, to)];

/** A hand-picked starter shelf. Distances are approximate; the official page wins. */
export const routes: Route[] = [
  { slug: "four-pass-loop", name: "Four Pass Loop", region: "Maroon Bells, Colorado", state: "CO", miles: 27, nights: "2 to 3", season: "July to September", months: span(7, 9), effort: "Very hard", permit: "Overnight permit, booked ahead", about: "Four passes above 12,000 feet around the Maroon Bells, with a wildflower basin between each one.", lat: 39.0708, lng: -106.989, link: "https://www.recreation.gov/permits/4675333", motif: "peaks" },
  { slug: "teton-crest", name: "Teton Crest Trail", region: "Grand Teton, Wyoming", state: "WY", miles: 40, nights: "3 to 4", season: "Late July to September", months: span(7, 9), effort: "Hard", permit: "Backcountry permit, released in January", about: "High shelves and alpine basins on the quiet side of the Tetons, with the Grand in view for days.", lat: 43.692, lng: -110.85, link: "https://www.nps.gov/grte/planyourvisit/back.htm", motif: "peaks", park: "grte" },
  { slug: "wonderland", name: "Wonderland Trail", region: "Mount Rainier, Washington", state: "WA", miles: 93, nights: "8 to 12", season: "Late July to September", months: span(7, 9), effort: "Very hard", permit: "Wilderness permit, early-access lottery", about: "A full lap of Mount Rainier through rainforest, river crossings and glacier views.", lat: 46.7858, lng: -121.735, link: "https://www.nps.gov/mora/planyourvisit/the-wonderland-trail.htm", motif: "forest", park: "mora" },
  { slug: "enchantments", name: "The Enchantments", region: "Leavenworth, Washington", state: "WA", miles: 19, nights: "2 to 3", season: "July to October", months: span(7, 10), effort: "Very hard", permit: "Overnight permit, lottery", about: "Granite, goats and a chain of blue lakes, with larches that turn gold in early October.", lat: 47.478, lng: -120.797, link: "https://www.recreation.gov/permits/233273", motif: "lake" },
  { slug: "olympic-south-coast", name: "Olympic South Coast", region: "Olympic, Washington", state: "WA", miles: 17, nights: "2 to 3", season: "May to September", months: span(5, 9), effort: "Moderate", permit: "Wilderness permit", about: "Sea stacks, tide pools and rope ladders over the headlands. You walk by the tide table.", lat: 47.8906, lng: -124.599, link: "https://www.nps.gov/olym/planyourvisit/south-coast-route.htm", motif: "coast", park: "olym" },
  { slug: "lost-coast", name: "Lost Coast Trail", region: "King Range, California", state: "CA", miles: 25, nights: "2 to 3", season: "May to September", months: span(5, 9), effort: "Moderate", permit: "Overnight permit, booked ahead", about: "Black sand and cobbles below the King Range. Some stretches are only passable at low tide.", lat: 40.2892, lng: -124.356, link: "https://www.blm.gov/visit/lost-coast-trail", motif: "coast" },
  { slug: "rae-lakes", name: "Rae Lakes Loop", region: "Kings Canyon, California", state: "CA", miles: 41, nights: "4 to 5", season: "July to September", months: span(7, 9), effort: "Hard", permit: "Wilderness permit, quota season", about: "Up one granite canyon, over Glen Pass at nearly 12,000 feet, and down another.", lat: 36.7946, lng: -118.583, link: "https://www.nps.gov/seki/planyourvisit/rae-lakes-loop.htm", motif: "lake", park: "seki" },
  { slug: "trans-catalina", name: "Trans-Catalina Trail", region: "Catalina Island, California", state: "CA", miles: 38, nights: "3 to 4", season: "October to May", months: span(10, 5), effort: "Moderate", permit: "Free hiking permit, paid campsites", about: "Take the ferry from the mainland, then cross the island by ridgeline, with a burger stop at the airport.", lat: 33.3428, lng: -118.3282, link: "https://catalinaconservancy.org/", motif: "coast" },
  { slug: "kaibab-bright-angel", name: "South Kaibab to Bright Angel", region: "Grand Canyon, Arizona", state: "AZ", miles: 17, nights: "1 to 2", season: "October to April", months: span(10, 4), effort: "Hard", permit: "Backcountry permit, lottery", about: "Down the ridge to the Colorado River, a night at the bottom, and up by way of the creek.", lat: 36.053, lng: -112.0839, link: "https://www.nps.gov/grca/planyourvisit/backcountry-permit.htm", motif: "canyon", park: "grca" },
  { slug: "zion-narrows", name: "Zion Narrows, top down", region: "Zion, Utah", state: "UT", miles: 16, nights: "1", season: "June to October", months: span(6, 10), effort: "Hard", permit: "Wilderness permit", about: "Two days walking in the Virgin River between walls a thousand feet high. Watch for flash floods.", lat: 37.3853, lng: -112.8373, link: "https://www.nps.gov/zion/planyourvisit/thenarrows.htm", motif: "canyon", park: "zion" },
  { slug: "paria-canyon", name: "Paria Canyon", region: "Vermilion Cliffs, Utah and Arizona", state: "UT", miles: 38, nights: "3 to 4", season: "April, May and October", months: [4, 5, 10], effort: "Moderate", permit: "Overnight permit, booked ahead", about: "Ankle-deep water and red walls all the way to Lees Ferry, with arches up the side canyons.", lat: 37.001, lng: -111.866, link: "https://www.blm.gov/visit/paria-canyon-vermilion-cliffs-wilderness", motif: "canyon" },
  { slug: "pictured-rocks", name: "Pictured Rocks Lakeshore", region: "Upper Peninsula, Michigan", state: "MI", miles: 42, nights: "3 to 4", season: "June to September", months: span(6, 9), effort: "Moderate", permit: "Backcountry permit, booked ahead", about: "Painted sandstone cliffs and empty beaches along Lake Superior, on part of the North Country Trail.", lat: 46.5646, lng: -86.3163, link: "https://www.nps.gov/piro/planyourvisit/backcountry.htm", motif: "lake", park: "piro" },
  { slug: "isle-royale", name: "Greenstone Ridge", region: "Isle Royale, Michigan", state: "MI", miles: 42, nights: "4 to 5", season: "June to September", months: span(6, 9), effort: "Moderate", permit: "Camping permit on arrival for small groups", about: "The spine of a roadless island in Lake Superior. Ferry or seaplane in, moose and loons once you are there.", lat: 48.0, lng: -88.83, link: "https://www.nps.gov/isro/planyourvisit/camping.htm", motif: "forest", park: "isro" },
  { slug: "eagle-rock", name: "Eagle Rock Loop", region: "Ouachita Mountains, Arkansas", state: "AR", miles: 27, nights: "2 to 3", season: "October to May", months: span(10, 5), effort: "Hard", permit: "None", about: "Creek crossings and a run of steep ridges along the Little Missouri River. Check the forecast; the creeks rise fast.", lat: 34.379, lng: -93.878, link: "https://www.fs.usda.gov/r08/ouachita/recreation/eagle-rock-loop", motif: "forest" },
  { slug: "art-loeb", name: "Art Loeb Trail", region: "Pisgah, North Carolina", state: "NC", miles: 30, nights: "2 to 3", season: "April to November", months: span(4, 11), effort: "Hard", permit: "None", about: "From river bottom to open balds at 6,000 feet, then along the ridge to Cold Mountain.", lat: 35.324, lng: -82.878, link: "https://www.fs.usda.gov/r08/northcarolina", motif: "peaks" },
  { slug: "presidential", name: "Presidential Traverse", region: "White Mountains, New Hampshire", state: "NH", miles: 21, nights: "1 to 2", season: "July to September", months: span(7, 9), effort: "Very hard", permit: "None, but camping is restricted", about: "The high peaks of the Presidential Range in one line, Mount Washington included. Famous for its weather.", lat: 44.2706, lng: -71.3033, link: "https://www.fs.usda.gov/r09/whitemountain", motif: "peaks" },
  { slug: "timberline", name: "Timberline Trail", region: "Mount Hood, Oregon", state: "OR", miles: 40, nights: "3 to 4", season: "August to September", months: [8, 9], effort: "Hard", permit: "Free wilderness permit", about: "A lap of Mount Hood built by the CCC in the 1930s, starting and ending at Timberline Lodge.", lat: 45.3311, lng: -121.711, link: "https://www.fs.usda.gov/r06/mthood/recreation/trails/timberline-trail-600", motif: "peaks" },
  { slug: "kalalau", name: "Kalalau Trail", region: "Na Pali Coast, Hawaii", state: "HI", miles: 22, nights: "2 to 4", season: "May to September", months: span(5, 9), effort: "Very hard", permit: "State camping permit, booked ahead", about: "Eleven miles of cliffside trail to a beach with no road, and eleven miles back.", lat: 22.2202, lng: -159.5829, link: "https://dlnr.hawaii.gov/dsp/hiking/kauai/kalalau-trail/", motif: "coast" },
];

export const routeBySlug = (slug: string | undefined) => routes.find((r) => r.slug === slug);

export const states = [...new Set(routes.map((r) => r.state))].sort();
