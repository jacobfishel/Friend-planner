"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";

type Spot = { x: number; y: number };
/** What the cat is up to: walking in, sizing up the button, winding up, swatting, showing off, or leaving. */
type Mood = "walk" | "peek" | "windup" | "swat" | "proud" | "leave";
type Cat = { x: number; y: number; facing: "right" | "left"; mood: Mood };

const CAT_W = 150;
const CAT_H = 120;
const STEP_MS = 650;
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

/**
 * The Cheese button, shaped like a hand flipping you off. Push it and a little
 * orange cat trots in, sizes it up, winds up, swats it somewhere else on the
 * screen, shows off for a second, and trots away.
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

    // The cat comes in from whichever side is closer, and stops with its paw at the button.
    const fromLeft = box.left + w / 2 < innerWidth / 2;
    const offscreen = fromLeft ? -CAT_W - 30 : innerWidth + 30;
    const beside = fromLeft ? box.left - CAT_W * 0.88 : box.right - CAT_W * 0.12;
    const y = Math.max(40, Math.min(innerHeight - CAT_H - 4, box.top + h * 0.45 - CAT_H * 0.63));
    const toward = fromLeft ? "right" : "left";
    const away = fromLeft ? "left" : "right";
    const at = (mood: Mood, x = beside, facing: Cat["facing"] = toward) => setCat({ x, y, facing, mood });

    at("walk", offscreen);
    await wait(30);
    at("walk");
    await wait(STEP_MS + 20);
    at("peek");
    await wait(520);
    at("windup");
    await wait(260);
    at("swat");
    await wait(90);
    setFlying(true);
    setSpot(next);
    await wait(420);
    at("proud");
    await wait(900);
    at("leave", beside, away);
    await wait(40);
    at("leave", offscreen, away);
    await wait(STEP_MS);
    setFlying(false);
    setCat(null);
    busy.current = false;
  }

  const theButton = (
    <button
      ref={button}
      type="button"
      onClick={push}
      aria-label={pushes ? `Cheese (pushed ${pushes} ${pushes === 1 ? "time" : "times"})` : "Cheese"}
      style={spot ? { position: "fixed", left: spot.x, top: spot.y, zIndex: 60 } : undefined}
      className={`cheese block h-[126px] w-[84px] drop-shadow-[0_6px_6px_rgb(0_0_0/0.18)] ${
        flying ? "tumble transition-[left,top] duration-700 ease-[cubic-bezier(.2,.9,.3,1.2)]" : ""
      }`}
    >
      <CheeseHand />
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
                transition: cat.mood === "walk" || cat.mood === "leave" ? `left ${STEP_MS}ms cubic-bezier(.45,.05,.35,1)` : "none",
              }}
            >
              <OrangeCat facing={cat.facing} mood={cat.mood} />
              {(cat.mood === "peek" || cat.mood === "proud") && (
                <span
                  className="cat-bubble absolute -top-7 rounded-full bg-white px-2.5 py-0.5 text-sm font-bold whitespace-nowrap text-[#b85a1c] shadow-md"
                  style={cat.facing === "right" ? { right: -4 } : { left: -4 }}
                >
                  {cat.mood === "peek" ? "?!" : "mrrp! ♥"}
                </span>
              )}
              {cat.mood === "proud" &&
                [0, 1, 2].map((i) => (
                  <span
                    key={i}
                    className={`cat-love cat-love-${i} absolute text-lg text-[#ec5b7a]`}
                    style={cat.facing === "right" ? { right: `${8 + i * 14}%` } : { left: `${8 + i * 14}%` }}
                  >
                    ♥
                  </span>
                ))}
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

/** A glossy yellow emoji-style fist with the middle finger up, and "Cheese" written small along it. */
function CheeseHand() {
  const id = useId().replace(/:/g, "");
  const shade = "rgb(196 112 0 / .35)";
  return (
    <svg viewBox="0 0 100 150" className="size-full overflow-visible">
      <defs>
        <linearGradient id={`${id}-fist`} x1="0" y1="0" x2=".35" y2="1">
          <stop offset="0" stopColor="#ffd84f" />
          <stop offset=".6" stopColor="#fdbd2c" />
          <stop offset="1" stopColor="#f0a01a" />
        </linearGradient>
        <linearGradient id={`${id}-finger`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#f6ac1f" />
          <stop offset=".45" stopColor="#ffd44a" />
          <stop offset="1" stopColor="#f2a31c" />
        </linearGradient>
        <radialGradient id={`${id}-glow`} cx=".55" cy=".45" r=".5">
          <stop offset="0" stopColor="#ffe68a" stopOpacity=".9" />
          <stop offset="1" stopColor="#ffe68a" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* the middle finger */}
      <rect x="40" y="4" width="20.5" height="72" rx="10.25" fill={`url(#${id}-finger)`} />

      {/* fist, thumb and wrist as one soft shape */}
      <path
        d="M40 62 C36 53 24 53 22 61 C20.5 66 20.5 71 21.5 74 C12 72 7.5 81 10 93 C12 104 19 111 26 116 L24 139 Q51 146 78 139 L76 116 C84 108 88.5 96 87.5 80 C87 70 84.5 63.5 78.5 60.5 C74.5 57 68 57.5 65 61 C63.5 57.5 61.5 57 60.5 58 L60.5 64 L40 64 Z"
        fill={`url(#${id}-fist)`}
      />
      <ellipse cx="54" cy="94" rx="26" ry="30" fill={`url(#${id}-glow)`} />

      {/* soft creases where the folded fingers and thumb meet */}
      <path d="M40 63 C40 72 40.5 80 42 86" fill="none" stroke={shade} strokeWidth="1.6" strokeLinecap="round" />
      <path d="M60.5 63 C61 70 64 76 66 80" fill="none" stroke={shade} strokeWidth="1.4" strokeLinecap="round" />
      <path d="M21.5 74 C25 80 28 92 33 100" fill="none" stroke={shade} strokeWidth="1.6" strokeLinecap="round" />
      <path d="M26 116 Q51 122 76 116" fill="none" stroke="rgb(196 112 0 / .25)" strokeWidth="1.4" strokeLinecap="round" />
      {/* a little shine on the knuckles and fingertip */}
      <ellipse cx="29" cy="60" rx="4" ry="2.4" fill="#fff3c4" opacity=".55" />
      <ellipse cx="47" cy="12" rx="2.6" ry="4.5" fill="#fff3c4" opacity=".5" />

      {/* the word, small and centered on the finger */}
      <text
        x="50.25" y="34" transform="rotate(-90 50.25 34)"
        textAnchor="middle" dominantBaseline="central"
        fontSize="9" fontWeight="700" fill="#9a5200" style={{ letterSpacing: "0.06em" }}
      >
        Cheese
      </text>
    </svg>
  );
}

