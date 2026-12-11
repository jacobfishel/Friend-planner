"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { answerQuestion, newQuestion, recordCatch } from "@/app/actions";
import {
  ANSWER_TIERS, FISH, RARITIES, RARITY_COLOR, formatKg, oddsAt, oneIn, payout, percent, rollFish, rollWeight,
  sharePercent, sizeOf, streakBonus, type AnswerTier, type Fish, type FightStyle,
} from "@/lib/krillion";
import { Mate } from "../mate";
import { FishArt } from "./fish-art";
import { Particles, Rope, Spring, Surface, throwFor } from "./physics";

// ---------------------------------------------------------------- the ocean

/** Where the water starts, in pixels from the top of the world. */
const SURFACE = 300;
/** Meters below the surface, and how far down the screen that is. */
const ANCHORS: [number, number][] = [
  [0, 0], [40, 560], [200, 950], [550, 1450], [1000, 1950], [2200, 2600],
  [4000, 3150], [5000, 3650], [6000, 4150], [10900, 5550],
];
const TIER_METERS = [40, 550, 2200, 5000, 10900];
const WORLD = SURFACE + 5550 + 280;
const ZONES = [
  { name: "Sunlight zone", jp: "有光層", m: 0 },
  { name: "Twilight zone", jp: "薄明層", m: 200 },
  { name: "Midnight zone", jp: "漸深層", m: 1000 },
  { name: "The abyss", jp: "深海層", m: 4000 },
  { name: "The trench", jp: "超深海層", m: 6000 },
];
const TICKS = [0, 50, 100, 200, 500, 1000, 2000, 3000, 4000, 5000, 6000, 8000, 10000, 10900];

function interp(value: number, from: 0 | 1) {
  const to = from === 0 ? 1 : 0;
  for (let i = 1; i < ANCHORS.length; i++) {
    const [a, b] = [ANCHORS[i - 1], ANCHORS[i]];
    if (value <= b[from] || i === ANCHORS.length - 1)
      return a[to] + ((value - a[from]) / (b[from] - a[from])) * (b[to] - a[to]);
  }
  return 0;
}
const metersToY = (m: number) => SURFACE + interp(m, 0);
const yToMeters = (y: number) => Math.max(0, Math.round(interp(y - SURFACE, 1)));

const WATER = `linear-gradient(to bottom,
  #1d3a66 0px, #3f6797 90px, #8c9fb8 ${SURFACE - 130}px, #e3b48c ${SURFACE - 45}px, #f4cf9f ${SURFACE}px,
  #5aaebe ${SURFACE}px, #3a91ad ${SURFACE + 40}px, #2a7ba3 ${metersToY(120)}px, #1a5689 ${metersToY(400)}px,
  #113766 ${metersToY(1000)}px, #0a1f44 ${metersToY(2500)}px, #06122d ${metersToY(4000)}px,
  #04091a ${metersToY(6000)}px, #10061c ${metersToY(9000)}px, #1a072b ${WORLD}px)`;

/** Same every render, so the server and browser draw identical scenery. */
const seeded = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return Math.round((x - Math.floor(x)) * 1000) / 1000;
};

// The boat sits here; its rod pivots in the fisher's hands.
const BOAT_W = 200;
const BOAT_H = 170;
const boatLeft = (W: number) => W * 0.28 - 100;
const BOAT_TOP = SURFACE - 146;
const BOAT_PIVOT = { x: 100, y: 140 };
const ROD_HANDLE = { x: 106, y: 96 };
const ROD_LEN = 104;
const ROD_REST = Math.atan2(-80, 66);

// ---------------------------------------------------------------- the game

type Phase = "ask" | "cast" | "fish" | "hooked" | "leap" | "caught" | "snapped";

type Swimmer = {
  key: number;
  fish: Fish;
  kg: number;
  w: number;
  x: number; y: number; vx: number; vy: number;
  dir: 1 | -1; tilt: number;
  /** Which way it's facing, easing between -1 and 1 so it turns instead of flipping. */
  face: number;
  interest: number;
  wx: number; wy: number; wander: number; orbit: number;
  state: "swim" | "nibble" | "bite" | "hooked" | "hunt" | "flee" | "gone";
  nibbles: number; nibbleT: number;
  swim: string;
};

type Asked = { id: string; text: string; count: number };
type Cast = { answer: string; tier: AnswerTier; share: number; meters: number };
type Landed = {
  fish: Fish; tier: AnswerTier; coins: number; oddsHere: number; kg: number;
  streak: number; perfect: boolean; isNew: boolean; found: number; ate: Fish | null;
};

/**
 * How each kind fights: how long its runs last and how long it rests (as
 * multiples), how hard it pulls down, how far it swings side to side, how
 * fast a run builds, and how likely it is to fight at all.
 */
const STYLES: Record<FightStyle, { run: number; rest: number; pull: number; sway: number; ramp: number; chance: number }> = {
  steady: { run: 1, rest: 1, pull: 1, sway: 0.28, ramp: 0.45, chance: 1 },
  runner: { run: 1.6, rest: 1.1, pull: 0.7, sway: 0.42, ramp: 0.5, chance: 1 },
  thrasher: { run: 0.45, rest: 0.55, pull: 1.1, sway: 0.18, ramp: 0.2, chance: 1 },
  diver: { run: 1.1, rest: 1, pull: 1.9, sway: 0.12, ramp: 0.45, chance: 1 },
  lazy: { run: 0.7, rest: 1.8, pull: 0.6, sway: 0.1, ramp: 0.6, chance: 0.3 },
};
/** Shapes that will eat a smaller fish on your line. */
const HUNTERS = new Set(["shark", "hammerhead", "sword", "eel", "angler", "whale", "squid", "octopus"]);
/** A bigger, rarer hunter for this fish, or null if nothing out-ranks it. */
function hunterFor(prey: Fish) {
  const rank = RARITIES.indexOf(prey.rarity);
  const pool = FISH.filter((f) => !f.thing && HUNTERS.has(f.shape) && RARITIES.indexOf(f.rarity) > rank && f.size > prey.size && RARITIES.indexOf(f.rarity) <= rank + 2);
  if (!pool.length) return null;
  let roll = Math.random() * pool.reduce((a, f) => a + f.odds, 0);
  for (const f of pool) if ((roll -= f.odds) <= 0) return f;
  return pool[0];
}
/** Which fish this person has ever landed, kept on this device. */
function discover(userId: string, fishId: string) {
  const key = `krillion-dex-${userId}`;
  let seen: string[] = [];
  try { seen = JSON.parse(localStorage.getItem(key) ?? "[]"); } catch {}
  const isNew = !seen.includes(fishId);
  if (isNew) {
    seen.push(fishId);
    try { localStorage.setItem(key, JSON.stringify(seen)); } catch {}
  }
  return { isNew, found: seen.filter((id) => FISH.some((f) => f.id === id)).length };
}

/** How interested a fish has to get before it starts nibbling. */
const NIBBLE = 0.7;
/** Seconds you have to set the hook once a fish takes the lure. */
const HOOK_WINDOW = 1.6;
/** Gravity in the air, in pixels a second squared. */
const GRAVITY = 900;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const rand = (lo: number, hi: number) => lo + Math.random() * (hi - lo);
const ease = (u: number) => (u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2);
const buzz = (pattern: number | number[]) => {
  try { navigator.vibrate?.(pattern); } catch {}
};

