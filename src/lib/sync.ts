import "server-only";
import type { Interval } from "./availability";
import { asSystem } from "./db";
import { COUNTED_TYPES, EVENT_FIELDS, busyFromGoogle, type GoogleEvent } from "./google";
import { busyFromIcs, feedUrl } from "./ics";
import { decrypt } from "./secrets";

const DAY = 86_400_000;
export const HORIZON_DAYS = 120;
const MAX_FEED_BYTES = 8_000_000;

/** A problem worth showing to the person who owns the calendar. */
class SyncProblem extends Error {}

type Connection = {
  id: string;
  user_id: string;
  provider: "google" | "ics";
  secret: string;
  count_all_day: boolean;
  timezone: string;
};

async function googleBusy(refreshToken: string, from: Date, to: Date, zone: string): Promise<Interval[]> {
  const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (tokenResponse.status === 400)
    throw new SyncProblem("Google access has ended. Remove this calendar and connect it again.");
  if (!tokenResponse.ok) throw new SyncProblem("Google didn't respond. We'll try again later.");
  const { access_token } = await tokenResponse.json();

  const events: GoogleEvent[] = [];
  let page: string | undefined;
  for (let n = 0; n < 10; n++) {
    const query = new URLSearchParams({
      timeMin: from.toISOString(),
      timeMax: to.toISOString(),
      singleEvents: "true",
      maxResults: "2500",
      fields: EVENT_FIELDS,
    });
    for (const type of COUNTED_TYPES) query.append("eventTypes", type);
    if (page) query.set("pageToken", page);
    const response = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events?${query}`, {
      headers: { Authorization: `Bearer ${access_token}` },
      signal: AbortSignal.timeout(10_000),
    });
    if (response.status === 401 || response.status === 403)
      throw new SyncProblem("Google didn't share your events. Remove this calendar and connect it again.");
    if (!response.ok) throw new SyncProblem("Google didn't share your events. We'll try again later.");
    const body = (await response.json()) as { items?: GoogleEvent[]; nextPageToken?: string };
    events.push(...(body.items ?? []));
    page = body.nextPageToken;
    if (!page) break;
  }
  return busyFromGoogle(events, { from, to, zone });
}

async function fetchFeed(address: string): Promise<string> {
  let url = feedUrl(address);
  for (let hop = 0; hop < 4; hop++) {
    if (!url) throw new SyncProblem("That link points somewhere we can't read.");
    const response = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(12_000) });
    if (response.status >= 300 && response.status < 400) {
      // Redirects get the same host check as the original link.
      url = feedUrl(new URL(response.headers.get("location") ?? "", url).href);
      continue;
    }
    if (!response.ok || !response.body)
      throw new SyncProblem("That calendar link didn't work. Check that it's still shared.");
    const chunks: Uint8Array[] = [];
    let size = 0;
    for await (const chunk of response.body as unknown as AsyncIterable<Uint8Array>) {
      size += chunk.length;
      if (size > MAX_FEED_BYTES) throw new SyncProblem("That calendar is too large to read.");
      chunks.push(chunk);
    }
    const text = Buffer.concat(chunks).toString("utf8");
    if (!text.trimStart().startsWith("BEGIN:VCALENDAR"))
      throw new SyncProblem("That link isn't a calendar feed.");
    return text;
  }
  throw new SyncProblem("That calendar link didn't work.");
}

/** Reads one calendar and replaces its stored busy times. Returns any problem. */
async function syncConnection(c: Connection): Promise<string | null> {
  const from = new Date(Date.now() - DAY);
  const to = new Date(Date.now() + HORIZON_DAYS * DAY);
  try {
    const secret = decrypt(c.secret);
    const busy =
      c.provider === "google"
        ? await googleBusy(secret, from, to, c.timezone)
        : busyFromIcs(await fetchFeed(secret), {
            from, to, zone: c.timezone, countAllDay: c.count_all_day,
          });
    await asSystem(async (q) => {
      // Locks the row, and skips writing if the calendar was removed meanwhile.
      const [live] = await q("select id from app.calendar_connections where id = $1 for update", [c.id]);
      if (!live) return;
      await q("delete from app.busy_blocks where connection_id = $1", [c.id]);
      await q(
        `insert into app.busy_blocks (connection_id, user_id, starts_at, ends_at)
         select $1, $2, to_timestamp((b ->> 'start')::float8 / 1000), to_timestamp((b ->> 'end')::float8 / 1000)
         from jsonb_array_elements($3::jsonb) b`,
        [c.id, c.user_id, JSON.stringify(busy)],
      );
      await q(
        `update app.calendar_connections
         set last_synced_at = now(), last_attempt_at = now(), last_error = null where id = $1`,
        [c.id],
      );
    });
    return null;
  } catch (error) {
    const message = error instanceof SyncProblem ? error.message : "Couldn't read this calendar. We'll try again later.";
    if (!(error instanceof SyncProblem)) console.error("Calendar sync failed", c.id, error);
    await asSystem((q) =>
      q("update app.calendar_connections set last_attempt_at = now(), last_error = $2 where id = $1", [c.id, message]),
    );
    return message;
  }
}

const SELECT = `select c.id, c.user_id, c.provider, c.secret, c.count_all_day, p.timezone
  from app.calendar_connections c join app.profiles p on p.id = c.user_id`;

async function syncAll(list: Connection[]) {
  for (let i = 0; i < list.length; i += 5) await Promise.all(list.slice(i, i + 5).map(syncConnection));
}

export async function syncOne(connectionId: string) {
  const [c] = await asSystem((q) => q<Connection>(`${SELECT} where c.id = $1`, [connectionId]));
  return c ? syncConnection(c) : null;
}

/** The caller must already have checked that the viewer belongs to the group. */
export async function syncGroup(groupId: string, olderThanMinutes: number) {
  await syncAll(
    await asSystem((q) =>
      q<Connection>(
        `${SELECT} where c.user_id in (select user_id from app.memberships where group_id = $1)
         and coalesce(c.last_attempt_at, 'epoch') < now() - make_interval(mins => $2::int)`,
        [groupId, olderThanMinutes],
      ),
    ),
  );
}

export async function syncEveryone() {
  await syncAll(
    await asSystem((q) =>
      q<Connection>(`${SELECT} order by c.last_attempt_at nulls first limit 200`),
    ),
  );
}
