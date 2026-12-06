import { DateTime } from "luxon";
import type { Schedule } from "./availability";

const d = (iso: string) => DateTime.fromISO(iso, { zone: "utc", locale: "en-US" });

export const today = (zone: string) => DateTime.now().setZone(zone).toISODate()!;
export const longDate = (iso: string) => d(iso).toFormat("cccc, LLLL d");
export const shortDate = (iso: string) => d(iso).toFormat("ccc, LLL d");
export const weekday = (iso: string) => d(iso).toFormat("cccc");

/** "January 8 to 10", or "January 30 to February 1" */
export function range(start: string, end: string, month: "LLLL" | "LLL" = "LLLL") {
  const a = d(start), b = d(end);
  if (start === end) return a.toFormat(`${month} d`);
  return `${a.toFormat(`${month} d`)} to ${b.toFormat(a.hasSame(b, "month") ? "d" : `${month} d`)}`;
}

export const nightsBetween = (start: string, end: string) => Math.round(d(end).diff(d(start), "days").days);

export function clock(time: string) {
  const t = DateTime.fromFormat(time, "HH:mm", { locale: "en-US" });
  return t.toFormat(t.minute ? "h:mm a" : "h a").toLowerCase();
}

export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function listNames(names: string[]) {
  if (names.length < 3) return names.join(" and ");
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function describeSchedule(s: Schedule | null) {
  if (!s || !s.days.length) return "No fixed hours";
  const days = [...s.days].sort();
  const run = days.length > 2 && days.every((n, i) => i === 0 || n === days[i - 1] + 1);
  const label = run ? `${DAYS[days[0] - 1]} to ${DAYS[days.at(-1)! - 1]}` : days.map((n) => DAYS[n - 1]).join(", ");
  return `${label}, ${clock(s.start)} to ${clock(s.end)}`;
}

export const ZONES: [string, string][] = [
  ["America/New_York", "Eastern"],
  ["America/Chicago", "Central"],
  ["America/Denver", "Mountain"],
  ["America/Phoenix", "Arizona"],
  ["America/Los_Angeles", "Pacific"],
  ["America/Anchorage", "Alaska"],
  ["Pacific/Honolulu", "Hawaii"],
];
