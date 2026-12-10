import { Mate } from "@/components/mate";
import type { Metadata } from "next";
import Link from "next/link";
import { leaveGroup, removeMember, resetInvite, setGroupHours, setMemberHours, setRole, updateGroup } from "@/app/actions";
import { ConfirmSubmit, CopyLink, Form, Submit } from "@/components/client";
import { ScheduleFields } from "@/components/schedule-fields";
import { effectiveSchedule } from "@/lib/availability";
import { requireMe } from "@/lib/auth";
import { getGroup, type Member } from "@/lib/data";
import { describeSchedule } from "@/lib/format";

export const metadata: Metadata = { title: "People" };

function Manage({ group, member: m, self }: { group: string; member: Member; self: boolean }) {
  const ids = (
    <>
      <input type="hidden" name="group" value={group} />
      <input type="hidden" name="user" value={m.id} />
    </>
  );
  return (
    <details className="mt-1">
      <summary className="textlink inline-flex min-h-11 items-center">Manage {m.name}</summary>
      <div className="mt-2 space-y-3 bg-panel p-5">
        <Form action={setMemberHours} className="space-y-4 pb-2">
          {ids}
          <ScheduleFields value={m.override} defaultLabel={m.own ? `Use the hours ${m.name} set` : "Use the group default"} />
          <Submit>Save work hours</Submit>
        </Form>
        <Form action={setRole} className="rule pt-3">
          {ids}
          <input type="hidden" name="role" value={m.role === "admin" ? "member" : "admin"} />
          <Submit className="textlink min-h-11">{m.role === "admin" ? "Remove as group admin" : "Make group admin"}</Submit>
        </Form>
        {!self && (
          <Form action={removeMember}>
            {ids}
            <ConfirmSubmit confirm={`Yes, remove ${m.name}`}>Remove from group</ConfirmSubmit>
          </Form>
        )}
      </div>
    </details>
  );
}

export default async function People({ params }: PageProps<"/g/[id]/people">) {
  const { id } = await params;
  const [me, group] = await Promise.all([requireMe(), getGroup(id)]);

  return (
    <>
      <h1 className="mt-4">{group.name}</h1>
      {!group.isMember && (
        <p className="mt-4 max-w-xl text-soft">You&apos;re managing this group as site admin. Calendars stay private to its members.</p>
      )}
      <div className="mt-10 grid grid-cols-1 items-start gap-14 lg:grid-cols-[1fr_22rem]">
        <section>
          <h2 className="mb-3">People</h2>
          <ul className="border-b border-line">
            {group.members.map((m) => {
              const source = m.override ? "set by an admin" : m.own ? null : "group default";
              return (
                <li key={m.id} className="rule py-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                    <h3 className="flex items-center gap-2.5"><Mate id={m.id} name={m.name} color={m.color} size={40} label={false} />{m.name}{m.id === me.id && " (you)"}</h3>
                    {m.role === "admin" && <span className="text-link">Group admin</span>}
                  </div>
                  <p>
                    {describeSchedule(effectiveSchedule(m.override, m.own, group.defaultSchedule))}
                    {source && <span className="text-soft"> ({source})</span>}
                  </p>
                  {group.isMember && (
                    <p className={m.failing ? "text-alarm" : "text-soft"}>
                      {m.failing ? "Calendar needs attention" : m.connected ? "Calendar connected" : "No calendar connected"}
                    </p>
                  )}
                  {group.isAdmin && <Manage group={id} member={m} self={m.id === me.id} />}
                </li>
              );
            })}
          </ul>
        </section>

        <div className="space-y-12">
          <section>
            <h2 className="mb-3">Invite friends</h2>
            <CopyLink key={group.inviteCode} path={`/join/${group.inviteCode}`} />
            {group.isAdmin && (
              <Form action={resetInvite} className="mt-1">
                <input type="hidden" name="group" value={id} />
                <ConfirmSubmit confirm="Yes, replace the link">Replace this link</ConfirmSubmit>
              </Form>
            )}
          </section>
          {group.isAdmin && (
            <>
              <section>
                <h2>Default work hours</h2>
                <p className="mt-2 mb-4 text-soft">Blocked off for anyone who hasn&apos;t set their own.</p>
                <Form action={setGroupHours} className="space-y-4">
                  <input type="hidden" name="group" value={id} />
                  <ScheduleFields value={group.defaultSchedule} />
                  <Submit className="btn btn-quiet">Save default hours</Submit>
                </Form>
              </section>
              <section>
                <h2 className="mb-3">Group name</h2>
                <Form action={updateGroup} className="flex flex-wrap">
                  <input type="hidden" name="group" value={id} />
                  <input name="name" required maxLength={60} defaultValue={group.name} aria-label="Group name" className="field !w-auto min-w-0 flex-1" />
                  <Submit>Save</Submit>
                </Form>
              </section>
            </>
          )}
          <section className="rule flex flex-col items-start pt-3">
            <Link href="/welcome" className="textlink inline-flex min-h-11 items-center">Create or join another group</Link>
            {group.isMember && (
              <Form action={leaveGroup}>
                <input type="hidden" name="group" value={id} />
                <ConfirmSubmit confirm="Yes, leave">Leave this group</ConfirmSubmit>
              </Form>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
