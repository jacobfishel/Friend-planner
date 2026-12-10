/**
 * A quiet Japanese landscape for page headers: Mt. Fuji under a red sun,
 * misty hills, a torii gate by the water, a cherry branch, and petals drifting down.
 */
export function JapanScene({ className = "" }: { className?: string }) {
  return (
    <div className={`jp-scene overflow-hidden ${className}`} aria-hidden="true">
      <svg viewBox="0 0 1600 560" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full">
        <defs>
          <linearGradient id="jp-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f3d9c4" />
            <stop offset=".55" stopColor="#f7e8da" />
            <stop offset="1" stopColor="#efe2d0" />
          </linearGradient>
          <linearGradient id="jp-fuji" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#5b6f8f" />
            <stop offset="1" stopColor="#8b9bb3" />
          </linearGradient>
          <linearGradient id="jp-water" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#b7c4d3" />
            <stop offset="1" stopColor="#8fa1b6" />
          </linearGradient>
        </defs>

        <rect width="1600" height="560" fill="url(#jp-sky)" />
        {/* the red sun */}
        <circle cx="1060" cy="170" r="92" fill="#d2553c" opacity=".92" />

        {/* Mt. Fuji with its snowcap */}
        <path d="M430 430 L740 150 Q770 126 800 150 L1110 430 Z" fill="url(#jp-fuji)" />
        <path d="M680 205 L740 150 Q770 126 800 150 L862 205 L836 196 L815 214 L792 192 L770 216 L748 194 L726 214 L704 196 Z" fill="#fbf8f2" />

        {/* misty hills, back to front */}
        <path d="M0 390 Q160 330 320 360 T640 350 T960 370 T1280 340 T1600 360 L1600 560 L0 560 Z" fill="#a5b0bf" opacity=".75" />
        <path d="M0 420 Q200 380 380 410 T760 400 T1140 420 T1600 395 L1600 560 L0 560 Z" fill="#7f8ea2" opacity=".85" />
        <rect y="440" width="1600" height="120" fill="url(#jp-water)" />
        <path d="M0 440 H1600" stroke="#f7efe4" strokeOpacity=".6" strokeWidth="2" />
        <path d="M200 470 h120 M560 488 h80 M980 474 h140 M1300 494 h90" stroke="#f7efe4" strokeOpacity=".5" strokeWidth="3" strokeLinecap="round" />
        {/* the sun's reflection */}
        <path d="M1010 458 h100 M1025 472 h70 M1040 486 h40" stroke="#d2553c" strokeOpacity=".45" strokeWidth="5" strokeLinecap="round" />

        {/* a torii gate standing in the water */}
        <g fill="#c2412d">
          <path d="M1292 300 Q1360 292 1428 300 L1432 286 Q1360 276 1288 286 Z" />
          <rect x="1300" y="306" width="120" height="9" />
          <rect x="1312" y="298" width="11" height="162" />
          <rect x="1397" y="298" width="11" height="162" />
          <rect x="1355" y="306" width="10" height="14" />
        </g>
        <path d="M1312 462 h11 M1397 462 h11" stroke="#c2412d" strokeOpacity=".35" strokeWidth="10" />

        {/* pines on the near shore */}
        <g fill="#3b4a3a">
          <path d="M120 440 L150 360 L180 440 Z M134 400 L150 340 L166 400 Z" />
          <path d="M200 440 L222 380 L244 440 Z" />
          <rect x="147" y="430" width="6" height="14" />
        </g>

        {/* a cherry branch reaching in from the corner */}
        <g transform="translate(0 115)">
          <path d="M-10 40 Q120 70 230 60 Q300 54 360 90 M150 66 Q190 110 250 120 M260 62 Q300 30 340 30" fill="none" stroke="#4a3328" strokeWidth="9" strokeLinecap="round" />
          {[[230, 56], [300, 78], [356, 92], [250, 120], [200, 102], [340, 32], [300, 40], [120, 70], [60, 54], [175, 62]].map(([x, y], i) => (
            <Blossom key={i} x={x} y={y} r={i % 3 === 0 ? 15 : 12} />
          ))}
        </g>
      </svg>

      {/* petals drifting down */}
      {Array.from({ length: 10 }, (_, i) => (
        <span
          key={i}
          className="jp-petal absolute top-0 block"
          style={{ left: `${(i * 37 + 8) % 96}%`, animationDelay: `${-i * 1.3}s`, animationDuration: `${9 + (i % 4) * 2}s` }}
        />
      ))}
    </div>
  );
}

function Blossom({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      {[0, 72, 144, 216, 288].map((a) => (
        <ellipse key={a} cx="0" cy={-r * 0.55} rx={r * 0.42} ry={r * 0.6} fill="#f5c6d2" stroke="#e8a3b5" strokeWidth="1" transform={`rotate(${a})`} />
      ))}
      <circle r={r * 0.22} fill="#e07a95" />
    </g>
  );
}
