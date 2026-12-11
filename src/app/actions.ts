"use server";

import { refresh } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Schedule } from "@/lib/availability";
import { PREVIEW_COOKIE, requireMe, safePath, supabase } from "@/lib/auth";
import { emailSignIn, isPreview, siteUrl } from "@/lib/config";
import { isUuid, type PlanTrail } from "@/lib/data";
import { asSystem, asUser, type Query } from "@/lib/db";
import { ZONES } from "@/lib/format";
import { feedUrl } from "@/lib/ics";
import { previewPeople } from "@/lib/preview-people";
import { routeBySlug } from "@/lib/routes";
import { encrypt } from "@/lib/secrets";
import { syncGroup, syncOne } from "@/lib/sync";
import { fishById, payout, type AnswerTier } from "@/lib/krillion";
import { checkAnswer, randomQuestion } from "@/lib/krillion-bank";
import { lookupAnswer } from "@/lib/krillion-lookup";

export type Result = { error?: string; ok?: string } | null;

class Invalid extends Error {}
const text = (f: FormData, key: string, max = 200) => String(f.get(key) ?? "").trim().slice(0, max);
const uuid = (f: FormData, key: string) => {
  const value = text(f, key);
  if (!isUuid(value)) throw new Invalid("Something went wrong. Reload and try again.");
  return value;
};
const date = (f: FormData, key: string) => {
  const value = text(f, key);
  if (!/^20\d\d-\d\d-\d\d$/.test(value) || Number.isNaN(Date.parse(value))) throw new Invalid("Pick a date.");
  return value;
};

/** Runs a change as the signed-in person and turns failures into plain messages. */
async function change<T>(fn: (q: Query, me: string) => Promise<T>): Promise<{ value?: T; error?: string }> {
  const me = await requireMe();
  try {
    return { value: await asUser(me.id, (q) => fn(q, me.id)) };
  } catch (error) {
    const raised = (error as { code?: string }).code === "P0001";
    if (error instanceof Invalid || raised) return { error: (error as Error).message };
    console.error(error);
    return { error: "That didn't save. Try again." };
  }
}

async function save(fn: (q: Query, me: string) => Promise<unknown[]>, ok = "Saved"): Promise<Result> {
  const { value, error } = await change(fn);
  if (error) return { error };
  if (!value?.length) return { error: "You don't have permission to change that." };
  refresh();
  return { ok };
}

function readSchedule(f: FormData): Schedule | null {
  const mode = text(f, "mode");
  if (mode === "default") return null;
  const start = text(f, "start"), end = text(f, "end");
  if (mode === "none") return { days: [], start: "09:00", end: "17:00" };
  const days = f.getAll("days").map(Number).filter((n) => n >= 1 && n <= 7);
  if (!days.length) throw new Invalid("Pick at least one work day.");
  if (![start, end].every((t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t))) throw new Invalid("Set a start and end time.");
  return { days, start, end };
}

// ---------------------------------------------------------------- signing in

