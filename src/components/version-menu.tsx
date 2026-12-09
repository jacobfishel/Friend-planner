"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { current, versionHref, versions } from "@/lib/versions";

/** The version tag in the corner. Opens a short list to go back to an earlier version. */
export function VersionMenu() {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const close = (e: Event) => {
      if (ref.current?.open && !ref.current.contains(e.target as Node)) ref.current.open = false;
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && ref.current && (ref.current.open = false);
    document.addEventListener("click", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("click", close);
      document.removeEventListener("keydown", esc);
    };
  }, []);

  return (
    <details ref={ref} className="group fixed top-[calc(env(safe-area-inset-top)+0.5rem)] right-2 z-40">
      <summary
        aria-label={`Version ${current.number}. Pick another version`}
        className="flex list-none items-center gap-1 rounded-full bg-panel/85 px-2.5 py-0.5 text-xs font-semibold text-soft shadow-sm backdrop-blur hover:text-ink [&::-webkit-details-marker]:hidden"
      >
        v{current.number}
        <svg viewBox="0 0 24 24" className="size-3 fill-none stroke-current stroke-[3] transition-transform duration-300 group-open:rotate-180" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
      </summary>
      <div className="card absolute right-0 mt-2 w-64 overflow-hidden py-1 text-sm">
        <p className="eyebrow px-4 pt-2 pb-1">Versions</p>
        <ul>
          {versions.map((v) => {
            const href = versionHref(v);
            const body = (
              <>
                <span className="font-semibold">v{v.number}</span>
                <span className="min-w-0 flex-1 truncate text-soft">{v.title}</span>
                {v === current && <span className="text-xs font-semibold text-forest">Now</span>}
              </>
            );
            const row = "flex min-h-11 items-center gap-2 px-4";
            return (
              <li key={v.number}>
                {v === current || !href ? (
                  <span className={row}>{body}</span>
                ) : (
                  <a href={href} className={`${row} hover:bg-raised`}>{body}</a>
                )}
              </li>
            );
          })}
        </ul>
        <Link href="/versions" className="rule flex min-h-11 items-center px-4 text-link hover:bg-raised">What changed in each version</Link>
      </div>
    </details>
  );
}
