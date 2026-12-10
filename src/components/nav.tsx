"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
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

  useLiveRefresh();
  useSwipeTabs(current && (path === `/g/${current}` || path === `/g/${current}/plans`) ? `/g/${current}` : null, path);

  const base = `/g/${current}`;
  const items = current
    ? [
        { href: base, label: "When", jp: "いつ", icon: icons.when, on: path === base },
        { href: `${base}/plans`, label: "Plans", jp: "予定", icon: icons.plans, on: path.startsWith(`${base}/plans`) },
      ]
    : [];

  return (
    <header className="pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-4 gap-y-3 py-3 pr-14 pl-4 md:pl-8">
        <Link href="/" className="flex items-center gap-2 font-display text-xl font-medium">
          {/* A red hanko seal: 旅, "journey". */}
          <span className="hanko size-8 font-display text-lg leading-none font-bold" aria-hidden="true">旅</span>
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
                <span className="text-xs font-normal whitespace-nowrap opacity-60" lang="ja" aria-hidden="true">{item.jp}</span>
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

/** How often open pages check for changes friends made, such as new work hours. */
const LIVE_MS = 8_000;

/**
 * Keeps what's on screen current without reloading: re-reads the page every few
 * seconds while it's visible, and right away when you come back to it.
 */
function useLiveRefresh() {
  const router = useRouter();
  useEffect(() => {
    let last = Date.now();
    const tick = () => {
      if (document.visibilityState !== "visible") return;
      // Don't redraw under someone mid-typing.
      const active = document.activeElement;
      if (active instanceof HTMLElement && active.matches("input:not([type=radio],[type=checkbox]), textarea, select")) return;
      last = Date.now();
      router.refresh();
    };
    const timer = setInterval(tick, LIVE_MS);
    const back = () => Date.now() - last > 2_000 && tick();
    document.addEventListener("visibilitychange", back);
    addEventListener("focus", back);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", back);
      removeEventListener("focus", back);
    };
  }, [router]);
}

/** On a phone, swipe left from When to get to Plans, and right to come back. */
function useSwipeTabs(base: string | null, path: string) {
  const router = useRouter();
  useEffect(() => {
    if (!base) return;
    const onPlans = path !== base;
    router.prefetch(onPlans ? base : `${base}/plans`);
    const main = document.querySelector("main");
    let start: { x: number; y: number } | null = null;
    let sideways = false;

    const reset = () => {
      if (!main) return;
      main.style.transition = "transform 300ms cubic-bezier(.22,1,.36,1), opacity 300ms";
      main.style.transform = "";
      main.style.opacity = "";
    };
    const down = (e: TouchEvent) => {
      const target = e.target as HTMLElement;
      start = e.touches.length === 1 && !target.closest("input, textarea, select, .leaflet-container, [data-noswipe]")
        ? { x: e.touches[0].clientX, y: e.touches[0].clientY }
        : null;
      sideways = false;
    };
    const move = (e: TouchEvent) => {
      if (!start || !main) return;
      const dx = e.touches[0].clientX - start.x, dy = e.touches[0].clientY - start.y;
      if (!sideways && Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.5) sideways = true;
      if (!sideways) return;
      // Only follow the finger toward the other tab, with a little give the wrong way.
      const toward = onPlans ? dx > 0 : dx < 0;
      const shift = toward ? dx * 0.45 : dx * 0.12;
      main.style.transition = "none";
      main.style.transform = `translateX(${shift}px)`;
      main.style.opacity = String(1 - Math.min(0.4, Math.abs(shift) / 400));
    };
    const up = (e: TouchEvent) => {
      if (!start) return;
      const dx = e.changedTouches[0].clientX - start.x;
      const go = sideways && Math.abs(dx) > 70 && (onPlans ? dx > 0 : dx < 0);
      start = null;
      reset();
      if (!go) return;
      document.documentElement.dataset.slide = onPlans ? "right" : "left";
      router.push(onPlans ? base : `${base}/plans`);
      setTimeout(() => delete document.documentElement.dataset.slide, 700);
    };
    document.addEventListener("touchstart", down, { passive: true });
    document.addEventListener("touchmove", move, { passive: true });
    document.addEventListener("touchend", up);
    document.addEventListener("touchcancel", reset);
    return () => {
      document.removeEventListener("touchstart", down);
      document.removeEventListener("touchmove", move);
      document.removeEventListener("touchend", up);
      document.removeEventListener("touchcancel", reset);
      reset();
    };
  }, [base, path, router]);
}
