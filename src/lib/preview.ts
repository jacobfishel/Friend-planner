import "server-only";
import { readFileSync, readdirSync, mkdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { DateTime } from "luxon";
import { previewPeople } from "./preview-people";
import { routes } from "./routes";
import { encrypt } from "./secrets";

const ZONE = "America/Los_Angeles";

export async function openPreviewDatabase() {
  mkdirSync(".data", { recursive: true });
  const db = new PGlite(".data/preview");
  const { rows } = await db.query<{ ready: boolean }>(
    "select exists (select 1 from information_schema.schemata where schema_name = 'app') as ready",
  );
  const ready = rows[0].ready;
  if (!ready) await db.exec(readFileSync("supabase/preview/bootstrap.sql", "utf8"));

  // Apply any migration this copy hasn't had yet, so new features work without starting over.
  await db.exec("create table if not exists public.preview_migrations (name text primary key)");
  const files = readdirSync("supabase/migrations").sort();
  const done = new Set(
    (await db.query<{ name: string }>("select name from public.preview_migrations")).rows.map((r) => r.name),
  );
  // Databases made before migrations were tracked already have the first one.
  if (ready && !done.size) done.add(files[0]);
  for (const file of files) {
    if (!done.has(file)) await db.exec(readFileSync(`supabase/migrations/${file}`, "utf8"));
    await db.query("insert into public.preview_migrations values ($1) on conflict do nothing", [file]);
  }
  if (!ready) await seed(db);
  if (!ready || !done.has("20261210000000_krillion.sql")) await seedCatches(db);
  return db;
}

async function seed(db: PGlite) {
  const today = DateTime.now().setZone(ZONE).startOf("day");
  // The Friday at least four weeks out anchors the sample schedule.
  const friday = today.plus({ days: 28 + ((5 - today.plus({ days: 28 }).weekday + 7) % 7) });
  const iso = (d: DateTime) => d.toISODate()!;
  const [jacob, maren, theo, priya, wes] = previewPeople.map((p) => p.id);

  for (const p of previewPeople) {
    await db.query("insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)", [
      p.id, `${p.name.toLowerCase()}@example.test`, JSON.stringify({ full_name: p.name }),
    ]);
    await db.query("update app.profiles set color = $2, timezone = $3, schedule = $4::jsonb where id = $1", [
      p.id, p.color, ZONE, p.schedule && JSON.stringify(p.schedule),
    ]);
  }
  await db.query("update app.profiles set is_global_admin = true where id = $1", [jacob]);

  const addGroup = async (name: string, members: string[]) => {
    const { rows } = await db.query<{ id: string }>("insert into app.groups (name) values ($1) returning id", [name]);
    for (const [i, m] of members.entries())
      await db.query(
        "insert into app.memberships (group_id, user_id, role, joined_at) values ($1, $2, $3, now() + make_interval(secs => $4::int))",
        [rows[0].id, m, i === 0 ? "admin" : "member", i],
      );
    return rows[0].id;
  };
  const crew = await addGroup("Weekend Crew", [jacob, maren, theo, priya, wes]);
  await addGroup("Climbing Night", [priya, maren]);

  const busy: Record<string, [DateTime, number, number][]> = {
    [jacob]: [
      [today.plus({ days: 1 }), 19, 21], [today.plus({ days: 3 }), 18, 20],
      [friday.minus({ days: 6 }), 9, 22], [friday.plus({ days: 15 }), 11, 16],
    ],
    [maren]: [
      [today.plus({ days: 2 }), 17, 19], [today.plus({ days: 5 }), 10, 13],
      [friday.plus({ days: 8 }), 8, 22], [friday.plus({ days: 9 }), 8, 18],
    ],
    [theo]: [[today.plus({ days: 1 }), 12, 14], [today.plus({ days: 4 }), 19, 22]],
    [priya]: [
      [today, 18, 20], [today.plus({ days: 6 }), 14, 18],
      [friday.minus({ days: 5 }), 10, 20], [friday.plus({ days: 22 }), 12, 22],
    ],
  };
  for (const [user, events] of Object.entries(busy)) {
    // Dated far ahead so the preview never tries to fetch these made-up calendars.
    const { rows } = await db.query<{ id: string }>(
      `insert into app.calendar_connections (user_id, provider, label, secret, last_attempt_at, last_synced_at)
       values ($1, 'google', 'Sample calendar', $2, now() + interval '10 years', now()) returning id`,
      [user, encrypt("sample")],
    );
    for (const [day, from, to] of events)
      await db.query("insert into app.busy_blocks values ($1, $2, $3, $4)", [
        rows[0].id, user, day.set({ hour: from }).toISO(), day.set({ hour: to }).toISO(),
      ]);
  }

  const mark = (user: string, from: DateTime, to: DateTime, kind: string) =>
    db.query("insert into app.day_marks (user_id, start_date, end_date, kind) values ($1, $2, $3, $4)", [
      user, iso(from), iso(to), kind,
    ]);
  await mark(theo, friday, friday.plus({ days: 2 }), "off_work");
  await mark(maren, friday.plus({ days: 29 }), friday.plus({ days: 36 }), "away");

  const addPlan = async (kind: string, title: string, start: DateTime, nights: number, extra: {
    time?: string; place?: string; slug?: string; notes?: string; answers: [string, string][]; packing?: [string, string | null][];
  }) => {
    const route = routes.find((r) => r.slug === extra.slug);
    const { rows } = await db.query<{ id: string }>(
      `insert into app.plans (group_id, kind, title, start_date, end_date, start_time, place, trail, notes, created_by)
       values ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10) returning id`,
      [crew, kind, title, iso(start), iso(start.plus({ days: nights })), extra.time ?? null,
        extra.place ?? route?.region ?? "",
        route ? JSON.stringify({ slug: route.slug, name: route.name }) : null, extra.notes ?? "", jacob],
    );
    for (const [user, status] of extra.answers)
      await db.query("insert into app.rsvps values ($1, $2, $3)", [rows[0].id, user, status]);
    for (const [label, who] of extra.packing ?? [])
      await db.query("insert into app.packing_items (plan_id, label, claimed_by) values ($1, $2, $3)", [rows[0].id, label, who]);
  };
  await addPlan("hangout", "Gear night", today.plus({ days: 8 }), 0, {
    time: "19:00", place: "Dario's garage",
    answers: [[jacob, "in"], [maren, "in"], [priya, "maybe"]],
  });
  await addPlan("trip", "Winter beach miles", friday.plus({ days: 70 }), 3, {
    slug: "trans-catalina", notes: "Ferry first thing Friday. Campsites need booking early.",
    answers: [[jacob, "in"], [maren, "in"], [theo, "maybe"], [wes, "in"]],
    packing: [["Two-person tent", jacob], ["Stove and fuel", maren], ["Water filter", null], ["First aid kit", null], ["Cards", wes]],
  });
  await addPlan("trip", "The big loop", friday.plus({ days: 238 }), 3, {
    slug: "four-pass-loop", notes: "Permits are the hard part. Set a reminder for the release date.",
    answers: [[jacob, "in"], [theo, "in"]],
  });
}

/** A few Krillion catches, so the leaderboard has something on it. */
async function seedCatches(db: PGlite) {
  const [jacob, dario, jullian, romel] = previewPeople.map((p) => p.id);
  const catches: [string, string, number, number, number, number][] = [
    [jacob, "mackerel", 20, 6, 0, 0.9], [jacob, "swordfish", 4, 55, 2, 141], [jacob, "puffer", 10, 17, 1, 1.2],
    [dario, "sardine", 24, 5, 0, 0.12], [dario, "angler", 1.5, 162, 3, 4.6],
    [jullian, "snapper", 16, 8, 0, 3.4], [jullian, "squid", 9, 20, 1, 2.1],
    [romel, "bass", 8, 20, 1, 6.8],
  ];
  for (const [user, fish, odds, coins, depth, kg] of catches)
    await db.query(
      "insert into app.catches (user_id, fish, odds, coins, depth, kg, caught_at) values ($1, $2, $3, $4, $5, $6, now() - interval '1 day')",
      [user, fish, odds, coins, depth, kg],
    );
}
