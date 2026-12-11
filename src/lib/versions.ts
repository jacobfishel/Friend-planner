/**
 * Every published version of Trailmates, newest first.
 * Add an entry with each change. Fill in `commit` once it's committed, so the
 * history page can link to the code as it was.
 */
export type Version = {
  number: number;
  date: string;
  title: string;
  changes: string[];
  commit?: string;
  /** A live copy of this version, once hosting keeps one (for example a Vercel deployment link). */
  url?: string;
};

export const REPO = "https://github.com/jacobfishel/Friend-planner";

export const versions: Version[] = [
  {
    number: 11,
    date: "2026-12-11",
    title: "Swipe back from Jeopbllardy",
    changes: [
      "Swiping right on the Jeopbllardy game now goes back to Plans. The game only holds on to your finger while a fish is on the line.",
    ],
    commit: "874e5a6863342c8a636c593bda9193703cce7192",
  },
  {
    number: 10,
    date: "2026-12-11",
    title: "Jeopbllardy: 48 fish, sneak attacks and bigger seas",
    changes: [
      "The trivia fishing game is renamed Jeopbllardy, in its tab and on its page. Its rarest fish is still the Krillion.",
      "48 things to catch, up from 15: crabs, jellyfish, octopuses, turtles, orcas, a narwhal, a kraken, plus old boots, bottles and treasure chests.",
      "A new Secret rarity, rarer than mythic, with the Krillion, the Moon Whale and the Bllardfish.",
      "Fish fight in their own ways: runners pull long, thrashers jerk hard and fast, divers drag down, and junk just hangs there.",
      "While you reel, a bigger fish can swoop in and eat your catch. Then you're fighting the big one.",
      "Catch streaks add up to double coins, a perfect hook adds a quarter more, and new fish show how many of the 48 you've found.",
      "20 new fun questions with long answer lists, like excuses for being late or a superpower you'd want, and thousands more answers for the everyday ones.",
      "More real water: sharp-crested rolling waves, sun glints, whitecaps, light shafts and shimmering light under the surface.",
      "The game fills more of the screen, edge to edge on a phone and much wider on a computer. The answer box no longer says how many answers there are.",
    ],
    commit: "ad976b9e27ae63315946d65e9fe76ebb8b48f9a8",
  },
  {
    number: 9,
    date: "2026-12-10",
    title: "Smooth swiping, and Krillion",
    changes: [
      "A new Krillion tab: a trivia fishing game. Each round asks an easy, random question, like something you'd find in a fridge or a city in California; the rarer your answer, the deeper the lure sinks, through the sunlight, twilight and midnight zones down to the trench.",
      "Answers that are close enough count: typos, the start of a name, or one word of it. A right answer that isn't on the list still counts when Wikipedia says it fits, with its rarity worked out the same way.",
      "Every answer has a rarity, estimated from how well known it is, and a question bank page lists them all with their percentages.",
      "Tap Twitch and the lure darts up, then flutters back down. Fish nibble first; when one really bites, the button turns into the reel: spin it hard to set the hook.",
      "A hooked fish has energy. When it fights, let go and the drag lets line out to tire it; keep reeling and the line snaps. Every fish has a weight, with trophy sizes.",
      "Real physics: the boat floats on the waves, the lure is thrown and splashes down with spray and ripples, the line hangs and sinks, the rod springs, and a landed fish leaps out of the water.",
      "A sunset sea, light dancing under the surface, bubbles, and drifting specks in the deep.",
      "Fifteen fish from common to mythic, down to a 0.1% chance. Deeper casts make rare fish likelier, and rarer fish glow, shimmer and sparkle.",
      "Catches earn coins that stay with your account. Everyone in the group can see each other's coins and rarest catch on the leaderboard.",
      "Swiping between tabs on a phone follows your finger exactly, then glides the page off and the other tab in from the side.",
      "A quick flick is enough to switch; a short or slow drag springs back.",
      "The other tab is loaded ahead of time, so there is no blank wait after a swipe.",
      "Sideways swipes no longer scroll the page up and down at the same time.",
    ],
    commit: "0033d18eb9ea7b8bbfc13ae096c26c412fa69665",
  },
  {
    number: 8,
    date: "2026-12-09",
    title: "Two months at a glance",
    changes: [
      "When shows two months side by side, with bigger days. The arrows step a month at a time, up to six months ahead.",
      "Tap a day to see who's free, at work or busy right under it, with a button to plan that day.",
      "New plan has the same calendar: tap the first day, then the last. Days are colored by who's free.",
      "Pages keep themselves up to date, so when a friend changes their work hours you see it without reloading.",
      "On a phone, swipe left from When to get to Plans, and right to come back.",
      "Your work hours show on your page as saved, with a Remove button, like days away.",
      "A Cheese button, shaped like a cartoon hand flipping you off. Push it and a chubby orange cat trots in, winds up, swats it somewhere else, waves and trots off.",
      "Everyone is now a little animated anime guy with huge shiny eyes instead of a name. Hover or tap one to see who it is.",
      "A Kiss button next to everyone's faces: one of the crew flies in, blows you a kiss and makes a finger heart.",
      "A Japanese look: washi-paper colors, a red hanko-seal logo, Japanese fonts, a Mt. Fuji and torii header with falling cherry petals, and いつ and 予定 on the tabs.",
    ],
    commit: "a711fb49ec5a8fc9ba438dbb4ef53704d933cc39",
  },
  {
    number: 7,
    date: "2026-12-09",
    title: "All-day plans count",
    changes: [
      "All-day events you put on your calendar now count as busy, even though Google marks them free.",
      "Holidays, birthdays and invites you declined don't count.",
      "Calendars are checked again every 5 minutes while someone is looking, instead of every 30.",
      "Apple and Outlook calendars count all-day events unless you turn that off.",
    ],
    commit: "3587a5bff8f67b2721e6652d0041f3c942bcf53f",
  },
  {
    number: 6,
    date: "2026-12-08",
    title: "Privacy page, and a simpler start",
    changes: [
      "A privacy page, linked from the first screen, says what Trailmates keeps and who sees it.",
      "Starting out asks one thing at a time: create a group, or tap Join a group to paste an invite link.",
      "On a phone, the install button says Add to home screen and explains how on iPhone.",
      "Small iPhones no longer scroll sideways on the You and People pages.",
    ],
    commit: "bd98c896a20c719ced9a54ef163e551f0510e483",
  },
  {
    number: 5,
    date: "2026-12-08",
    title: "A calmer, outdoors look",
    changes: [
      "New forest-and-stone colors, softer fonts, rounded cards and landscape photos throughout.",
      "Just two tabs, When and Plans. Your own page is the round button in the top corner.",
      "When is now a simple month calendar: green days are when everyone is free. Tap a day to plan it.",
      "Plans show as cards with a picture, the name and when it is.",
      "The version tag in the corner opens a dropdown to go back to an earlier version. For now that opens its code; once hosting keeps each version, it will open that version itself.",
    ],
    commit: "06e39fb3eeab5bf51a909a55879b8054887b6fb6",
  },
  {
    number: 4,
    date: "2026-12-08",
    title: "Download to desktop, and version history",
    changes: [
      "A Download to desktop button on the first screen and the You page installs Trailmates as an app.",
      "The version number sits in the top right corner and opens this list.",
    ],
    commit: "bcf60b06192933c55bf479a11392a8965b7acc10",
  },
  {
    number: 3,
    date: "2026-12-07",
    title: "Join a group from the first screen",
    changes: ["The welcome page now takes a pasted invite link or code, as well as creating a group."],
    commit: "56132f5c6efe3e9994c4834b3ab2e9f79405f44e",
  },
  {
    number: 2,
    date: "2026-12-06",
    title: "Ready for hosting",
    changes: ["Sign-in with Google only, and settings for hosting on Vercel."],
    commit: "68a2cf78f30dc01f315eac27a8f541d8482b9b95",
  },
  {
    number: 1,
    date: "2026-12-06",
    title: "First version",
    changes: ["Group availability, trip planning and a shelf of US trails."],
    commit: "76040ef910ade4874ff6ac830b450221d13236ab",
  },
];

export const current = versions[0];

/** Where "go back to this version" leads: a live copy if there is one, otherwise its code. */
export const versionHref = (v: Version) => v.url ?? (v.commit ? `${REPO}/tree/${v.commit}` : undefined);
