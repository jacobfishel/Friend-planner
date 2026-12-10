"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

type Spot = { x: number; y: number };
type Cat = { x: number; y: number; facing: "right" | "left"; swat: boolean; moving: boolean };

const CAT_W = 132;
const CAT_H = 104;
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

/**
 * A button nobody should push. Push it anyway and an orange cat walks in,
 * swats it somewhere else on the screen, and wanders off.
 */
export function DoNotPush() {
  const button = useRef<HTMLButtonElement>(null);
  const [spot, setSpot] = useState<Spot | null>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [flying, setFlying] = useState(false);
  const [cat, setCat] = useState<Cat | null>(null);
  const busy = useRef(false);
  const [pushes, setPushes] = useState(0);

  // Keep the button on screen if the window gets smaller.
  useEffect(() => {
    if (!spot || !size) return;
    const fit = () =>
      setSpot((s) => s && {
        x: Math.min(s.x, innerWidth - size.w - 12),
        y: Math.min(s.y, innerHeight - size.h - 12),
      });
    addEventListener("resize", fit);
    return () => removeEventListener("resize", fit);
  }, [spot, size]);

  async function push() {
    const el = button.current;
    if (!el || busy.current) return;
    busy.current = true;
    setPushes((n) => n + 1);
    const box = el.getBoundingClientRect();
    const w = box.width, h = box.height;
    setSize({ w, h });
    // From now on the button floats over the page, starting exactly where it was.
    setSpot({ x: box.left, y: box.top });

    const next = somewhereElse(box, w, h);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setSpot(next);
      busy.current = false;
      return;
    }

    // The cat comes in from whichever side is closer.
    const fromLeft = box.left + w / 2 < innerWidth / 2;
    const offscreen = fromLeft ? -CAT_W - 30 : innerWidth + 30;
    const beside = fromLeft ? box.left - CAT_W + 26 : box.right - 26;
    const y = Math.max(4, Math.min(innerHeight - CAT_H - 4, box.top + h / 2 - CAT_H * 0.62));
    const facing = fromLeft ? "right" : "left";

    setCat({ x: offscreen, y, facing, swat: false, moving: false });
    await wait(30);
    setCat({ x: beside, y, facing, swat: false, moving: true });
    await wait(700);
    setCat({ x: beside, y, facing, swat: true, moving: false });
    await wait(160);
    setFlying(true);
    setSpot(next);
    await wait(380);
    setCat({ x: beside, y, facing: fromLeft ? "left" : "right", swat: false, moving: false });
    await wait(220);
    setCat({ x: offscreen, y, facing: fromLeft ? "left" : "right", swat: false, moving: true });
    await wait(300);
    setFlying(false);
    await wait(500);
    setCat(null);
    busy.current = false;
  }

  const theButton = (
    <button
      ref={button}
      type="button"
      onClick={push}
      aria-label={pushes ? `Do not push (pushed ${pushes} ${pushes === 1 ? "time" : "times"})` : "Do not push"}
      style={spot ? { position: "fixed", left: spot.x, top: spot.y, zIndex: 60 } : undefined}
      className={`inline-flex min-h-12 items-center gap-2 rounded-full bg-alarm px-6 font-semibold text-white shadow-[0_6px_0_rgb(0_0_0/0.18)] active:translate-y-0.5 active:shadow-[0_3px_0_rgb(0_0_0/0.18)] ${
        flying ? "tumble transition-[left,top] duration-700 ease-[cubic-bezier(.2,.9,.3,1.2)]" : ""
      }`}
    >
      <svg viewBox="0 0 24 24" className="size-5 fill-current" aria-hidden="true"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm-6 9h12v2H6z" /></svg>
      Do not push
    </button>
  );

  if (!spot) return theButton;
  // Once swatted, the button and the cat float over everything, outside the page's own layout.
  return (
    <>
      {/* Holds the button's old place on the page. */}
      {size && <span aria-hidden="true" style={{ width: size.w, height: size.h }} className="inline-block" />}
      {createPortal(
        <>
          {theButton}
          {cat && (
            <div
              aria-hidden="true"
              className="pointer-events-none fixed z-[70]"
              style={{
                left: cat.x,
                top: cat.y,
                width: CAT_W,
                height: CAT_H,
                transition: cat.moving ? "left 700ms cubic-bezier(.45,.05,.35,1)" : "none",
              }}
            >
              <OrangeCat facing={cat.facing} swat={cat.swat} walking={cat.moving} />
            </div>
          )}
        </>,
        document.body,
      )}
    </>
  );
}

