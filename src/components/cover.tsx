import type { Motif } from "@/lib/routes";

export type Art = Motif | "evening";

/** Cloth colors: ground, sun, light face, dark face, accent. */
const CLOTHS = [
  ["#1f3d33", "#dba435", "#efe3c9", "#b4532a", "#6e2320"],
  ["#6e2320", "#e3b04b", "#efe3c9", "#1f3d33", "#b4532a"],
  ["#c98a1b", "#efe3c9", "#6e2320", "#261911", "#1f3d33"],
  ["#24474d", "#d9733a", "#efe3c9", "#172c30", "#dba435"],
  ["#b4532a", "#efd08a", "#efe3c9", "#4a1a17", "#1f3d33"],
  ["#6d7440", "#efe3c9", "#e3b04b", "#33381c", "#6e2320"],
];

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/** Flat, cut-paper cover art. The same seed always draws the same cover. */
export function CoverArt({ motif, seed, className }: { motif: Art; seed: string; className?: string }) {
  const h = hash(seed);
  const [ground, sun, light, dark, accent] = CLOTHS[h % CLOTHS.length];
  const shift = (n: number, size: number) => ((h >> n) % size) - size / 2;

  return (
    <svg viewBox="0 0 300 300" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
      <rect width="300" height="300" fill={ground} />
      {motif === "peaks" && (
        <>
          <circle cx={205 + shift(3, 50)} cy={104} r={42} fill={sun} />
          {/* Two far peaks, then the near one. Each has a lit and a shaded face. */}
          {[[62, 172, 100, accent, dark], [246, 160, 104, accent, dark], [150, 118, 118, light, dark]].map(([x, top, w, lit, shade], i) => {
            const apex = Number(x) + shift(i + 2, 22), y = Number(top), half = Number(w);
            return (
              <g key={i}>
                <path d={`M${apex - half} 300 ${apex} ${y} ${apex + half} 300z`} fill={String(shade)} />
                <path d={`M${apex - half} 300 ${apex} ${y}l14 62-20 34L${apex + 20} 300z`} fill={String(lit)} />
              </g>
            );
          })}
        </>
      )}
      {motif === "canyon" && (
        <>
          <circle cx="150" cy="96" r="40" fill={sun} />
          {[light, accent, dark, light, accent].map((fill, i) => {
            const y = 70 + i * 48, gap = 74 - i * 14;
            return (
              <g key={i} fill={fill}>
                <path d={`M0 ${y + shift(i, 12)}H${150 - gap}l8 48H0z`} />
                <path d={`M300 ${y - shift(i, 12)}H${150 + gap}l-8 48H300z`} />
              </g>
            );
          })}
          <path d="M144 300c10-40-8-70 6-110 10 40-2 70 12 110z" fill={sun} />
        </>
      )}
      {motif === "coast" && (
        <>
          <circle cx={90 + shift(2, 40)} cy="100" r="46" fill={sun} />
          <path d="M200 215V96l20-22 22 30v111zM256 215v-76l16-16 16 20v72z" fill={dark} />
          {[0, 1, 2].map((row) =>
            Array.from({ length: 6 }, (_, i) => {
              const x = i * 64 - (row % 2) * 32, y = 226 + row * 34;
              return [32, 22, 12].map((r, k) => (
                <circle key={`${row}${i}${k}`} cx={x} cy={y + 14} r={r} fill={[light, accent, light][k]} />
              ));
            }),
          )}
        </>
      )}
      {motif === "forest" && (
        <>
          <circle cx={150 + shift(4, 90)} cy="86" r="42" fill={sun} />
          {[26, 82, 138, 194, 250, 300].map((x, i) => {
            const top = 70 + ((h >> i) % 5) * 18;
            return (
              <g key={x}>
                <path d={`M${x} ${top}Q${x - 38} ${top + 110} ${x} 272z`} fill={i % 2 ? light : accent} />
                <path d={`M${x} ${top}Q${x + 38} ${top + 110} ${x} 272z`} fill={dark} />
                <path d={`M${x - 2} 260h4v40h-4z`} fill={light} />
              </g>
            );
          })}
        </>
      )}
      {motif === "lake" && (
        <>
          <circle cx={216 + shift(3, 40)} cy="72" r="34" fill={sun} />
          <path d="M20 180 110 56l20 124z" fill={light} />
          <path d="M110 56 200 180h-70z" fill={accent} />
          <path d="M150 180 226 100l10 80z" fill={light} />
          <path d="M226 100 296 180h-60z" fill={dark} />
          <rect y="180" width="300" height="120" fill={dark} />
          {[0, 1, 2, 3, 4].map((i) => (
            <rect key={i} x={30 + i * 13 + shift(i, 20)} y={194 + i * 20} width={200 - i * 30} height="7" fill={i % 2 ? sun : light} />
          ))}
        </>
      )}
      {motif === "evening" && (
        <>
          <path d="M150 0h3v84h-3z" fill={light} />
          <path d="M90 150a61 66 0 0 1 122 0z" fill={sun} />
          <path d="M112 150h78a39 20 0 0 1-78 0z" fill={light} />
          <path d="M40 250h220v12H40z" fill={light} />
          <path d="M70 262h8l-16 38h-8zM222 262h8l16 38h-8z" fill={light} />
          <path d="M96 222h28l-5 28h-18zM178 222h28l-5 28h-18z" fill={accent} />
        </>
      )}
    </svg>
  );
}
