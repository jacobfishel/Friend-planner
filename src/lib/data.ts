import "server-only";
import { notFound } from "next/navigation";
import { cache } from "react";
import { effectiveSchedule, type DayMark, type Person, type Schedule } from "./availability";
import { requireMe } from "./auth";
import { asUser } from "./db";

export const isUuid = (id: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id);

export type GroupSummary = { id: string; name: string; role: "member" | "admin" };

export const myGroups = cache(async (): Promise<GroupSummary[]> => {
  const me = await requireMe();
  return asUser(me.id, (q) =>
    q<GroupSummary>(
      `select g.id, g.name, m.role from app.memberships m join app.groups g on g.id = m.group_id
       where m.user_id = $1 order by m.joined_at`,
      [me.id],
    ),
  );
});

export type Member = {
  id: string;
  name: string;
  color: string;
  timezone: string;
  role: "member" | "admin";
  own: Schedule | null;
  override: Schedule | null;
  connected: boolean;
  failing: boolean;
  stale: boolean;
};

export type Group = {
  id: string;
  name: string;
  inviteCode: string;
  defaultSchedule: Schedule;
  members: Member[];
  isMember: boolean;
  isAdmin: boolean;
};

const STALE_MS = 5 * 60_000;

export const getGroup = cache(async (id: string): Promise<Group> => {
  const me = await requireMe();
  if (!isUuid(id)) notFound();
  return asUser(me.id, async (q) => {
    const [g] = await q<{ name: string; invite_code: string; default_schedule: Schedule; admin: boolean; member: boolean }>(
      `select name, invite_code, default_schedule, app.is_group_admin(id) as admin, app.is_member(id) as member
       from app.groups where id = $1`,
      [id],
    );
    if (!g) notFound();
    const rows = await q<Omit<Member, "stale"> & { oldest_sync: Date | null }>(
      `select p.id, p.display_name as name, p.color, p.timezone, m.role, p.schedule as own,
              m.schedule_override as override, coalesce(s.connected, false) as connected,
              coalesce(s.failing, false) as failing, s.oldest_sync
       from app.memberships m join app.profiles p on p.id = m.user_id
       left join app.calendar_status($1) s on s.user_id = m.user_id
       where m.group_id = $1 order by m.joined_at`,
      [id],
    );
    return {
      id,
      name: g.name,
      inviteCode: g.invite_code,
      defaultSchedule: g.default_schedule,
      isMember: g.member,
      isAdmin: g.admin,
      members: rows.map(({ oldest_sync, ...m }) => ({
        ...m,
        stale: oldest_sync !== null && Date.now() - oldest_sync.getTime() > STALE_MS,
      })),
    };
  });
});

/** Everyone's calendars, marked dates and work hours, ready for the planner. */
export async function getPeople(group: Group): Promise<Person[]> {
  const me = await requireMe();
  const ids = JSON.stringify(group.members.map((m) => m.id));
  const { busy, marks } = await asUser(me.id, async (q) => ({
    busy: await q<{ user_id: string; starts_at: Date; ends_at: Date }>(
      `select user_id, starts_at, ends_at from app.busy_blocks
       where ends_at > now() - interval '2 days'
         and user_id in (select jsonb_array_elements_text($1::jsonb)::uuid)`,
      [ids],
    ),
    marks: await q<DayMark & { user_id: string }>(
      `select user_id, start_date::text as start, end_date::text as "end", kind from app.day_marks
       where end_date >= current_date - 2
         and user_id in (select jsonb_array_elements_text($1::jsonb)::uuid)`,
      [ids],
    ),
  }));
  return group.members.map((m) => ({
    id: m.id,
    timezone: m.timezone,
    schedule: effectiveSchedule(m.override, m.own, group.defaultSchedule),
    busy: busy
      .filter((b) => b.user_id === m.id)
      .map((b) => ({ start: b.starts_at.getTime(), end: b.ends_at.getTime() })),
    marks: marks.filter((d) => d.user_id === m.id),
  }));
}

export type PlanTrail = { slug?: string; name: string; lat?: number; lng?: number; source?: string };
export type Plan = {
  id: string;
  kind: "trip" | "hangout";
  title: string;
  start: string;
  end: string;
  time: string | null;
  place: string;
  trail: PlanTrail | null;
  notes: string;
  created_by: string | null;
  going: number;
};

export const PLAN_FIELDS = `id, kind, title, start_date::text as start, end_date::text as "end", start_time as time,
  place, trail, notes, created_by,
  (select count(*)::int from app.rsvps r where r.plan_id = plans.id and r.status = 'in') as going`;

export async function getPlans(groupId: string) {
  const me = await requireMe();
  return asUser(me.id, (q) =>
    q<Plan>(`select ${PLAN_FIELDS} from app.plans where group_id = $1 order by start_date, created_at`, [groupId]),
  );
}

export type Angler = { id: string; coins: number; catches: number; rarest: { fish: string; odds: number; kg: number | null } | null };

/**
 * Everyone's Krillion coins and rarest catch. Null when the hosted database
 * hasn't had the Krillion update yet, so the game still works without saving.
 */
export async function getKrillionBoard(group: Group): Promise<Angler[] | null> {
  const me = await requireMe();
  const ids = JSON.stringify(group.members.map((m) => m.id));
  try {
    const rows = await asUser(me.id, (q) =>
      q<{ user_id: string; coins: number; catches: number; fish: string | null; odds: string | null; kg: string | null }>(
        `select user_id, sum(coins)::int as coins, count(*)::int as catches,
                (array_agg(fish order by odds, caught_at))[1] as fish,
                min(odds)::text as odds,
                (array_agg(kg order by odds, kg desc nulls last, caught_at))[1]::text as kg
         from app.catches
         where user_id in (select jsonb_array_elements_text($1::jsonb)::uuid)
         group by user_id`,
        [ids],
      ),
    );
    return group.members.map((m) => {
      const r = rows.find((row) => row.user_id === m.id);
      return {
        id: m.id,
        coins: r?.coins ?? 0,
        catches: r?.catches ?? 0,
        rarest: r?.fish ? { fish: r.fish, odds: Number(r.odds), kg: r.kg === null ? null : Number(r.kg) } : null,
      };
    });
  } catch (error) {
    if ((error as { code?: string }).code === "42P01") return null;
    throw error;
  }
}
