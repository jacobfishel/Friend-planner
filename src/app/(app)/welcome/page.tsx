import type { Metadata } from "next";
import Link from "next/link";
import { createGroup, openInvite } from "@/app/actions";
import { Form, Submit, ZoneInput } from "@/components/client";
import { CoverArt } from "@/components/cover";

export const metadata: Metadata = { title: "Create or join a group" };

/**
 * One question at a time. Creating comes first because most people who are
 * joining tap an invite link, which skips this page.
 */
export default async function Welcome({ searchParams }: PageProps<"/welcome">) {
  const joining = (await searchParams).join !== undefined;
  return (
    <div className="rise mx-auto max-w-xl md:pt-6">
      <section className="card overflow-hidden">
        <div className="relative h-36 bg-forest md:h-48">
          <CoverArt
            motif={joining ? "forest" : "peaks"}
            seed={joining ? "join" : "start"}
            width={1200}
            className="absolute inset-0 size-full"
          />
        </div>
        <div className="p-6 md:p-8">
          {joining ? (
            <>
              <h1>Join a group</h1>
              <p className="mt-1 mb-6 text-soft">Paste the invite link a friend sent you.</p>
              <Form key="join" action={openInvite} className="space-y-4">
                <label className="block"><span className="label">Invite link</span>
                  <input name="invite" required maxLength={300} autoComplete="off" autoCapitalize="none" className="field" /></label>
                <Submit className="btn w-full">Find group</Submit>
              </Form>
            </>
          ) : (
            <>
              <h1>Create a group</h1>
              <p className="mt-1 mb-6 text-soft">Name it, then send your friends the invite link.</p>
              <Form key="create" action={createGroup} className="space-y-4">
                <ZoneInput />
                <label className="block"><span className="label">Group name</span>
                  <input name="name" required maxLength={60} autoComplete="off" className="field" /></label>
                <Submit className="btn w-full">Create group</Submit>
              </Form>
            </>
          )}
        </div>
      </section>
      <div className="mt-5 flex items-center justify-between gap-4 px-1">
        <p className="text-soft">{joining ? "No invite?" : "Got an invite?"}</p>
        <Link href={joining ? "/welcome" : "/welcome?join"} className="btn btn-quiet">
          {joining ? "Create a group" : "Join a group"}
        </Link>
      </div>
    </div>
  );
}
