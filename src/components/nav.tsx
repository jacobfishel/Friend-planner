"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import type { GroupSummary } from "@/lib/data";

const icons = {
  when: "M7 2v2H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2V2h-2v2H9V2zM5 9h14v10H5zm2 2v2h2v-2zm4 0v2h2v-2zm4 0v2h2v-2z",
  plans: "M14 6l-3.8 5 2.9 3.8-1.6 1.2C9.8 13.7 7 10 7 10l-6 8h22z",
  fish: "M2 12c3.2-4.6 8.6-6 13.2-3.2L21 5v14l-5.8-3.8C10.6 18 5.2 16.6 2 12zm5.5-1.6a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6z",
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
  const tabs = current ? [`/g/${current}`, `/g/${current}/plans`, `/g/${current}/krillion`] : [];
  useSwipeTabs(tabs, tabs.indexOf(path));

  const base = `/g/${current}`;
  const items = current
    ? [
        { href: base, label: "When", jp: "いつ", icon: icons.when, on: path === base },
        { href: `${base}/plans`, label: "Plans", jp: "予定", icon: icons.plans, on: path.startsWith(`${base}/plans`) },
        { href: `${base}/krillion`, label: "Jeopbllardy", jp: "釣り", icon: icons.fish, on: path.startsWith(`${base}/krillion`) },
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
                className={`flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-full px-2.5 text-[0.9375rem] sm:px-4 transition-colors duration-300 ${
                  item.on ? "bg-panel font-semibold text-ink shadow-sm" : "text-soft hover:text-ink"
                }`}
              >
                <svg viewBox="0 0 24 24" className="size-4 fill-current" aria-hidden="true"><path d={item.icon} /></svg>
                {item.label}
                <span className="hidden text-xs font-normal whitespace-nowrap opacity-60 min-[400px]:inline" lang="ja" aria-hidden="true">{item.jp}</span>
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

/**
 * A swipe that's in flight between tabs: set when the old page slides
 * off, read by the next page so it slides in from the other side.
 */
let arriving: { from: 1 | -1; at: number } | null = null;

const GLIDE = "transform 280ms cubic-bezier(.2,.8,.2,1)";

/**
 * On a phone, swipe left for the next tab (When, Plans, Jeopbllardy) and right for the one before.
 * The page tracks the finger one to one, then glides the rest of the way off
 * while the next tab, already loaded, glides in from the other edge.
 */
function useSwipeTabs(tabs: string[], index: number) {
  const router = useRouter();
  const list = tabs.join(" ");
  useEffect(() => {
    if (index < 0) return;
    const all = list.split(" ");
    const prev = all[index - 1], next = all[index + 1];
    // Load the neighboring tabs fully ahead of time, so the swap needs no network.
    for (const href of [prev, next]) if (href) router.prefetch(href, { kind: "full" });
    const main = document.querySelector("main");
    if (!main) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let start: { x: number; y: number; t: number } | null = null;
    let axis: "x" | "y" | null = null;
    let dx = 0, frame = 0, last = { x: 0, t: 0 }, speed = 0;

    const paint = (x: number, glide = false) => {
      main.style.transition = glide ? GLIDE : "none";
      main.style.transform = x ? `translate3d(${x}px,0,0)` : "";
    };

    // The new page arrives: slide it in from the edge the old one left by.
    if (arriving && Date.now() - arriving.at < 3000) {
      const from = arriving.from;
      arriving = null;
      paint(from * innerWidth);
      void main.offsetWidth; // commit the start position before gliding
      paint(0, true);
    }
    main.style.willChange = "transform";

    const down = (e: TouchEvent) => {
      const target = e.target as HTMLElement;
      start = e.touches.length === 1 && !target.closest("input, textarea, select, .leaflet-container, [data-noswipe]")
        ? { x: e.touches[0].clientX, y: e.touches[0].clientY, t: e.timeStamp }
        : null;
      axis = null;
      dx = speed = 0;
      if (start) last = { x: start.x, t: e.timeStamp };
    };
    const move = (e: TouchEvent) => {
      if (!start) return;
      const x = e.touches[0].clientX;
      const ddx = x - start.x, ddy = e.touches[0].clientY - start.y;
      if (!axis && Math.hypot(ddx, ddy) > 8) axis = Math.abs(ddx) > Math.abs(ddy) ? "x" : "y";
      if (axis !== "x") return;
      e.preventDefault(); // a sideways swipe never scrolls the page as well
      const dt = e.timeStamp - last.t;
      if (dt > 0) speed = 0.7 * ((x - last.x) / dt) + 0.3 * speed;
      last = { x, t: e.timeStamp };
      // One to one toward a tab that exists; a soft, resisting pull where there is none.
      const open = ddx < 0 ? next : prev;
      dx = open ? ddx : Math.sign(ddx) * Math.min(60, Math.abs(ddx) * 0.25);
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => paint(dx));
    };
    const up = () => {
      if (!start) return;
      start = null;
      cancelAnimationFrame(frame);
      if (axis !== "x") return;
      // Go if dragged a quarter of the way, or flicked.
      const toward = dx < 0 ? -1 : 1;
      const target = toward < 0 ? next : prev;
      const go = target && (Math.abs(dx) > innerWidth * 0.25 || (Math.abs(dx) > 20 && speed * toward > 0.35));
      if (!go) return paint(0, true);
      if (still) return void router.push(target);
      paint(toward * innerWidth, true);
      arriving = { from: (toward * -1) as 1 | -1, at: Date.now() };
      router.push(target);
    };
    const cancel = () => {
      start = null;
      cancelAnimationFrame(frame);
      paint(0, true);
    };

    document.addEventListener("touchstart", down, { passive: true });
    document.addEventListener("touchmove", move, { passive: false });
    document.addEventListener("touchend", up);
    document.addEventListener("touchcancel", cancel);
    return () => {
      document.removeEventListener("touchstart", down);
      document.removeEventListener("touchmove", move);
      document.removeEventListener("touchend", up);
      document.removeEventListener("touchcancel", cancel);
      cancelAnimationFrame(frame);
      main.style.willChange = "";
    };
  }, [list, index, router]);
}