/** A chubby orange tabby with big shiny eyes, drawn facing right. */
function OrangeCat({ facing, mood }: { facing: "right" | "left"; mood: Mood }) {
  const fur = "#f2903a", dark = "#cf6a1c", cream = "#fde3c4", ink = "#2a2420";
  const moving = mood === "walk" || mood === "leave";
  const eyes =
    mood === "swat" ? (
      // squeezed shut: > <
      <path d="M93 40 L101 45 L93 50 M127 40 L119 45 L127 50" fill="none" stroke={ink} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    ) : mood === "proud" ? (
      // happy ^ ^
      <path d="M92 48 Q97.5 40 103 48 M117 48 Q122.5 40 128 48" fill="none" stroke={ink} strokeWidth="2.6" strokeLinecap="round" />
    ) : (
      <g className="cat-blink">
        <ellipse cx="97.5" cy="45" rx={mood === "windup" ? 6 : 5.5} ry={mood === "windup" ? 6 : 7} fill={ink} />
        <ellipse cx="122.5" cy="45" rx={mood === "windup" ? 6 : 5.5} ry={mood === "windup" ? 6 : 7} fill={ink} />
        <circle cx="95.5" cy="42" r="2.3" fill="#fff" />
        <circle cx="120.5" cy="42" r="2.3" fill="#fff" />
        <circle cx="99.5" cy="48" r="1" fill="#fff" />
        <circle cx="124.5" cy="48" r="1" fill="#fff" />
      </g>
    );

  return (
    <svg
      viewBox="0 0 150 120"
      className={`size-full overflow-visible drop-shadow-md ${moving ? "cat-walking" : ""} cat-${mood}`}
      style={{ transform: facing === "left" ? "scaleX(-1)" : undefined }}
    >
      {/* tail, always swishing */}
      <path className="cat-tail" d="M32 86 C 12 84, 6 58, 18 44 C 24 38, 30 44, 24 48" fill="none" stroke={fur} strokeWidth="10" strokeLinecap="round" />
      <path className="cat-tail" d="M18 44 C 24 38, 30 44, 24 48" fill="none" stroke={dark} strokeWidth="10" strokeLinecap="round" />

      {/* back legs */}
      <g className="cat-leg cat-leg-a"><rect x="38" y="88" width="15" height="26" rx="7.5" fill={dark} /><ellipse cx="45.5" cy="113" rx="8" ry="4" fill={cream} /></g>
      <g className="cat-leg cat-leg-b"><rect x="58" y="90" width="15" height="24" rx="7.5" fill={dark} /><ellipse cx="65.5" cy="113" rx="8" ry="4" fill={cream} /></g>

      {/* body */}
      <ellipse cx="66" cy="84" rx="36" ry="24" fill={fur} />
      <path d="M50 62 q5 11 0 22 M63 60 q5 12 0 24 M76 61 q5 11 0 22" fill="none" stroke={dark} strokeWidth="4.5" strokeLinecap="round" />
      <ellipse cx="80" cy="94" rx="16" ry="10" fill={cream} />

      {/* front leg */}
      <g className="cat-leg cat-leg-b"><rect x="82" y="92" width="15" height="22" rx="7.5" fill={fur} /><ellipse cx="89.5" cy="113" rx="8" ry="4" fill={cream} /></g>

      {/* head */}
      <g className="cat-head">
        <path d="M86 34 L86 6 L106 22 Z" fill={fur} />
        <path d="M90 26 L90.5 13 L100 21 Z" fill="#f7a9b8" />
        <g className="cat-ear">
          <path d="M116 21 L136 4 L138 34 Z" fill={fur} />
          <path d="M121 21 L133 12 L134 27 Z" fill="#f7a9b8" />
        </g>
        <ellipse cx="110" cy="48" rx="32" ry="28" fill={fur} />
        <path d="M104 22 q2 6 0 10 M110 21 q2 7 0 11 M116 22 q2 6 0 10" fill="none" stroke={dark} strokeWidth="3" strokeLinecap="round" />
        <ellipse cx="110" cy="61" rx="14" ry="9.5" fill={cream} />
        {eyes}
        <ellipse cx="88.5" cy="56" rx="5" ry="3" fill="#f59aa9" opacity=".7" />
        <ellipse cx="131.5" cy="56" rx="5" ry="3" fill="#f59aa9" opacity=".7" />
        <path d="M107.5 56 L112.5 56 L110 59 Z" fill="#e2687f" />
        {mood === "proud" || mood === "peek" ? (
          <path d="M104 61 Q107 65 110 61 Q113 65 116 61" fill="#a63c3c" stroke={ink} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        ) : (
          <path d="M104 61 Q107 64 110 61 Q113 64 116 61" fill="none" stroke={ink} strokeWidth="1.4" strokeLinecap="round" />
        )}
        <path d="M124 60 l15 -4 M124 63 l15 1 M96 60 l-15 -4 M96 63 l-15 1" stroke="#fff" strokeWidth="1.1" strokeLinecap="round" opacity=".85" />
      </g>

      {/* swatting arm with a pink-bean paw, pivoting at the shoulder */}
      <g className="cat-paw" style={{ transformOrigin: "96px 78px" }}>
        <rect x="92" y="71" width="38" height="14" rx="7" fill={fur} />
        <circle cx="131" cy="78" r="9.5" fill={cream} />
        <ellipse cx="130" cy="79" rx="3.6" ry="3" fill="#f59aa9" />
        <circle cx="135.5" cy="72.5" r="2.1" fill="#f59aa9" />
        <circle cx="138.5" cy="78" r="2.1" fill="#f59aa9" />
        <circle cx="135.5" cy="83.5" r="2.1" fill="#f59aa9" />
      </g>

      {/* whoosh lines and a little burst when the paw lands */}
      {mood === "swat" && (
        <g className="cat-pow">
          <path d="M120 56 q14 4 22 16 M114 50 q18 2 30 14" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M146 64 l4 7 7 -2 -4 6 6 5 -8 0 -1 8 -5 -6 -6 4 1 -8 -7 -3 8 -2 z" fill="#ffd24a" stroke="#f0a020" strokeWidth="1" />
        </g>
      )}
    </svg>
  );
}
