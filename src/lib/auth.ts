import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { Schedule } from "./availability";
import { isPreview } from "./config";
import { asUser } from "./db";

export const PREVIEW_COOKIE = "trailmates_preview";

export async function supabase() {
  const jar = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => jar.getAll(),
        setAll: (list) => {
          try {
            list.forEach(({ name, value, options }) => jar.set(name, value, options));
          } catch {
            // Pages can't set cookies; proxy.ts keeps the session fresh.
          }
        },
      },
    },
  );
}

const userId = cache(async (): Promise<string | null> => {
  if (isPreview) return (await cookies()).get(PREVIEW_COOKIE)?.value ?? null;
  const { data } = await (await supabase()).auth.getClaims();
  return data?.claims.sub ?? null;
});

export type Me = {
  id: string;
  display_name: string;
  color: string;
  timezone: string;
  schedule: Schedule | null;
  is_global_admin: boolean;
};

export const getMe = cache(async (): Promise<Me | null> => {
  const id = await userId();
  if (!id || !/^[0-9a-f-]{36}$/.test(id)) return null;
  const rows = await asUser(id, (q) =>
    q<Me>(
      `select id, display_name, color, timezone, schedule, is_global_admin
       from app.profiles where id = $1`,
      [id],
    ),
  );
  return rows[0] ?? null;
});

export async function requireMe(): Promise<Me> {
  return (await getMe()) ?? redirect("/");
}

/** Only follow redirects that stay on this site. */
export const safePath = (path: unknown) =>
  typeof path === "string" && /^\/(?![/\\])/.test(path) ? path : "/";
