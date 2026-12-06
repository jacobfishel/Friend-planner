import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { TrailMap } from "@/components/trail-map";
import { currentGroup } from "@/lib/current-group";
import { trailLine } from "@/lib/trails";

export const metadata: Metadata = { title: "Trail map" };

export default async function MapPage({ searchParams }: PageProps<"/trails/map">) {
  const query = await searchParams;
  const get = (key: string) => {
    const value = query[key];
    return typeof value === "string" ? value.slice(0, 120) : "";
  };
  const name = get("name"), label = get("label") || name;
  const lat = Number(get("lat")), lng = Number(get("lng"));
  if (!name || !lat || !lng || Math.abs(lat) > 90 || Math.abs(lng) > 180) notFound();
  const [line, group] = await Promise.all([trailLine(name, lat, lng), currentGroup()]);
  const plan = new URLSearchParams({ kind: "trip", trailName: label, source: name, lat: String(lat), lng: String(lng) });
  return (
    <>
      <div className="mt-4 mb-8 flex flex-wrap items-end justify-between gap-4">
        <h1>{label}</h1>
        {group && <Link href={`/g/${group.id}/plans/new?${plan}`} className="btn">Plan a trip here</Link>}
      </div>
      {!line && <p className="mb-4">The trail line isn&apos;t loading, so this shows the search area.</p>}
      <TrailMap lat={lat} lng={lng} line={line} label={`Map of ${label}`} />
      <p className="mt-4 max-w-2xl text-soft">Check with the local ranger station for closures, camping rules and permits before you go.</p>
    </>
  );
}
