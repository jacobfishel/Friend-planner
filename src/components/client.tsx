"use client";

import { createContext, useActionState, useContext, useEffect, useRef, useState, useTransition } from "react";
import { refreshCalendars, type Result } from "@/app/actions";
import { ZONES } from "@/lib/format";

const Pending = createContext(false);

/** A form that keeps what you typed on errors and says what happened. */
export function Form({
  action, children, className, reset,
}: {
  action: (prev: Result, data: FormData) => Promise<Result>;
  children: React.ReactNode;
  className?: string;
  reset?: boolean;
}) {
  const [state, run, pending] = useActionState(action, null);
  const [, start] = useTransition();
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (reset && state && !state.error) ref.current?.reset();
  }, [state, reset]);
  return (
    <form
      ref={ref}
      action={run}
      className={className}
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget, (event.nativeEvent as SubmitEvent).submitter);
        start(() => run(data));
      }}
    >
      <Pending value={pending}>{children}</Pending>
      {(state?.error || state?.ok) && (
        <p role="status" className={`basis-full text-base mt-2 ${state.error ? "text-alarm" : "text-soft"}`}>
          {state.error ?? state.ok}
        </p>
      )}
    </form>
  );
}

export function Submit({ className = "btn", children, ...rest }: React.ComponentProps<"button">) {
  const pending = useContext(Pending);
  return (
    <button type="submit" className={className} disabled={pending} {...rest}>
      {children}
    </button>
  );
}

/** Asks once more, in place, before doing something you can't undo. */
export function ConfirmSubmit({ children, confirm }: { children: React.ReactNode; confirm: string }) {
  const [asking, setAsking] = useState(false);
  if (!asking)
    return (
      <button type="button" className="textlink min-h-11" onClick={() => setAsking(true)}>
        {children}
      </button>
    );
  return (
    <span className="inline-flex flex-wrap items-center gap-4">
      <Submit className="min-h-11 font-semibold text-alarm underline underline-offset-4">{confirm}</Submit>
      <button type="button" className="min-h-11 text-soft" onClick={() => setAsking(false)}>Cancel</button>
    </span>
  );
}

/** Passes along the browser's time zone for people who just signed up. */
export function ZoneInput() {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const offset = (zone: string) =>
      new Date(2027, 0, 1).toLocaleString("en-US", { timeZone: zone, timeZoneName: "longOffset" }).split(" ").at(-1);
    const mine = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const match = ZONES.find(([id]) => id === mine) ?? ZONES.find(([id]) => offset(id) === offset(mine));
    if (ref.current && match) ref.current.value = match[0];
  }, []);
  return <input ref={ref} type="hidden" name="timezone" />;
}

export function CopyLink({ path }: { path: string }) {
  const [copied, setCopied] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.value = location.origin + path;
  }, [path]);
  return (
    <div className="flex">
      <input ref={ref} readOnly defaultValue={path} aria-label="Invite link" className="field min-w-0" onFocus={(e) => e.target.select()} />
      <button
        type="button"
        className="btn shrink-0"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(location.origin + path);
            setCopied(true);
          } catch {
            ref.current?.select();
          }
        }}
      >
        {copied ? "Copied" : "Copy link"}
      </button>
    </div>
  );
}

export function ThemeToggle() {
  return (
    <button
      type="button"
      className="textlink min-h-11"
      onClick={() => {
        const root = document.documentElement;
        const next = root.dataset.theme === "parchment" ? "library" : "parchment";
        root.dataset.theme = next;
        document.cookie = `theme=${next};path=/;max-age=31536000;samesite=lax`;
      }}
    >
      Switch between dark and light
    </button>
  );
}

/** Re-reads calendars that haven't been checked lately, without holding up the page. */
export function CalendarRefresh({ groupId }: { groupId: string }) {
  const [pending, start] = useTransition();
  const asked = useRef(false);
  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    start(() => refreshCalendars(groupId));
  }, [groupId]);
  return pending ? <p role="status" className="text-soft">Checking calendars…</p> : null;
}

export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV === "production") navigator.serviceWorker?.register("/sw.js").catch(() => {});
  }, []);
  return null;
}
