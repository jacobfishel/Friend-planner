# Trailmates

Find the weekend everyone is free, then pick a trail.

## Run the preview

```
npm install
npm run dev
```

With no settings, the app runs on an embedded database with made-up friends. Delete `.data` to start over.

`npm test` checks the availability math, calendar feeds, and who can see or change what.

## How it works

- **Availability** (`src/lib/availability.ts`): calendars, work hours and marked dates become busy times. An admin's override wins, then a person's own hours, then the group default.
- **Calendars** (`src/lib/sync.ts`, `src/lib/google.ts`): read-only Google access to event times on your own calendar, or a share link from Apple, Outlook or Yahoo. All-day events and your own plans count; holidays, birthdays and declined invites don't. Only start and end times are stored.
- **Access rules** (`supabase/migrations`): enforced by the database. Only groupmates see busy times; site admins can manage every group but don't see calendars in groups they haven't joined.
- **Trails** (`src/lib/trails.ts`): US Geological Survey trails and maps, plus National Park Service alerts.

## Hosting

Live at https://trailmates-theta.vercel.app. Every push to `main` deploys there automatically.

Settings are listed in `.env.example`.

Database changes live in `supabase/migrations`. Run each new file once in the Supabase SQL editor, in order, before the code that needs it goes live. Krillion needs `20261210000000_krillion.sql`; until it runs, the game still plays but coins aren't saved.

Krillion's question bank (`src/data/krillion-bank.json`) is built from the answer lists in `scripts/krillion`. To change it, edit the lists, run `node scripts/krillion/fetch.mjs` to look up how well known each new answer is (Wikipedia page views and languages, saved in `scores.json`), then `node scripts/krillion/build.mjs`. Lists in `everyday.mjs` have no Wikipedia scores: their order sets the rarity. `lookups.mjs` says which Wikipedia descriptions fit each question, so the game can accept a right answer that isn't listed (checked live on Wikipedia, `src/lib/krillion-lookup.ts`).
