import ical, { type VEvent } from "node-ical";
import { DateTime } from "luxon";
import type { Interval } from "./availability";

/**
 * Feeds are fetched by our server, so only known calendar hosts are allowed.
 * Otherwise anyone could point the server at a private address.
 */
const HOSTS = [
  /^(?:[a-z0-9-]+\.)*icloud\.com$/,
  /^calendar\.google\.com$/,
  /^outlook\.(?:live|office|office365)\.com$/,
  /^calendar\.yahoo\.com$/,
];

export function feedUrl(input: string): URL | null {
  let url: URL;
  try {
    url = new URL(input.trim().replace(/^webcals?:\/\//i, "https://"));
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.port || url.username || url.password) return null;
  return HOSTS.some((host) => host.test(url.hostname)) ? url : null;
}

/** Reduces a calendar feed to busy times. Titles and places are dropped here. */
export function busyFromIcs(
  text: string,
  opts: { from: Date; to: Date; zone: string; countAllDay: boolean },
): Interval[] {
  const { from, to, zone, countAllDay } = opts;
  const out: Interval[] = [];

  for (const item of Object.values(ical.sync.parseICS(text))) {
    if (!item || item.type !== "VEVENT") continue;
    const event = item as VEvent;
    if (event.status === "CANCELLED") continue;

    for (const instance of ical.expandRecurringEvent(event, { from, to, expandOngoing: true })) {
      const source = instance.event ?? event;
      if (source.status === "CANCELLED") continue;
      const allDay = instance.isFullDay;
      if (source.transparency === "TRANSPARENT" && !(allDay && countAllDay)) continue;

      let start = instance.start.getTime();
      let end = instance.end.getTime();
      if (allDay) {
        // All-day events have no zone of their own; read them in the owner's.
        const local = (d: Date) =>
          DateTime.fromObject(
            { year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate() },
            { zone },
          );
        const first = local(instance.start);
        const last = local(instance.end);
        start = first.toMillis();
        end = (last > first ? last : first.plus({ days: 1 })).toMillis();
      }
      if (end > start && end > from.getTime() && start < to.getTime()) out.push({ start, end });
    }
  }
  return mergeIntervals(out);
}

export function mergeIntervals(list: Interval[]): Interval[] {
  const sorted = [...list].sort((a, b) => a.start - b.start);
  const out: Interval[] = [];
  for (const next of sorted) {
    const last = out.at(-1);
    if (last && next.start <= last.end) last.end = Math.max(last.end, next.end);
    else out.push({ ...next });
  }
  return out;
}
