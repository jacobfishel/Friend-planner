"use client";

import Link from "next/link";
import { useState } from "react";
import type { HourDay, Status } from "@/lib/availability";
import { clock, listNames, longDate } from "@/lib/format";
import { heat } from "./heat";

type Who = { id: string; name: string };

const hourLabel = (hour: number) => clock(`${String(hour).padStart(2, "0")}:00`);

/** A week by the hour. Brighter means more people are free. */
export function HourGrid({ days, people, groupId, hourNow }: {
  days: HourDay[];
  people: Who[];
  groupId: string;
  /** Set when the first day is today, so past hours aren't suggested. */
  hourNow?: number;
}) {
  const free = (s: Status[]) => s.filter((x) => x === "free").length;
  const best = () => {
    let pick = { day: 0, hour: 0, n: -1 };
    days.forEach((d, day) =>
      d.hours.forEach((c, hour) => {
        if (day === 0 && hourNow !== undefined && c.hour <= hourNow) return;
        // Evenings win ties, since that's when most hangouts happen.
        const n = free(c.statuses) + (c.hour >= 17 && c.hour <= 20 ? 0.5 : 0);
        if (n > pick.n) pick = { day, hour, n };
      }),
    );
    return pick;
  };
  const [at, setAt] = useState(best);
  const day = days[at.day];
  const cell = day.hours[at.hour];
  const named = (status: Status) => people.filter((_, i) => cell.statuses[i] === status).map((p) => p.name);
  const groups: [string, string[]][] = [["Free", named("free")], ["At work", named("work")], ["Busy", named("busy")]];

  return (
    <div className="grid gap-4 lg:gap-8 lg:grid-cols-[1fr_17rem]">
      <div className="grid grid-cols-[2.9rem_repeat(7,1fr)] gap-px">
        <span />
        {days.map((d) => {
          const [name, , date] = longDate(d.date).split(" ");
          return (
            <div key={d.date} className="pb-2 text-center leading-tight">
              <span className="block text-sm text-soft">{name.slice(0, 3)}</span>
              <span className="font-display text-2xl">{date}</span>
            </div>
          );
        })}
        {days[0].hours.map((_, h) => (
          <div key={h} className="contents">
            <span className="pr-2 text-right text-sm leading-none text-soft">{hourLabel(days[0].hours[h].hour)}</span>
            {days.map((d, i) => {
              const n = free(d.hours[h].statuses);
              const selected = at.day === i && at.hour === h;
              return (
                <button
                  key={d.date}
                  type="button"
                  aria-pressed={selected}
                  aria-label={`${longDate(d.date)}, ${hourLabel(d.hours[h].hour)}: ${n} of ${people.length} free`}
                  onClick={() => setAt({ day: i, hour: h, n })}
                  style={{ background: heat(n, people.length) }}
                  className={`h-7 lg:h-8 ${selected ? "relative z-10 outline-3 outline-ink" : "hover:brightness-125"}`}
                />
              );
            })}
          </div>
        ))}
      </div>

      <section
        aria-live="polite"
        className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-10 flex items-center gap-3 self-start border-t-4 border-accent bg-panel p-3 md:bottom-4 lg:static lg:block lg:border-t-8 lg:p-5"
      >
        <div className="min-w-0 flex-1">
          <h2 className="!text-xl lg:!text-3xl">
            {longDate(day.date)} <span className="whitespace-nowrap text-soft lg:block">{hourLabel(cell.hour)}</span>
          </h2>
          <dl className="mt-1 text-base leading-snug lg:mt-5 lg:space-y-3">
            {groups.filter(([, names]) => names.length).map(([label, names]) => (
              <div key={label}>
                <dt className="inline text-soft lg:block">{label} </dt>
                <dd className="inline lg:block">{listNames(names)}</dd>
              </div>
            ))}
          </dl>
        </div>
        <Link
          className="btn shrink-0 lg:mt-5 lg:w-full"
          href={`/g/${groupId}/plans/new?kind=hangout&start=${day.date}&time=${String(cell.hour).padStart(2, "0")}:00`}
        >
          Plan it
        </Link>
      </section>
    </div>
  );
}
