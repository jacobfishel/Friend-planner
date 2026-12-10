/**
 * Each person's little animated anime guy, drawn from their id so it's always
 * the same one. Used in place of names around the app; the name stays in the
 * label for screen readers and shows when you hover or tap.
 */

const SKIN = { light: "#ffe2cb", tan: "#e8b48a", brown: "#cf9468" };
const EYES = ["#3b2a22", "#2f4f6b", "#3f5f3a", "#4a3a2a"];

/** Natural hair colors, as [hair, darker shade]. */
const HAIR = {
  black: ["#2b2522", "#17120f"],
  darkBrown: ["#4a3123", "#33211a"],
  brown: ["#7a4b2c", "#5a361f"],
  sandy: ["#c99a55", "#a57a3d"],
} as const;

type Look = { skin: keyof typeof SKIN; hair: keyof typeof HAIR; style: number };

/**
 * The crew, as they asked to be drawn. Matched by first name, so it works for
 * their real accounts and the made-up preview people alike.
 */
const CREW: Record<string, Look> = {
  jacob: { skin: "light", hair: "brown", style: 0 },
  andrew: { skin: "light", hair: "sandy", style: 1 },
  bllard: { skin: "light", hair: "sandy", style: 1 },
  jullian: { skin: "tan", hair: "black", style: 2 },
  julian: { skin: "tan", hair: "black", style: 2 },
  romel: { skin: "tan", hair: "black", style: 3 },
  dario: { skin: "brown", hair: "darkBrown", style: 4 },
};

/** A small, steady number from a string, so the same person always looks the same. */
function hash(text: string) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

function lookFor(id: string, name: string): Look {
  const known = CREW[name.trim().split(/\s+/)[0]?.toLowerCase() ?? ""];
  if (known) return known;
  const h = hash(id);
  const skins = Object.keys(SKIN) as Look["skin"][];
  const hairs = Object.keys(HAIR) as Look["hair"][];
  return { skin: skins[h % skins.length], hair: hairs[(h >>> 4) % hairs.length], style: (h >>> 8) % 5 };
}

export type MateProps = { id: string; name: string; color: string; size?: number; className?: string; label?: boolean };

