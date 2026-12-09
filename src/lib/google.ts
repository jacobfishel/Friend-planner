import { DateTime } from "luxon";
import type { Interval } from "./availability";
import { mergeIntervals } from "./ics";

/** Read-only access to events on calendars the person owns. Holiday calendars they subscribe to aren't theirs, so they're never read. */
export const GOOGLE_SCOPE = "https://www.googleapis.com/auth/calendar.events.owned.readonly";

/** Regular events, out of office, focus time, and trips or bookings Google adds from Gmail. Birthdays and working locations don't count. */
export const COUNTED_TYPES = ["default", "outOfOffice", "focusTime", "fromGmail"];

/** Only these fields are requested, so titles, places and guest lists never leave Google. */
export const EVENT_FIELDS =
  "nextPageToken,items(status,eventType,transparency,start(date,dateTime),end(date,dateTime),attendees(self,responseStatus))";

export type GoogleEvent = {
  status?: string;
  eventType?: string;
  transparency?: string;
  start?: { date?: string; dateTime?: string };
  end?: { date?: string; dateTime?: string };
  attendees?: { self?: boolean; responseStatus?: string }[];
};

/**
 * What counts as busy:
 * - all-day events, even though Google shows them as free by default
 * - timed events, unless they're set to show as free
 * Declined invites and cancelled events never count.
 */
export function busyFromGoogle(events: GoogleEvent[], opts: { from: Date; to: Date; zone: string }): Interval[] {
  const out: Interval[] = [];
  for (const e of events) {
    if (e.status === "cancelled" || !e.start || !e.end) continue;
    if (e.eventType && !COUNTED_TYPES.includes(e.eventType)) continue;
    if (e.attendees?.some((a) => a.self && a.responseStatus === "declined")) continue;

    let start: number, end: number;
    if (e.start.date && e.end.date) {
      // All-day events have no time zone, so they're read in the person's own.
      start = DateTime.fromISO(e.start.date, { zone: opts.zone }).toMillis();
      end = DateTime.fromISO(e.end.date, { zone: opts.zone }).toMillis();
    } else if (e.start.dateTime && e.end.dateTime) {
      if (e.transparency === "transparent") continue;
      start = Date.parse(e.start.dateTime);
      end = Date.parse(e.end.dateTime);
    } else continue;

    if (end > start && end > opts.from.getTime() && start < opts.to.getTime()) out.push({ start, end });
  }
  return mergeIntervals(out);
}
