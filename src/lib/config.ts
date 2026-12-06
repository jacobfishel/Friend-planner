import "server-only";

/**
 * Preview mode: no hosted services, an embedded database, sample friends.
 * It can never switch on in a production build.
 */
export const isPreview = process.env.NODE_ENV !== "production" && !process.env.DATABASE_URL;

export const googleReady = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

/** Needs an email service in Supabase, so addresses can be confirmed. */
export const emailSignIn = process.env.EMAIL_SIGN_IN === "on";

export function siteUrl() {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/$/, "");
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL)
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return "http://localhost:3000";
}