/** A random spot on screen, well away from where the button is now. */
function somewhereElse(from: DOMRect, w: number, h: number): Spot {
  const pad = 16;
  const maxX = Math.max(pad, innerWidth - w - pad);
  const top = 90;
  const maxY = Math.max(top, innerHeight - h - pad);
  let best: Spot = { x: pad, y: top };
  let far = -1;
  for (let i = 0; i < 12; i++) {
    const spot = { x: pad + Math.random() * (maxX - pad), y: top + Math.random() * (maxY - top) };
    const d = Math.hypot(spot.x - from.left, spot.y - from.top);
    if (d > Math.min(innerWidth, innerHeight) * 0.4) return spot;
    if (d > far) [best, far] = [spot, d];
  }
  return best;
}

/** A round orange tabby, drawn facing right. */
function OrangeCat({ facing, swat, walking }: { facing: "right" | "left"; swat: boolean; walking: boolean }) {
  return (
    <svg
      viewBox="0 0 132 104"
      className={`size-full drop-shadow-md ${walking ? "cat-walk" : ""}`}
      style={{ transform: facing === "left" ? "scaleX(-1)" : undefined }}
    >
      {/* tail */}
      <path d="M22 70 C 4 66, 2 40, 16 30" fill="none" stroke="#e07b2a" strokeWidth="9" strokeLinecap="round" className="cat-tail" />
      {/* back legs */}
      <rect x="28" y="78" width="13" height="22" rx="6" fill="#d96f1f" />
      <rect x="58" y="80" width="13" height="20" rx="6" fill="#d96f1f" />
      {/* body */}
      <ellipse cx="54" cy="70" rx="36" ry="22" fill="#f08a34" />
      <path d="M40 52 q4 10 0 20 M52 50 q4 11 0 22 M64 51 q4 10 0 20" fill="none" stroke="#c9621a" strokeWidth="4" strokeLinecap="round" />
      <ellipse cx="66" cy="78" rx="16" ry="10" fill="#fbd9b5" />
      {/* front leg standing */}
      <rect x="70" y="80" width="13" height="20" rx="6" fill="#f08a34" />
      {/* head */}
      <g>
        <path d="M80 26 L84 6 L96 20 Z" fill="#f08a34" />
        <path d="M108 20 L118 4 L122 24 Z" fill="#f08a34" />
        <path d="M84.5 12 L87 20 L92 19 Z" fill="#f7b98a" />
        <path d="M116 11 L114 21 L119 22 Z" fill="#f7b98a" />
        <circle cx="102" cy="38" r="22" fill="#f08a34" />
        <path d="M96 18 q3 6 0 10 M104 17 q3 6 0 10" fill="none" stroke="#c9621a" strokeWidth="3" strokeLinecap="round" />
        <ellipse cx="107" cy="46" rx="11" ry="8" fill="#fbd9b5" />
        <ellipse cx="95" cy="35" rx="3" ry={swat ? 1.2 : 4} fill="#2a2420" />
        <ellipse cx="111" cy="35" rx="3" ry={swat ? 1.2 : 4} fill="#2a2420" />
        <path d="M105 42 l4 0 l-2 3 z" fill="#d9677a" />
        <path d="M107 45 q-3 4 -6 2 M107 45 q3 4 6 2" fill="none" stroke="#2a2420" strokeWidth="1.4" strokeLinecap="round" />
        <path d="M114 44 l14 -3 M114 47 l14 1 M100 44 l-12 -3 M100 47 l-12 1" stroke="#fff" strokeWidth="1" strokeLinecap="round" opacity=".8" />
      </g>
      {/* swatting paw, pivots at the shoulder */}
      <g className={`cat-paw ${swat ? "cat-paw-swat" : ""}`} style={{ transformOrigin: "84px 66px" }}>
        <rect x="80" y="60" width="34" height="12" rx="6" fill="#f08a34" />
        <circle cx="114" cy="66" r="8" fill="#fbd9b5" />
      </g>
    </svg>
  );
}
