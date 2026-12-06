"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import type { GroupSummary } from "@/lib/data";

/* Solid cut-paper glyphs, drawn to match the covers. */
const glyphs = {
  when: "M3 6h18v4H3zM3 12h5v4H3zM10 12h4v4h-4zM16 12h5v4h-5zM3 18h5v3H3zM10 18h4v3h-4zM7 2h2v4H7zM15 2h2v4h-2z",
  plans: "M3 4h5v15H3zM9 7h4v12H9zM14 6l4-1 4 13-4 1zM2 20h20v2H2z",
  people: "M8 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM17 6a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM1 21a7 8 0 0 1 14 0zM17 21a9 9 0 0 0-2-6a5 6 0 0 1 8 6z",
  trails: "M1 21 9 5v16zM10 21V5l5 9 2-4 6 11z",
  you: "M12 2a5 5 0 1 1 0 10 5 5 0 0 1 0-10zM3 22a9 9 0 0 1 18 0z",
};

export function Nav({ groups, remembered }: { groups: GroupSummary[]; remembered?: string }) {
  const path = usePathname();
  const here = path.match(/^\/g\/([^/]+)/)?.[1];
  const current = here ?? (groups.some((g) => g.id === remembered) ? remembered : groups[0]?.id);

  useEffect(() => {
    if (here) document.cookie = `group=${here};path=/;max-age=31536000;samesite=lax`;
  }, [here]);

  const base = `/g/${current}`;
  const items = [
    ...(current
      ? [
          { href: base, label: "When", icon: glyphs.when, on: path === base },
          { href: `${base}/plans`, label: "Plans", icon: glyphs.plans, on: path.startsWith(`${base}/plans`) },
          { href: `${base}/people`, label: "People", icon: glyphs.people, on: path.startsWith(`${base}/people`) },
        ]
      : []),
    { href: "/trails", label: "Trails", icon: glyphs.trails, on: path.startsWith("/trails") },
    { href: "/me", label: "You", icon: glyphs.you, on: path === "/me" },
  ];

  return (
    <header>
      <div className="tambour box-content h-3 pt-[env(safe-area-inset-top)] md:h-5" />
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-8 px-4 py-3 md:px-8">
        <Link href="/" className="font-display text-2xl font-semibold">Trailmates</Link>
        <nav
          aria-label="Main"
          className="fixed inset-x-0 bottom-0 z-30 flex border-t-4 border-walnut bg-panel pb-[env(safe-area-inset-bottom)] md:static md:ml-auto md:border-0 md:bg-transparent md:p-0"
        >
          {items.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              aria-current={item.on ? "page" : undefined}
              className={`flex min-h-14 flex-1 flex-col items-center justify-center text-sm md:min-h-11 md:flex-none md:px-4 md:text-lg ${
                item.on ? "font-semibold text-link md:shadow-[inset_0_-4px_0_var(--ochre)]" : "text-soft hover:text-ink"
              }`}
            >
              <svg viewBox="0 0 24 24" className="size-5 fill-current md:hidden" aria-hidden="true"><path d={item.icon} /></svg>
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
