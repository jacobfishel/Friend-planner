import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CoverArt } from "@/components/cover";
import { TrailMap } from "@/components/trail-map";
import { currentGroup } from "@/lib/current-group";
import { routeBySlug } from "@/lib/routes";
import { parkAlerts } from "@/lib/trails";

export async function generateMetadata({ params }: PageProps<"/trails/[slug]">) {
  return { title: routeBySlug((await params).slug)?.name ?? "Trail" };
}

async function Alerts({ park }: { park: string }) {
  const alerts = await parkAlerts(park);
  if (!alerts)
    return (
      <p>
        Park alerts aren&apos;t loading. Check <a className="textlink" href={`https://www.nps.gov/${park}/planyourvisit/conditions.htm`}>the park&apos;s conditions page</a> before you go.
      </p>
    );
  if (!alerts.length) return <p>No alerts from the park today.</p>;
  return (
    <ul>
      {alerts.map((a) => {
        const serious = a.category === "Park Closure" || a.category === "Danger";
        return (
          <li key={a.id} className="border-b border-line">
            <details open={serious}>
              <summary className={`min-h-11 py-2 text-lg font-medium ${serious ? "text-alarm" : ""}`}>{a.title}</summary>
              <p className="pb-4">
                {a.description} {a.url.startsWith("https://") && <a href={a.url} className="textlink">Read more</a>}
              </p>
            </details>
          </li>
        );
      })}
    </ul>
  );
}

export default async function Trail({ params }: PageProps<"/trails/[slug]">) {
  const route = routeBySlug((await params).slug);
  if (!route) notFound();
  const group = await currentGroup();
  const facts = [
    ["Distance", `About ${route.miles} miles`], ["Nights", route.nights], ["Best season", route.season],
    ["Effort", route.effort], ["Permit", route.permit],
  ];
  return (
    <article>
      <div className="grid bg-paper text-print md:grid-cols-[1fr_1.4fr]">
        <CoverArt motif={route.motif} seed={route.slug} className="h-56 w-full md:h-full md:max-h-[28rem]" />
        <div className="p-6 md:p-10">
          <h1>{route.name}</h1>
          <p className="mt-2 text-xl">{route.region}</p>
          <p className="mt-5 max-w-lg text-lg">{route.about}</p>
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
            {group && <Link href={`/g/${group.id}/plans/new?kind=trip&trail=${route.slug}`} className="btn !bg-oxblood !text-paper">Plan a trip here</Link>}
            <a href={route.link} className="inline-flex min-h-11 items-center text-oxblood underline underline-offset-4">Official info and permits</a>
          </div>
        </div>
      </div>
      <div className="mt-10 grid items-start gap-12 lg:grid-cols-[20rem_1fr]">
        <dl>
          {facts.map(([label, value]) => (
            <div key={label} className="rule py-3"><dt className="text-soft">{label}</dt><dd className="text-lg">{value}</dd></div>
          ))}
        </dl>
        <div className="min-w-0 space-y-10">
          {route.park && (
            <section>
              <h2 className="mb-3">Park alerts</h2>
              <Suspense fallback={<p className="text-soft">Checking with the Park Service…</p>}><Alerts park={route.park} /></Suspense>
            </section>
          )}
          <section>
            <h2 className="mb-4">Map</h2>
            <TrailMap lat={route.lat} lng={route.lng} label={`Map of ${route.name}`} />
          </section>
        </div>
      </div>
    </article>
  );
}