export function Mate({ id, name, size = 36, className = "", label = true }: MateProps) {
  const h = hash(id);
  const look = lookFor(id, name);
  const skin = SKIN[look.skin];
  const [hair, shade] = HAIR[look.hair];
  const eye = EYES[(h >>> 3) % EYES.length];
  const happy = (h >>> 6) % 5 === 0;
  const mouth = (h >>> 9) % 3;
  // Everyone moves a little out of step with everyone else.
  const delay = { animationDelay: `-${(h % 2400) / 1000}s` };

  return (
    <span
      role={label ? "img" : undefined}
      aria-label={label ? name : undefined}
      aria-hidden={label ? undefined : true}
      data-name={name}
      tabIndex={label ? 0 : undefined}
      className={`mate ${label ? "named" : ""} relative inline-grid shrink-0 place-items-center ${className}`}
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 64 64" className="mate-bob size-full overflow-visible" style={delay}>
        {/* neck and shirt collar */}
        <path d="M27 50 h10 v6 h-10 Z" fill={skin} />
        <path d="M18 62 Q20 54 27 53 L32 57 L37 53 Q44 54 46 62 Z" fill="#4f7a5e" />

        {/* head and ears */}
        <ellipse cx="14.5" cy="38" rx="2.6" ry="3.6" fill={skin} />
        <ellipse cx="49.5" cy="38" rx="2.6" ry="3.6" fill={skin} />
        <path d="M14 34 Q14 54 32 54 Q50 54 50 34 Q50 18 32 18 Q14 18 14 34 Z" fill={skin} />

        {/* hair: a shared cap, then each style's own fringe and top */}
        <path d="M13 36 Q11 14 32 13 Q53 14 51 36 L49 30 Q47 22 32 21 Q17 22 15 30 Z" fill={shade} />
        {look.style === 0 && (
          // spiky
          <path d="M13 34 L10 22 L17 24 L14 11 L24 17 L26 5 L33 14 L40 4 L42 16 L51 10 L48 23 L55 22 L51 34 L47 26 L42 31 L38 24 L33 30 L28 24 L23 31 L18 26 Z" fill={hair} />
        )}
        {look.style === 1 && (
          // swept to one side
          <path d="M13 35 Q11 13 33 12 Q53 13 51 33 L47 25 Q40 30 26 29 Q32 26 34 22 Q26 27 17 27 Z" fill={hair} />
        )}
        {look.style === 2 && (
          <>
            {/* messy, with one strand that won't lie down */}
            <path d="M13 35 Q11 14 32 13 Q53 14 51 35 L48 27 L44 32 L41 25 L36 30 L33 23 L29 30 L25 24 L21 31 L17 26 Z" fill={hair} />
            <path className="mate-sway" style={{ ...delay, transformOrigin: "32px 14px" }} d="M32 14 Q27 3 34 2 Q41 2 37 8" fill="none" stroke={hair} strokeWidth="3" strokeLinecap="round" />
          </>
        )}
        {look.style === 3 && (
          <>
            {/* short, with a sporty headband */}
            <path d="M13 34 Q11 13 32 12 Q53 13 51 34 L49 26 L44 28 L40 22 L35 27 L30 21 L25 27 L20 23 L16 28 Z" fill={hair} />
            <path d="M14 27 Q32 19 50 27 L50 31 Q32 23 14 31 Z" fill="#c8553d" />
          </>
        )}
        {look.style === 4 && (
          // tall and fluffy
          <path d="M12 35 Q8 18 18 12 Q20 4 30 6 Q36 0 44 6 Q54 8 52 20 Q56 26 52 35 L49 27 L44 31 L41 24 L36 29 L32 22 L28 29 L24 23 L19 30 L16 25 Z" fill={hair} />
        )}

        {/* eyebrows */}
        <path d="M21 31.5 L29 30.5 M35 30.5 L43 31.5" stroke={shade} strokeWidth="2" strokeLinecap="round" />

        {/* eyes: big and shiny, or happy arcs */}
        {happy ? (
          <g fill="none" stroke={eye} strokeWidth="2.4" strokeLinecap="round">
            <path d="M22 40 Q25.5 35 29 40" />
            <path d="M35 40 Q38.5 35 42 40" />
          </g>
        ) : (
          <g className="mate-blink" style={delay}>
            <ellipse cx="25.5" cy="39" rx="3.6" ry="4.6" fill={eye} />
            <ellipse cx="38.5" cy="39" rx="3.6" ry="4.6" fill={eye} />
            <circle cx="24.2" cy="37.2" r="1.5" fill="#fff" />
            <circle cx="37.2" cy="37.2" r="1.5" fill="#fff" />
            <circle cx="26.8" cy="41.2" r="0.7" fill="#fff" />
            <circle cx="39.8" cy="41.2" r="0.7" fill="#fff" />
          </g>
        )}

        {/* blush and mouth */}
        <ellipse cx="20.5" cy="45.5" rx="3" ry="1.6" fill="#f29aa8" opacity=".45" />
        <ellipse cx="43.5" cy="45.5" rx="3" ry="1.6" fill="#f29aa8" opacity=".45" />
        {mouth === 0 && <path d="M28.5 47 Q32 50.5 35.5 47" fill="none" stroke="#6b3a30" strokeWidth="1.6" strokeLinecap="round" />}
        {mouth === 1 && <path d="M28 46.5 Q32 52 36 46.5 Z" fill="#8f3b34" />}
        {mouth === 2 && <path d="M29 47.5 Q33 49 36 46.5" fill="none" stroke="#6b3a30" strokeWidth="1.6" strokeLinecap="round" />}
      </svg>
    </span>
  );
}

/** A row of characters, for lists of people. */
export function Mates({ people, size }: { people: Omit<MateProps, "size">[]; size?: number }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      {people.map((p) => <Mate key={p.id} {...p} size={size} />)}
    </span>
  );
}
