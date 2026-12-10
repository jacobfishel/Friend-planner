/**
 * Each person's little animated anime guy, drawn from their id so it's always
 * the same one. Used in place of names around the app; the name stays in the
 * label for screen readers and shows when you hover or tap.
 */

const SKIN = { light: "#ffe2cb", tan: "#e8b48a", brown: "#cf9468" };
const EYES = { blue: "#3d7fd1", green: "#3f9a62", brown: "#8a5530", amber: "#b9772e", hazel: "#7a6a2e" };

/** Natural hair colors, as [hair, darker shade]. */
const HAIR = {
  black: ["#2b2522", "#17120f"],
  darkBrown: ["#4a3123", "#33211a"],
  brown: ["#7a4b2c", "#5a361f"],
  sandy: ["#c99a55", "#a57a3d"],
  surf: ["#8a5a32", "#5e3b20"],
} as const;

type Look = { skin: keyof typeof SKIN; hair: keyof typeof HAIR; eyes: keyof typeof EYES; style: number };

/**
 * The crew, as they asked to be drawn. Matched by first name, so it works for
 * their real accounts and the made-up preview people alike.
 */
const CREW: Record<string, Look> = {
  jacob: { skin: "light", hair: "brown", eyes: "brown", style: 0 },
  andrew: { skin: "light", hair: "surf", eyes: "blue", style: 5 },
  bllard: { skin: "light", hair: "surf", eyes: "blue", style: 5 },
  jullian: { skin: "tan", hair: "black", eyes: "brown", style: 2 },
  julian: { skin: "tan", hair: "black", eyes: "brown", style: 2 },
  romel: { skin: "tan", hair: "black", eyes: "amber", style: 3 },
  dario: { skin: "brown", hair: "darkBrown", eyes: "hazel", style: 4 },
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
  const eyes = Object.keys(EYES) as Look["eyes"][];
  return { skin: skins[h % skins.length], hair: hairs[(h >>> 4) % hairs.length], eyes: eyes[(h >>> 3) % eyes.length], style: (h >>> 8) % 5 };
}

export type MateProps = { id: string; name: string; color: string; size?: number | string; className?: string; label?: boolean };

export function Mate({ id, name, size = 36, className = "", label = true }: MateProps) {
  const h = hash(id);
  const look = lookFor(id, name);
  const skin = SKIN[look.skin];
  const [hair, shade] = HAIR[look.hair];
  const eye = EYES[look.eyes];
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
        {look.style === 5 && (
          <>
            {/* surfer: wavy, sun-streaked, long enough to cover the ears */}
            <path d="M15 24 Q10 30 11.5 38 Q12 43 8 46 Q14 46.5 15.5 41 Q17 35 17 28 Z" fill={hair} />
            <path d="M49 24 Q54 30 52.5 38 Q52 43 56 46 Q50 46.5 48.5 41 Q47 35 47 28 Z" fill={hair} />
            <path d="M12 30 Q9 14 26 10 Q40 6 50 14 Q55 20 53 30 Q50 24 46 23 Q47 28 44 31 Q42 25 37 24 Q37 29 33 31 Q33 25 28 24 Q27 29 23 30 Q24 25 20 24 Q18 28 15 31 Z" fill={hair} />
            <path className="mate-sway" style={{ ...delay, transformOrigin: "33px 9px" }} d="M19 13 Q26 6.5 36 7.5 Q44 8.5 48 14 Q40 10.5 32 11 Q25 11 19 13 Z" fill={hair} />
            <path d="M19 17 Q25 12 32 12.5 M37 11.5 Q44 12.5 48 18 M12.5 33 Q11.5 38 13 41.5 M51.5 33 Q52.5 38 51 41.5" fill="none" stroke="#d39c62" strokeWidth="1.5" strokeLinecap="round" />
          </>
        )}
        {look.style === 4 && (
          // tall and fluffy
          <path d="M12 35 Q8 18 18 12 Q20 4 30 6 Q36 0 44 6 Q54 8 52 20 Q56 26 52 35 L49 27 L44 31 L41 24 L36 29 L32 22 L28 29 L24 23 L19 30 L16 25 Z" fill={hair} />
        )}

        {/* eyebrows, set low and confident */}
        <path d="M19.5 28 Q24 26.2 29 28.6 M35 28.6 Q40 26.2 44.5 28" fill="none" stroke={shade} strokeWidth="1.7" strokeLinecap="round" />

        {/* huge shiny anime eyes */}
        <g className="mate-blink" style={delay}>
          {[24, 40].map((x) => (
            <g key={x}>
              <ellipse cx={x} cy="40.5" rx="6" ry="7.4" fill="#fff" />
              <ellipse cx={x} cy="41" rx="5.2" ry="6.8" fill={eye} />
              <path d={`M${x - 5.2} 40 Q${x} 31 ${x + 5.2} 40 Q${x} 36.5 ${x - 5.2} 40 Z`} fill="#000" opacity=".35" />
              <ellipse cx={x} cy="44.5" rx="3.6" ry="2.4" fill="#fff" opacity=".22" />
              <ellipse cx={x} cy="41.5" rx="2.4" ry="3.3" fill="#120c0a" />
              <circle cx={x - 2} cy="38" r="2.3" fill="#fff" />
              <circle cx={x + 2.2} cy="44" r="1" fill="#fff" />
              {/* top lash line, with a flick at the outer corner */}
              <path
                d={x < 32 ? `M${x + 6} 34.6 Q${x} 31.6 ${x - 6.6} 35.6 L${x - 8} 34.4` : `M${x - 6} 34.6 Q${x} 31.6 ${x + 6.6} 35.6 L${x + 8} 34.4`}
                fill="none" stroke="#1d1512" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"
              />
            </g>
          ))}
        </g>

        {/* blush and mouth: a smirk, a grin, or a small cool smile */}
        <ellipse cx="17" cy="48.5" rx="3" ry="1.5" fill="#f29aa8" opacity=".5" />
        <ellipse cx="47" cy="48.5" rx="3" ry="1.5" fill="#f29aa8" opacity=".5" />
        {mouth === 0 && <path d="M28.5 50 Q32.5 52 36 49" fill="none" stroke="#6b3a30" strokeWidth="1.6" strokeLinecap="round" />}
        {mouth === 1 && (
          <g>
            <path d="M28.5 49.5 Q32 54 35.5 49.5 Z" fill="#8f3b34" />
            <path d="M29.6 49.9 L34.4 49.9 L34 50.9 L30 50.9 Z" fill="#fff" />
          </g>
        )}
        {mouth === 2 && <path d="M29.5 50.2 Q32 51.6 34.5 50.2" fill="none" stroke="#6b3a30" strokeWidth="1.6" strokeLinecap="round" />}
      </svg>
    </span>
  );
}

/** A row of characters, for lists of people. */
export function Mates({ people, size }: { people: Omit<MateProps, "size">[]; size?: number | string }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      {people.map((p) => <Mate key={p.id} {...p} size={size} />)}
    </span>
  );
}

/** The skin color of someone's character, for drawing their hands. */
export const skinOf = (id: string, name: string) => SKIN[lookFor(id, name).skin];
