import type { Metadata } from "next";
import { createGroup, openInvite } from "@/app/actions";
import { Form, Submit, ZoneInput } from "@/components/client";

export const metadata: Metadata = { title: "Create or join a group" };

export default function Welcome() {
  return (
    <>
      <h1 className="mt-4">Create or join a group</h1>
      <div className="mt-10 grid gap-6 md:grid-cols-2">
        <section className="border-t-8 border-ochre bg-panel p-6 md:p-8">
          <h2>Join a group</h2>
          <p className="mt-2 mb-6 text-soft">Paste the invite link a friend sent you.</p>
          <Form action={openInvite} className="space-y-4">
            <label className="block"><span className="label">Invite link</span>
              <input name="invite" required maxLength={300} autoComplete="off" autoCapitalize="none" className="field" /></label>
            <Submit>Find group</Submit>
          </Form>
        </section>
        <section className="border-t-8 border-ochre bg-panel p-6 md:p-8">
          <h2>Create a group</h2>
          <p className="mt-2 mb-6 text-soft">You&apos;ll get a link to send your friends.</p>
          <Form action={createGroup} className="space-y-4">
            <ZoneInput />
            <label className="block"><span className="label">Group name</span>
              <input name="name" required maxLength={60} className="field" /></label>
            <Submit>Create group</Submit>
          </Form>
        </section>
      </div>
    </>
  );
}
