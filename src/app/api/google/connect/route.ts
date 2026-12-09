import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { requireMe } from "@/lib/auth";
import { googleReady, siteUrl } from "@/lib/config";
import { GOOGLE_SCOPE } from "@/lib/google";

export async function GET() {
  await requireMe();
  if (!googleReady) return NextResponse.redirect(`${siteUrl()}/me?google=unavailable`);
  const state = randomBytes(24).toString("hex");
  (await cookies()).set("google_state", state, {
    httpOnly: true, secure: siteUrl().startsWith("https"), sameSite: "lax", maxAge: 600, path: "/api/google",
  });
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!,
    redirect_uri: `${siteUrl()}/api/google/callback`,
    response_type: "code",
    // Read-only. Only event times and status are ever requested; see lib/google.ts.
    scope: GOOGLE_SCOPE,
    access_type: "offline",
    prompt: "consent",
    state,
  }).toString();
  return NextResponse.redirect(url);
}
