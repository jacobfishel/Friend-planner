import { describe, expect, it } from "vitest";
import { busyFromIcs, feedUrl } from "../src/lib/ics";

const wrap = (body: string) =>
  `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//t//t//EN\r\n${body.trim().split("\n").map((l) => l.trim()).join("\r\n")}\r\nEND:VCALENDAR\r\n`;
const opts = {
  from: new Date("2027-01-01T00:00Z"), to: new Date("2027-02-01T00:00Z"),
  zone: "America/Denver", countAllDay: false,
};
const iso = (list: { start: number; end: number }[]) =>
  list.map((b) => [new Date(b.start).toISOString(), new Date(b.end).toISOString()]);

describe("feed addresses", () => {
  it("accepts known calendar hosts, including webcal links", () => {
    expect(feedUrl("webcal://p42-caldav.icloud.com/published/2/abc")?.protocol).toBe("https:");
    expect(feedUrl("https://calendar.google.com/calendar/ical/x/private-y/basic.ics")).not.toBeNull();
  });
  it("rejects everything else", () => {
    for (const bad of [
      "http://calendar.google.com/x", "https://localhost/x", "https://169.254.169.254/",
      "https://icloud.com.evil.com/x", "https://evilicloud.com/x", "https://calendar.google.com:8080/x",
      "https://a@calendar.google.com/x", "file:///etc/passwd", "nope",
    ]) expect(feedUrl(bad), bad).toBeNull();
  });
});

describe("busy times from a feed", () => {
  it("repeats weekly events, skips cancelled dates and free events", () => {
    const text = wrap(`BEGIN:VEVENT
      UID:1
      DTSTART;TZID=America/Denver:20270105T180000
      DTEND;TZID=America/Denver:20270105T190000
      RRULE:FREQ=WEEKLY;COUNT=3
      EXDATE;TZID=America/Denver:20270112T180000
      SUMMARY:Secret
      END:VEVENT
      BEGIN:VEVENT
      UID:2
      DTSTART:20270106T180000Z
      DTEND:20270106T190000Z
      TRANSP:TRANSPARENT
      SUMMARY:Free one
      END:VEVENT`);
    expect(iso(busyFromIcs(text, opts))).toEqual([
      ["2027-01-06T01:00:00.000Z", "2027-01-06T02:00:00.000Z"],
      ["2027-01-20T01:00:00.000Z", "2027-01-20T02:00:00.000Z"],
    ]);
  });
  it("reads all-day trips in the owner's time zone, only when asked", () => {
    const text = wrap(`BEGIN:VEVENT
      UID:3
      DTSTART;VALUE=DATE:20270115
      DTEND;VALUE=DATE:20270118
      TRANSP:TRANSPARENT
      SUMMARY:Vacation
      END:VEVENT`);
    expect(busyFromIcs(text, opts)).toEqual([]);
    expect(iso(busyFromIcs(text, { ...opts, countAllDay: true }))).toEqual([
      ["2027-01-15T07:00:00.000Z", "2027-01-18T07:00:00.000Z"],
    ]);
  });
});
