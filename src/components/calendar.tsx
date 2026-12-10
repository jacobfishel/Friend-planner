"use client";

import Link from "next/link";
import { Fragment, useState } from "react";
import type { Status } from "@/lib/availability";

/** Each day's status for each person, in the same order as `people`. */
export type DayMap = Record<string, Status[]>;
export type CalendarPerson = { name: string; color: string };

/** The earthy colors people are given when they join. */
const SWATCH: Record<string, string> = {
  ochre: "#c8922e", sienna: "#a8552f", olive: "#7d8a3a", oxblood: "#8a3b3b", teal: "#2f7f7a", brass: "#b39a4a",
};

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];
const MONTH = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
const LONG = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });
const SHORT = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

const at = (iso: string) => new Date(`${iso}T00:00:00Z`);
const iso = (d: Date) => d.toISOString().slice(0, 10);
export const monthName = (first: string) => MONTH.format(at(first));
export const longDay = (date: string) => LONG.format(at(date));
const shortDay = (date: string) => SHORT.format(at(date));

/** The dates of a month, in weeks of seven, with nulls before the 1st and after the last day. */
function weeks(first: string): (string | null)[][] {
  const start = at(first);
  const cells: (string | null)[] = Array(start.getUTCDay()).fill(null);
  for (let d = new Date(start); d.getUTCMonth() === start.getUTCMonth(); d.setUTCDate(d.getUTCDate() + 1)) cells.push(iso(d));
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
}

type Mark = "start" | "end" | "both" | "inside" | null;

/** One month of day squares, colored by how many people are free. */
function Month({
  first, today, days, total, mark, onPick, below, label,
}: {
  first: string;
  today: string;
  days: DayMap;
  total: number;
  mark?: (date: string) => Mark;
  onPick: (date: string) => void;
  /** Anything to open up under a week, such as a day's details. */
  below?: (week: (string | null)[]) => React.ReactNode;
  label: (date: string, free: number) => string;
}) {
  return (
    <div>
      <h3 className="mb-3 font-display text-xl font-medium">{monthName(first)}</h3>
      <div className="grid grid-cols-7 gap-1 text-center md:gap-1.5">
        {WEEKDAYS.map((d, i) => (
          <span key={i} className="pb-1 text-xs font-semibold text-soft">{d}</span>
        ))}
        {weeks(first).map((week, w) => (
          <Fragment key={w}>
            {week.map((date, i) => {
              if (!date) return <span key={`pad${i}`} />;
              const n = days[date]?.filter((s) => s === "free").length;
              const ring = date === today ? "ring-2 ring-ink ring-offset-2 ring-offset-panel" : "";
              const day = Number(date.slice(8));
              if (n === undefined)
                return <span key={date} className={`grid aspect-square place-items-center rounded-xl text-soft/50 ${ring}`}>{day}</span>;
              const everyone = total > 0 && n === total;
              const m = mark?.(date) ?? null;
              const picked = m && m !== "inside";
              return (
                <button
                  key={date}
                  type="button"
                  onClick={() => onPick(date)}
                  aria-pressed={Boolean(m)}
                  aria-label={label(date, n)}
                  title={label(date, n)}
                  className={`relative grid aspect-square place-items-center rounded-xl text-[0.9375rem] transition-[transform,box-shadow] duration-300 hover:scale-105 md:text-base ${ring} ${
                    picked
                      ? "bg-ink font-semibold text-bg shadow-md"
                      : everyone
                        ? "bg-free font-semibold text-on-free"
                        : n
                          ? "bg-[var(--free-some)] text-ink"
                          : "bg-[var(--free-none)] text-soft"
                  } ${m === "inside" ? "outline-2 outline-offset-[-2px] outline-ink" : ""}`}
                >
                  {day}
                  {!picked && !everyone && n > 0 && (
                    <span className="absolute right-1 bottom-0.5 text-[0.625rem] leading-none text-soft md:right-1.5 md:bottom-1 md:text-xs">{n}/{total}</span>
                  )}
                </button>
              );
            })}
            {below?.(week)}
          </Fragment>
        ))}
      </div>
    </div>
  );
}

export function Legend() {
  return (
    <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-soft">
      <span className="flex items-center gap-2"><i className="size-3.5 rounded bg-free" />Everyone free</span>
      <span className="flex items-center gap-2"><i className="size-3.5 rounded bg-[var(--free-some)]" />Some free</span>
      <span className="flex items-center gap-2"><i className="size-3.5 rounded bg-[var(--free-none)]" />Nobody free</span>
    </div>
  );
}

const freeLabel = (total: number) => (date: string, n: number) =>
  `${longDay(date)}: ${total && n === total ? "everyone is free" : `${n} of ${total} free`}`;

