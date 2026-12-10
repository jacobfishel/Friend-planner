import type { Metadata } from "next";
import Link from "next/link";
import { addDayMark, addFeed, removeCalendar, removeDayMark, removeMyHours, setMyHours, signOut, updateProfile } from "@/app/actions";
import { ConfirmSubmit, Form, InstallButton, Submit, ThemeToggle } from "@/components/client";
import { Mate } from "@/components/mate";
import { ScheduleFields } from "@/components/schedule-fields";
import { requireMe } from "@/lib/auth";
import { googleReady, isPreview } from "@/lib/config";
import { isUuid } from "@/lib/data";
import { asUser } from "@/lib/db";
import { describeSchedule, range, today, ZONES } from "@/lib/format";

export const metadata: Metadata = { title: "You" };

const GOOGLE: Record<string, string> = {
  connected: "Google Calendar is connected.",
  cancelled: "Google Calendar wasn't connected.",
  failed: "Google didn't share your calendar. Try connecting again.",
  unavailable: "Google Calendar isn't set up yet.",
};

export default async function You({ searchParams }: PageProps<"/me">) {
  const { google, joined } = await searchParams;
  const me = await requireMe();
  const { calendars, marks } = await asUser(me.id, async (q) => ({
    calendars: await q<{ id: string; label: string; last_error: string | null }>(
      "select id, label, last_error from app.calendar_connections order by created_at",
    ),
    marks: await q<{ id: string; start: string; end: string; kind: string }>(
      `select id, start_date::text as start, end_date::text as "end", kind from app.day_marks
       where user_id = $1 and end_date >= $2 order by start_date`,
      [me.id, today(me.timezone)],
    ),
  }));

  return (
    <>
      <h1 className="mt-4 flex items-center gap-3"><Mate id={me.id} name={me.display_name} color={me.color} size={56} label={false} />{joined ? `You're in, ${me.display_name}` : me.display_name}</h1>
      {typeof joined === "string" && isUuid(joined) && (
        <p className="mt-4 text-lg">
          Connect a calendar and set your work hours, then <Link className="textlink" href={`/g/${joined}`}>see when everyone is free</Link>.
        </p>
      )}
      <div className="mt-10 grid grid-cols-1 items-start gap-x-16 gap-y-14 lg:grid-cols-2">
        <section>
          <h2>Calendars</h2>
          <p className="mt-2 text-soft">
            Friends see when you&apos;re busy, never why. Trailmates can&apos;t change your calendar, and event names are never saved.
          </p>
          {typeof google === "string" && GOOGLE[google] && <p role="status" className="mt-3 text-link">{GOOGLE[google]}</p>}
          <ul className="mt-4">
            {calendars.map((c) => (
              <li key={c.id} className="rule flex flex-wrap items-center justify-between gap-x-4 py-2">
                <span>{c.label}{c.last_error && <span className="block text-alarm">{c.last_error}</span>}</span>
                <Form action={removeCalendar}>
                  <input type="hidden" name="id" value={c.id} />
                  <ConfirmSubmit confirm="Yes, remove">Remove</ConfirmSubmit>
                </Form>
              </li>
            ))}
          </ul>
          <div className="rule flex flex-wrap items-center gap-3 pt-5">
            {googleReady ? (
              <>
                {/* A plain link: this leaves the app for Google's permission screen. */}
                <a href="/api/google/connect" className="btn">Connect Google Calendar</a>
                <p className="basis-full text-sm text-soft">Google will say Trailmates can see your events. It only reads when they start and end.</p>
              </>
            ) : (
              <>
                <button type="button" disabled className="btn">Connect Google Calendar</button>
                {isPreview && <span className="text-soft">Works after launch</span>}
              </>
            )}
          </div>
          <details className="mt-4">
            <summary className="textlink inline-flex min-h-11 items-center">Add an Apple or Outlook calendar</summary>
            <div className="mt-2 bg-panel p-5">
              <p>
                <strong className="font-semibold">iPhone:</strong> open Calendar, tap Calendars, then the info button next to one.
                Turn on Public Calendar and copy the share link.
              </p>
              <p className="mt-2">
                <strong className="font-semibold">Outlook on the web:</strong> Settings, Calendar, Shared calendars. Publish one and copy the ICS link.
              </p>
              <p className="mt-2 text-soft">Anyone holding that link can read the calendar, so don&apos;t post it anywhere else. We store it encrypted.</p>
              <Form action={addFeed} reset className="mt-5 space-y-4">
                <label className="block"><span className="label">Share link</span>
                  <input name="url" required inputMode="url" autoComplete="off" placeholder="webcal://" className="field" /></label>
                <label className="block"><span className="label">Name</span>
                  <input name="label" maxLength={60} defaultValue="Apple Calendar" className="field" /></label>
                <label className="flex items-start gap-3">
                  <input type="checkbox" name="allday" defaultChecked className="mt-1.5 size-4 accent-accent" />
                  <span>Count all-day events as busy. Turn this off if this calendar includes holidays or birthdays.</span>
                </label>
                <Submit>Add calendar</Submit>
              </Form>
            </div>
          </details>
        </section>

        <section>
          <h2>Work hours</h2>
          <p className="mt-2 mb-4 text-soft">Blocked off every week, so you don&apos;t have to put work on your calendar. Night shifts are fine.</p>
          <ul className="mb-5">
            {me.schedule ? (
              <li className="rule flex items-center justify-between gap-4 py-1">
                <span>
                  {describeSchedule(me.schedule)}
                  {me.schedule.days.length > 0 && <span className="text-soft"> at work</span>}
                </span>
                <Form action={removeMyHours}>
                  <Submit className="textlink min-h-11">Remove</Submit>
                </Form>
              </li>
            ) : (
              <li className="rule py-3 text-soft">No hours of your own yet, so your group&apos;s default hours count.</li>
            )}
          </ul>
          {/* Keyed on what's saved, so the form follows changes made here or on another device. */}
          <Form key={JSON.stringify(me.schedule)} action={setMyHours} className="space-y-4">
            <ScheduleFields value={me.schedule} defaultLabel="Use my group's default" />
            <Submit className={me.schedule ? "btn btn-quiet" : "btn"}>{me.schedule ? "Change work hours" : "Save work hours"}</Submit>
          </Form>
        </section>

        <section>
          <h2>Days away and days off</h2>
          <p className="mt-2 mb-4 text-soft">All-day events often count as free in Google, so add vacations here to be sure.</p>
          <ul className="mb-5">
            {marks.map((m) => (
              <li key={m.id} className="rule flex items-center justify-between gap-4 py-1">
                <span>{range(m.start, m.end)} <span className="text-soft">{m.kind === "away" ? "away" : "off work"}</span></span>
                <Form action={removeDayMark}>
                  <input type="hidden" name="id" value={m.id} />
                  <Submit className="textlink min-h-11">Remove</Submit>
                </Form>
              </li>
            ))}
          </ul>
          <Form action={addDayMark} reset className="space-y-4">
            <div className="flex flex-wrap gap-x-6">
              {[["away", "Away, can't make plans"], ["off_work", "Off work, free for plans"]].map(([value, label], i) => (
                <label key={value} className="flex min-h-9 items-center gap-3">
                  <input type="radio" name="kind" value={value} defaultChecked={i === 0} className="size-4 accent-accent" />{label}
                </label>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-4">
              <label><span className="label">First day</span><input type="date" name="start" required className="field" /></label>
              <label><span className="label">Last day</span><input type="date" name="end" className="field" /></label>
            </div>
            <Submit className="btn btn-quiet">Add days</Submit>
          </Form>
        </section>

        <section>
          <h2 className="mb-4">Account</h2>
          <Form action={updateProfile} className="space-y-4">
            <label className="block"><span className="label">Name</span>
              <input name="name" required maxLength={40} defaultValue={me.display_name} className="field" /></label>
            <label className="block"><span className="label">Time zone</span>
              <select name="timezone" defaultValue={me.timezone} className="field">
                {ZONES.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              </select></label>
            <Submit className="btn btn-quiet">Save account</Submit>
          </Form>
          <div className="rule mt-8 flex flex-col items-start pt-3">
            <ThemeToggle />
            <InstallButton className="textlink min-h-11" />
            {me.is_global_admin && <Link href="/admin" className="textlink inline-flex min-h-11 items-center">Manage all groups and people</Link>}
            <form action={signOut}><button className="textlink min-h-11">{isPreview ? "Switch person" : "Sign out"}</button></form>
          </div>
        </section>
      </div>
    </>
  );
}