export async function signInWithGoogle(_: Result, f: FormData): Promise<Result> {
  const { data, error } = await (await supabase()).auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${siteUrl()}/auth/callback?next=${encodeURIComponent(safePath(f.get("next")))}` },
  });
  if (error || !data.url) return { error: "Google sign-in isn't available right now." };
  redirect(data.url);
}

export async function signInWithEmail(_: Result, f: FormData): Promise<Result> {
  if (!emailSignIn) return { error: "Use Google to sign in." };
  const email = text(f, "email");
  const password = String(f.get("password") ?? "");
  const { auth } = await supabase();
  if (text(f, "intent") === "create") {
    if (password.length < 10) return { error: "Use at least 10 characters for your password." };
    const { data, error } = await auth.signUp({
      email, password, options: { data: { full_name: text(f, "name", 40) } },
    });
    if (error) return { error: "We couldn't create that account. If you already have one, sign in instead." };
    if (!data.session) return { ok: "Check your email to finish signing up." };
  } else {
    const { error } = await auth.signInWithPassword({ email, password });
    if (error) return { error: "That email and password don't match." };
  }
  redirect(safePath(f.get("next")));
}

export async function previewAs(f: FormData) {
  if (!isPreview) return;
  const person = previewPeople.find((p) => p.id === f.get("id"));
  if (!person) return;
  (await cookies()).set(PREVIEW_COOKIE, person.id, { httpOnly: true, sameSite: "lax", path: "/" });
  redirect(safePath(f.get("next")));
}

export async function signOut() {
  if (isPreview) (await cookies()).delete(PREVIEW_COOKIE);
  else await (await supabase()).auth.signOut();
  redirect("/");
}

// ---------------------------------------------------------------- groups

/** New people get the time zone their browser reports, once. */
async function adoptZone(q: Query, me: string, f: FormData) {
  const zone = text(f, "timezone");
  if (ZONES.some(([id]) => id === zone))
    await q(
      `update app.profiles set timezone = $2
       where id = $1 and not exists (select 1 from app.memberships where user_id = $1)`,
      [me, zone],
    );
}

export async function createGroup(_: Result, f: FormData): Promise<Result> {
  const { value, error } = await change(async (q, me) => {
    const name = text(f, "name", 60);
    if (!name) throw new Invalid("Give the group a name.");
    await adoptZone(q, me, f);
    return (await q<{ id: string }>("select app.create_group($1) as id", [name]))[0].id;
  });
  if (error) return { error };
  redirect(`/g/${value}/people`);
}

/** Takes a pasted invite link, or just its code, to the page that confirms joining. */
export async function openInvite(_: Result, f: FormData): Promise<Result> {
  const code = text(f, "invite", 300).toLowerCase().match(/(?:^|\/join\/)([0-9a-f]{12})(?![0-9a-z])/)?.[1];
  const { value, error } = await change(async (q) =>
    code ? (await q<{ name: string | null }>("select app.invite_name($1) as name", [code]))[0].name : null,
  );
  if (error) return { error };
  if (!value) return { error: "That invite link doesn't work. Ask your friend for a new one." };
  redirect(`/join/${code}`);
}

export async function joinGroup(_: Result, f: FormData): Promise<Result> {
  const { value, error } = await change(async (q, me) => {
    await adoptZone(q, me, f);
    return (await q<{ id: string }>("select app.join_group($1) as id", [text(f, "code")]))[0].id;
  });
  if (error) return { error };
  redirect(`/me?joined=${value}`);
}

export const updateGroup = async (_: Result, f: FormData) =>
  save((q) => {
    const name = text(f, "name", 60);
    if (!name) throw new Invalid("Give the group a name.");
    return q("update app.groups set name = $2 where id = $1 returning id", [uuid(f, "group"), name]);
  });

export const setGroupHours = async (_: Result, f: FormData) =>
  save((q) =>
    q("update app.groups set default_schedule = $2::jsonb where id = $1 returning id", [
      uuid(f, "group"),
      JSON.stringify(readSchedule(f)),
    ]),
  );

export const setMemberHours = async (_: Result, f: FormData) =>
  save((q) => {
    const schedule = readSchedule(f);
    return q(
      "update app.memberships set schedule_override = $3::jsonb where group_id = $1 and user_id = $2 returning user_id",
      [uuid(f, "group"), uuid(f, "user"), schedule && JSON.stringify(schedule)],
    );
  });

export const setRole = async (_: Result, f: FormData) =>
  save((q) =>
    q("update app.memberships set role = $3 where group_id = $1 and user_id = $2 returning user_id", [
      uuid(f, "group"), uuid(f, "user"), text(f, "role") === "admin" ? "admin" : "member",
    ]),
  );

export const removeMember = async (_: Result, f: FormData) =>
  save((q) =>
    q("delete from app.memberships where group_id = $1 and user_id = $2 returning user_id", [
      uuid(f, "group"), uuid(f, "user"),
    ]),
  );

export async function leaveGroup(_: Result, f: FormData): Promise<Result> {
  const { error } = await change((q, me) =>
    q("delete from app.memberships where group_id = $1 and user_id = $2", [uuid(f, "group"), me]),
  );
  if (error) return { error };
  redirect("/");
}

export const resetInvite = async (_: Result, f: FormData) =>
  save((q) => q("select app.reset_invite($1)", [uuid(f, "group")]), "New link ready");

export const deleteGroup = async (_: Result, f: FormData) =>
  save((q) => q("delete from app.groups where id = $1 returning id", [uuid(f, "group")]), "Deleted");

export const setGlobalAdmin = async (_: Result, f: FormData) =>
  save((q) => q("select app.set_global_admin($1, $2)", [uuid(f, "user"), text(f, "enabled") === "yes"]));

/** Re-reads calendars for a group the viewer belongs to. */
export async function refreshCalendars(groupId: string) {
  const me = await requireMe();
  if (!isUuid(groupId)) return;
  const [row] = await asUser(me.id, (q) => q<{ ok: boolean }>("select app.is_member($1) as ok", [groupId]));
  if (!row.ok) return;
  await syncGroup(groupId, 5);
  refresh();
}

// ---------------------------------------------------------------- you

export const updateProfile = async (_: Result, f: FormData) =>
  save((q, me) => {
    const name = text(f, "name", 40), zone = text(f, "timezone");
    if (!name) throw new Invalid("Add your name.");
    if (!ZONES.some(([id]) => id === zone)) throw new Invalid("Pick a time zone.");
    return q("update app.profiles set display_name = $2, timezone = $3 where id = $1 returning id", [me, name, zone]);
  });

export const setMyHours = async (_: Result, f: FormData) =>
  save((q, me) => {
    const schedule = readSchedule(f);
    return q("update app.profiles set schedule = $2::jsonb where id = $1 returning id", [
      me, schedule && JSON.stringify(schedule),
    ]);
  });

/** Clears your own hours, so your group's default applies again. */
export const removeMyHours = async () =>
  save((q, me) => q("update app.profiles set schedule = null where id = $1 returning id", [me]), "Removed");

export const addDayMark = async (_: Result, f: FormData) =>
  save((q, me) => {
    const start = date(f, "start");
    const end = text(f, "end") ? date(f, "end") : start;
    if (end < start) throw new Invalid("The last day comes before the first.");
    if (Date.parse(end) - Date.parse(start) > 366 * 86_400_000) throw new Invalid("Keep it under a year.");
    return q(
      "insert into app.day_marks (user_id, start_date, end_date, kind) values ($1, $2, $3, $4) returning id",
      [me, start, end, text(f, "kind") === "off_work" ? "off_work" : "away"],
    );
  }, "Added");

export const removeDayMark = async (_: Result, f: FormData) =>
  save((q) => q("delete from app.day_marks where id = $1 returning id", [uuid(f, "id")]), "Removed");

export async function addFeed(_: Result, f: FormData): Promise<Result> {
  const me = await requireMe();
  const url = feedUrl(text(f, "url", 2000));
  if (!url) return { error: "Paste a sharing link from iCloud, Outlook, Google or Yahoo." };
  const row = await asSystem(async (q) => {
    const [{ n }] = await q<{ n: number }>(
      "select count(*)::int as n from app.calendar_connections where user_id = $1", [me.id]);
    if (n >= 8) return null;
    const [created] = await q<{ id: string }>(
      `insert into app.calendar_connections (user_id, provider, label, secret, count_all_day)
       values ($1, 'ics', $2, $3, $4) returning id`,
      [me.id, text(f, "label", 60) || "Calendar", encrypt(url.href), f.get("allday") === "on"],
    );
    return created;
  });
  if (!row) return { error: "You can connect up to 8 calendars." };
  const problem = await syncOne(row.id);
  if (problem) {
    await asSystem((q) => q("delete from app.calendar_connections where id = $1", [row.id]));
    return { error: problem };
  }
  refresh();
  return { ok: "Connected" };
}

export const removeCalendar = async (_: Result, f: FormData) =>
  save((q) => q("delete from app.calendar_connections where id = $1 returning id", [uuid(f, "id")]), "Removed");

// ---------------------------------------------------------------- plans

function readTrail(f: FormData): PlanTrail | null {
  const route = routeBySlug(text(f, "trail"));
  if (route) return { slug: route.slug, name: route.name };
  const name = text(f, "trailName", 120);
  if (!name) return null;
  const lat = Number(text(f, "lat")), lng = Number(text(f, "lng"));
  const located = lat && lng && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
  return { name, source: text(f, "trailSource", 120) || undefined, ...(located ? { lat, lng } : {}) };
}

export async function createPlan(_: Result, f: FormData): Promise<Result> {
  const group = text(f, "group");
  const { value, error } = await change(async (q, me) => {
    const kind = text(f, "kind") === "hangout" ? "hangout" : "trip";
    const title = text(f, "title", 80);
    if (!title) throw new Invalid("Give it a name.");
    const start = date(f, "start");
    const end = kind === "trip" ? date(f, "end") : start;
    if (end < start) throw new Invalid("The last day comes before the first.");
    const time = text(f, "time");
    const trail = readTrail(f);
    const [plan] = await q<{ id: string }>(
      `insert into app.plans (group_id, kind, title, start_date, end_date, start_time, place, trail, notes, created_by)
       values ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10) returning id`,
      [uuid(f, "group"), kind, title, start, end, /^\d\d:\d\d$/.test(time) ? time : null,
        text(f, "place", 120), trail && JSON.stringify(trail), text(f, "notes", 4000), me],
    );
    await q("insert into app.rsvps (plan_id, user_id, status) values ($1, $2, 'in')", [plan.id, me]);
    return plan.id;
  });
  if (error) return { error };
  redirect(`/g/${group}/plans/${value}`);
}

export const updateNotes = async (_: Result, f: FormData) =>
  save((q) =>
    q("update app.plans set notes = $2 where id = $1 returning id", [uuid(f, "plan"), text(f, "notes", 4000)]),
  );

export async function deletePlan(_: Result, f: FormData): Promise<Result> {
  const group = text(f, "group");
  const { value, error } = await change((q) =>
    q("delete from app.plans where id = $1 returning id", [uuid(f, "plan")]),
  );
  if (error || !value?.length) return { error: error ?? "You don't have permission to delete this." };
  redirect(`/g/${isUuid(group) ? group : ""}/plans`);
}

export const answer = async (_: Result, f: FormData) =>
  save((q, me) => {
    const status = text(f, "status");
    return q(
      `insert into app.rsvps (plan_id, user_id, status) values ($1, $2, $3)
       on conflict (plan_id, user_id) do update set status = excluded.status returning plan_id`,
      [uuid(f, "plan"), me, ["in", "maybe", "out"].includes(status) ? status : "maybe"],
    );
  }, "");

export const addPackingItem = async (_: Result, f: FormData) =>
  save((q) => {
    const label = text(f, "label", 80);
    if (!label) throw new Invalid("Write what to bring.");
    return q("insert into app.packing_items (plan_id, label) values ($1, $2) returning id", [uuid(f, "plan"), label]);
  }, "");

export const claimItem = async (_: Result, f: FormData) =>
  save((q, me) =>
    q(
      `update app.packing_items set claimed_by = case when claimed_by = $2 then null else $2::uuid end
       where id = $1 and (claimed_by is null or claimed_by = $2) returning id`,
      [uuid(f, "id"), me],
    ),
  "");

export const removeItem = async (_: Result, f: FormData) =>
  save((q) => q("delete from app.packing_items where id = $1 returning id", [uuid(f, "id")]), "");

// ---------------------------------------------------------------- krillion

/** Saves a landed fish. The server works out the coins from the fish and the answer. */
export async function recordCatch(fishId: string, answerTier: number, weight: number, streak = 0, perfect = false): Promise<{ error?: string; total?: number }> {
  const run = Math.min(4, Math.max(0, Math.floor(Number(streak) || 0)));
  const fish = fishById(String(fishId));
  const tier = Number(answerTier);
  const kg = Number(weight);
  if (!fish || !Number.isInteger(tier) || tier < 0 || tier > 4) return { error: "That catch didn't count." };
  if (!(kg >= fish.kg[0] && kg <= fish.kg[1])) return { error: "That catch didn't count." };
  const me = await requireMe();
  try {
    const [row] = await asUser(me.id, (q) =>
      q<{ total: number }>("select app.record_catch($1, $2, $3, $4, $5) as total", [
        fish.id, fish.odds, payout(fish, tier as AnswerTier, run, perfect === true), tier, kg,
      ]),
    );
    refresh();
    return { total: row.total };
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code === "P0001") return { error: (error as Error).message };
    if (code === "42883" || code === "42P01") return { error: "Coins can't be saved until the database gets the Jeopbllardy update." };
    console.error(error);
    return { error: "That catch didn't save. Try again." };
  }
}

/** A random question from the bank, avoiding the last few asked. */
export async function newQuestion(avoid: string[]) {
  await requireMe();
  return randomQuestion(Array.isArray(avoid) ? avoid.slice(-30).map(String) : []);
}

/** Checks an answer against the bank, on the server so the list stays hidden. */
export async function answerQuestion(id: string, typed: string) {
  await requireMe();
  const text = String(typed).slice(0, 80);
  // Not on the list: a right answer can still count, checked on Wikipedia.
  return checkAnswer(String(id), text) ?? (await lookupAnswer(String(id), text));
}
