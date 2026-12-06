import { DateTime } from "luxon";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarRefresh } from "@/components/client";
import { CoverArt } from "@/components/cover";
import { heat } from "@/components/heat";
import { HourGrid } from "@/components/hour-grid";
import {
  addDays, dayStatuses, pickDistinct, tripWindows, weekGrid, type Person, type TripWindow,
} from "@/lib/availability";
import { requireMe } from "@/lib/auth";
import { getGroup, getPeople, myGroups, type Member } from "@/lib/data";
import { count, listNames, range, shortDate, today, weekday } from "@/lib/format";

const HORIZON = 112;
const WEEKS = 15;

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

  const hangouts = query.view === "hangouts";
  const nights = Math.min(5, Math.max(1, Math.trunc(Number(query.nights)) || 2));
  const early = query.leave === "morning";
  const week = Math.min(WEEKS, Math.max(0, Math.trunc(Number(query.week)) || 0));
  const skipped = new Set(
    String(query.without ?? "").split(",").filter((x) => group.members.some((m) => m.id === x)),
  );
  const members = group.members.filter((m) => !skipped.has(m.id));
  const people = (await getPeople(group)).filter((p) => !skipped.has(p.id));

  const link = (change: Change) => {
    const next = new URLSearchParams();
    const all: Change = {
      view: hangouts ? "hangouts" : null,
      nights: nights === 2 ? null : nights,
      leave: early ? "morning" : null,
      week: week || null,
      without: [...skipped].join(",") || null,
      ...change,
    };
    for (const [k, v] of Object.entries(all)) if (v) next.set(k, String(v));
    return `/g/${id}${next.size ? `?${next}` : ""}`;
  };
  const toggle = (who: string) => {
    const next = new Set(skipped);
    if (!next.delete(who)) next.add(who);
    return [...next].join(",") || null;
  };
  const missing = members.filter((m) => !m.connected);
  const start = today(me.timezone);

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-baseline gap-x-5">
          {groups.map((g) =>
            g.id === id ? (
              <span key={g.id} className="font-display text-3xl">{g.name}</span>
            ) : (
              <Link key={g.id} href={`/g/${g.id}`} className="font-display text-xl text-soft hover:text-ink">{g.name}</Link>
            ),
          )}
        </div>
        <nav aria-label="Plan for" className="flex">
          <Link className="choice" aria-current={hangouts ? undefined : "page"} href={link({ view: null })}>Trips</Link>
          <Link className="choice" aria-current={hangouts ? "page" : undefined} href={link({ view: "hangouts" })}>Hangouts</Link>
        </nav>
      </div>
      {group.members.some((m) => m.stale) && <CalendarRefresh groupId={id} />}

      {!people.length ? (
        <p className="py-10 text-xl">
          Pick at least one person. <Link className="textlink" href={link({ without: null })}>Include everyone</Link>
        </p>
      ) : hangouts ? (
        <section className="pt-2">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <h1 className="!text-4xl">{range(addDays(start, week * 7), addDays(start, week * 7 + 6))}</h1>
            <div className="flex">
              {week > 0 && <Link className="choice" href={link({ week: week - 1 || null })}>Earlier</Link>}
              {week < WEEKS && <Link className="choice" href={link({ week: week + 1 })}>Later</Link>}
            </div>
          </div>
          <HourGrid
            key={`${week}-${[...skipped]}`}
            groupId={id}
            hourNow={week === 0 ? DateTime.now().setZone(me.timezone).hour : undefined}
            days={weekGrid(people, addDays(start, week * 7), me.timezone)}
            people={members.map((m) => ({ id: m.id, name: m.name }))}
          />
        </section>
      ) : (
        <Trips {...{ people, members, missing, nights, early, start, link }} groupId={id} zone={me.timezone} />
      )}

      <section className="rule mt-12 pt-6">
        <h2>Who&apos;s included</h2>
        <ul className="mt-4 flex flex-wrap gap-2">
          {group.members.map((m) => {
            const on = !skipped.has(m.id);
            return (
              <li key={m.id}>
                <Link
                  scroll={false}
                  href={link({ without: toggle(m.id) })}
                  aria-label={on ? `Leave out ${m.name}` : `Include ${m.name}`}
                  className={`flex min-h-11 items-center border px-4 ${on ? "border-ochre" : "border-line text-soft line-through"}`}
                >
                  {m.name}
                </Link>
              </li>
            );
          })}
        </ul>
        {missing.length > 0 && (
          <p className="mt-4 text-soft">
            {listNames(missing.map((m) => m.name))} {missing.length === 1 ? "hasn't" : "haven't"} connected a
            calendar, so only work hours and marked dates count for them.
          </p>
        )}
      </section>
    </>
  );
}

function headline(w: TripWindow, members: Member[]) {
  if (!w.out.length) return members.length === 1 ? `${members[0].name} can go` : "Everyone can go";
  const going = members.filter((m) => !w.out.includes(m.id)).map((m) => m.name);
  return going.length ? `${listNames(going)} can go` : "Nobody can go";
}

function cost(w: TripWindow, members: Member[]) {
  const name = (id: string) => members.find((m) => m.id === id)!.name;
  const parts: string[] = [];
  if (w.out.length) parts.push(`${listNames(w.out.map(name))} can't make it.`);
  if (w.daysOff.length)
    parts.push(`${listNames(w.daysOff.map((d) => `${name(d.id)} needs ${count(d.days, "day")} off`))}.`);
  return parts.join(" ") || "Nobody needs a day off work.";
}

