import type { Metadata } from "next";
import { createGroup } from "@/app/actions";
import { Form, Submit, ZoneInput } from "@/components/client";

export const metadata: Metadata = { title: "Start a group" };

export default function Welcome() {
  return (
    <div className="max-w-xl pt-8">
      <h1>Start a group</h1>
      <p className="mt-4 text-lg text-soft">
        You&apos;ll get a link to send your friends. If someone already has a group, ask them for theirs.
      </p>
      <Form action={createGroup} className="mt-8 space-y-4">
        <ZoneInput />
        <label className="block"><span className="label">Group name</span>
          <input name="name" required maxLength={60} className="field" /></label>
        <Submit>Create group</Submit>
      </Form>
    </div>
  );
}
