const uid = (n: number) => `10000000-0000-4000-8000-00000000000${n}`;
const weekdays = { days: [1, 2, 3, 4, 5], start: "09:00", end: "17:00" };

/** Invented people, so every role can be tried without real accounts. */
export const previewPeople = [
  { id: uid(1), name: "Jacob", color: "ochre", note: "Site admin, and admin of Weekend Crew", schedule: weekdays },
  { id: uid(2), name: "Dario", color: "sienna", note: "Member, works Monday to Thursday", schedule: { days: [1, 2, 3, 4], start: "08:00", end: "18:00" } },
  { id: uid(3), name: "Jullian", color: "teal", note: "Member, works weekends", schedule: { days: [4, 5, 6, 7], start: "10:00", end: "18:00" } },
  { id: uid(4), name: "Romel", color: "olive", note: "Admin of Climbing Night", schedule: null },
  { id: uid(5), name: "Bllard", color: "oxblood", note: "Member, calendar not connected", schedule: null },
];
