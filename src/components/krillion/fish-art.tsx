import { useId, type CSSProperties } from "react";
import type { Fish } from "@/lib/krillion";

/**
 * One fish, drawn facing right. The tail, fins and tentacles move on their
 * own; set --swim (seconds per tail beat) on a parent to speed them up.
 * Rarer fish glow, shimmer and sparkle more.
 */
export function FishArt({ fish, width = 120, className = "", style, still = false }: {
  fish: Fish;
  width?: number;
  className?: string;
  style?: CSSProperties;
  still?: boolean;
}) {
  const raw = useId();
  const id = raw.replace(/[^a-zA-Z0-9]/g, "");
  const [back, belly, fin] = fish.colors;
  const sparkles = { epic: 4, legendary: 6, mythic: 9, secret: 12 }[fish.rarity as string] ?? 0;
  const top = fish.rarity === "mythic" || fish.rarity === "secret";

  return (
    <span
      className={`kr-fish kr-r-${fish.rarity} ${still ? "kr-still" : ""} relative inline-block ${className}`}
      style={{ width, height: width * 0.62, ...style }}
      aria-hidden="true"
    >
      {top && <span className="kr-aura" />}
      <svg viewBox="-70 -45 140 90" className="kr-body absolute inset-0 size-full overflow-visible">
        <defs>
          <linearGradient id={`${id}b`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={back} />
            <stop offset="0.55" stopColor={back} stopOpacity="0.92" />
            <stop offset="1" stopColor={belly} />
          </linearGradient>
          {fish.shape === "krill" && (
            <linearGradient id={`${id}k`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor={back} />
              <stop offset="0.5" stopColor={belly} />
              <stop offset="1" stopColor={fin} />
            </linearGradient>
          )}
          <clipPath id={`${id}c`}>
            <path d={bodyPath(fish)} />
          </clipPath>
        </defs>
        <Body fish={fish} id={id} />
      </svg>
      {(fish.rarity === "legendary" || top) && <span className="kr-shine" style={{ mask: maskFor(fish), WebkitMask: maskFor(fish) }} />}
      {Array.from({ length: sparkles }, (_, i) => (
        <span
          key={i}
          className="kr-sparkle"
          style={{
            left: `${10 + ((i * 37) % 80)}%`,
            top: `${(i * 53) % 90}%`,
            animationDelay: `${(i * 0.37) % 1.6}s`,
            color: fish.rarity === "secret" ? ["#14d9c4", "#ffffff", "#ffd25e", "#ff6ad5"][i % 4] : fish.rarity === "mythic" ? ["#ff6ad5", "#3cf0ff", "#fff27a"][i % 3] : fish.rarity === "legendary" ? "#ffe27a" : "#d7b8ff",
          }}
        />
      ))}
    </span>
  );
}

/** The outline of the main body, also used to clip stripes and spots. */
function bodyPath(fish: Fish) {
  switch (fish.shape) {
    case "puffer":
      return "M34 0 C34 -26 -26 -30 -30 -4 L-30 4 C-26 30 34 26 34 0 Z";
    case "squid":
      return "M46 0 C40 -12 0 -14 -24 -10 L-24 10 C0 14 40 12 46 0 Z";
    case "ray":
      return "M30 0 C18 -10 0 -40 -16 -40 C-10 -20 -24 -6 -26 0 C-24 6 -10 20 -16 40 C0 40 18 10 30 0 Z";
    case "eel":
      return "M50 0 C46 -9 20 -10 -10 -7 C-30 -5 -46 -3 -56 0 C-46 3 -30 5 -10 7 C20 10 46 9 50 0 Z";
    case "angler":
      return "M32 4 C32 -26 -4 -30 -24 -14 L-30 -4 L-30 4 L-24 14 C-4 28 32 28 32 4 Z";
    case "shark":
    case "hammerhead":
      return "M52 2 C40 -14 4 -16 -26 -8 L-40 -3 L-40 3 L-26 9 C4 15 36 14 52 2 Z";
    case "sword":
      return "M40 0 C30 -14 0 -15 -28 -7 L-36 -2 L-36 2 L-28 7 C0 15 30 14 40 0 Z";
    case "jelly":
      return "M-30 6 C-30 -30 30 -30 30 6 C20 10 -20 10 -30 6 Z";
    case "crab":
      return "M-30 4 C-30 -18 30 -18 30 4 C24 14 -24 14 -30 4 Z";
    case "octopus":
      return "M-20 -2 C-30 -36 30 -38 26 -4 C24 8 -16 10 -20 -2 Z";
    case "seahorse":
      return "M10 -34 C26 -36 30 -22 18 -18 C24 -6 20 10 10 18 C4 24 -6 22 -4 14 C-14 6 -10 -20 10 -34 Z";
    case "turtle":
      return "M-28 2 C-26 -22 22 -24 30 0 C22 12 -20 14 -28 2 Z";
    case "whale":
      return "M54 0 C50 -22 6 -26 -30 -12 L-48 -4 L-48 4 L-30 10 C6 22 50 18 54 0 Z";
    case "sunfish":
      return "M30 0 C30 -30 -24 -32 -26 -10 L-26 10 C-24 32 30 30 30 0 Z";
    case "boot":
      return "M-20 -30 L2 -30 L4 4 L34 8 C38 18 34 22 28 22 L-22 22 Z";
    case "bottle":
      return "M-34 -10 C-34 -14 -30 -14 -18 -14 L10 -14 C18 -14 22 -6 34 -6 L34 6 C22 6 18 14 10 14 L-18 14 C-30 14 -34 14 -34 10 Z";
    case "chest":
      return "M-32 -6 C-32 -26 32 -26 32 -6 L32 22 L-32 22 Z";
    case "krill":
      return "M40 -2 C36 -16 6 -20 -18 -14 C-30 -10 -38 -4 -42 2 C-34 8 -20 12 -4 12 C18 12 38 10 40 -2 Z";
    default: {
      const h = fish.id === "coelacanth" ? 18 : 16;
      return `M44 0 C34 ${-h - 2} -4 ${-h - 4} -30 ${-h / 2.5} L-34 -4 L-34 4 L-30 ${h / 2.5} C-4 ${h + 4} 34 ${h + 2} 44 0 Z`;
    }
  }
}

function maskFor(fish: Fish) {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='-70 -45 140 90'><path d='${bodyPath(fish)}'/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") center / 100% 100% no-repeat`;
}

function Eye({ x, y, r = 4.2, glow }: { x: number; y: number; r?: number; glow?: string }) {
  return (
    <g className="kr-eye">
      {glow && <circle cx={x} cy={y} r={r * 1.9} fill={glow} opacity="0.35" />}
      <circle cx={x} cy={y} r={r} fill="#fff" />
      <circle cx={x + r * 0.25} cy={y} r={r * 0.62} fill="#111" />
      <circle cx={x + r * 0.45} cy={y - r * 0.3} r={r * 0.22} fill="#fff" />
    </g>
  );
}

function Pattern({ fish, id }: { fish: Fish; id: string }) {
  if (!fish.stripes && !fish.spots) return null;
  return (
    <g clipPath={`url(#${id}c)`} opacity="0.7">
      {fish.stripes && [-22, -10, 2, 14, 26].map((x) => (
        <path key={x} d={`M${x} -30 q 4 10 0 18`} stroke={fish.stripes} strokeWidth="3" fill="none" strokeLinecap="round" />
      ))}
      {fish.spots && [[-14, -8], [-2, -11], [10, -9], [-20, 2], [4, -2], [18, -4], [-8, 6], [24, 4]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={fish.shape === "puffer" ? 2.4 : 1.6} fill={fish.spots} />
      ))}
    </g>
  );
}

function Body({ fish, id }: { fish: Fish; id: string }) {
  const [back, belly, fin] = fish.colors;
  const body = `url(#${id}b)`;
  const outline = { stroke: "rgb(0 0 0 / 0.25)", strokeWidth: 1.2 };

  switch (fish.shape) {
    case "puffer":
      return (
        <g className="kr-puff">
          <path className="kr-tail" d="M-28 0 L-44 -12 Q-40 0 -44 12 Z" fill={fin} />
          {Array.from({ length: 16 }, (_, i) => {
            const a = (i / 16) * Math.PI * 2;
            const x = Math.cos(a) * 30 + 2, y = Math.sin(a) * 26;
            return <path key={i} d={`M${x * 0.9} ${y * 0.9} L${x * 1.18} ${y * 1.18}`} stroke={fin} strokeWidth="2.2" strokeLinecap="round" />;
          })}
          <path d={bodyPath(fish)} fill={body} {...outline} />
          <Pattern fish={fish} id={id} />
          <path className="kr-fin" d="M2 6 q -10 6 -4 14 q 8 -4 4 -14 Z" fill={fin} />
          <Eye x={18} y={-6} r={6} />
          <path d="M31 6 q 3 2 0 4" stroke="#6b3b1e" strokeWidth="1.6" fill="none" />
        </g>
      );
    case "squid":
      return (
        <g>
          <g className="kr-tentacles">
            {[-7, -3, 1, 5, 9].map((y, i) => (
              <path key={i} d={`M-22 ${y * 0.8} C-38 ${y * 1.4} -48 ${y * 0.4} -${58 + (i % 2) * 8} ${y * 1.6}`} stroke={fin} strokeWidth="3.2" fill="none" strokeLinecap="round" />
            ))}
          </g>
          <path d={bodyPath(fish)} fill={body} {...outline} />
          <path className="kr-fin" d="M30 -6 L46 -16 L44 0 Z M30 6 L46 16 L44 0 Z" fill={fin} />
          <Pattern fish={fish} id={id} />
          <Eye x={-14} y={-2} r={5} />
        </g>
      );
    case "ray":
      return (
        <g className="kr-flap">
          <path className="kr-tail" d="M-24 0 L-66 3" stroke={back} strokeWidth="2.5" strokeLinecap="round" />
          <path d={bodyPath(fish)} fill={body} {...outline} />
          <path d="M18 -4 q 14 -2 14 -10 M18 4 q 14 2 14 10" stroke={back} strokeWidth="4" fill="none" strokeLinecap="round" />
          <path d="M-6 -6 q 10 6 0 12" stroke={belly} strokeWidth="2" fill="none" opacity="0.5" />
          <Eye x={20} y={-8} r={2.8} />
          <Eye x={20} y={8} r={2.8} />
        </g>
      );
    case "eel":
      return (
        <g className="kr-wave">
          <path d="M44 -8 C20 -16 -20 -12 -58 -2" stroke={fin} strokeWidth="5" fill="none" strokeLinecap="round" className="kr-crest" />
          <path d={bodyPath(fish)} fill={body} {...outline} />
          <path d="M42 -6 l6 -16 M38 -7 l2 -14 M34 -8 l-2 -14" stroke={fin} strokeWidth="2.4" strokeLinecap="round" />
          <path className="kr-tail" d="M-54 0 L-68 -5 L-66 5 Z" fill={fin} />
          <Eye x={40} y={-2} r={3.6} />
        </g>
      );
    case "angler":
      return (
        <g>
          <path className="kr-tail" d="M-28 0 L-46 -14 L-42 0 L-46 14 Z" fill={fin} />
          <path d={bodyPath(fish)} fill={body} {...outline} />
          <path className="kr-fin" d="M-4 14 q -8 10 -14 6 q 4 -6 14 -6 Z" fill={fin} />
          <path d="M8 -24 C14 -42 40 -44 44 -26" stroke={fin} strokeWidth="2" fill="none" />
          <circle className="kr-bulb" cx="44" cy="-24" r="4.5" fill="#bfffef" />
          <path d="M18 6 L32 4 L32 16 Z" fill="#1b1220" />
          {[20, 24, 28].map((x) => <path key={x} d={`M${x} 5 l1.5 4 l1.5 -4`} fill="#fff" />)}
          <Eye x={12} y={-8} r={3.4} glow="#9fffe0" />
        </g>
      );
    case "shark":
    case "hammerhead":
      return (
        <g>
          <path className="kr-tail" d="M-38 0 L-58 -20 Q-50 -2 -54 0 Q-50 4 -56 14 Z" fill={fin} />
          <path d="M-4 -12 L4 -30 L14 -12 Z" fill={fin} />
          <path d={bodyPath(fish)} fill={body} {...outline} />
          <Pattern fish={fish} id={id} />
          <path className="kr-fin" d="M8 8 L-6 22 L18 10 Z" fill={fin} />
          {[22, 26, 30].map((x) => <path key={x} d={`M${x} -2 l-2 7`} stroke="rgb(0 0 0 / 0.3)" strokeWidth="1.2" />)}
          {fish.shape === "hammerhead" ? (
            <>
              <path d="M44 -18 C52 -18 54 -12 52 2 C54 16 52 22 44 22 L40 2 Z" fill={back} {...outline} />
              <Eye x={47} y={-15} r={2.6} />
              <Eye x={47} y={19} r={2.6} />
            </>
          ) : (
            <Eye x={38} y={-3} r={3.6} glow={fish.id === "ghost-shark" ? "#c7d4ff" : undefined} />
          )}
          <path d="M44 6 q -6 3 -10 1" stroke="rgb(0 0 0 / 0.35)" strokeWidth="1.2" fill="none" />
        </g>
      );
    case "sword":
      return (
        <g>
          <path className="kr-tail" d="M-34 0 L-56 -22 Q-46 0 -56 22 Z" fill={fin} />
          <path className="kr-sail" d="M-18 -10 C-10 -40 20 -36 22 -12 Z" fill={fin} opacity="0.9" />
          <path d={bodyPath(fish)} fill={body} {...outline} />
          <path d="M38 -2 L72 -1 L38 3 Z" fill={back} />
          <path className="kr-fin" d="M10 8 L-2 22 L18 10 Z" fill={fin} />
          <Eye x={30} y={-3} r={3.6} />
        </g>
      );
    case "jelly":
      return (
        <g className="kr-puff">
          <g className="kr-tentacles">
            {[-22, -12, -2, 8, 18].map((x, i) => (
              <path key={x} d={`M${x} 6 C${x - 6} 20 ${x + 6} 30 ${x - 2} ${42 + (i % 2) * 6}`} stroke={fin} strokeWidth="2" fill="none" strokeLinecap="round" opacity="0.8" />
            ))}
          </g>
          <path d={bodyPath(fish)} fill={body} opacity="0.85" {...outline} />
          <path d="M-18 -4 C-12 -22 12 -22 18 -4" stroke="#fff" strokeWidth="2" fill="none" opacity="0.6" />
          {[[-10, -6], [0, -10], [10, -6]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="3" fill={fin} opacity="0.7" />)}
        </g>
      );
    case "crab":
      return (
        <g>
          <g className="kr-legs">
            {[-22, -14, 14, 22].map((x) => <path key={x} d={`M${x} 8 l${x < 0 ? -10 : 10} 12`} stroke={fin} strokeWidth="3" strokeLinecap="round" />)}
          </g>
          <path className="kr-fin" d="M-26 -6 L-40 -22 M26 -6 L40 -22" stroke={fin} strokeWidth="4" strokeLinecap="round" />
          <path d="M-46 -30 C-50 -20 -36 -14 -34 -22 L-40 -24 Z M46 -30 C50 -20 36 -14 34 -22 L40 -24 Z" fill={back} {...outline} />
          <path d={bodyPath(fish)} fill={body} {...outline} />
          <path d="M-6 -14 l0 -10 M6 -14 l0 -10" stroke={fin} strokeWidth="2" />
          <Eye x={-6} y={-24} r={3} />
          <Eye x={6} y={-24} r={3} />
        </g>
      );
    case "octopus":
      return (
        <g>
          <g className="kr-tentacles">
            {[-18, -10, -2, 6, 14, 22].map((x, i) => (
              <path key={x} d={`M${x * 0.8} 4 C${x - 10} 18 ${x + 8} 26 ${x - 6 + (i % 2) * 10} 40`} stroke={fin} strokeWidth="5" fill="none" strokeLinecap="round" />
            ))}
          </g>
          <path d={bodyPath(fish)} fill={body} {...outline} />
          <Pattern fish={fish} id={id} />
          <Eye x={-4} y={-6} r={4.4} />
          <Eye x={12} y={-6} r={4.4} />
        </g>
      );
    case "seahorse":
      return (
        <g className="kr-wave">
          <path className="kr-tail" d="M-4 14 C-14 30 6 40 10 30 C12 24 4 24 4 28" stroke={back} strokeWidth="6" fill="none" strokeLinecap="round" />
          <path d={bodyPath(fish)} fill={body} {...outline} />
          <path d="M24 -30 L40 -28 L38 -22 L22 -22 Z" fill={back} {...outline} />
          <path className="kr-fin" d="M-6 -6 C-18 -10 -18 4 -8 2 Z" fill={fin} />
          {[-20, -10, 0, 10].map((y) => <path key={y} d={`M${y < 0 ? 2 : 6} ${y} l10 0`} stroke={fin} strokeWidth="1.4" opacity="0.6" />)}
          <path d="M8 -36 l2 -8 l4 6 l2 -8 l3 9" stroke={fin} strokeWidth="1.6" fill="none" />
          <Eye x={18} y={-27} r={3.2} />
        </g>
      );
    case "turtle":
      return (
        <g>
          <path className="kr-fin" d="M14 6 C24 18 34 20 36 14 C30 10 22 6 14 6 Z M-14 6 C-20 18 -30 20 -34 14 C-28 10 -20 6 -14 6 Z" fill={fin} />
          <path className="kr-tail" d="M-26 2 L-38 6 L-28 8 Z" fill={fin} />
          <path d="M28 -4 C36 -10 48 -8 48 0 C48 6 38 8 28 4 Z" fill={fin} {...outline} />
          <path d={bodyPath(fish)} fill={body} {...outline} />
          <path d="M-14 -16 L0 -8 L14 -16 M-20 0 L-6 -8 L8 -8 L22 0 M-6 -8 L-8 6 M8 -8 L10 6" stroke={belly} strokeWidth="1.6" fill="none" opacity="0.7" />
          <Eye x={42} y={-3} r={2.6} />
        </g>
      );
    case "whale":
      return (
        <g>
          <path className="kr-tail" d="M-44 0 L-66 -16 Q-58 0 -66 16 Z" fill={fin} />
          {fish.id === "orca" && <path d="M-6 -14 L0 -40 L12 -16 Z" fill={fin} />}
          {fish.id !== "orca" && <path d="M-10 -16 L-4 -24 L6 -17 Z" fill={fin} />}
          <path d={bodyPath(fish)} fill={body} {...outline} />
          <Pattern fish={fish} id={id} />
          {fish.id === "orca" && <path d="M30 -10 C36 -14 42 -12 40 -6 C36 -4 32 -6 30 -10 Z M-12 6 C4 4 20 10 30 14 C14 18 -4 14 -12 6 Z" fill={belly} />}
          {fish.id === "narwhal" && <path d="M52 -2 L88 -10 L52 2 Z" fill="#f3ead2" stroke="#c9b98a" strokeWidth="0.8" />}
          <path className="kr-fin" d="M12 8 C6 20 -6 22 -8 16 C0 14 6 10 12 8 Z" fill={fin} />
          <path d="M40 8 C34 12 24 12 18 10" stroke="rgb(0 0 0 / 0.3)" strokeWidth="1.2" fill="none" />
          <Eye x={36} y={-2} r={2.8} glow={fish.id === "moon-whale" ? "#fff8d6" : undefined} />
        </g>
      );
    case "sunfish":
      return (
        <g>
          <path className="kr-fin" d="M-4 -26 L2 -52 L12 -26 Z M-4 26 L2 52 L12 26 Z" fill={fin} />
          <path d="M-26 -10 C-34 -6 -34 6 -26 10 Z" fill={fin} />
          <path d={bodyPath(fish)} fill={body} {...outline} />
          <path d="M-14 -20 C-18 0 -18 0 -14 20" stroke={belly} strokeWidth="1.4" fill="none" opacity="0.6" />
          <Eye x={18} y={-6} r={3.4} />
          <path d="M28 4 q 2 2 0 4" stroke="rgb(0 0 0 / 0.4)" strokeWidth="1.4" fill="none" />
        </g>
      );
    case "boot":
      return (
        <g className="kr-flap">
          <path d={bodyPath(fish)} fill={body} {...outline} />
          <path d="M-22 16 L30 16" stroke={fin} strokeWidth="5" />
          {[-24, -18, -12].map((y) => <path key={y} d={`M-8 ${y} l10 0`} stroke="#d9c7a0" strokeWidth="1.4" />)}
          <path d="M14 0 C18 -8 26 -6 22 2" stroke="#4fa24a" strokeWidth="2" fill="none" />
        </g>
      );
    case "bottle":
      return (
        <g className="kr-flap">
          <path d={bodyPath(fish)} fill={back} opacity="0.75" {...outline} />
          <rect x="34" y="-5" width="8" height="10" rx="2" fill={fin} />
          <path d="M-24 -6 L8 -6 L8 6 L-24 6 Z" fill="#f4ead2" stroke="#c8a26a" strokeWidth="0.8" />
          <path d="M-20 -2 L4 -2 M-20 2 L0 2" stroke="#9c8a66" strokeWidth="0.8" />
          <path d="M-28 -10 L20 -10" stroke="#fff" strokeWidth="1.6" opacity="0.6" />
        </g>
      );
    case "chest":
      return (
        <g className="kr-flap">
          <path d={bodyPath(fish)} fill={body} {...outline} />
          <path d="M-32 -6 L32 -6" stroke={fin} strokeWidth="4" />
          <path d="M-20 -24 L-20 22 M20 -24 L20 22" stroke={fin} strokeWidth="3" />
          <rect x="-5" y="-10" width="10" height="12" rx="2" fill={fin} stroke="#8a6a10" strokeWidth="1" />
          {[[-12, -26], [4, -30], [16, -26]].map(([x, y], i) => <circle key={i} className="kr-star" cx={x} cy={y} r="2" fill="#ffe27a" style={{ animationDelay: `${i * 0.3}s` }} />)}
        </g>
      );
    case "krill":
      return (
        <g>
          <g className="kr-tail">
            <path d="M-40 2 L-62 -12 L-58 2 L-64 16 Z" fill={`url(#${id}k)`} />
          </g>
          <g className="kr-legs">
            {[-24, -14, -4, 6, 16, 26].map((x, i) => (
              <path key={x} d={`M${x} 10 q ${-4 + (i % 2) * 2} 12 -8 16`} stroke={fin} strokeWidth="2" fill="none" strokeLinecap="round" />
            ))}
          </g>
          <path d={bodyPath(fish)} fill={`url(#${id}k)`} {...outline} />
          {[-28, -16, -4, 8, 20].map((x) => <path key={x} d={`M${x} -15 q 4 13 0 26`} stroke="rgb(255 255 255 / 0.45)" strokeWidth="1.6" fill="none" />)}
          {[[-20, -6], [0, -10], [14, 2], [-8, 4], [26, -8]].map(([x, y], i) => (
            <circle key={i} className="kr-star" cx={x} cy={y} r="1.4" fill="#fff" style={{ animationDelay: `${i * 0.3}s` }} />
          ))}
          <path className="kr-antenna" d="M38 -6 C56 -30 70 -30 78 -40 M36 -8 C50 -40 58 -40 60 -52" stroke={belly} strokeWidth="1.6" fill="none" strokeLinecap="round" />
          <path d="M28 -18 l4 -10 l4 8 l4 -10 l4 10 l4 -8 l2 10 Z" fill="#ffe27a" stroke="#d99a00" strokeWidth="0.8" />
          <Eye x={30} y={-4} r={5} glow="#3cf0ff" />
        </g>
      );
    default:
      return (
        <g>
          <path className="kr-tail" d="M-32 0 L-52 -16 Q-44 0 -52 16 Z" fill={fin} />
          <path d={fish.id === "coelacanth" ? "M-14 -14 C-8 -32 10 -30 12 -16 Z" : "M-16 -14 C-8 -26 10 -24 14 -15 Z"} fill={fin} />
          <path d={bodyPath(fish)} fill={body} {...outline} />
          <Pattern fish={fish} id={id} />
          {fish.id === "coelacanth" && <path d="M-26 10 q -6 12 -16 12 q 6 -10 16 -12 Z" fill={fin} />}
          <path className="kr-fin" d="M12 6 q -12 4 -14 14 q 10 -2 14 -14 Z" fill={fin} />
          <path d="M18 -12 q 4 12 0 22" stroke="rgb(0 0 0 / 0.2)" strokeWidth="1.2" fill="none" />
          <Eye x={30} y={-4} r={3.8} />
          <path d="M43 2 q -4 2 -7 1" stroke="rgb(0 0 0 / 0.4)" strokeWidth="1.2" fill="none" />
        </g>
      );
  }
}