export function KrillionGame({ me, canSave, bankHref }: {
  me: { id: string; name: string; color: string };
  canSave: boolean;
  bankHref: string;
}) {
  const [phase, setPhase] = useState<Phase>("ask");
  const [question, setQuestion] = useState<Asked | null>(null);
  const [typed, setTyped] = useState("");
  const [miss, setMiss] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [cast, setCast] = useState<Cast | null>(null);
  const [banner, setBanner] = useState(false);
  const [swimmers, setSwimmers] = useState<Swimmer[]>([]);
  const [landed, setLanded] = useState<Landed | null>(null);
  const [lost, setLost] = useState<{ fish: Fish; kg: number } | null>(null);
  const [saved, setSaved] = useState<{ total?: number; error?: string } | null>(null);
  const [hint, setHint] = useState("");
  const [alert, setAlert] = useState(false);
  const [feel, setFeel] = useState("");
  const [biting, setBiting] = useState(false);
  const [streak, setStreak] = useState(0);
  const [chomp, setChomp] = useState<{ prey: Fish; hunter: Fish } | null>(null);
  const meId = useRef(me.id);
  const canvas = useRef<HTMLCanvasElement>(null);

  const view = useRef<HTMLDivElement>(null);
  const world = useRef<HTMLDivElement>(null);
  const boat = useRef<HTMLDivElement>(null);
  const rod = useRef<SVGPathElement>(null);
  const lure = useRef<HTMLDivElement>(null);
  const pulse = useRef<HTMLSpanElement>(null);
  const meter = useRef<HTMLSpanElement>(null);
  const interestBar = useRef<HTMLSpanElement>(null);
  const tensionBar = useRef<HTMLSpanElement>(null);
  const tensionBox = useRef<HTMLSpanElement>(null);
  const energyBar = useRef<HTMLSpanElement>(null);
  const knob = useRef<HTMLDivElement>(null);
  const fishEls = useRef(new Map<number, HTMLDivElement>());

  // Everything that changes every frame lives here, outside React.
  const g = useRef({
    phase: "ask" as Phase,
    W: 360, H: 560, camera: 0,
    lure: { x: 0, y: 0, vx: 0, vy: 0, baseY: 0, angle: 0, flutter: 0, jig: 0 },
    t: 0, castT: 0, tier: 0 as AnswerTier, sinkDur: 2,
    splashX: 0, splashed: false,
    bob: 0, roll: 0, bend: 0, rodSwing: 0,
    swimmers: [] as Swimmer[], respawnT: 0,
    reelAccum: 0, reelSpeed: 0, burst: 0, steady: 0, keyReel: false, knobAngle: 0,
    biter: null as Swimmer | null, biteT: 0, setAccum: 0,
    hooked: null as Swimmer | null, tension: 0, fighting: false, fightT: 0, fightAge: 0,
    stamina: 1, power: 1, breakT: 0, pxPerRad: 10, leapT: 0,
    hint: "", alert: false, meters: -1,
    flying: false, sinkStart: 0, taps: [] as number[], tapped: false, dart: 0,
    perfect: false, streak: 0, hunter: null as Swimmer | null, huntCheck: 0, eaten: null as Fish | null,
  });
  // The physical bits: water, line, spray, and springs for the rod and the boat.
  const fx = useRef<{ water: Surface; rope: Rope; parts: Particles; bend: Spring; bob: Spring; roll: Spring } | null>(null);
  const physics = () => (fx.current ??= {
    water: new Surface(400), rope: new Rope(), parts: new Particles(),
    bend: new Spring(0, 150, 11), bob: new Spring(0, 30, 5), roll: new Spring(0, 24, 4),
  });

  const go = (p: Phase) => {
    g.current.phase = p;
    setPhase(p);
  };
  const say = (text: string, urgent = false) => {
    const s = g.current;
    // While a hunter closes in, its warning stays up over everything else.
    if (s.hunter && text && !text.startsWith("Something big")) return;
    if (s.hint !== text) { s.hint = text; setHint(text); }
    if (s.alert !== urgent) { s.alert = urgent; setAlert(urgent); }
  };

  /** The Twitch button: one tap, one dart of the lure. */
  const twitchTap = () => {
    const s = g.current;
    if (s.phase !== "fish" || s.biter) return;
    s.tapped = true;
    s.taps.push(s.t);
    buzz(8);
  };

  // A quick shake of the whole view, for big moments.
  const jolt = () => {
    const el = view.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.classList.remove("kr-shake");
    void el.offsetWidth;
    el.classList.add("kr-shake");
  };

  /** Where the rod tip is in the world, given its bend and the boat's rocking. */
  const rodTip = () => {
    const s = g.current;
    const a = ROD_REST + s.bend * 1.05 + s.rodSwing;
    const chord = ROD_LEN * (1 - 0.1 * Math.abs(s.bend));
    const lx = ROD_HANDLE.x + Math.cos(a) * chord - BOAT_PIVOT.x;
    const ly = ROD_HANDLE.y + Math.sin(a) * chord - BOAT_PIVOT.y;
    const r = (s.roll * Math.PI) / 180;
    return {
      x: boatLeft(s.W) + BOAT_PIVOT.x + lx * Math.cos(r) - ly * Math.sin(r),
      y: BOAT_TOP + s.bob + BOAT_PIVOT.y + lx * Math.sin(r) + ly * Math.cos(r),
      local: { x: ROD_HANDLE.x + Math.cos(a) * chord, y: ROD_HANDLE.y + Math.sin(a) * chord },
      a,
    };
  };

  // Keep the view's size current.
  useEffect(() => {
    const el = view.current!;
    const measure = () => {
      g.current.W = el.clientWidth;
      g.current.H = el.clientHeight;
      const c = canvas.current;
      if (c) {
        const dpr = Math.min(2, devicePixelRatio || 1);
        c.width = Math.round(el.clientWidth * dpr);
        c.height = Math.round(el.clientHeight * dpr);
      }
      physics().water.resize(el.clientWidth);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // ------------------------------------------------------------ the loop
  useEffect(() => {
    let frame = 0;
    let last = performance.now();

    const ring = () => {
      const r = pulse.current;
      if (!r) return;
      r.classList.remove("kr-ring");
      void r.offsetWidth;
      r.classList.add("kr-ring");
    };

    // A twitch: the lure darts, and nearby fish take notice.
    const twitch = (strength: number) => {
      const s = g.current;
      ring();
      for (const f of s.swimmers) {
        if (f.state !== "swim") continue;
        const d = Math.hypot(f.x - s.lure.x, f.y - s.lure.y);
        if (d > 520) continue;
        f.interest = Math.min(1, f.interest + strength * 0.3 * (1 - d / 600) * rand(0.7, 1.3));
        f.wander = 0;
      }
    };

    const snap = () => {
      const s = g.current;
      const f = s.hooked!;
      f.state = "flee";
      f.vx = f.dir * 420;
      f.vy = 160;
      s.hooked = null;
      if (s.hunter) { s.hunter.state = "flee"; s.hunter = null; }
      s.streak = 0;
      setStreak(0);
      setLost({ fish: f.fish, kg: f.kg });
      jolt();
      buzz([120, 60, 220]);
      say("");
      go("snapped");
    };

    const spit = () => {
      const s = g.current;
      const f = s.biter!;
      f.state = "flee";
      f.vx = f.dir * 260;
      f.vy = 60;
      s.biter = null;
      setBiting(false);
      for (const o of s.swimmers) o.interest *= 0.5;
      s.lure.vy = 40;
      say("It spat the lure out! Twitch again to tempt another one.");
    };

    // The canvas layer: the sea surface, the line, spray and bubbles.
    const draw = (camera: number, lineOn: boolean, taut: boolean) => {
      const c = canvas.current;
      const ctx = c?.getContext("2d");
      if (!c || !ctx) return;
      const s = g.current;
      const P = physics();
      const dpr = c.width / Math.max(1, s.W);
      ctx.setTransform(dpr, 0, 0, dpr, 0, -camera * dpr);
      ctx.clearRect(0, camera, s.W, s.H);

      // The surface, if it's on screen.
      if (SURFACE - camera > -60 && SURFACE - camera < s.H + 260) {
        const t = P.water.t;
        const edge: [number, number][] = [];
        for (let x = -4; x <= s.W + 4; x += 4) edge.push([x, SURFACE + P.water.height(x)]);
        const under = (deep: number) => {
          ctx.beginPath();
          ctx.moveTo(edge[0][0], edge[0][1]);
          for (const [x, y] of edge) ctx.lineTo(x, y);
          ctx.lineTo(s.W + 4, SURFACE + deep);
          ctx.lineTo(-4, SURFACE + deep);
          ctx.closePath();
        };

        // The water body just under the surface: bright where light comes through, fading down.
        const band = ctx.createLinearGradient(0, SURFACE - 8, 0, SURFACE + 110);
        band.addColorStop(0, "rgba(110, 205, 225, 0.72)");
        band.addColorStop(0.2, "rgba(40, 140, 185, 0.45)");
        band.addColorStop(1, "rgba(20, 90, 140, 0)");
        under(110);
        ctx.fillStyle = band;
        ctx.fill();

        // Light shafts that sway with the swell.
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        for (let i = 0; i < 6; i++) {
          const x = ((i * 0.19 + 0.07) % 1) * s.W + Math.sin(t * 0.4 + i * 1.7) * 18;
          const wide = 14 + ((i * 37) % 22);
          const lean = 70 + Math.sin(t * 0.3 + i) * 12;
          const shaft = ctx.createLinearGradient(0, SURFACE, 0, SURFACE + 240);
          const glow = 0.07 + 0.04 * Math.sin(t * 0.9 + i * 2.1);
          shaft.addColorStop(0, `rgba(200, 245, 255, ${glow})`);
          shaft.addColorStop(1, "rgba(200, 245, 255, 0)");
          ctx.beginPath();
          ctx.moveTo(x, SURFACE + P.water.height(x));
          ctx.lineTo(x + wide, SURFACE + P.water.height(x + wide));
          ctx.lineTo(x + wide * 2.2 - lean, SURFACE + 240);
          ctx.lineTo(x - lean, SURFACE + 240);
          ctx.closePath();
          ctx.fillStyle = shaft;
          ctx.fill();
        }

        // Caustics: the shifting net of light a wavy surface throws on the water below.
        ctx.lineWidth = 1.2;
        for (let row = 0; row < 5; row++) {
          const y0 = SURFACE + 16 + row * 22;
          ctx.strokeStyle = `rgba(210, 250, 255, ${0.16 * (1 - row / 5)})`;
          ctx.beginPath();
          for (let x = -4; x <= s.W + 4; x += 8) {
            const y = y0 + Math.sin(x * 0.05 + t * 1.6 + row * 2.3) * 5 + Math.sin(x * 0.11 - t * 2.3 + row) * 3 + P.water.height(x) * 0.6;
            if (x === -4) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
        ctx.restore();

        // Glints: the sun catching the faces of the waves that tilt toward it.
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        for (let i = 1; i < edge.length - 1; i++) {
          const [x, y] = edge[i];
          const tilt = (edge[i + 1][1] - edge[i - 1][1]) / 8;
          const shine = Math.max(0, -tilt - 0.05) * 3 * (0.6 + 0.4 * Math.sin(x * 0.7 + t * 6));
          if (shine > 0.05) {
            ctx.fillStyle = `rgba(255, 250, 225, ${Math.min(0.9, shine)})`;
            ctx.fillRect(x - 2, y + 0.5, 4 + shine * 6, 1.4);
          }
        }
        ctx.restore();

        // Whitecaps where the water is churned up: fast-moving ripples or steep crests.
        for (let i = 1; i < edge.length - 1; i++) {
          const [x, y] = edge[i];
          const crest = edge[i - 1][1] > y && edge[i + 1][1] > y;
          const churn = Math.abs(P.water.v[Math.min(P.water.v.length - 1, Math.round(x / P.water.gap + 1))] ?? 0);
          const foam = (crest ? 0.25 : 0) + Math.min(0.8, churn / 120);
          if (foam > 0.2) {
            ctx.fillStyle = `rgba(255, 255, 255, ${foam})`;
            ctx.beginPath();
            ctx.ellipse(x, y + 1, 3 + foam * 4, 1.2 + foam, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // The edge itself: a bright meniscus with a softer line just below it.
        ctx.beginPath();
        edge.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.beginPath();
        edge.forEach(([x, y], i) => (i ? ctx.lineTo(x, y + 3.5) : ctx.moveTo(x, y + 3.5)));
        ctx.strokeStyle = "rgba(190, 240, 255, 0.3)";
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // The line.
      if (lineOn && P.rope.pts.length) {
        ctx.beginPath();
        P.rope.pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
        ctx.strokeStyle = taut ? "rgba(255, 255, 255, 0.95)" : "rgba(235, 248, 255, 0.7)";
        ctx.lineWidth = taut ? 1.4 : 1;
        ctx.stroke();
      }

      // Spray, foam and bubbles.
      for (const p of P.parts.list) {
        const fade = 1 - p.age / p.life;
        if (p.y < camera - 20 || p.y > camera + s.H + 20) continue;
        ctx.beginPath();
        if (p.kind === "bubble") {
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(220, 245, 255, ${0.7 * fade})`;
          ctx.lineWidth = 0.9;
          ctx.stroke();
        } else {
          if (p.kind === "foam") ctx.ellipse(p.x, p.y, p.r * 1.8, p.r * 0.6, 0, 0, Math.PI * 2);
          else ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255, 255, 255, ${(p.kind === "foam" ? 0.55 : 0.9) * fade})`;
          ctx.fill();
        }
      }
    };

    const step = (now: number) => {
      const s = g.current;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      s.t += dt;
      const { W, H } = s;
      const L = s.lure;

      // How fast the reel is turning, in radians a second.
      const turned = s.keyReel ? 9 * dt : s.reelAccum;
      s.reelAccum = 0;
      s.reelSpeed += (turned / Math.max(dt, 0.001) - s.reelSpeed) * Math.min(1, dt * 12);

      // The water moves, and the boat floats on it: it rises and tilts with
      // the water under its stern and its bow, a little behind, like a real hull.
      const P = physics();
      P.water.step(dt);
      // Gusts of wind keep little ripples running across the water.
      if (Math.random() < dt * 3) P.water.splash(rand(0, W), rand(-28, 28), rand(8, 26));
      const left = boatLeft(W);
      const stern = P.water.height(left + 30), bow = P.water.height(left + 175);
      s.bob = P.bob.step((stern + bow) / 2, dt);
      s.roll = P.roll.step((Math.atan2(bow - stern, 145) * 180) / Math.PI + (s.phase === "hooked" ? s.tension * 2.5 : 0), dt);

      let cameraTarget = 0;
      let bendTarget = 0;
      s.rodSwing = 0;

      if (s.phase === "cast") {
        s.castT += dt;
        if (s.castT < 0.6) {
          // Rod back over the shoulder, then whipped forward.
          const u = s.castT / 0.6;
          s.rodSwing = u < 0.55 ? -1.3 * ease(u / 0.55) : -1.3 + 1.6 * ease((u - 0.55) / 0.45);
          const t0 = rodTip();
          L.x = t0.x; L.y = t0.y + 14;
        } else if (!s.splashed) {
          // Released: the lure is thrown, and flies under gravity until it hits the water.
          if (!s.flying) {
            s.flying = true;
            const t0 = rodTip();
            const v = throwFor(t0.x, t0.y, s.splashX, SURFACE, 0.8, GRAVITY);
            L.x = t0.x; L.y = t0.y; L.vx = v.vx; L.vy = v.vy;
            P.bend.kick(5);
          }
          s.rodSwing = 0.3 * Math.max(0, 1 - (s.castT - 0.6) / 0.6);
          L.vy += GRAVITY * dt;
          L.vx *= 1 - dt * 0.15;
          L.x += L.vx * dt;
          L.y += L.vy * dt;
          L.angle = Math.atan2(L.vy, L.vx);
          const top = SURFACE + P.water.height(L.x);
          if (L.vy > 0 && L.y >= top) {
            s.splashed = true;
            s.flying = false;
            s.splashX = L.x;
            s.sinkStart = s.castT;
            P.water.splash(L.x, 260, 28);
            P.parts.spray(L.x, top, 0.55 + s.tier * 0.08, 0.3);
            buzz(15);
          }
        } else {
          const u = clamp((s.castT - s.sinkStart) / s.sinkDur, 0, 1);
          L.y = SURFACE + ease(u) * (L.baseY - SURFACE);
          if (Math.random() < dt * 18 * (1 - u)) P.parts.bubble(L.x + rand(-6, 6), L.y - 10);
          L.x = s.splashX + (W * 0.55 - s.splashX) * ease(u) + Math.sin(s.t * 2.4) * 10 * u;
          L.angle += (Math.PI * 0.42 + Math.sin(s.t * 6) * 0.35 - L.angle) * Math.min(1, dt * 4);
          cameraTarget = L.y - H * 0.45;
          if (u >= 1) {
            spawn(3 + (s.tier >= 2 ? 1 : 0));
            L.vy = 0; L.vx = 0;
            go("fish");
            setBanner(true);
            say("Tap Twitch to make the lure dart, then let it flutter down.");
          }
        }
      }

      if (s.phase === "fish") {
        const tip = rodTip();
        // A twitch makes the lure dart up toward the rod; then it flutters down.
        const tapped = s.tapped;
        s.tapped = false;
        s.taps = s.taps.filter((at) => s.t - at < 1.6);
        s.steady = s.taps.length >= 5 ? 2 : 0;
        if (tapped && !s.biter) {
          const toTip = Math.atan2(tip.y - L.y, tip.x - L.x);
          L.vy = Math.sin(toTip) * 300;
          L.vx = Math.cos(toTip) * 110;
          L.flutter = 1;
          s.dart = 0.22;
          P.bend.kick(-4);
          twitch(0.8);
        }
        if (s.dart > 0) {
          s.dart -= dt;
          L.vx *= 1 - dt * 4;
          L.vy *= 1 - dt * 4;
        } else {
          // Sinking, with a side to side flutter that fades.
          L.vy += (Math.min(55, (L.baseY + 10 - L.y) * 2) - L.vy) * Math.min(1, dt * 2.5);
          L.vx = Math.sin(s.t * 7.5) * 38 * L.flutter + (W * 0.55 - L.x) * 0.4;
          L.flutter = Math.max(0, L.flutter - dt * 0.45);
        }
        if (!s.biter) {
          L.x += L.vx * dt;
          L.y = Math.max(L.baseY - 200, L.y + L.vy * dt);
        }
        L.jig = Math.max(0, L.jig - dt * 4);
        if (L.vy < -60 && Math.random() < dt * 25) P.parts.bubble(L.x - Math.cos(L.angle) * 30, L.y);

        // Which way the lure points: nose to the line while pulled, rocking as it sinks.
        const facing = tip.x < L.x ? Math.PI : 0;
        const pulled = s.dart > 0 && !s.biter;
        const want = pulled
          ? Math.atan2(tip.y - L.y, tip.x - L.x)
          : facing + (facing ? -1 : 1) * (0.25 + Math.sin(s.t * 7.5) * 0.55 * L.flutter) + Math.sin(s.t * 40) * L.jig * 0.4;
        let d = want - L.angle;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        L.angle += d * Math.min(1, dt * 9);

        bendTarget = s.biter ? 0.85 + Math.sin(s.t * 30) * 0.08 : (s.dart > 0 ? 0.35 : 0.05) + L.jig * 0.25;

        // Nibbles, bites and setting the hook.
        const nibbler = s.swimmers.find((f) => f.state === "nibble");
        if (s.biter) {
          s.biteT -= dt;
          s.setAccum += turned;
          if (s.setAccum > 2.6) hook(s.biter);
          else if (s.biteT <= 0) spit();
          else say("Bite! Spin the reel hard to set the hook!", true);
        } else if (nibbler) {
          if (tapped) {
            nibbler.state = "swim";
            nibbler.interest = 0.15;
            nibbler.vx = -nibbler.dir * 160;
            say("Too early! You twitched it away. Wait for the real bite.");
          } else say("Nibble… don't twitch yet. Wait for it…");
        } else if (s.steady > 1.6) say("Too many twitches, they're spooked. Slow down!");
        else if (s.swimmers.some((f) => f.state === "swim" && f.interest > 0.45)) say("They're interested… a twitch, then let it sink.");
        else if (!s.swimmers.some((f) => f.state === "swim")) {
          s.respawnT -= dt;
          say("Waiting for more fish…");
          if (s.respawnT <= 0) spawn(2);
        } else say("Tap Twitch to make the lure dart, then let it flutter down.");

        cameraTarget = L.y - H * 0.45;
        let best = 0;
        for (const f of s.swimmers) {
          if (f.state === "swim") best = Math.max(best, f.interest / NIBBLE);
          if (f.state === "nibble" || f.state === "bite") best = 1;
        }
        if (interestBar.current) interestBar.current.style.transform = `scaleX(${Math.min(1, best)})`;
      }

      if (s.phase === "hooked") {
        const f = s.hooked!;
        const rank = RARITIES.indexOf(f.fish.rarity);
        const style = STYLES[f.fish.fight ?? "steady"];
        s.fightT -= dt;
        if (s.fightT <= 0) {
          s.fighting = !s.fighting && s.stamina > 0.12 && Math.random() < style.chance;
          s.fightT = s.fighting
            ? rand(0.9, 1.9) * (0.45 + s.stamina * 0.75) * (1 + rank * 0.1) * style.run
            : rand(1.3, 2.6) * (1.5 - s.stamina * 0.5) * style.rest;
          s.fightAge = 0;
          if (s.fighting) { jolt(); buzz(70); }
        }
        const reeling = s.reelSpeed > 0.8;
        s.fightAge += dt;
        const depth = L.y - SURFACE;
        if (s.fighting) {
          // A moment to react before the fish pulls hard.
          const ramp = Math.min(1, s.fightAge / style.ramp);
          s.stamina = Math.max(0, s.stamina - dt * 0.075 * (reeling ? 1.4 : 1));
          if (reeling) {
            s.tension += (0.22 + s.reelSpeed * 0.075) * s.power * ramp * dt;
            L.y -= s.reelSpeed * s.pxPerRad * 0.12 * dt;
          } else {
            // The drag lets line out, which keeps the tension in check.
            s.tension += (0.32 * s.power * ramp - s.tension) * dt * 1.6;
            L.y += 60 * s.power * ramp * style.pull * dt;
          }
          if (s.tension > 0.82) {
            L.y += 35 * dt;
            s.tension -= 0.08 * dt;
            say("The drag is slipping! Let go!", true);
          } else say(reeling ? "It's fighting! Let go of the reel!" : "Let it run… the drag is tiring it out.", reeling);
        } else {
          if (reeling) {
            s.tension += (0.12 + s.reelSpeed * 0.018 - s.tension) * dt * 1.5;
            L.y -= s.reelSpeed * s.pxPerRad * (0.65 + 0.35 * (1 - s.stamina)) * dt;
            s.stamina = Math.max(0, s.stamina - dt * 0.02);
          } else {
            s.tension -= 0.3 * dt;
            L.y += 12 * s.power * s.stamina * dt;
          }
          say(s.stamina < 0.12 ? "It's worn out! Reel it in!" : "Reel it in! Wind the reel round and round.");
        }
        if (L.y > L.baseY + 520) {
          s.tension += 0.5 * dt;
          say("You're nearly out of line! Reel!", true);
        }
        s.tension = clamp(s.tension, 0, 1);
        s.breakT = s.tension >= 0.99 ? s.breakT + dt : Math.max(0, s.breakT - dt * 2);
        if (tensionBar.current) tensionBar.current.style.transform = `scaleY(${s.tension})`;
        tensionBox.current?.classList.toggle("kr-breaking", s.tension > 0.92);
        if (energyBar.current) energyBar.current.style.transform = `scaleX(${s.stamina})`;
        const lx = s.fighting ? W * 0.55 + Math.sin(s.t * 1.7) * W * style.sway : W * 0.55;

        // Now and then something bigger comes for the fish on your line.
        if (!s.hunter && !s.eaten && L.y > SURFACE + 160) {
          s.huntCheck -= dt;
          if (s.huntCheck <= 0) {
            s.huntCheck = rand(2.5, 4.5);
            const big = Math.random() < 0.22 ? hunterFor(f.fish) : null;
            if (big) {
              const kg = rollWeight(big);
              const w = Math.min(230, 92 * big.size * (0.82 + 0.45 * sizeOf(big, kg)));
              const side = Math.random() < 0.5 ? -1 : 1;
              const h: Swimmer = {
                key: Date.now(), fish: big, kg, w,
                x: side < 0 ? -w : W + w, y: L.y + rand(-120, 120), vx: 0, vy: 0,
                dir: side < 0 ? 1 : -1, face: side < 0 ? 1 : -1, tilt: 0, interest: 1,
                wx: 0, wy: 0, wander: 0, orbit: 0, state: "hunt", nibbles: 0, nibbleT: 0, swim: "",
              };
              s.hunter = h;
              s.swimmers = [...s.swimmers.filter((o) => o.state !== "gone"), h];
              setSwimmers(s.swimmers);
              buzz([40, 40, 40]);
            }
          }
        }
        if (s.hunter) say("Something big is coming for it! Reel fast!", true);
        L.x += (lx - L.x) * dt * (s.fighting ? 2.5 : 1);
        L.angle = Math.atan2(-1, 0);
        bendTarget = 0.3 + s.tension * 0.7 + (s.fighting ? Math.sin(s.t * 22) * 0.06 : 0);
        if (s.breakT > 0.35) snap();
        else if (L.y <= SURFACE + 6) {
          L.y = SURFACE;
          s.leapT = 0;
          // Out it comes: thrown up toward the boat, with a burst of spray.
          const v = throwFor(L.x, SURFACE, boatLeft(W) + 130, BOAT_TOP + 100, 1.1, GRAVITY);
          f.vx = v.vx; f.vy = v.vy;
          f.x = L.x; f.y = SURFACE;
          P.water.splash(L.x, -320, 34);
          P.parts.spray(L.x, SURFACE, 1, -0.5);
          buzz([40, 30, 40, 30, 120]);
          if (s.hunter) { s.hunter.state = "flee"; s.hunter = null; }
          say("");
          go("leap");
        }
        if (depth > 0) cameraTarget = L.y - H * 0.5;
      }

      if (s.phase === "leap") {
        s.leapT += dt;
        const u = clamp(s.leapT / 1.1, 0, 1);
        const f = s.hooked;
        if (f) {
          f.vy += GRAVITY * dt;
          f.x += f.vx * dt;
          f.y += f.vy * dt;
          f.dir = f.vx < 0 ? -1 : 1;
          f.face = f.dir;
          // Nose along its path; the rarest ones twist in the air.
          f.tilt = Math.atan2(f.vy, Math.abs(f.vx)) + Math.sin(s.t * 26) * 0.25 + (RARITIES.indexOf(f.fish.rarity) >= 3 ? u * Math.PI * 2 : 0);
          L.x = f.x; L.y = f.y;
          if (Math.random() < dt * 40) P.parts.add({ x: f.x, y: f.y, vx: rand(-40, 40), vy: rand(-20, 40), life: 0.8, r: rand(1, 2.5), kind: "drop" });
        }
        bendTarget = 0.6 * (1 - u);
        if (u >= 1) {
          if (f) f.state = "gone";
          land();
        }
      }

      if (s.phase === "snapped") cameraTarget = s.camera;
      s.bend = P.bend.step(bendTarget, dt);

      // Fish.
      for (const f of s.swimmers) {
        if (f.state === "gone") continue;
        let speed = 0;
        if (f.state === "hooked" && s.phase === "hooked") {
          const thrash = s.fighting ? Math.sin(s.t * 18) * 0.35 : Math.sin(s.t * 8) * 0.12 * (0.3 + s.stamina);
          const goingLeft = s.fighting && Math.cos(s.t * 1.7) < 0;
          f.dir = goingLeft ? -1 : 1;
          f.tilt = (s.fighting ? 0.1 : -1.15) + thrash;
          f.x = L.x - (s.fighting ? f.dir * f.w * 0.32 : 0);
          f.y = L.y + (s.fighting ? 6 : f.w * 0.38);
          speed = s.fighting ? 400 : 160 * (0.4 + s.stamina);
        } else if (f.state === "hunt") {
          // Closing in on the fish on your line, faster as it gets near.
          const prey = s.hooked;
          if (!prey || s.phase !== "hooked") { f.state = "flee"; continue; }
          const dx = prey.x - f.x, dy = prey.y - f.y, d = Math.hypot(dx, dy) || 1;
          const want = 170 + Math.max(0, 420 - d) * 0.6;
          f.vx += ((dx / d) * want - f.vx) * Math.min(1, dt * 3);
          f.vy += ((dy / d) * want - f.vy) * Math.min(1, dt * 3);
          f.x += f.vx * dt;
          f.y += f.vy * dt;
          f.dir = f.vx > 0 ? 1 : -1;
          f.tilt = clamp(Math.atan2(f.vy, Math.abs(f.vx) + 1), -0.6, 0.6);
          speed = 400;
          if (d < f.w * 0.3 + prey.w * 0.2) eat(f, prey);
        } else if (f.state === "bite") {
          // It has the lure, and swims off with it.
          f.vx += (f.dir * 90 - f.vx) * Math.min(1, dt * 3);
          f.vy += (70 - f.vy) * Math.min(1, dt * 3);
          f.x += f.vx * dt;
          f.y += f.vy * dt;
          f.tilt = 0.3 + Math.sin(s.t * 20) * 0.15;
          L.x = f.x + f.dir * f.w * 0.45;
          L.y = f.y;
          speed = 320;
        } else if (f.state !== "hooked") {
          let tx = f.wx, ty = f.wy, want = 50 + f.interest * 70, grip = 1.6;
          if (f.state === "flee") {
            f.vx += f.dir * 300 * dt;
            want = 0;
          } else if (f.state === "nibble") {
            // Come up to the lure, tap it, back off a little, and again.
            const mouth = { x: L.x - f.dir * f.w * 0.42, y: L.y };
            f.nibbleT -= dt;
            const close = Math.hypot(f.x - mouth.x, f.y - mouth.y) < f.w * 0.18;
            tx = mouth.x; ty = mouth.y;
            want = f.nibbleT > 0.25 ? 60 : 140;
            grip = 4;
            if (close && f.nibbleT <= 0) {
              f.nibbles -= 1;
              L.jig = 1;
              buzz(14);
              ring();
              f.vx = -f.dir * 120;
              f.nibbleT = rand(0.5, 1.1);
              if (f.nibbles <= 0) {
                f.state = "bite";
                f.dir = Math.random() < 0.5 ? 1 : -1;
                s.biter = f;
                setBiting(true);
                fx.current?.bend.kick(-6);
                s.biteT = HOOK_WINDOW;
                s.setAccum = 0;
                jolt();
                buzz(90);
              }
            }
          } else {
            f.wander -= dt;
            if (f.wander <= 0) {
              f.wx = L.x + rand(-W * 0.45, W * 0.45);
              f.wy = L.y + rand(-200, 200);
              f.wander = rand(2, 4);
            }
            if (f.interest > 0.25) {
              f.orbit += dt * (0.6 + f.interest);
              const r = 50 + (1 - f.interest) * 150;
              tx = L.x + Math.cos(f.orbit) * r;
              ty = L.y + Math.sin(f.orbit) * r * 0.45 + 10;
            }
            // A fluttering lure keeps them curious; steady winding scares them.
            const near = Math.hypot(f.x - L.x, f.y - L.y) < 260;
            f.interest = clamp(f.interest + dt * ((near ? L.flutter * 0.05 : 0) - 0.045 - (s.steady > 1.6 ? 0.22 : 0)), 0, 1);
            if (f.interest >= NIBBLE && s.phase === "fish" && !s.biter && !s.swimmers.some((o) => o.state === "nibble")) {
              f.state = "nibble";
              f.nibbles = 1 + Math.floor(Math.random() * (2 + RARITIES.indexOf(f.fish.rarity) * 0.5));
              f.nibbleT = rand(0.3, 0.8);
              f.dir = f.x < L.x ? 1 : -1;
            }
          }
          if (want) {
            const dx = tx - f.x, dy = ty - f.y, d = Math.hypot(dx, dy) || 1;
            const v = Math.min(want, d * 1.6);
            f.vx += ((dx / d) * v - f.vx) * Math.min(1, dt * grip);
            f.vy += ((dy / d) * v - f.vy) * Math.min(1, dt * grip);
          }
          f.x += f.vx * dt;
          f.y += f.vy * dt;
          if (f.state === "nibble") f.dir = f.x < L.x ? 1 : -1;
          else if (Math.abs(f.vx) > 6) f.dir = f.vx > 0 ? 1 : -1;
          f.tilt += (clamp(Math.atan2(f.vy, Math.abs(f.vx) + 1), -0.5, 0.5) - f.tilt) * Math.min(1, dt * 4);
          speed = Math.hypot(f.vx, f.vy);
          if (f.state === "flee" && (f.x < -300 || f.x > W + 300)) {
            f.state = "gone";
            if (!s.swimmers.some((o) => o.state === "swim" || o.state === "nibble")) s.respawnT = rand(2, 4);
          }
        }
        const el = fishEls.current.get(f.key);
        if (el) {
          const swim = speed > 300 ? "0.1s" : speed > 110 ? "0.22s" : "0.45s";
          if (swim !== f.swim) {
            f.swim = swim;
            el.style.setProperty("--swim", swim);
          }
          f.face += (f.dir - f.face) * Math.min(1, dt * 7);
          const face = Math.abs(f.face) < 0.08 ? Math.sign(f.face || 1) * 0.08 : f.face;
          el.style.transform = `translate3d(${f.x - f.w / 2}px, ${f.y - f.w * 0.31}px, 0) scaleX(${face}) rotate(${f.tilt}rad)`;
          el.style.opacity = f.state === "gone" ? "0" : "1";
          el.classList.toggle("kr-fighting", f.state === "hooked" && s.fighting);
        }
      }

      // Camera, boat, rod, line and lure.
      s.camera += (clamp(cameraTarget, 0, WORLD - H) - s.camera) * Math.min(1, dt * 5);
      if (world.current) world.current.style.transform = `translate3d(0, ${-s.camera}px, 0)`;
      if (boat.current) boat.current.style.transform = `translate3d(${boatLeft(W)}px, ${BOAT_TOP + s.bob}px, 0) rotate(${s.roll}deg)`;
      const tip = rodTip();
      if (rod.current) {
        const c = ROD_LEN * 0.55;
        const ca = ROD_REST + s.bend * 0.3 + s.rodSwing;
        rod.current.setAttribute("d", `M${ROD_HANDLE.x} ${ROD_HANDLE.y} Q${ROD_HANDLE.x + Math.cos(ca) * c} ${ROD_HANDLE.y + Math.sin(ca) * c} ${tip.local.x} ${tip.local.y}`);
      }
      const lineOn = s.phase === "cast" || s.phase === "fish" || s.phase === "hooked" || s.phase === "leap";
      if (lineOn) {
        // How much spare line hangs between the rod and the lure.
        const slack = s.phase === "cast" ? (s.splashed ? 0.04 : 0.12)
          : s.phase === "hooked" ? 0.03 * (1 - s.tension)
          : s.phase === "leap" ? 0.01
          : s.biter ? 0.003 : s.dart > 0 ? 0.008 : 0.035;
        P.rope.step(dt, tip.x, tip.y, L.x, L.y, slack, (x) => SURFACE + P.water.height(x));
      } else P.rope.pts = [];
      P.parts.step(dt, P.water, SURFACE);
      draw(s.camera, lineOn, (s.phase === "hooked" && s.tension > 0.75) || !!s.biter);
      if (lure.current) {
        const flip = Math.cos(L.angle) < 0 ? -1 : 1;
        lure.current.style.transform = `translate3d(${L.x}px, ${L.y}px, 0) rotate(${L.angle}rad) scaleY(${flip})`;
        lure.current.style.opacity = lineOn && s.phase !== "hooked" && s.phase !== "leap" ? "1" : "0";
      }
      const m = s.phase === "ask" ? 0 : yToMeters(Math.max(L.y, SURFACE));
      if (m !== s.meters && meter.current) {
        s.meters = m;
        meter.current.textContent = `${m.toLocaleString("en-US")} m`;
      }

      frame = requestAnimationFrame(step);
    };

    const spawn = (n: number) => {
      const s = g.current;
      const fresh = Array.from({ length: n }, (_, i) => {
        const fish = rollFish(s.tier);
        const kg = rollWeight(fish);
        const side = i % 2 ? 1 : -1;
        const w = Math.min(230, 92 * fish.size * (0.82 + 0.45 * sizeOf(fish, kg)));
        return {
          key: Date.now() + i, fish, kg, w,
          x: side < 0 ? -w : s.W + w, y: s.lure.y + rand(-170, 170), vx: 0, vy: 0,
          dir: side < 0 ? 1 : -1, face: side < 0 ? 1 : -1, tilt: 0, interest: rand(0, 0.12),
          wx: s.lure.x, wy: s.lure.y, wander: 0, orbit: rand(0, 6), state: "swim",
          nibbles: 0, nibbleT: 0, swim: "",
        } satisfies Swimmer;
      });
      s.swimmers = [...s.swimmers.filter((f) => f.state !== "gone"), ...fresh];
      setSwimmers(s.swimmers);
    };

    const hook = (f: Swimmer) => {
      const s = g.current;
      s.perfect = s.biteT > HOOK_WINDOW - 0.6;
      s.eaten = null;
      s.hunter = null;
      s.huntCheck = rand(1.5, 3.5);
      setChomp(null);
      s.biter = null;
      setBiting(false);
      for (const o of s.swimmers) if (o !== f) { o.state = "flee"; o.dir = o.x < s.lure.x ? -1 : 1; }
      fight(f);
      jolt();
      buzz([30, 40, 60]);
      go("hooked");
    };

    // A bigger fish swallows the one on your line, and now you're fighting it.
    const eat = (hunter: Swimmer, prey: Swimmer) => {
      const s = g.current;
      prey.state = "gone";
      s.hunter = null;
      s.eaten = prey.fish;
      setChomp({ prey: prey.fish, hunter: hunter.fish });
      fight(hunter);
      s.tension = 0.6;
      s.fighting = true;
      s.fightT = rand(1.2, 2);
      s.fightAge = 0;
      for (let i = 0; i < 24; i++) physics().parts.add({ x: prey.x + rand(-20, 20), y: prey.y + rand(-20, 20), vx: rand(-80, 80), vy: rand(-120, -20), life: rand(0.6, 1.4), r: rand(1.5, 4), kind: "bubble" });
      jolt();
      buzz([150, 50, 150]);
    };

    // Starts the fight with whatever is on the line now.
    const fight = (f: Swimmer) => {
      const s = g.current;
      f.state = "hooked";
      s.hooked = f;
      const rank = RARITIES.indexOf(f.fish.rarity);
      s.power = (0.7 + rank * 0.2) * (0.75 + 0.6 * sizeOf(f.fish, f.kg));
      s.stamina = 1;
      s.pxPerRad = Math.max(9, (s.lure.y - SURFACE) / 85);
      s.tension = 0.15;
      s.breakT = 0;
      s.fighting = false;
      s.fightT = rand(0.8, 1.4);
      const guess = f.kg * rand(0.75, 1.3);
      setFeel(s.power > 1.5 ? `It's huge. Feels like ${formatKg(Number(guess.toPrecision(2)))}!` : `Feels like about ${formatKg(Number(guess.toPrecision(2)))}`);
      setBanner(false);
    };

    const land = () => {
      const s = g.current;
      const f = s.hooked!;
      s.hooked = null;
      const tier = s.tier;
      const run = s.streak;
      const dex = discover(meId.current, f.fish.id);
      setLanded({
        fish: f.fish, tier, coins: payout(f.fish, tier, run, s.perfect), oddsHere: oddsAt(tier).get(f.fish.id)!, kg: f.kg,
        streak: run, perfect: s.perfect, isNew: dex.isNew, found: dex.found, ate: s.eaten,
      });
      s.streak += 1;
      setStreak(s.streak);
      go("caught");
      setSaved(null);
      if (canSave)
        recordCatch(f.fish.id, tier, f.kg, run, s.perfect).then(setSaved, () => setSaved({ error: "That catch didn't save." }));
    };

    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [canSave]);

  // Space or the up arrow reel while held, for keyboards.
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if ((e.key === " " || e.key === "ArrowUp") && (g.current.phase === "fish" || g.current.phase === "hooked")) {
        e.preventDefault();
        // While waiting, a press is a twitch; once a fish bites, holding it reels.
        if (g.current.phase === "fish" && !g.current.biter) {
          if (!e.repeat) twitchTap();
        } else g.current.keyReel = true;
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === " " || e.key === "ArrowUp") g.current.keyReel = false;
    };
    addEventListener("keydown", down);
    addEventListener("keyup", up);
    return () => {
      removeEventListener("keydown", down);
      removeEventListener("keyup", up);
    };
  }, []);

  // ------------------------------------------------------------ questions

  const usedKey = `krillion-used-${me.id}`;
  const ask = async () => {
    setQuestion(null);
    setTyped("");
    setMiss(null);
    try {
      setQuestion(await pickQuestion(me.id));
    } catch {
      setMiss("Couldn't get a question. Check your connection and try again.");
    }
  };

  // The first question, once the game is on screen.
  useEffect(() => {
    let live = true;
    pickQuestion(me.id).then(
      (q) => live && setQuestion(q),
      () => live && setMiss("Couldn't get a question. Check your connection and try again."),
    );
    return () => { live = false; };
  }, [me.id]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!question || checking) return;
    if (!typed.trim()) return setMiss("Type an answer first.");
    setChecking(true);
    let found: Omit<Cast, "meters"> | null = null;
    try {
      found = await answerQuestion(question.id, typed);
    } catch {
      setChecking(false);
      return setMiss("Couldn't check that answer. Try again.");
    }
    setChecking(false);
    if (!found) return setMiss(`“${typed.trim()}” isn't on the board. Try another answer.`);
    const used: Record<string, string[]> = JSON.parse(localStorage.getItem(usedKey) ?? "{}");
    if (used[question.id]?.includes(found.answer)) return setMiss(`You've already cast with “${found.answer}”. Try a different one.`);
    used[question.id] = [...(used[question.id] ?? []), found.answer];
    const keep = Object.keys(used).slice(-200);
    localStorage.setItem(usedKey, JSON.stringify(Object.fromEntries(keep.map((k) => [k, used[k]]))));

    const s = g.current;
    s.tier = found.tier;
    s.castT = 0;
    s.splashed = false;
    s.sinkDur = 1.4 + found.tier * 0.85;
    s.splashX = Math.min(s.W * 0.7, boatLeft(s.W) + BOAT_W + s.W * 0.18);
    // Within a tier, the rarer the answer the deeper it goes.
    const meters = Math.round(Math.min(10900, TIER_METERS[found.tier] * (1 + Math.min(0.25, Math.max(0, -Math.log10(found.share * 20)) * 0.08))));
    s.lure = { x: 0, y: 0, vx: 0, vy: 0, baseY: metersToY(meters), angle: -0.6, flutter: 0, jig: 0 };
    s.swimmers = [];
    s.biter = null;
    s.tension = 0;
    s.reelSpeed = s.burst = s.steady = s.dart = 0;
    s.flying = false;
    s.tapped = false;
    s.taps = [];
    physics().rope.pts = [];
    setBiting(false);
    setSwimmers([]);
    setMiss(null);
    setCast({ ...found, meters });
    setBanner(false);
    say("");
    if (found.tier >= 3) jolt();
    go("cast");
  };

  const reset = () => {
    const s = g.current;
    s.swimmers = [];
    s.hooked = null;
    s.biter = null;
    setBiting(false);
    setSwimmers([]);
    setLanded(null);
    setLost(null);
    setCast(null);
    setBanner(false);
    setTyped("");
    setMiss(null);
    say("");
    go("ask");
  };
  const next = () => {
    reset();
    void ask();
  };

  // Turning the reel: add up how far the handle goes round, either way.
  const lastAngle = useRef<number | null>(null);
  const onKnob = (e: React.PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const cx = box.left + box.width / 2, cy = box.top + box.height / 2;
    const dx = e.clientX - cx, dy = e.clientY - cy;
    if (e.type === "pointerdown") {
      e.currentTarget.setPointerCapture(e.pointerId);
      lastAngle.current = Math.atan2(dy, dx);
      return;
    }
    if (lastAngle.current === null || Math.hypot(dx, dy) < 8) return;
    const a = Math.atan2(dy, dx);
    let d = a - lastAngle.current;
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    lastAngle.current = a;
    g.current.reelAccum += Math.abs(d);
    g.current.knobAngle += d;
    if (knob.current) knob.current.style.transform = `rotate(${g.current.knobAngle}rad)`;
  };
  const offKnob = () => (lastAngle.current = null);

  const tierInfo = cast ? ANSWER_TIERS[cast.tier] : null;
  const fishing = phase === "fish" || phase === "hooked";

  return (
    <div
      ref={view}
      // Swipe between tabs works here too, except while a fish is on: then the reel needs your finger.
      data-noswipe={phase === "ask" || phase === "caught" || phase === "snapped" ? undefined : ""}
      className="kr-view kr-wide relative overflow-clip sm:rounded-2xl"
      style={{ height: "min(calc(100svh - 7.5rem), 960px)", minHeight: 500 }}
    >
      <div className="absolute inset-0">
        {/* The world: sky, boat, and the whole ocean below, moved by the camera. */}
        <div ref={world} className="absolute inset-x-0 top-0 will-change-transform" style={{ height: WORLD, background: WATER }}>
          <Scenery />
          <Boat refEl={boat} rod={rod} me={me} />
          {swimmers.map((f) => (
            <div
              key={f.key}
              ref={(el) => { if (el) fishEls.current.set(f.key, el); else fishEls.current.delete(f.key); }}
              className="absolute top-0 left-0 will-change-transform"
              style={{ width: f.w }}
            >
              <FishArt fish={f.fish} width={f.w} />
            </div>
          ))}
          <div ref={lure} className="kr-lure absolute top-0 left-0 opacity-0" style={{ "--glow": tierInfo?.color ?? "#fff" } as React.CSSProperties}>
            <Lure />
            <span ref={pulse} className="kr-ripple" />
          </div>
        </div>
        {/* Water surface, line, spray and bubbles, drawn every frame over the world. */}
        <canvas ref={canvas} className="pointer-events-none absolute inset-0 size-full" aria-hidden="true" />
      </div>

      {/* Depth readout, and how much fight the fish has left. */}
      {(phase === "cast" || fishing || phase === "snapped") && (
        <div className="absolute top-3 left-3 grid gap-1.5">
          <span className="kr-chip font-mono text-sm"><span ref={meter}>0 m</span></span>
          {phase === "hooked" && (
            <span className="kr-chip grid w-40 gap-1 text-xs">
              <span className="flex justify-between"><span>Fish energy</span></span>
              <span className="block h-1.5 overflow-hidden rounded-full bg-white/20">
                <span ref={energyBar} className="block h-full origin-left rounded-full bg-[#ffb35e]" />
              </span>
              <span className="text-white/75">{feel}</span>
            </span>
          )}
          {phase === "hooked" && chomp && (
            <span className="kr-chip kr-chomp w-48 text-xs font-semibold text-[#ffd25e]">
              Chomp! A {chomp.hunter.name} ate your {chomp.prey.name}. Land it!
            </span>
          )}
          {streak > 0 && (
            <span className="kr-chip kr-streak w-fit text-xs font-semibold">Streak {streak} · coins ×{streakBonus(streak)}</span>
          )}
        </div>
      )}

      {/* The question and the answer box, floating over the sky. */}
      {phase === "ask" && (
        <form onSubmit={submit} className="absolute inset-x-3 top-3 sm:inset-x-6 sm:top-5">
          <p className="kr-question font-display text-[1.6rem] leading-tight text-white sm:text-3xl" aria-live="polite">
            {question ? question.text : miss ? "" : "Finding a question…"}
          </p>
          <div className="mt-3 flex gap-2">
            <input
              value={typed}
              onChange={(e) => { setTyped(e.target.value); setMiss(null); }}
              placeholder="Your answer…"
              aria-label="Your answer"
              enterKeyHint="go"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              disabled={!question}
              className={`kr-glass min-w-0 flex-1 rounded-xl px-3.5 py-2.5 text-lg ${miss ? "kr-nope" : ""}`}
            />
            <button className="kr-glass kr-cast-btn shrink-0 rounded-xl px-4 font-semibold" disabled={!question || checking}>
              {checking ? "…" : "Cast"}
            </button>
          </div>
          <p className="kr-question mt-2 min-h-5 text-sm text-[#ffd9d0]" role="status">{miss}</p>
          <p className="kr-question mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-white/85">
            <button type="button" className="underline underline-offset-2" onClick={() => void ask()}>New question</button>
            <Link href={bankHref} className="underline underline-offset-2">See every answer’s rarity</Link>
          </p>
        </form>
      )}

      {/* How rare the answer was, once the lure settles. */}
      {banner && tierInfo && cast && (
        <div key={cast.answer} className={`kr-banner kr-banner-${cast.tier} pointer-events-none absolute inset-x-6 top-14 text-center`}>
          <p className="font-display text-2xl font-bold" style={{ color: tierInfo.color }}>{tierInfo.name}!</p>
          <p className="text-sm text-white/90">“{cast.answer}” · {sharePercent(cast.share)} of answers</p>
          <p className="text-sm text-white/85">Down to {cast.meters.toLocaleString("en-US")} m, {zoneAt(cast.meters).name.toLowerCase()}</p>
        </div>
      )}

      {/* Interest, before a bite. */}
      {phase === "fish" && (
        <div className="absolute bottom-4 left-4 w-36">
          <p className="text-xs font-semibold tracking-wide text-white/85 uppercase">Interest</p>
          <span className="mt-1 block h-2.5 overflow-hidden rounded-full bg-white/20">
            <span ref={interestBar} className="block h-full origin-left rounded-full bg-[linear-gradient(90deg,#7cc4ff,#ffd25e,#ff6a6a)]" style={{ transform: "scaleX(0)" }} />
          </span>
          <button type="button" onClick={reset} className="mt-3 text-xs text-white/70 underline">Reel in and give up</button>
        </div>
      )}

      {/* The line's tension: climbs when the fish fights and you keep reeling. */}
      {phase === "hooked" && (
        <div className="absolute top-1/2 right-3 flex -translate-y-1/2 flex-col items-center gap-1">
          <span className={`text-[0.65rem] font-bold tracking-wide uppercase ${alert ? "kr-fight-label text-[#ff6a6a]" : "text-white/80"}`}>
            Line
          </span>
          <span ref={tensionBox} className={`relative block h-48 w-4 overflow-hidden rounded-full border border-white/40 bg-black/35 ${alert ? "kr-fight-bar" : ""}`}>
            <span className="absolute inset-x-0 top-0 h-[18%] bg-[#ff4d4d]/25" />
            <span ref={tensionBar} className="absolute inset-0 origin-bottom bg-[linear-gradient(0deg,#5fd38a,#ffd25e_60%,#ff4d4d)]" style={{ transform: "scaleY(0)" }} />
          </span>
        </div>
      )}

      {/* While waiting for a bite: the Twitch button. */}
      {phase === "fish" && !biting && (
        <div className="absolute right-4 bottom-4 select-none">
          <button
            type="button"
            onPointerDown={(e) => { e.preventDefault(); twitchTap(); }}
            onKeyDown={(e) => { if (e.key === "Enter") twitchTap(); }}
            aria-label="Twitch the lure (or press the space bar)"
            className="kr-twitch grid size-28 touch-none place-items-center rounded-full font-display text-lg font-bold text-white"
          >
            Twitch
          </button>
        </div>
      )}

      {/* Once a fish bites: the reel. */}
      {(phase === "hooked" || (phase === "fish" && biting)) && (
        <div className="absolute right-4 bottom-4 select-none">
          <div
            role="slider"
            aria-label="Reel: drag around in circles, or hold the space bar"
            aria-valuenow={0}
            tabIndex={0}
            onPointerDown={onKnob}
            onPointerMove={onKnob}
            onPointerUp={offKnob}
            onPointerCancel={offKnob}
            className="kr-reel grid size-28 touch-none place-items-center rounded-full"
          >
            <div ref={knob} className="relative size-full">
              <span className="kr-reel-arm" />
              <span className="kr-reel-handle" />
            </div>
            <span className="pointer-events-none absolute text-[0.6rem] font-bold tracking-widest text-white/80 uppercase">Reel</span>
          </div>
        </div>
      )}

      {hint && fishing && (
        <p className={`pointer-events-none absolute inset-x-0 bottom-36 px-4 text-center font-semibold text-white drop-shadow ${alert ? "kr-fight-label text-base" : "text-sm"}`} role="status">
          {hint}
        </p>
      )}

      {/* Results. */}
      {phase === "caught" && landed && (
        <div className={`kr-result kr-result-${landed.fish.rarity} absolute inset-3 grid place-items-center overflow-y-auto p-4 text-center`}>
          <div className="relative z-10 grid justify-items-center">
            {landed.isNew && <p className="kr-new mb-1 rounded-full bg-[#14d9c4]/20 px-3 py-0.5 text-sm font-semibold text-[#0d8f81]">New fish! {landed.found} of {FISH.length} found</p>}
            <p className="font-semibold tracking-widest uppercase" style={{ color: RARITY_COLOR[landed.fish.rarity] }}>{landed.fish.rarity}</p>
            <div className="kr-catch my-2">
              <FishArt fish={landed.fish} width={Math.min(260, 150 * Math.sqrt(landed.fish.size))} />
            </div>
            <p className="font-display text-3xl">{landed.fish.name} <span lang="ja" className="text-base text-soft">{landed.fish.jp}</span></p>
            <p className="mt-1 font-semibold">
              {formatKg(landed.kg)}
              {sizeOf(landed.fish, landed.kg) > 0.8 && <span className="ml-2 rounded-full bg-[#f0b400]/20 px-2 py-0.5 text-sm text-[#b87900]">Trophy size</span>}
            </p>
            <p className="mt-1 text-soft">{percent(landed.fish.odds)} chance, {oneIn(landed.fish.odds)} · {percent(landed.oddsHere)} at this depth</p>
            {landed.ate && <p className="mt-1 text-sm text-soft">It ate the {landed.ate.name} you hooked first.</p>}
            <p className="kr-coins mt-3 font-display text-4xl font-bold">+{landed.coins} <span className="kr-coin" aria-hidden="true" /></p>
            {(landed.perfect || landed.streak > 0) && (
              <p className="mt-1 flex flex-wrap justify-center gap-2 text-sm font-semibold">
                {landed.perfect && <span className="kr-perfect">Perfect hook ×1.25</span>}
                {landed.streak > 0 && <span className="kr-streak">Streak ×{streakBonus(landed.streak)}</span>}
              </p>
            )}
            <p className="mt-1 min-h-5 text-sm text-soft" role="status">
              {!canSave ? "Coins aren't saved yet: the database needs the Jeopbllardy update."
                : !saved ? "Saving…"
                : saved.error ?? `You have ${saved.total?.toLocaleString("en-US")} coins.`}
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button type="button" className="btn" onClick={next}>Next question</button>
              <button type="button" className="btn btn-quiet" onClick={reset}>Another answer to this one</button>
            </div>
          </div>
        </div>
      )}
      {phase === "snapped" && lost && (
        <div className="kr-result absolute inset-x-3 top-1/4 grid justify-items-center p-5 text-center">
          <p className="font-display text-3xl">Snap!</p>
          <p className="mt-1 text-soft">The line broke and it got away: <b style={{ color: RARITY_COLOR[lost.fish.rarity] }}>{lost.fish.name}</b>, {formatKg(lost.kg)}, {lost.fish.rarity}, {percent(lost.fish.odds)}. Next time, let go of the reel while it fights. Your streak is over.</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <button type="button" className="btn" onClick={next}>Next question</button>
            <button type="button" className="btn btn-quiet" onClick={reset}>Try this one again</button>
          </div>
        </div>
      )}
    </div>
  );
}

/** A random question, skipping the ones this person saw lately. */
async function pickQuestion(userId: string) {
  const key = `krillion-recent-${userId}`;
  const recent: string[] = JSON.parse(localStorage.getItem(key) ?? "[]");
  const q = await newQuestion(recent);
  localStorage.setItem(key, JSON.stringify([...recent, q.id].slice(-40)));
  return q;
}

const zoneAt = (m: number) => [...ZONES].reverse().find((z) => m >= z.m)!;

/** A minnow-shaped lure, nose at the right where the line ties on. */
function Lure() {
  return (
    <svg viewBox="0 0 40 22" width="48" height="26" className="absolute overflow-visible" style={{ left: -45, top: -9.5 }} aria-hidden="true">
      <defs>
        <linearGradient id="kr-lure-body" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1f6f6a" />
          <stop offset="0.45" stopColor="#7fd1c2" />
          <stop offset="0.55" stopColor="#e9f4f2" />
          <stop offset="1" stopColor="#ffffff" />
        </linearGradient>
      </defs>
      {/* hooks */}
      <path d="M12 13 v4 q0 3 -2.5 3 M12 17 q0 3 2.5 3 M25 13 v4 q0 3 -2.5 3 M25 17 q0 3 2.5 3" stroke="#9aa3a8" strokeWidth="0.9" fill="none" strokeLinecap="round" />
      {/* tail */}
      <path d="M3 8 L-2 3 L-1 8 L-2 13 Z" fill="#1f6f6a" />
      {/* body */}
      <path d="M3 8 Q12 1 26 2.5 Q36 4 37.5 8 Q36 12 26 13.5 Q12 15 3 8 Z" fill="url(#kr-lure-body)" stroke="#0d3b38" strokeWidth="0.5" />
      <path d="M8 6 Q18 3 30 4.5" stroke="#fff" strokeWidth="0.8" opacity="0.7" fill="none" />
      <path d="M10 9.5 L28 9.5" stroke="#c43c2f" strokeWidth="1" opacity="0.8" />
      {/* diving lip */}
      <path d="M36.5 9.5 L42 13 L40 15 L35 11 Z" fill="#cfe9ef" opacity="0.75" stroke="#9cc" strokeWidth="0.4" />
      {/* eye */}
      <circle cx="32" cy="6.5" r="2" fill="#ffd25e" />
      <circle cx="32.4" cy="6.5" r="1" fill="#111" />
    </svg>
  );
}

/** The fisherman: you, in a little wooden boat. */
function Boat({ refEl, rod, me }: {
  refEl: React.RefObject<HTMLDivElement | null>;
  rod: React.RefObject<SVGPathElement | null>;
  me: { id: string; name: string; color: string };
}) {
  return (
    <div
      ref={refEl}
      className="absolute top-0 left-0 will-change-transform"
      style={{ width: BOAT_W, height: BOAT_H, transformOrigin: `${BOAT_PIVOT.x}px ${BOAT_PIVOT.y}px`, transform: `translate3d(-999px, ${BOAT_TOP}px, 0)` }}
    >
      <svg viewBox={`0 0 ${BOAT_W} ${BOAT_H}`} className="absolute inset-0 size-full overflow-visible" aria-hidden="true">
        <defs>
          <linearGradient id="kr-hull" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#8a5632" />
            <stop offset="0.5" stopColor="#6b3f22" />
            <stop offset="1" stopColor="#3d2312" />
          </linearGradient>
          <linearGradient id="kr-rodg" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#2a1c12" />
            <stop offset="1" stopColor="#6b5a4a" />
          </linearGradient>
        </defs>
        {/* lantern pole at the stern */}
        <path d="M30 128 L30 78" stroke="#4a3322" strokeWidth="2.5" />
        <path d="M30 80 L40 80" stroke="#4a3322" strokeWidth="2" />
        <rect x="36" y="80" width="8" height="11" rx="2" fill="#ffcf7a" stroke="#4a3322" strokeWidth="1" />
        <circle cx="40" cy="86" r="9" fill="#ffcf7a" opacity="0.25" />
        {/* outboard motor */}
        <path d="M12 116 L22 116 L22 136 L16 150 L12 150 Z" fill="#c94a35" stroke="#7a2a1c" strokeWidth="1" />
        <rect x="9" y="110" width="15" height="9" rx="2" fill="#e8e1d5" stroke="#7a2a1c" strokeWidth="1" />
        {/* bucket */}
        <path d="M140 112 L156 112 L154 128 L142 128 Z" fill="#3f7fa6" stroke="#244b63" strokeWidth="1" />
        <path d="M140 112 Q148 104 156 112" stroke="#244b63" strokeWidth="1" fill="none" />
        {/* the fisher's body and arms */}
        <path d="M86 128 L88 98 Q99 88 110 98 L112 128 Z" fill="#b8432f" />
        <path d="M88 108 L112 108" stroke="#8e3020" strokeWidth="1" opacity="0.6" />
        <path d="M104 100 L110 97" stroke="#e8c4a0" strokeWidth="6" strokeLinecap="round" />
        {/* rod, bent live by the game */}
        <path ref={rod} d={`M${ROD_HANDLE.x} ${ROD_HANDLE.y} L170 18`} stroke="url(#kr-rodg)" strokeWidth="3" strokeLinecap="round" fill="none" />
        <circle cx={ROD_HANDLE.x + 5} cy={ROD_HANDLE.y - 6} r="4.5" fill="#7d858b" stroke="#3a3f43" strokeWidth="1" />
        {/* hull: planks, rails and a raised bow */}
        <path d="M8 124 L172 124 Q186 112 194 102 Q190 130 172 150 Q100 162 30 154 Q14 142 8 124 Z" fill="url(#kr-hull)" />
        <path d="M14 134 Q100 140 182 128 M20 144 Q100 150 176 139" stroke="#2f1a0d" strokeWidth="1" opacity="0.55" fill="none" />
        <path d="M8 124 L172 124 Q186 112 194 102" stroke="#c48a55" strokeWidth="3.5" fill="none" strokeLinecap="round" />
        <path d="M10 127 L170 127" stroke="#3d2312" strokeWidth="1.2" opacity="0.6" />
        <circle cx="160" cy="133" r="5" fill="#f5efe3" stroke="#b8432f" strokeWidth="2" />
        <path d="M60 136 l4 0 M90 138 l4 0 M120 136 l4 0" stroke="#d9b48a" strokeWidth="1.4" opacity="0.6" />
      </svg>
      <div className="absolute" style={{ left: 74, top: 46 }}>
        <Mate id={me.id} name={me.name} color={me.color} size={50} label={false} />
      </div>
    </div>
  );
}

/** Everything that doesn't move with the game: sky, sea, zones, critters. */
function Scenery() {
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden="true">
      {/* sky: low sun, haze and clouds */}
      <span className="kr-sun absolute rounded-full" style={{ right: "16%", top: SURFACE - 120, width: 70, height: 70 }} />
      {[0, 1, 2, 3].map((i) => (
        <span
          key={i}
          className="kr-cloud absolute rounded-full"
          style={{ top: 30 + i * 38, left: `${(i * 27) % 90}%`, width: 120 + i * 40, height: 18 + (i % 2) * 10, animationDelay: `${-i * 11}s`, animationDuration: `${50 + i * 12}s`, opacity: 0.55 - i * 0.08 }}
        />
      ))}
      <svg viewBox="0 0 400 100" preserveAspectRatio="none" className="absolute inset-x-0 w-full" style={{ top: SURFACE - 100, height: 100 }}>
        <defs>
          <linearGradient id="kr-haze" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#7d8ea6" />
            <stop offset="1" stopColor="#c9a88f" />
          </linearGradient>
        </defs>
        <path d="M0 100 L0 78 L50 72 L110 82 L190 50 L228 28 L252 28 L290 52 L350 78 L400 72 L400 100 Z" fill="url(#kr-haze)" opacity="0.7" />
        <path d="M220 34 L228 28 L252 28 L260 34 L250 37 L240 33 L230 37 Z" fill="#fff6ee" opacity="0.85" />
        <path d="M0 100 L0 90 L80 86 L150 92 L260 88 L330 93 L400 88 L400 100 Z" fill="#9a8a86" opacity="0.5" />
      </svg>
      {/* far swells and sun glitter */}
      <div className="kr-sea kr-sea-back absolute inset-x-0" style={{ top: SURFACE - 12, height: 26 }} />
      <div className="kr-sea kr-sea-mid absolute inset-x-0" style={{ top: SURFACE - 8, height: 26 }} />
      <div className="kr-glitter absolute" style={{ right: "6%", width: "28%", top: SURFACE - 7, height: 10 }} />

      {/* light from above: rays, and the dancing caustics just under the surface */}
      <div className="kr-caustics absolute inset-x-0" style={{ top: SURFACE + 6, height: 520 }} />
      {[0, 1, 2, 3].map((i) => (
        <span key={i} className="kr-ray absolute" style={{ top: SURFACE, left: `${8 + i * 24}%`, height: 900, animationDelay: `${-i * 1.7}s` }} />
      ))}

      {/* depth ruler */}
      {TICKS.map((m) => (
        <span key={m} className="absolute left-2 flex items-center gap-1 font-mono text-[0.65rem] text-white/50" style={{ top: metersToY(m) - 7 }}>
          <span className="inline-block h-px w-3 bg-white/40" />{m.toLocaleString("en-US")} m
        </span>
      ))}
      {ZONES.map((z) => (
        <span key={z.m} className="absolute right-10 text-right text-white/60" style={{ top: metersToY(z.m) + 30 }}>
          <span className="block font-display text-lg">{z.name}</span>
          <span lang="ja" className="block text-xs">{z.jp}</span>
        </span>
      ))}

      {/* bubbles */}
      {Array.from({ length: 18 }, (_, i) => (
        <span
          key={i}
          className="kr-bubble absolute rounded-full border border-white/50"
          style={{
            left: `${seeded(i) * 96}%`, top: SURFACE + 60 + seeded(i + 50) * 4200,
            width: 4 + seeded(i + 9) * 8, height: 4 + seeded(i + 9) * 8,
            animationDelay: `${-seeded(i + 3) * 6}s`, animationDuration: `${4 + seeded(i + 4) * 4}s`,
          }}
        />
      ))}

      {/* marine snow drifting down through the dark */}
      {Array.from({ length: 70 }, (_, i) => (
        <span
          key={i}
          className="kr-snow absolute rounded-full"
          style={{
            left: `${seeded(i + 600) * 98}%`, top: metersToY(150) + seeded(i + 700) * (WORLD - metersToY(150) - 160),
            width: 1.5 + seeded(i + 800) * 2.5, height: 1.5 + seeded(i + 800) * 2.5,
            animationDelay: `${-seeded(i + 900) * 14}s`, animationDuration: `${10 + seeded(i + 950) * 10}s`,
          }}
        />
      ))}

      {/* twilight jellyfish */}
      {[0, 1, 2].map((i) => (
        <span key={i} className="kr-jelly absolute" style={{ left: `${15 + i * 32}%`, top: metersToY(300 + i * 220), animationDelay: `${-i * 2}s` }}>
          <svg viewBox="0 0 40 60" width="34" height="52">
            <path d="M4 20 Q20 -6 36 20 Q20 26 4 20 Z" fill="#f2c4cf" opacity="0.55" />
            {[8, 14, 20, 26, 32].map((x) => <path key={x} className="kr-tendril" d={`M${x} 22 q 3 12 0 24 q -3 8 0 14`} stroke="#f2c4cf" strokeWidth="1.2" fill="none" opacity="0.5" />)}
          </svg>
        </span>
      ))}

      {/* glowing specks in the dark */}
      {Array.from({ length: 46 }, (_, i) => (
        <span
          key={i}
          className="kr-glow absolute rounded-full"
          style={{
            left: `${seeded(i + 100) * 98}%`, top: metersToY(900) + seeded(i + 200) * (WORLD - metersToY(900) - 200),
            width: 2 + seeded(i + 300) * 3, height: 2 + seeded(i + 300) * 3,
            backgroundColor: ["#7ff7ff", "#9dffb0", "#c9a6ff", "#ffd1f2"][i % 4],
            animationDelay: `${-seeded(i + 400) * 4}s`,
          }}
        />
      ))}

      {/* a distant angler's light in the abyss */}
      <span className="kr-far-light absolute" style={{ left: "70%", top: metersToY(4600) }} />
      <span className="kr-far-light absolute" style={{ left: "18%", top: metersToY(3200), animationDelay: "-2s" }} />

      {/* the trench floor, and something watching */}
      <svg viewBox="0 0 400 200" preserveAspectRatio="none" className="absolute inset-x-0 w-full" style={{ top: WORLD - 200, height: 200 }}>
        <path d="M0 200 L0 120 Q40 80 80 110 T160 100 T240 120 T320 90 T400 110 L400 200 Z" fill="#0b0414" />
        <path d="M120 110 L128 70 L136 108 Z M300 96 L306 64 L314 94 Z" fill="#1a0b28" />
      </svg>
      <span className="kr-vent absolute" style={{ left: "31%", top: WORLD - 150 }} />
      <span className="kr-vent absolute" style={{ left: "76%", top: WORLD - 160, animationDelay: "-1.3s" }} />
      <span className="kr-eye-deep absolute" style={{ left: "52%", top: metersToY(8200) }} />
    </div>
  );
}
