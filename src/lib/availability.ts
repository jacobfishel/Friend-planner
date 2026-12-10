import { DateTime } from "luxon";

/** Weekdays use 1 = Monday … 7 = Sunday. An empty list means no fixed hours. */
export type Schedule = { days: number[]; start: string; end: string };
export type Interval = { start: number; end: number };
export type DayMark = { start: string; end: string; kind: "away" | "off_work" };

export type Person = {
  id: string;
  timezone: string;
  schedule: Schedule | null;
  busy: Interval[];
  marks: DayMark[];
};

export type Status = "free" | "work" | "busy";

/** An admin's override wins, then the person's own hours, then the group default. */
export function effectiveSchedule(
  override: Schedule | null,
  own: Schedule | null,
  groupDefault: Schedule | null,
): Schedule | null {
  return override ?? own ?? groupDefault;
}

const overlaps = (a: Interval, b: Interval) => a.start < b.end && b.start < a.end;

function eachDate(from: string, to: string): string[] {
  const out: string[] = [];
  let day = DateTime.fromISO(from, { zone: "utc" });
  const last = DateTime.fromISO(to, { zone: "utc" });
  while (day <= last) {
    out.push(day.toISODate()!);
    day = day.plus({ days: 1 });
  }
  return out;
}

export const addDays = (date: string, days: number) =>
  DateTime.fromISO(date, { zone: "utc" }).plus({ days }).toISODate()!;

export type Resolved = { id: string; hard: Interval[]; work: Interval[] };

/** Turns calendars, hand-marked dates and work hours into plain intervals. */
export function resolvePerson(person: Person, from: string, to: string): Resolved {
  const zone = person.timezone;
  const hard = [...person.busy];
  const offWork = new Set<string>();

  for (const mark of person.marks) {
    if (mark.kind === "away") {
      hard.push({
        start: DateTime.fromISO(mark.start, { zone }).toMillis(),
        end: DateTime.fromISO(mark.end, { zone }).plus({ days: 1 }).toMillis(),
      });
    } else {
      for (const date of eachDate(mark.start, mark.end)) offWork.add(date);
    }
  }

  const work: Interval[] = [];
  const schedule = person.schedule;
  if (schedule?.days.length) {
    // One day of padding covers overnight shifts and time zone differences.
    for (const date of eachDate(addDays(from, -2), addDays(to, 2))) {
      const midnight = DateTime.fromISO(date, { zone });
      if (!schedule.days.includes(midnight.weekday) || offWork.has(date)) continue;
      const start = DateTime.fromISO(`${date}T${schedule.start}`, { zone });
      let end = DateTime.fromISO(`${date}T${schedule.end}`, { zone });
      if (end <= start) end = end.plus({ days: 1 });
      work.push({ start: start.toMillis(), end: end.toMillis() });
    }
  }
  return { id: person.id, hard, work };
}

export function statusDuring(person: Resolved, slot: Interval): Status {
  if (person.hard.some((b) => overlaps(b, slot))) return "busy";
  if (person.work.some((b) => overlaps(b, slot))) return "work";
  return "free";
}

export function slotOn(date: string, startHour: number, endHour: number, zone: string): Interval {
  const day = DateTime.fromISO(date, { zone });
  const at = (hour: number) =>
    hour === 24 ? day.plus({ days: 1 }).toMillis() : day.set({ hour }).toMillis();
  return { start: at(startHour), end: at(endHour) };
}

export type HourCell = { hour: number; statuses: Status[] };
export type HourDay = { date: string; hours: HourCell[] };

export const FIRST_HOUR = 8;
export const LAST_HOUR = 23;

/** Seven days of hour-by-hour statuses, in the viewer's time zone. */
export function weekGrid(people: Person[], start: string, zone: string): HourDay[] {
  const dates = eachDate(start, addDays(start, 6));
  const resolved = people.map((p) => resolvePerson(p, start, dates[6]));
  return dates.map((date) => ({
    date,
    hours: Array.from({ length: LAST_HOUR - FIRST_HOUR }, (_, i) => {
      const hour = FIRST_HOUR + i;
      const slot = slotOn(date, hour, hour + 1, zone);
      return { hour, statuses: resolved.map((p) => statusDuring(p, slot)) };
    }),
  }));
}

/** The part of a day that decides whether someone can be on a trip. */
const daytime = (date: string, zone: string) => slotOn(date, 8, 20, zone);
const departureEvening = (date: string, zone: string) => slotOn(date, 18, 22, zone);

export type DayStatus = { date: string; statuses: Status[] };

export function dayStatuses(people: Person[], from: string, to: string, zone: string): DayStatus[] {
  const resolved = people.map((p) => resolvePerson(p, from, to));
  return eachDate(from, to).map((date) => ({
    date,
    statuses: resolved.map((p) => statusDuring(p, daytime(date, zone))),
  }));
}

export type TripWindow = {
  start: string;
  end: string;
  /** People whose calendar rules the trip out. */
  out: string[];
  /** People who could come by taking days off work. */
  daysOff: { id: string; days: number }[];
  totalDaysOff: number;
};

/** Every possible trip of the given length, best first. */
export function tripWindows(
  people: Person[],
  opts: { from: string; to: string; nights: number; zone: string; leaveAfterWork: boolean },
): TripWindow[] {
  const { from, to, nights, zone, leaveAfterWork } = opts;
  const days = dayStatuses(people, from, to, zone);
  const resolved = people.map((p) => resolvePerson(p, from, to));
  const windows: TripWindow[] = [];

  for (let i = 0; i + nights < days.length; i++) {
    const out: string[] = [];
    const daysOff: { id: string; days: number }[] = [];
    people.forEach((person, p) => {
      const statuses: Status[] = [];
      for (let d = 0; d <= nights; d++) {
        statuses.push(
          d === 0 && leaveAfterWork
            ? statusDuring(resolved[p], departureEvening(days[i].date, zone))
            : days[i + d].statuses[p],
        );
      }
      if (statuses.includes("busy")) out.push(person.id);
      else {
        const off = statuses.filter((s) => s === "work").length;
        if (off) daysOff.push({ id: person.id, days: off });
      }
    });
    windows.push({
      start: days[i].date,
      end: days[i + nights].date,
      out,
      daysOff,
      totalDaysOff: daysOff.reduce((sum, d) => sum + d.days, 0),
    });
  }
  return windows.sort(
    (a, b) =>
      a.out.length - b.out.length ||
      a.totalDaysOff - b.totalDaysOff ||
      a.start.localeCompare(b.start),
  );
}

/** Keeps the best windows but skips ones that mostly repeat an earlier pick. */
export function pickDistinct(windows: TripWindow[], count: number): TripWindow[] {
  const picked: TripWindow[] = [];
  for (const w of windows) {
    if (picked.length === count) break;
    if (picked.every((p) => w.start > p.end || w.end < p.start)) picked.push(w);
  }
  return picked;
}

/** Each day's statuses keyed by date, ready to send to the calendar. */
export function dayMap(people: Person[], from: string, to: string, zone: string): Record<string, Status[]> {
  if (!people.length || to < from) return {};
  return Object.fromEntries(dayStatuses(people, from, to, zone).map((d) => [d.date, d.statuses]));
}
