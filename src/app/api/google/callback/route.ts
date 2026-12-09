import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { requireMe } from "@/lib/auth";
import { siteUrl } from "@/lib/config";
import { asSystem } from "@/lib/db";
import { GOOGLE_SCOPE } from "@/lib/google";
import { encrypt } from "@/lib/secrets";
import { syncOne } from "@/lib/sync";

export async function GET(request: NextRequest) {
  const me = await requireMe();
  const done = (result: string) => NextResponse.redirect(`${siteUrl()}/me?google=${result}`);
  const jar = await cookies();
  const expected = jar.get("google_state")?.value;
  jar.delete({ name: "google_state", path: "/api/google" });

  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  if (!code || !expected || searchParams.get("state") !== expected) return done("cancelled");

  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: `${siteUrl()}/api/google/callback`,
      grant_type: "authorization_code",
    }),
  });
  const token = response.ok ? await response.json() : null;
  if (!token?.refresh_token || !String(token.scope).split(" ").includes(GOOGLE_SCOPE)) return done("failed");

  const [row] = await asSystem((q) =>
    q<{ id: string }>(
      `insert into app.calendar_connections (user_id, provider, label, secret)
       values ($1, 'google', 'Google Calendar', $2) returning id`,
      [me.id, encrypt(token.refresh_token)],
    ),
  );
  return done((await syncOne(row.id)) ? "failed" : "connected");
}