function Trips({ people, members, missing, nights, early, start, zone, link, groupId }: {
  people: Person[];
  members: Member[];
  missing: Member[];
  nights: number;
  early: boolean;
  start: string;
  zone: string;
  groupId: string;
  link: (change: Change) => string;
}) {
  const to = addDays(start, HORIZON);
  const windows = tripWindows(people, { from: addDays(start, 1), to, nights, zone, leaveAfterWork: !early });
  const [best, ...rest] = pickDistinct(windows, 8);
  const days = new Map(dayStatuses(people, start, to, zone).map((d) => [d.date, d.statuses]));
  const plan = (w: TripWindow) => `/g/${groupId}/plans/new?kind=trip&start=${w.start}&end=${w.end}`;
  const first = DateTime.fromISO(start, { zone: "utc", locale: "en-US" }).startOf("month");
  const months = Array.from({ length: 4 }, (_, i) => first.plus({ months: i }));

  return (
    <>
      <section className="grid bg-bottle text-paper md:grid-cols-[1.5fr_1fr]">
        <div className="p-6 md:p-10">
          <h1>
            {headline(best, members)} <span className="text-[#e8b548]">{range(best.start, best.end)}</span>
          </h1>
          <p className="mt-5 max-w-md text-lg">
            {count(nights, "night")}, leaving {weekday(best.start)} {early ? "morning" : "after work"}. {cost(best, members)}
            {missing.length > 0 && ` Check with ${listNames(missing.map((m) => m.name))} first.`}
          </p>
          <Link href={plan(best)} className="btn mt-7 !bg-[#dba435]">Plan this trip</Link>
        </div>
        <CoverArt motif="peaks" seed="trail" className="h-44 w-full md:h-full md:max-h-96" />
      </section>

      <div className="mt-6 flex flex-wrap items-center gap-x-8 gap-y-4">
        <nav aria-label="Nights" className="flex items-center">
          <span className="mr-3">Nights</span>
          {[1, 2, 3, 4, 5].map((n) => (
            <Link key={n} scroll={false} className="choice !px-0" aria-current={n === nights ? "true" : undefined} href={link({ nights: n })}>{n}</Link>
          ))}
        </nav>
        <nav aria-label="Leave" className="flex items-center">
          <span className="mr-3">Leave</span>
          <Link scroll={false} className="choice" aria-current={early ? undefined : "true"} href={link({ leave: null })}>After work</Link>
          <Link scroll={false} className="choice" aria-current={early ? "true" : undefined} href={link({ leave: "morning" })}>Morning</Link>
        </nav>
      </div>

      <div className="mt-12 grid items-start gap-12 lg:grid-cols-[24rem_1fr]">
        {/* A library date-due slip */}
        <section className="bg-paper px-5 pt-5 pb-8 text-print">
          <h2 className="border-b-2 border-print pb-3">Next best dates</h2>
          <ul>
            {rest.map((w) => (
              <li key={w.start} className="border-b border-[#b59f78]">
                <Link href={plan(w)} className="grid grid-cols-[8.5rem_1fr] gap-3 py-3 hover:bg-[#e2d2ad]">
                  <span className="font-display text-xl leading-tight font-semibold text-oxblood">{range(w.start, w.end, "LLL")}</span>
                  <span className="leading-snug">{cost(w, members)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h2>Day by day</h2>
          <div className="mt-3 mb-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-soft">
            <span className="flex items-center gap-2"><i className="size-4" style={{ background: "var(--heat-4)" }} />Everyone free</span>
            <span className="flex items-center gap-2"><i className="size-4" style={{ background: "var(--heat-2)" }} />Some free</span>
            <span className="flex items-center gap-2"><i className="hatch size-4" style={{ backgroundColor: "var(--heat-0)" }} />Nobody free</span>
          </div>
          <div className="grid grid-cols-1 gap-x-10 gap-y-8 sm:grid-cols-2">
            {months.map((m) => (
              <div key={m.toISODate()}>
                <h3 className="mb-2">{m.toFormat("LLLL")}</h3>
                <div className="grid grid-cols-7 gap-px text-center">
                  {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => <span key={i} className="text-sm text-soft">{d}</span>)}
                  {Array.from({ length: m.weekday % 7 }, (_, i) => <span key={`pad${i}`} />)}
                  {Array.from({ length: m.daysInMonth! }, (_, i) => {
                    const date = m.plus({ days: i }).toISODate()!;
                    const statuses = days.get(date);
                    if (!statuses)
                      return <span key={date} className="grid aspect-[5/4] place-items-center text-soft opacity-50">{i + 1}</span>;
                    const n = statuses.filter((s) => s === "free").length;
                    return (
                      <span
                        key={date}
                        title={`${shortDate(date)}: ${n} of ${statuses.length} free`}
                        style={{ backgroundColor: heat(n, statuses.length) }}
                        className={`grid aspect-[5/4] place-items-center ${n === statuses.length ? "font-bold text-on-ochre" : ""} ${n ? "" : "hatch"}`}
                      >
                        {i + 1}
                      </span>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