/** Two months side by side. Tapping a day opens who's free and who's busy right under it. */
export function WhenCalendar({ months, today, days, people, groupId }: {
  months: string[]; today: string; days: DayMap; people: CalendarPerson[]; groupId: string;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const total = people.length;

  const details = (week: (string | null)[]) => {
    if (!open || !week.includes(open)) return null;
    const statuses = days[open] ?? [];
    const groups: [string, CalendarPerson[]][] = [
      ["Free", people.filter((_, i) => statuses[i] === "free")],
      ["At work", people.filter((_, i) => statuses[i] === "work")],
      ["Busy", people.filter((_, i) => statuses[i] === "busy")],
    ];
    return (
      <div key={`open-${open}`} className="drop col-span-7 my-1 rounded-2xl bg-raised p-4 text-left">
        <div className="flex items-start justify-between gap-3">
          <p className="font-display text-lg leading-tight">{longDay(open)}</p>
          <button type="button" onClick={() => setOpen(null)} aria-label="Close" className="-mt-2 -mr-2 grid size-10 shrink-0 place-items-center rounded-full text-soft hover:bg-panel hover:text-ink">
            <svg viewBox="0 0 24 24" className="size-4 fill-none stroke-current stroke-2" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>
        <dl className="mt-2 grid gap-2 sm:grid-cols-3">
          {groups.map(([title, list]) => (
            <div key={title}>
              <dt className="text-xs font-semibold tracking-wide text-soft uppercase">{title}</dt>
              <dd className="mt-1">
                {list.length ? (
                  <ul className="flex flex-wrap gap-1.5">
                    {list.map((p) => (
                      <li key={p.name} className="flex items-center gap-1.5 rounded-full bg-panel px-2.5 py-1 text-sm">
                        <i className="size-2 rounded-full" style={{ background: SWATCH[p.color] ?? "var(--sage)" }} />{p.name}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <span className="text-sm text-soft">Nobody</span>
                )}
              </dd>
            </div>
          ))}
        </dl>
        <Link href={`/g/${groupId}/plans/new?start=${open}&end=${open}`} className="btn mt-4 !min-h-10 !px-4 text-sm">
          Plan this day
        </Link>
      </div>
    );
  };

  return (
    <div className="grid gap-8 md:grid-cols-2">
      {months.map((first) => (
        <Month
          key={first}
          first={first}
          today={today}
          days={days}
          total={total}
          mark={(date) => (date === open ? "both" : null)}
          onPick={(date) => setOpen(open === date ? null : date)}
          below={details}
          label={freeLabel(total)}
        />
      ))}
    </div>
  );
}

/** Pick one day, or a first and last day, by tapping the calendar. */
export function DatePicker({ months, today, days, total, range, start, end, onChange }: {
  months: string[]; today: string; days: DayMap; total: number; range: boolean;
  start: string; end: string; onChange: (start: string, end: string) => void;
}) {
  const [page, setPage] = useState(() => {
    const i = months.findIndex((m) => start && start.slice(0, 7) === m.slice(0, 7));
    return Math.max(0, Math.min(months.length - 2, i));
  });
  const shown = months.slice(page, page + 2);

  const pick = (date: string) => {
    if (!range) return onChange(date, date);
    // First tap sets the first day; the next sets the last, unless it comes earlier.
    if (!start || start !== end || date < start) return onChange(date, date);
    onChange(start, date);
  };
  const mark = (date: string): Mark => {
    if (!start) return null;
    if (date === start && date === end) return "both";
    if (date === start) return "start";
    if (date === end) return "end";
    return date > start && date < end ? "inside" : null;
  };
  const span = start && end ? Math.round((at(end).getTime() - at(start).getTime()) / 86_400_000) + 1 : 0;

  return (
    <div className="card p-4 md:p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="font-medium" aria-live="polite">
          {start
            ? range
              ? `${start === end ? shortDay(start) : `${shortDay(start)} to ${shortDay(end)}`} · ${span} ${span === 1 ? "day" : "days"}`
              : longDay(start)
            : range ? "Tap the first day" : "Tap a day"}
          {range && start && start === end && <span className="block text-sm font-normal text-soft">Now tap the last day</span>}
        </p>
        <div className="flex gap-1">
          <Arrow disabled={page === 0} onClick={() => setPage(page - 1)} label="Earlier months" d="M15 5l-7 7 7 7" />
          <Arrow disabled={page >= months.length - 2} onClick={() => setPage(page + 1)} label="Later months" d="M9 5l7 7-7 7" />
        </div>
      </div>
      <div className="mt-4 grid gap-6 sm:grid-cols-2">
        {shown.map((first) => (
          <Month key={first} first={first} today={today} days={days} total={total} mark={mark} onPick={pick} label={freeLabel(total)} />
        ))}
      </div>
      <div className="mt-4"><Legend /></div>
    </div>
  );
}

export function Arrow({ disabled, onClick, label, d }: { disabled: boolean; onClick: () => void; label: string; d: string }) {
  return (
    <button type="button" disabled={disabled} onClick={onClick} aria-label={label} className="grid size-11 place-items-center rounded-full hover:bg-raised disabled:text-line disabled:hover:bg-transparent">
      <svg viewBox="0 0 24 24" className="size-5 fill-none stroke-current stroke-2" aria-hidden="true"><path d={d} /></svg>
    </button>
  );
}
