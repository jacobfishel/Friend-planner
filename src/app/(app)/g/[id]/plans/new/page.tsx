import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PlanForm } from "@/components/plan-form";
import { getGroup } from "@/lib/data";
import { routeBySlug, routes } from "@/lib/routes";

export const metadata: Metadata = { title: "New plan" };

export default async function NewPlan({ params, searchParams }: PageProps<"/g/[id]/plans/new">) {
  const { id } = await params;
  const query = await searchParams;
  const get = (key: string) => {
    const value = query[key];
    return typeof value === "string" ? value : "";
  };
  if (!(await getGroup(id)).isMember) redirect(`/g/${id}/people`);
  const route = routeBySlug(get("trail"));
  const name = get("trailName");
  return (
    <>
      <h1 className="mt-4 mb-8">New plan</h1>
      <PlanForm
        groupId={id}
        trails={routes.map(({ slug, name, region }) => ({ slug, name, region })).sort((a, b) => a.name.localeCompare(b.name))}
        initial={{
          kind: get("kind") === "hangout" ? "hangout" : "trip",
          title: route?.name ?? name,
          start: get("start"),
          end: get("end"),
          time: get("time") || "18:00",
          trail: route?.slug ?? "",
          found: name ? { name, lat: get("lat"), lng: get("lng"), source: get("source") } : undefined,
        }}
      />
    </>
  );
}
