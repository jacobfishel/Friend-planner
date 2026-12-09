import type { Metadata } from "next";
import Link from "next/link";
import { CoverArt } from "@/components/cover";
import { routes } from "@/lib/routes";
import { SEARCH_MILES, searchTrails } from "@/lib/trails";

export const metadata: Metadata = { title: "Trails" };

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export default async function Trails({ searchParams }: PageProps<"/trails">) {
  const { near, month } = await searchParams;
  const place = typeof near === "string" ? near.trim().slice(0, 100) : "";
  const inMonth = Number(month) || 0;
  const found = place ? await searchTrails(place) : null;
  const shown = routes.filter((r) => !inMonth || r.months.includes(inMonth));

  return (
    <>
      <h1 className="mt-4">Trails</h1>
      <form className="mt-8 max-w-xl">
        <label className="label" htmlFor="near">Find trails near a US town or park</label>
        <div className="flex">
          <input id="near" name="near" defaultValue={place} placeholder="Asheville, NC" className="field min-w-0" />
          <button className="btn shrink-0">Search</button>
        </div>
      </form>

      {found === "not-found" && <p className="mt-6">We couldn&apos;t find “{place}” in the US. Try a nearby town and state.</p>}
      {found === "offline" && <p className="mt-6">Trail search isn&apos;t responding right now. Try again in a minute.</p>}
      {found && typeof found === "object" && (
        <section className="mt-10">
          <h2>Within {SEARCH_MILES} miles of {found.place}</h2>
          <p className="mt-2 mb-4 max-w-2xl text-soft">
            Longest first, from the US Geological Survey. Place search by OpenStreetMap. Some trails run past the search area.
          </p>
          {found.trails.length ? (
            <ul className="gap-x-12 md:columns-2">
              {found.trails.map((t) => (
                <li key={t.name} className="break-inside-avoid border-b border-line">
                  <Link
                    prefetch={false}
                    href={`/trails/map?${new URLSearchParams({ name: t.name, label: t.label, lat: String(found.lat), lng: String(found.lng) })}`}
                    className="flex min-h-12 items-center justify-between gap-4 hover:text-link"
                  >
                    <span>{t.label}</span><span className="shrink-0 text-soft">{Math.round(t.miles)} mi</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : <p>No trails over four miles here.</p>}
        </section>
      )}

      <section className="mt-14">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <h2>Classic backpacking routes</h2>
          <form className="flex items-center">
            <label htmlFor="month" className="mr-3 shrink-0">Good in</label>
            <select id="month" name="month" defaultValue={inMonth || ""} className="field !w-auto">
              <option value="">Any month</option>
              {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
            </select>
            <button className="btn btn-quiet">Show</button>
          </form>
        </div>
        <ul className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 md:gap-x-6 lg:grid-cols-4">
          {shown.map((r) => (
            <li key={r.slug}>
              <Link href={`/trails/${r.slug}`} prefetch={false} className="group block">
                <CoverArt motif={r.motif} seed={r.slug} width={600} className="aspect-[4/5] w-full rounded-2xl" />
                <h3 className="mt-3 group-hover:text-link">{r.name}</h3>
                <p className="leading-snug text-soft">{r.region}</p>
                <p className="leading-snug">{r.miles} miles, {r.nights} {r.nights === "1" ? "night" : "nights"}</p>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
