import { DateTime } from "luxon";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarRefresh } from "@/components/client";
import { JapanScene } from "@/components/japan-scene";
import { Legend, WhenCalendar } from "@/components/calendar";
import { DoNotPush } from "@/components/do-not-push";
import { KissButton } from "@/components/kiss";
import { Mate, Mates } from "@/components/mate";
import { dayMap } from "@/lib/availability";
import { requireMe } from "@/lib/auth";
import { getGroup, getPeople, myGroups } from "@/lib/data";
import { count, today } from "@/lib/format";

/** How many months ahead the calendar goes. Two show at a time. */
const MONTHS = 6;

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

  const offset = Math.min(MONTHS - 2, Math.max(0, Math.trunc(Number(query.month)) || 0));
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
  const first = DateTime.fromISO(now, { zone: "utc" }).startOf("month").plus({ months: offset });
  const months = [first, first.plus({ months: 1 })].map((m) => m.toISODate()!);
  const last = first.plus({ months: 1 }).endOf("month").toISODate()!;
  const days = dayMap(people, months[0] < now ? now : months[0], last, me.timezone);
  const allFree = Object.values(days).filter((s) => s.every((x) => x === "free")).length;
  const missing = group.members.filter((m) => !m.connected && !skipped.has(m.id));
  const shown = group.members.filter((m) => !skipped.has(m.id)).map((m) => ({ id: m.id, name: m.name, color: m.color }));

  return (
    <div className="rise">
      {/* A quiet view to start the page */}
      <section className="relative overflow-hidden rounded-[1.25rem] bg-forest text-white">
        <JapanScene className="absolute inset-0 size-full" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#221e1b]/70 via-[#221e1b]/10 to-transparent" />
        <div className="relative flex min-h-40 flex-col justify-end p-5 md:min-h-52 md:p-8">
          <p className="text-sm font-medium text-white/85">
            {groups.length > 1 ? "Your groups" : "Your group"} <span lang="ja" className="ml-1 opacity-80">仲間</span>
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

      <section className="mt-6">
        <h2 className="eyebrow">Who&apos;s coming</h2>
        <ul className="mt-3 flex flex-wrap items-center gap-2">
          {group.members.map((m) => {
            const on = !skipped.has(m.id);
            return (
              <li key={m.id}>
                <Link
                  scroll={false}
                  href={link({ without: toggle(m.id) })}
                  aria-label={on ? `Leave out ${m.name}` : `Include ${m.name}`}
                  aria-pressed={on}
                  data-name={m.name}
                  className={`named grid size-14 place-items-center rounded-full border transition-[opacity,filter,background-color] duration-300 ${
                    on ? "border-transparent bg-panel shadow-sm" : "border-dashed border-line opacity-45 grayscale"
                  }`}
                >
                  <Mate id={m.id} name={m.name} color={m.color} size={44} label={false} />
                </Link>
              </li>
            );
          })}
          <li><KissButton people={group.members.map((m) => ({ id: m.id, name: m.name, color: m.color }))} /></li>
        </ul>
        {missing.length > 0 && (
          <p className="mt-3 flex max-w-xl flex-wrap items-center gap-x-1.5 text-sm text-soft">
            <Mates people={missing.map((m) => ({ id: m.id, name: m.name, color: m.color }))} size={26} />
            <span>{missing.length === 1 ? "hasn't" : "haven't"} connected a calendar yet, so only work hours and marked dates count for them.</span>
          </p>
        )}
        <Link href={`/g/${id}/people`} className="textlink mt-3 inline-flex min-h-11 items-center text-sm">Invite friends or manage the group</Link>
      </section>

      <section className="card mt-6 p-4 md:p-7" aria-labelledby="when-free">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 id="when-free">When everyone is free</h2>
            <p className="text-sm text-soft">
              {people.length
                ? `${allFree ? `${count(allFree, "day")} when ${people.length === 1 ? "you're" : "everyone is"} free.` : "No days when everyone is free."} Tap a day to see who's free.`
                : "Pick at least one person above."}
            </p>
          </div>
          <div className="flex shrink-0 gap-1">
            <MonthLink href={offset > 0 ? link({ month: offset - 1 || null }) : undefined} label="Earlier month" d="M15 5l-7 7 7 7" />
            <MonthLink href={offset < MONTHS - 2 ? link({ month: offset + 1 }) : undefined} label="Later month" d="M9 5l7 7-7 7" />
          </div>
        </div>
        <div className="mt-5">
          <WhenCalendar months={months} today={now} days={days} people={shown} groupId={id} />
        </div>
        <div className="mt-6"><Legend /></div>
      </section>

      <div className="mt-14 flex justify-center"><DoNotPush /></div>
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
