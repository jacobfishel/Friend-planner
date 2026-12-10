import type { Metadata } from "next";
import { DateTime } from "luxon";
import { redirect } from "next/navigation";
import { PlanForm } from "@/components/plan-form";
import { dayMap } from "@/lib/availability";
import { requireMe } from "@/lib/auth";
import { getGroup, getPeople } from "@/lib/data";
import { today } from "@/lib/format";
import { routeBySlug, routes } from "@/lib/routes";

export const metadata: Metadata = { title: "New plan" };

/** How many months ahead you can pick from. */
const MONTHS = 6;

export default async function NewPlan({ params, searchParams }: PageProps<"/g/[id]/plans/new">) {
  const { id } = await params;
  const query = await searchParams;
  const get = (key: string) => {
    const value = query[key];
    return typeof value === "string" ? value : "";
  };
  const [me, group] = await Promise.all([requireMe(), getGroup(id)]);
  if (!group.isMember) redirect(`/g/${id}/people`);

  // The same free and busy colors as the When calendar, so picking days is easy.
  const now = today(me.timezone);
  const first = DateTime.fromISO(now, { zone: "utc" }).startOf("month");
  const months = Array.from({ length: MONTHS }, (_, i) => first.plus({ months: i }).toISODate()!);
  const people = await getPeople(group);
  const days = dayMap(people, now, first.plus({ months: MONTHS - 1 }).endOf("month").toISODate()!, me.timezone);

  const route = routeBySlug(get("trail"));
  const name = get("trailName");
  const valid = (d: string) => (/^20\d\d-\d\d-\d\d$/.test(d) && d >= now ? d : "");
  const start = valid(get("start"));
  const end = start && valid(get("end")) >= start ? valid(get("end")) : start;
  return (
    <>
      <h1 className="mt-4 mb-8">New plan</h1>
      <PlanForm
        groupId={id}
        calendar={{ months, today: now, days, total: people.length }}
        trails={routes.map(({ slug, name, region }) => ({ slug, name, region })).sort((a, b) => a.name.localeCompare(b.name))}
        initial={{
          kind: get("kind") === "hangout" ? "hangout" : "trip",
          title: route?.name ?? name,
          start,
          end,
          time: get("time") || "18:00",
          trail: route?.slug ?? "",
          found: name ? { name, lat: get("lat"), lng: get("lng"), source: get("source") } : undefined,
        }}
      />
    </>
  );
}
