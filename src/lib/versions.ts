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
    number: 9,
    date: "2026-12-09",
    title: "Smooth swiping, and Krillion",
    changes: [
      "A new Krillion tab: a trivia fishing game. Pick a question and answer it; the rarer your answer, the deeper the lure sinks, through the sunlight, twilight and midnight zones down to the trench.",
      "Twitch the reel to get the fish interested until one bites, then wind it in. When the fish fights, let go or the line snaps.",
      "Fifteen fish from common to mythic, down to a 0.1% chance. Deeper casts make rare fish likelier, and rarer fish glow, shimmer and sparkle.",
      "Catches earn coins that stay with your account. Everyone in the group can see each other's coins and rarest catch on the leaderboard.",
      "Swiping between tabs on a phone follows your finger exactly, then glides the page off and the other tab in from the side.",
      "A quick flick is enough to switch; a short or slow drag springs back.",
      "The other tab is loaded ahead of time, so there is no blank wait after a swipe.",
      "Sideways swipes no longer scroll the page up and down at the same time.",
    ],
    commit: "9832a0581a16b4996bd50d1b5b65008d9d13205d",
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
