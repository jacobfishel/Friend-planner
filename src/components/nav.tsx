"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import type { GroupSummary } from "@/lib/data";

const icons = {
  when: "M7 2v2H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2V2h-2v2H9V2zM5 9h14v10H5zm2 2v2h2v-2zm4 0v2h2v-2zm4 0v2h2v-2z",
  plans: "M14 6l-3.8 5 2.9 3.8-1.6 1.2C9.8 13.7 7 10 7 10l-6 8h22z",
};

/** Two tabs, When and Plans, with a small link to your own page. */
export function Nav({ groups, remembered }: { groups: GroupSummary[]; remembered?: string }) {
  const path = usePathname();
  const here = path.match(/^\/g\/([^/]+)/)?.[1];
  const current = here ?? (groups.some((g) => g.id === remembered) ? remembered : groups[0]?.id);

  useEffect(() => {
    if (here) document.cookie = `group=${here};path=/;max-age=31536000;samesite=lax`;
  }, [here]);

  const base = `/g/${current}`;
  const items = current
    ? [
        { href: base, label: "When", icon: icons.when, on: path === base },
        { href: `${base}/plans`, label: "Plans", icon: icons.plans, on: path.startsWith(`${base}/plans`) },
      ]
    : [];

  return (
    <header className="pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-4 gap-y-3 py-3 pr-14 pl-4 md:pl-8">
        <Link href="/" className="flex items-center gap-2 font-display text-xl font-medium">
          <svg viewBox="0 0 24 24" className="size-6 fill-forest" aria-hidden="true"><path d={icons.plans} /></svg>
          Trailmates
        </Link>
        {items.length > 0 && (
          <nav aria-label="Main" className="order-last flex w-full rounded-full bg-raised p-1 sm:order-none sm:ml-auto sm:w-auto">
            {items.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                aria-current={item.on ? "page" : undefined}
                className={`flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-full px-4 text-[0.9375rem] transition-colors duration-300 ${
                  item.on ? "bg-panel font-semibold text-ink shadow-sm" : "text-soft hover:text-ink"
                }`}
              >
                <svg viewBox="0 0 24 24" className="size-4 fill-current" aria-hidden="true"><path d={item.icon} /></svg>
                {item.label}
              </Link>
            ))}
          </nav>
        )}
        <Link
          href="/me"
          aria-label="You"
          aria-current={path === "/me" ? "page" : undefined}
          className={`ml-auto grid size-11 shrink-0 place-items-center rounded-full sm:ml-0 ${items.length ? "" : "sm:ml-auto"} ${path === "/me" ? "bg-accent text-on-accent" : "bg-raised text-soft hover:text-ink"}`}
        >
          <svg viewBox="0 0 24 24" className="size-5 fill-current" aria-hidden="true"><path d="M12 3a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9zM4 21a8 8 0 0 1 16 0z" /></svg>
        </Link>
      </div>
    </header>
  );
}
