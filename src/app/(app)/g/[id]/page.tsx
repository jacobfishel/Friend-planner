import { DateTime } from "luxon";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarRefresh } from "@/components/client";
import { CoverArt } from "@/components/cover";
import { addDays, dayStatuses } from "@/lib/availability";
import { requireMe } from "@/lib/auth";
import { getGroup, getPeople, myGroups } from "@/lib/data";
import { count, listNames, shortDate, today } from "@/lib/format";

/** How many months ahead the calendar goes. */
const MONTHS = 4;

type Change = Record<string, string | number | null>;

export async function generateMetadata({ params }: PageProps<"/g/[id]">) {
  return { title: (await getGroup((await params).id)).name };
}

export default async function When({ params, searchParams }: PageProps<"/g/[id]">) {
  const { id } = await params;
  const query = await searchParams;
  const [me, group, groups] = await Promise.all([requireMe(), getGroup(id), myGroups()]);
  // Site admins can manage any group, but only members see schedules.
  if (!group.isMember) redirect(`/g/${id}/people`);

  const offset = Math.min(MONTHS - 1, Math.max(0, Math.trunc(Number(query.month)) || 0));
  const skipped = new Set(
    String(query.without ?? "").split(",").filter((x) => group.members.some((m) => m.id === x)),
  );
  const people = (await getPeople(group)).filter((p) => !skipped.has(p.id));

  const link = (change: Change) => {
    const next = new URLSearchParams();
    const all: Change = { month: offset || null, without: [...skipped].join(",") || null, ...change };
    for (const [k, v] of Object.entries(all)) if (v) next.set(k, String(v));
    return `/g/${id}${next.size ? `?${next}` : ""}`;
  };
  const toggle = (who: string) => {
    const next = new Set(skipped);
    if (!next.delete(who)) next.add(who);
    return [...next].join(",") || null;
  };

  const now = today(me.timezone);
  const month = DateTime.fromISO(now, { zone: "utc", locale: "en-US" }).startOf("month").plus({ months: offset });
  const first = month.toISODate()!;
  const last = month.endOf("month").toISODate()!;
  const from = first < now ? now : first;
  const free = new Map(
    people.length
      ? dayStatuses(people, from, addDays(last, 1), me.timezone).map((d) => [d.date, d.statuses.filter((s) => s === "free").length])
      : [],
  );
  const allFree = [...free].filter(([date, n]) => date <= last && n === people.length).length;
  const missing = group.members.filter((m) => !m.connected && !skipped.has(m.id));

  return (
    <div className="rise">
      {/* A quiet view to start the page */}
      <section className="relative overflow-hidden rounded-[1.25rem] bg-forest text-white">
        <CoverArt motif="calm" seed="when" width={1600} className="absolute inset-0 size-full" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#1f2a24]/75 via-[#1f2a24]/25 to-transparent" />
        <div className="relative flex min-h-44 flex-col justify-end p-5 md:min-h-56 md:p-8">
          <p className="text-sm font-medium text-white/85">
            {groups.length > 1 ? "Your groups" : "Your group"}
          </p>
          <div className="flex flex-wrap items-baseline gap-x-4">
            {groups.map((g) =>
              g.id === id ? (
                <h1 key={g.id} className="text-3xl md:text-4xl">{g.name}</h1>
              ) : (
                <Link key={g.id} href={`/g/${g.id}`} className="font-display text-xl text-white/75 hover:text-white">{g.name}</Link>
              ),
            )}
          </div>
        </div>
      </section>

      {group.members.some((m) => m.stale) && <div className="mt-4"><CalendarRefresh groupId={id} /></div>}

      <div className="mt-6 grid items-start gap-8 lg:grid-cols-[1fr_17rem]">
      <section className="card p-4 md:p-6" aria-labelledby="month">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 id="month">{month.toFormat("LLLL yyyy")}</h2>
            <p className="text-sm text-soft">
              {people.length
                ? allFree
                  ? `${count(allFree, "day")} when ${people.length === 1 ? "you're" : "everyone is"} free`
                  : "No days when everyone is free"
                : "Pick at least one person below"}
            </p>
          </div>
          <div className="flex gap-1">
            <MonthLink href={offset > 0 ? link({ month: offset - 1 || null }) : undefined} label="Earlier month" d="M15 5l-7 7 7 7" />
            <MonthLink href={offset < MONTHS - 1 ? link({ month: offset + 1 }) : undefined} label="Later month" d="M9 5l7 7-7 7" />
          </div>
        </div>

        <div className="mt-4 grid grid-cols-7 gap-1 text-center md:gap-2">
          {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
            <span key={i} className="pb-1 text-xs font-semibold text-soft">{d}</span>
          ))}
          {Array.from({ length: month.weekday % 7 }, (_, i) => <span key={`pad${i}`} />)}
          {Array.from({ length: month.daysInMonth! }, (_, i) => {
            const date = month.plus({ days: i }).toISODate()!;
            const n = free.get(date);
            const isToday = date === now;
            const ring = isToday ? "ring-2 ring-ink ring-offset-2 ring-offset-panel" : "";
            if (n === undefined)
              return (
                <span key={date} className={`grid aspect-square place-items-center rounded-xl text-soft/50 ${ring}`}>{i + 1}</span>
              );
            const everyone = n === people.length;
            const label = `${shortDate(date)}: ${everyone ? "everyone is free" : `${n} of ${people.length} free`}`;
            return (
              <Link
                key={date}
                href={`/g/${id}/plans/new?start=${date}&end=${date}`}
                aria-label={`${label}. Plan something`}
                title={label}
                className={`relative grid aspect-square place-items-center rounded-xl text-[0.9375rem] transition-transform duration-300 hover:scale-105 ${ring} ${
                  everyone
                    ? "bg-free font-semibold text-on-free"
                    : n
                      ? "bg-[var(--free-some)] text-ink"
                      : "bg-[var(--free-none)] text-soft"
                }`}
              >
                {i + 1}
                {!everyone && n > 0 && (
                  <span className="absolute right-1 bottom-0.5 text-[0.625rem] leading-none text-soft md:right-1.5 md:bottom-1 md:text-xs">{n}/{people.length}</span>
                )}
              </Link>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-sm text-soft">
          <span className="flex items-center gap-2"><i className="size-3.5 rounded bg-free" />Everyone free</span>
          <span className="flex items-center gap-2"><i className="size-3.5 rounded bg-[var(--free-some)]" />Some free</span>
          <span className="flex items-center gap-2"><i className="size-3.5 rounded bg-[var(--free-none)]" />Nobody free</span>
        </div>
      </section>

      <section className="lg:pt-2">
        <h2 className="eyebrow">Who&apos;s coming</h2>
        <ul className="mt-3 flex flex-wrap gap-2">
          {group.members.map((m) => {
            const on = !skipped.has(m.id);
            return (
              <li key={m.id}>
                <Link
                  scroll={false}
                  href={link({ without: toggle(m.id) })}
                  aria-label={on ? `Leave out ${m.name}` : `Include ${m.name}`}
                  aria-pressed={on}
                  className={`flex min-h-11 items-center gap-2 rounded-full border px-4 transition-colors duration-300 ${
                    on ? "border-transparent bg-panel shadow-sm" : "border-line text-soft line-through"
                  }`}
                >
                  <i className={`size-2 rounded-full ${on ? "bg-free" : "bg-line"}`} />
                  {m.name}
                </Link>
              </li>
            );
          })}
        </ul>
        {missing.length > 0 && (
          <p className="mt-3 max-w-xl text-sm text-soft">
            {listNames(missing.map((m) => m.name))} {missing.length === 1 ? "hasn't" : "haven't"} connected a
            calendar yet, so only work hours and marked dates count for them.
          </p>
        )}
        <Link href={`/g/${id}/people`} className="textlink mt-3 inline-flex min-h-11 items-center text-sm">Invite friends or manage the group</Link>
      </section>
      </div>
    </div>
  );
}

function MonthLink({ href, label, d }: { href?: string; label: string; d: string }) {
  const icon = <svg viewBox="0 0 24 24" className="size-5 fill-none stroke-current stroke-2" aria-hidden="true"><path d={d} /></svg>;
  return href ? (
    <Link href={href} scroll={false} aria-label={label} className="grid size-11 place-items-center rounded-full hover:bg-raised">{icon}</Link>
  ) : (
    <span aria-hidden="true" className="grid size-11 place-items-center rounded-full text-line">{icon}</span>
  );
}
