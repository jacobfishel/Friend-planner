import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteGroup, setGlobalAdmin } from "@/app/actions";
import { ConfirmSubmit, Form } from "@/components/client";
import { requireMe } from "@/lib/auth";
import { asUser } from "@/lib/db";
import { count } from "@/lib/format";

export const metadata: Metadata = { title: "Site admin" };

export default async function Admin() {
  const me = await requireMe();
  if (!me.is_global_admin) notFound();
  const { groups, people } = await asUser(me.id, async (q) => ({
    groups: await q<{ id: string; name: string; people: number; plans: number }>(
      `select id, name, (select count(*)::int from app.memberships m where m.group_id = g.id) as people,
              (select count(*)::int from app.plans p where p.group_id = g.id) as plans
       from app.groups g order by name`,
    ),
    people: await q<{ id: string; name: string; admin: boolean; groups: string | null }>(
      `select p.id, p.display_name as name, p.is_global_admin as admin,
              (select string_agg(g.name, ', ' order by g.name) from app.memberships m
               join app.groups g on g.id = m.group_id where m.user_id = p.id) as groups
       from app.profiles p order by p.display_name`,
    ),
  }));
  return (
    <>
      <h1 className="mt-4">All groups and people</h1>
      <p className="mt-4 max-w-xl text-soft">You can manage every group. You only see calendars in groups you belong to.</p>
      <div className="mt-10 grid items-start gap-14 lg:grid-cols-2">
        <section>
          <h2 className="mb-3">Groups</h2>
          <ul className="border-b border-line">
            {groups.map((g) => (
              <li key={g.id} className="rule flex flex-wrap items-center justify-between gap-x-4 py-3">
                <div>
                  <h3><Link href={`/g/${g.id}/people`} className="hover:text-link">{g.name}</Link></h3>
                  <p className="text-soft">{count(g.people, "person", "people")}, {count(g.plans, "plan")}</p>
                </div>
                <Form action={deleteGroup}>
                  <input type="hidden" name="group" value={g.id} />
                  <ConfirmSubmit confirm="Yes, delete group and plans">Delete</ConfirmSubmit>
                </Form>
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h2 className="mb-3">People</h2>
          <ul className="border-b border-line">
            {people.map((p) => (
              <li key={p.id} className="rule flex flex-wrap items-center justify-between gap-x-4 py-3">
                <div>
                  <h3>{p.name}{p.admin && <span className="font-sans text-base font-normal text-link"> Site admin</span>}</h3>
                  <p className="text-soft">{p.groups ?? "No groups"}</p>
                </div>
                <Form action={setGlobalAdmin}>
                  <input type="hidden" name="user" value={p.id} />
                  <input type="hidden" name="enabled" value={p.admin ? "no" : "yes"} />
                  <ConfirmSubmit confirm={p.admin ? "Yes, remove" : `Yes, promote ${p.name}`}>
                    {p.admin ? "Remove as site admin" : "Make site admin"}
                  </ConfirmSubmit>
                </Form>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
