import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { addPackingItem, answer, claimItem, deletePlan, removeItem, updateNotes } from "@/app/actions";
import { ConfirmSubmit, Form, Submit } from "@/components/client";
import { CoverArt } from "@/components/cover";
import { requireMe } from "@/lib/auth";
import { getGroup, isUuid, PLAN_FIELDS, type Plan } from "@/lib/data";
import { asUser } from "@/lib/db";
import { clock, count, nightsBetween, range, weekday } from "@/lib/format";
import { Mate, Mates } from "@/components/mate";
import { routeBySlug } from "@/lib/routes";

type Answer = { user_id: string; status: "in" | "maybe" | "out" };
type Item = { id: string; label: string; claimed_by: string | null };

const load = cache(async (group: string, plan: string) => {
  const me = await requireMe();
  if (!isUuid(group) || !isUuid(plan)) notFound();
  return asUser(me.id, async (q) => {
    const [p] = await q<Plan>(`select ${PLAN_FIELDS} from app.plans where id = $1 and group_id = $2`, [plan, group]);
    if (!p) notFound();
    return {
      plan: p,
      answers: await q<Answer>("select user_id, status from app.rsvps where plan_id = $1", [plan]),
      items: await q<Item>("select id, label, claimed_by from app.packing_items where plan_id = $1 order by created_at, label", [plan]),
    };
  });
});

export async function generateMetadata({ params }: PageProps<"/g/[id]/plans/[plan]">) {
  const { id, plan } = await params;
  return { title: (await load(id, plan)).plan.title };
}

export default async function PlanPage({ params }: PageProps<"/g/[id]/plans/[plan]">) {
  const { id, plan: planId } = await params;
  const me = await requireMe();
  const group = await getGroup(id);
  const { plan, answers, items } = await load(id, planId);
  const route = routeBySlug(plan.trail?.slug);
  const mine = answers.find((a) => a.user_id === me.id)?.status;
  const canEdit = group.isAdmin || (group.isMember && plan.created_by === me.id);
  const who = (status?: string) =>
    group.members.filter((m) => answers.find((a) => a.user_id === m.id)?.status === status).map((m) => ({ id: m.id, name: m.name, color: m.color }));
  const lists: [string, ReturnType<typeof who>][] = [
    ["Going", who("in")], ["Maybe", who("maybe")], ["Can't go", who("out")], ["No answer yet", who()],
  ];
  const nights = nightsBetween(plan.start, plan.end);
  const { trail } = plan;
  const trailHref = route
    ? `/trails/${route.slug}`
    : trail?.source && trail.lat && trail.lng
      ? `/trails/map?${new URLSearchParams({ name: trail.source, label: trail.name, lat: String(trail.lat), lng: String(trail.lng) })}`
      : null;

  return (
    <article>
      <div className="card grid overflow-hidden md:grid-cols-[1fr_1.4fr]">
        <CoverArt motif={plan.kind === "hangout" ? "evening" : (route?.motif ?? "peaks")} seed={trail?.slug ?? plan.id} className="h-56 w-full md:h-80" />
        <div className="p-6 md:p-10">
          <h1>{plan.title}</h1>
          <p className="mt-4 text-xl">
            {weekday(plan.start)}, {range(plan.start, plan.end)}
            {plan.time && ` at ${clock(plan.time)}`}
            {nights > 0 && ` (${count(nights, "night")})`}
          </p>
          {plan.place && <p className="text-lg">{plan.place}</p>}
          {trail && (
            <p className="mt-3 text-lg">
              {trailHref ? <Link href={trailHref} className="text-link underline underline-offset-4">{trail.name}</Link> : trail.name}
              {route && `, about ${route.miles} miles`}
            </p>
          )}
        </div>
      </div>

      <div className="mt-10 grid gap-12 md:grid-cols-2">
        <section>
          <h2>Who&apos;s in</h2>
          {group.isMember && (
            <Form action={answer} className="mt-4 flex flex-wrap">
              <input type="hidden" name="plan" value={plan.id} />
              {[["in", "I'm in"], ["maybe", "Maybe"], ["out", "Can't go"]].map(([value, label]) => (
                <Submit key={value} name="status" value={value} className="choice" aria-current={mine === value ? "true" : undefined}>{label}</Submit>
              ))}
            </Form>
          )}
          <dl className="mt-6 space-y-3">
            {lists.filter(([, people]) => people.length).map(([label, people]) => (
              <div key={label}><dt className="text-soft">{label}</dt><dd className="mt-1"><Mates people={people} size={44} /></dd></div>
            ))}
          </dl>
        </section>

        {group.isMember && plan.kind === "trip" && (
          <section>
            <h2>Shared gear</h2>
            <ul className="mt-3">
              {items.map((item) => {
                const owner = group.members.find((m) => m.id === item.claimed_by);
                return (
                  <li key={item.id} className="flex min-h-13 items-center gap-3 border-b border-line">
                    <span className="flex-1">{item.label}</span>
                    {owner && owner.id !== me.id ? (
                      <span className="flex items-center gap-1.5 text-soft"><Mate id={owner.id} name={owner.name} color={owner.color} size={30} />has it</span>
                    ) : (
                      <Form action={claimItem}>
                        <input type="hidden" name="id" value={item.id} />
                        <Submit className={`min-h-11 px-1 ${owner ? "font-semibold" : "textlink"}`}>{owner ? "You have it" : "I'll bring it"}</Submit>
                      </Form>
                    )}
                    <Form action={removeItem}>
                      <input type="hidden" name="id" value={item.id} />
                      <Submit className="min-h-11 min-w-8 text-xl text-soft hover:text-ink" aria-label={`Remove ${item.label}`}>×</Submit>
                    </Form>
                  </li>
                );
              })}
            </ul>
            <Form action={addPackingItem} reset className="mt-4 flex flex-wrap">
              <input type="hidden" name="plan" value={plan.id} />
              <input name="label" required maxLength={80} aria-label="Something to bring" placeholder="Bear canister" className="field !w-auto min-w-0 flex-1" />
              <Submit>Add</Submit>
            </Form>
          </section>
        )}

        <section>
          <h2>Notes</h2>
          {canEdit ? (
            <Form action={updateNotes} className="mt-4">
              <input type="hidden" name="plan" value={plan.id} />
              <textarea name="notes" rows={5} maxLength={4000} defaultValue={plan.notes} aria-label="Notes" className="field" />
              <Submit className="btn btn-quiet mt-2">Save notes</Submit>
            </Form>
          ) : (
            <p className="mt-4 whitespace-pre-wrap">{plan.notes || "No notes yet."}</p>
          )}
        </section>
      </div>

      {canEdit && (
        <Form action={deletePlan} className="rule mt-12 pt-4">
          <input type="hidden" name="plan" value={plan.id} />
          <input type="hidden" name="group" value={id} />
          <ConfirmSubmit confirm="Yes, delete it for everyone">Delete this plan</ConfirmSubmit>
        </Form>
      )}
    </article>
  );
}
