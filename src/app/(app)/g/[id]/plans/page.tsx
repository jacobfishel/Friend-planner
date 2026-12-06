import type { Metadata } from "next";
import Link from "next/link";
import { CoverArt } from "@/components/cover";
import { requireMe } from "@/lib/auth";
import { getGroup, getPlans, type Plan } from "@/lib/data";
import { clock, count, range, today } from "@/lib/format";
import { routeBySlug } from "@/lib/routes";

export const metadata: Metadata = { title: "Plans" };

const HEIGHTS = ["h-72 md:h-96", "h-64 md:h-88", "h-72 md:h-[25rem]", "h-68 md:h-92"];

function Shelf({ plans, groupId }: { plans: Plan[]; groupId: string }) {
  return (
    <ul className="books flex flex-wrap items-end gap-x-3 gap-y-14 px-3 md:gap-x-5 md:px-6">
      {plans.map((p, i) => (
        <li key={p.id} className="book w-[calc(50%-0.4rem)] max-w-64 md:w-60">
          <Link
            href={`/g/${groupId}/plans/${p.id}`}
            className={`flex flex-col bg-paper text-print transition-transform duration-150 ease-in-out hover:-translate-y-2 ${HEIGHTS[i % 4]}`}
          >
            <CoverArt
              motif={p.kind === "hangout" ? "evening" : (routeBySlug(p.trail?.slug)?.motif ?? "peaks")}
              seed={p.trail?.slug ?? p.id}
              className="min-h-0 w-full flex-1"
            />
            <span className="block p-3 md:p-4">
              <span className="block font-display text-xl leading-none font-semibold md:text-2xl">{p.title}</span>
              <span className="mt-2 block leading-tight">{range(p.start, p.end)}{p.time && <span className="whitespace-nowrap">, {clock(p.time)}</span>}</span>
              <span className="block leading-tight text-[#5f4b36]">{count(p.going, "person", "people")} going</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default async function Plans({ params }: PageProps<"/g/[id]/plans">) {
  const { id } = await params;
  const [me, group, plans] = await Promise.all([requireMe(), getGroup(id), getPlans(id)]);
  const now = today(me.timezone);
  const ahead = plans.filter((p) => p.end >= now);
  const past = plans.filter((p) => p.end < now).reverse();
  return (
    <>
      <div className="mt-4 mb-10 flex flex-wrap items-end justify-between gap-4">
        <h1>Plans for {group.name}</h1>
        {group.isMember && <Link href={`/g/${id}/plans/new`} className="btn">New plan</Link>}
      </div>
      {ahead.length ? (
        <Shelf plans={ahead} groupId={id} />
      ) : (
        <div className="shelf px-3 pt-16 pb-6">
          <p className="text-xl">Nothing on the shelf yet. <Link href={`/g/${id}`} className="textlink">Find a date that works</Link></p>
        </div>
      )}
      {past.length > 0 && (
        <section className="mt-16">
          <h2 className="mb-8">Past</h2>
          <Shelf plans={past} groupId={id} />
        </section>
      )}
    </>
  );
}
