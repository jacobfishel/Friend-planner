import { syncEveryone } from "@/lib/sync";

export const maxDuration = 60;

/** Runs daily (see vercel.json). Also keeps the free database from pausing. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`)
    return new Response("Not allowed", { status: 401 });
  await syncEveryone();
  return Response.json({ ok: true });
}
