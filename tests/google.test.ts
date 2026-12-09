import { describe, expect, it } from "vitest";
import { busyFromGoogle, type GoogleEvent } from "../src/lib/google";

const opts = { from: new Date("2027-01-01T00:00Z"), to: new Date("2027-02-01T00:00Z"), zone: "America/Denver" };
const iso = (list: { start: number; end: number }[]) =>
  list.map((b) => [new Date(b.start).toISOString(), new Date(b.end).toISOString()]);
const timed = (start: string, end: string, extra: Partial<GoogleEvent> = {}): GoogleEvent => ({
  status: "confirmed", eventType: "default", start: { dateTime: start }, end: { dateTime: end }, ...extra,
});
const allDay = (start: string, end: string, extra: Partial<GoogleEvent> = {}): GoogleEvent => ({
  status: "confirmed", eventType: "default", transparency: "transparent", start: { date: start }, end: { date: end }, ...extra,
});

describe("busy times from Google events", () => {
  it("counts all-day plans as busy for the whole day, in the person's time zone", () => {
    expect(iso(busyFromGoogle([allDay("2027-01-09", "2027-01-11")], opts))).toEqual([
      ["2027-01-09T07:00:00.000Z", "2027-01-11T07:00:00.000Z"],
    ]);
  });

  it("counts timed events unless they're set to show as free", () => {
    const events = [
      timed("2027-01-05T18:00:00-07:00", "2027-01-05T20:00:00-07:00"),
      timed("2027-01-06T12:00:00-07:00", "2027-01-06T13:00:00-07:00", { transparency: "transparent" }),
    ];
    expect(iso(busyFromGoogle(events, opts))).toEqual([["2027-01-06T01:00:00.000Z", "2027-01-06T03:00:00.000Z"]]);
  });

  it("skips birthdays, working locations, declined invites and cancelled events", () => {
    const events = [
      allDay("2027-01-12", "2027-01-13", { eventType: "birthday" }),
      allDay("2027-01-13", "2027-01-14", { eventType: "workingLocation" }),
      timed("2027-01-14T09:00:00Z", "2027-01-14T10:00:00Z", { attendees: [{ self: true, responseStatus: "declined" }] }),
      timed("2027-01-15T09:00:00Z", "2027-01-15T10:00:00Z", { status: "cancelled" }),
    ];
    expect(busyFromGoogle(events, opts)).toEqual([]);
  });

  it("keeps work: out of office, and meetings someone else invited you to", () => {
    const events = [
      allDay("2027-01-18", "2027-01-19", { eventType: "outOfOffice", transparency: undefined }),
      timed("2027-01-20T16:00:00Z", "2027-01-20T17:00:00Z", { attendees: [{ self: true, responseStatus: "accepted" }] }),
    ];
    expect(busyFromGoogle(events, opts)).toHaveLength(2);
  });

  it("merges overlaps and drops anything outside the range", () => {
    const events = [
      timed("2027-01-07T10:00:00Z", "2027-01-07T12:00:00Z"),
      timed("2027-01-07T11:00:00Z", "2027-01-07T13:00:00Z"),
      timed("2026-12-01T10:00:00Z", "2026-12-01T11:00:00Z"),
    ];
    expect(iso(busyFromGoogle(events, opts))).toEqual([["2027-01-07T10:00:00.000Z", "2027-01-07T13:00:00.000Z"]]);
  });
});
