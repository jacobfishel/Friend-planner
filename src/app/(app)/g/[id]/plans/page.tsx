import type { Metadata } from "next";
import Link from "next/link";
import { CoverArt } from "@/components/cover";
import { requireMe } from "@/lib/auth";
import { getGroup, getPlans, type Plan } from "@/lib/data";
import { clock, count, range, today } from "@/lib/format";
import { routeBySlug } from "@/lib/routes";

export const metadata: Metadata = { title: "Plans" };

/** One card per plan: a picture, the name, and when it is. */
function Cards({ plans, groupId }: { plans: Plan[]; groupId: string }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {plans.map((p) => (
        <li key={p.id}>
          <Link
            href={`/g/${groupId}/plans/${p.id}`}
            className="card group block overflow-hidden transition-transform duration-500 ease-[cubic-bezier(.22,1,.36,1)] hover:-translate-y-1"
          >
            <span className="block aspect-[16/10] overflow-hidden">
              <CoverArt
                motif={p.kind === "hangout" ? "evening" : (routeBySlug(p.trail?.slug)?.motif ?? "peaks")}
                seed={p.trail?.slug ?? p.id}
                width={800}
                className="size-full transition-transform duration-[900ms] ease-[cubic-bezier(.22,1,.36,1)] group-hover:scale-[1.03]"
              />
            </span>
            <span className="block p-4">
              <span className="block font-display text-xl leading-snug">{p.title}</span>
              <span className="mt-1 flex items-center gap-1.5 font-medium text-forest">
                <svg viewBox="0 0 24 24" className="size-4 shrink-0 fill-none stroke-current stroke-2" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
                {range(p.start, p.end)}{p.time && `, ${clock(p.time)}`}
              </span>
              <span className="mt-0.5 block text-sm text-soft">{count(p.going, "person", "people")} going</span>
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
    <div className="rise">
      <div className="mt-2 mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1>Plans <span lang="ja" className="ml-1 text-lg font-medium text-soft">予定</span></h1>
          <p className="text-soft">{group.name}</p>
        </div>
        {group.isMember && <Link href={`/g/${id}/plans/new`} className="btn">New plan</Link>}
      </div>
      {ahead.length ? (
        <Cards plans={ahead} groupId={id} />
      ) : (
        <div className="card topo px-6 py-14 text-center">
          <p className="font-display text-xl">Nothing planned yet</p>
          <p className="mt-1 text-soft">
            <Link href={`/g/${id}`} className="textlink">Find a day everyone is free</Link>
          </p>
        </div>
      )}
      {past.length > 0 && (
        <section className="mt-12">
          <h2 className="eyebrow mb-3">Past</h2>
          <Cards plans={past} groupId={id} />
        </section>
      )}
    </div>
  );
}
