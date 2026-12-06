import { describe, expect, it } from "vitest";
import {
  dayStatuses, effectiveSchedule, pickDistinct, tripWindows, weekGrid,
  type Person, type Schedule,
} from "../src/lib/availability";

const zone = "America/Chicago";
const weekdays: Schedule = { days: [1, 2, 3, 4, 5], start: "09:00", end: "17:00" };
const person = (over: Partial<Person> = {}): Person => ({
  id: "a", timezone: zone, schedule: weekdays, busy: [], marks: [], ...over,
});
const at = (iso: string) => Date.parse(iso);
const cell = (p: Person, date: string, hour: number) =>
  weekGrid([p], date, zone)[0].hours.find((h) => h.hour === hour)!.statuses[0];

describe("work hours", () => {
  it("blocks weekday hours and leaves evenings and weekends open", () => {
    expect(cell(person(), "2027-01-08", 9)).toBe("work"); // Friday
    expect(cell(person(), "2027-01-08", 17)).toBe("free");
    expect(cell(person(), "2027-01-09", 12)).toBe("free");
  });
  it("override beats own hours, which beat the group default", () => {
    const none: Schedule = { days: [], start: "09:00", end: "17:00" };
    const weekend: Schedule = { days: [6, 7], start: "10:00", end: "18:00" };
    expect(effectiveSchedule(null, weekend, weekdays)).toBe(weekend);
    expect(effectiveSchedule(none, weekend, weekdays)).toBe(none);
    expect(effectiveSchedule(null, null, weekdays)).toBe(weekdays);
  });
  it("carries a night shift into the next morning", () => {
    const nights = person({ schedule: { days: [5], start: "19:00", end: "09:30" } });
    expect(cell(nights, "2027-01-08", 18)).toBe("free");
    expect(cell(nights, "2027-01-08", 20)).toBe("work");
    expect(cell(nights, "2027-01-09", 9)).toBe("work");
    expect(cell(nights, "2027-01-09", 10)).toBe("free");
  });
  it("shifts for a friend in another time zone", () => {
    const la = person({ timezone: "America/Los_Angeles" });
    expect(cell(la, "2027-01-08", 10)).toBe("free"); // 8am Pacific
    expect(cell(la, "2027-01-08", 18)).toBe("work"); // 4pm Pacific
  });
  it("keeps 9 to 5 across the daylight saving change", () => {
    for (const date of ["2027-03-12", "2027-03-15"]) {
      expect(cell(person(), date, 8)).toBe("free");
      expect(cell(person(), date, 9)).toBe("work");
      expect(cell(person(), date, 17)).toBe("free");
    }
  });
});

describe("calendar and marked dates", () => {
  it("shows a calendar event over work", () => {
    const p = person({ busy: [{ start: at("2027-01-08T16:00Z"), end: at("2027-01-08T17:00Z") }] });
    expect(cell(p, "2027-01-08", 10)).toBe("busy");
    expect(cell(p, "2027-01-08", 11)).toBe("work");
  });
  it("away covers the last day, and a day off clears work", () => {
    const p = person({
      marks: [
        { start: "2027-01-04", end: "2027-01-05", kind: "away" },
        { start: "2027-01-08", end: "2027-01-08", kind: "off_work" },
      ],
    });
    const s = dayStatuses([p], "2027-01-04", "2027-01-08", zone).map((d) => d.statuses[0]);
    expect(s).toEqual(["busy", "busy", "work", "work", "free"]);
  });
});

describe("trip windows", () => {
  const opts = { from: "2027-01-04", to: "2027-01-24", nights: 2, zone };
  it("finds Friday to Sunday when leaving after work", () => {
    const [best] = tripWindows([person()], { ...opts, leaveAfterWork: true });
    expect(best).toMatchObject({ start: "2027-01-08", end: "2027-01-10", out: [], totalDaysOff: 0 });
  });
  it("counts the day off when leaving in the morning", () => {
    const [best] = tripWindows([person()], { ...opts, leaveAfterWork: false });
    expect(best.totalDaysOff).toBe(1);
    expect(best.daysOff).toEqual([{ id: "a", days: 1 }]);
  });
  it("ranks a weekend with a conflict below a clear one", () => {
    const busy = person({ id: "b", marks: [{ start: "2027-01-09", end: "2027-01-09", kind: "away" }] });
    const picks = pickDistinct(tripWindows([person(), busy], { ...opts, leaveAfterWork: true }), 3);
    expect(picks[0].start).toBe("2027-01-15");
    expect(picks.every((w, i) => picks.every((o, j) => i === j || w.start > o.end || w.end < o.start))).toBe(true);
  });
});
