import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { joinGroup } from "@/app/actions";
import { Form, Submit, ZoneInput } from "@/components/client";
import { getMe } from "@/lib/auth";
import { asUser } from "@/lib/db";

export const metadata: Metadata = { title: "Join a group" };

export default async function Join({ params }: PageProps<"/join/[code]">) {
  const { code } = await params;
  const me = await getMe();
  if (!me) redirect(`/?next=${encodeURIComponent(`/join/${code}`)}`);
  const [{ name }] = await asUser(me.id, (q) => q<{ name: string | null }>("select app.invite_name($1) as name", [code]));
  return (
    <main className="mx-auto grid min-h-dvh max-w-xl content-center px-6">
      {name ? (
        <>
          <h1>Join {name}</h1>
          <p className="mt-4 mb-8 text-lg text-soft">
            People in this group will see when you&apos;re free, at work or busy. They never see what&apos;s on your calendar.
          </p>
          <Form action={joinGroup}>
            <ZoneInput />
            <input type="hidden" name="code" value={code} />
            <Submit>Join group</Submit>
          </Form>
        </>
      ) : (
        <>
          <h1>This link has expired</h1>
          <p className="mt-4 text-lg text-soft">Ask a group admin for a new one, or <Link href="/" className="textlink">go home</Link>.</p>
        </>
      )}
    </main>
  );
}
