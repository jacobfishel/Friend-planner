import "server-only";
import type { PGlite } from "@electric-sql/pglite";
import type { Pool } from "pg";
import { isPreview } from "./config";

// Rows come straight from SQL; each call names the shape it expects.
export type Query = <T = Record<string, unknown>>(sql: string, params?: unknown[]) => Promise<T[]>;

const store = globalThis as unknown as { pool?: Pool; preview?: Promise<PGlite> };

async function getPool() {
  if (!store.pool) {
    if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set.");
    const { Pool } = await import("pg");
    store.pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 3,
      idleTimeoutMillis: 10_000,
      ssl: process.env.DATABASE_CA ? { ca: process.env.DATABASE_CA } : undefined,
    });
  }
  return store.pool;
}

function getPreview() {
  store.preview ??= import("./preview").then((m) => m.openPreviewDatabase());
  return store.preview;
}

async function transaction<T>(fn: (q: Query) => Promise<T>): Promise<T> {
  if (isPreview) {
    const db = await getPreview();
    return (await db.transaction((tx) =>
      fn(async <R,>(sql: string, params: unknown[] = []) => (await tx.query<R>(sql, params)).rows),
    )) as T;
  }
  const client = await (await getPool()).connect();
  let broken: Error | undefined;
  try {
    await client.query("begin");
    const result = await fn(
      async <R,>(sql: string, params: unknown[] = []) => (await client.query(sql, params)).rows as R[],
    );
    await client.query("commit");
    return result;
  } catch (error) {
    await client.query("rollback").catch((e: Error) => (broken = e));
    throw error;
  } finally {
    client.release(broken);
  }
}

/** Runs queries as the signed-in person, with every row-level rule enforced. */
export function asUser<T>(userId: string, fn: (q: Query) => Promise<T>): Promise<T> {
  return transaction(async (q) => {
    await q("select set_config('request.jwt.claims', $1, true)", [
      JSON.stringify({ sub: userId, role: "authenticated" }),
    ]);
    await q("set local role authenticated");
    return fn(q);
  });
}

/** Bypasses row-level rules. Only for calendar syncing and other server chores. */
export const asSystem = transaction;
