import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const [ANA, BEN, CAL, SITE] = [1, 2, 3, 4].map(id);
let db: PGlite;
let group: string;
let code: string;

const as = (user: string, sql: string, params: unknown[] = []) =>
  db.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: user })]);
    await tx.exec("set local role authenticated");
    const r = await tx.query<Record<string, unknown>>(sql, params);
    return { rows: r.rows, changed: r.affectedRows ?? 0 };
  });

beforeAll(async () => {
  db = new PGlite();
  await db.exec(readFileSync("supabase/preview/bootstrap.sql", "utf8"));
  for (const f of readdirSync("supabase/migrations").sort())
    await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
  for (const u of [ANA, BEN, CAL, SITE])
    await db.query("insert into auth.users (id, email) values ($1, $2)", [u, `${u}@example.test`]);
  await db.query("update app.profiles set is_global_admin = true where id = $1", [SITE]);
  group = (await as(ANA, "select app.create_group('Crew') as id")).rows[0].id as string;
  code = (await as(ANA, "select invite_code from app.groups")).rows[0].invite_code as string;
  await as(BEN, "select app.join_group($1)", [code]);
  await db.query(
    `with c as (insert into app.calendar_connections (user_id, provider, label, secret)
       values ($1, 'ics', 'Home', 'shh') returning id)
     insert into app.busy_blocks select id, $1, now(), now() + interval '1 hour' from c`, [ANA]);
});

describe("who can see what", () => {
  it("shares busy times with groupmates only, not strangers or the site admin", async () => {
    const q = "select * from app.busy_blocks";
    expect((await as(BEN, q)).rows).toHaveLength(1);
    expect((await as(CAL, q)).rows).toHaveLength(0);
    expect((await as(SITE, q)).rows).toHaveLength(0);
  });
  it("never exposes calendar secrets, even to their owner", async () => {
    await expect(as(ANA, "select secret from app.calendar_connections")).rejects.toThrow(/permission/);
    expect((await as(BEN, "select id from app.calendar_connections")).rows).toHaveLength(0);
  });
  it("hides groups from strangers but shows them to the site admin", async () => {
    expect((await as(CAL, "select id from app.groups")).rows).toHaveLength(0);
    expect((await as(SITE, "select id from app.groups")).rows).toHaveLength(1);
  });
});

describe("who can change what", () => {
  it("stops people promoting themselves", async () => {
    await expect(as(BEN, "update app.profiles set is_global_admin = true")).rejects.toThrow(/permission/);
    await expect(as(BEN, "select app.set_global_admin($1, true)", [BEN])).rejects.toThrow(/site admin/);
    expect((await as(BEN, "update app.memberships set role = 'admin'")).changed).toBe(0);
    await expect(as(CAL, "insert into app.memberships (group_id, user_id) values ($1, $2)", [group, CAL])).rejects.toThrow(/permission/);
  });
  it("lets group and site admins set a member's hours", async () => {
    const q = `update app.memberships set schedule_override = '{"days":[]}' where user_id = $1`;
    expect((await as(BEN, q, [ANA])).changed).toBe(0);
    expect((await as(ANA, q, [BEN])).changed).toBe(1);
    expect((await as(SITE, q, [BEN])).changed).toBe(1);
  });
  it("keeps strangers out of plans and answers in your own name only", async () => {
    const add = `insert into app.plans (group_id, kind, title, start_date, end_date, created_by)
      values ($1, 'trip', 'T', '2027-01-08', '2027-01-10', $2) returning id`;
    await expect(as(CAL, add, [group, CAL])).rejects.toThrow(/row-level/);
    const plan = (await as(BEN, add, [group, BEN])).rows[0].id;
    const rsvp = "insert into app.rsvps values ($1, $2, 'in')";
    await as(BEN, rsvp, [plan, BEN]);
    await expect(as(BEN, rsvp, [plan, ANA])).rejects.toThrow(/row-level/);
    await expect(as(CAL, rsvp, [plan, CAL])).rejects.toThrow(/row-level/);
    expect((await as(CAL, "select * from app.plans")).rows).toHaveLength(0);
  });
  it("always leaves a group with an admin", async () => {
    await expect(as(ANA, "update app.memberships set role = 'member' where user_id = $1", [ANA])).rejects.toThrow(/someone else/);
    await as(ANA, "delete from app.memberships where user_id = $1", [ANA]);
    expect((await as(BEN, "select role from app.memberships")).rows).toEqual([{ role: "admin" }]);
    await as(BEN, "delete from app.memberships where user_id = $1", [BEN]);
    expect((await as(SITE, "select id from app.groups")).rows).toHaveLength(0);
  });
});

describe("Krillion catches", () => {
  it("shares catches with groupmates only, and only through record_catch", async () => {
    await as(ANA, "select app.create_group('Boat')");
    const boat = (await as(ANA, "select invite_code from app.groups")).rows[0].invite_code;
    await as(BEN, "select app.join_group($1)", [boat]);
    expect((await as(BEN, "select app.record_catch('sardine', 24, 5, 0, 0.12) as total")).rows[0].total).toBe(5);
    expect((await as(ANA, "select fish from app.catches")).rows).toHaveLength(1);
    expect((await as(CAL, "select fish from app.catches")).rows).toHaveLength(0);
    await expect(as(BEN, "insert into app.catches (user_id, fish, odds, coins, depth) values ($1, 'krillion', 0.1, 5000, 4)", [BEN]))
      .rejects.toThrow(/permission/);
  });
  it("turns away catches that come too fast", async () => {
    await expect(as(BEN, "select app.record_catch('sardine', 24, 5, 0, 0.12)")).rejects.toThrow(/Slow down/);
  });
});
