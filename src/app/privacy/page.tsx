import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Privacy" };

/** Linked from Google's permission screen. Keep it true to what the code does. */
export default function Privacy() {
  return (
    <main className="mx-auto max-w-2xl px-6 pt-16 pb-24 text-lg [&_h2]:mt-10 [&_h2]:mb-2 [&_li]:mt-2 [&_ul]:list-disc [&_ul]:pl-6">
      <h1>Privacy</h1>
      <p className="mt-4">
        Trailmates helps a group of friends find a time when everyone is free, then plan a hangout or a backpacking trip.
        It&apos;s a small personal project. There are no ads, and your data is never sold.
      </p>

      <h2>Your Google account</h2>
      <p>When you sign in, Google shares your name, email address and profile picture link. We use them to run your account.</p>

      <h2>Your calendar</h2>
      <ul>
        <li>Connecting a calendar is optional, and access is read-only. Trailmates can&apos;t add, change or delete anything.</li>
        <li>From Google Calendar, we read only your own calendar, not holiday or other calendars you subscribe to. For each event we ask Google for just its start and end, whether it shows as busy, its type (so birthdays can be skipped) and whether you declined it. Titles, places, descriptions and guest lists are never requested.</li>
        <li>We save only the times you&apos;re busy, as start and end times.</li>
        <li>If you add an Apple or Outlook share link, we read that calendar and save only the busy times. Titles, places and guests are not saved.</li>
        <li>The key or link that lets us check your calendar is stored encrypted.</li>
      </ul>

      <h2>What else is saved</h2>
      <p>Your time zone, work hours, days away, groups, plans, replies and packing lists.</p>

      <h2>Who can see it</h2>
      <ul>
        <li>People in your groups see your name, work hours, days away, when you&apos;re busy and your replies to plans.</li>
        <li>The site admin can see people, groups and plans in the app, but not the busy times of people they don&apos;t share a group with. Whoever runs the site can also reach the database to keep it working.</li>
        <li>Supabase stores the data and Vercel runs the website. Both only handle it to provide those services.</li>
        <li>Trail searches go to OpenStreetMap and the US Geological Survey without your name or account. Maps and photos load straight from the Geological Survey and Unsplash, which see your internet address as any website does.</li>
      </ul>

      <h2>How Google data is used</h2>
      <p>
        Google data is used only to sign you in and show your group when you&apos;re free. It is never used for advertising or to train AI.
        Trailmates&apos; use of information received from Google APIs follows the{" "}
        <a className="textlink" href="https://developers.google.com/terms/api-services-user-data-policy">Google API Services User Data Policy</a>,
        including the Limited Use requirements.
      </p>

      <h2>Removing your data</h2>
      <ul>
        <li>Remove a calendar on the You page and its saved busy times and key are deleted right away.</li>
        <li>You can also end access from your <a className="textlink" href="https://myaccount.google.com/connections">Google account</a>.</li>
        <li>To delete your whole account, ask the person who invited you to pass it on to the site admin, or use the support email on Google&apos;s permission screen.</li>
      </ul>

      <h2>Cookies</h2>
      <p>Cookies keep you signed in and remember your last group and your light or dark setting. None of them track you.</p>

      <p className="mt-10 text-soft">Last updated December 9, 2026. <Link href="/" className="textlink">Back to Trailmates</Link></p>
    </main>
  );
}
