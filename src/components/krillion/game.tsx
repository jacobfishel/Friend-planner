"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { recordCatch } from "@/app/actions";
import {
  ANSWER_TIERS, QUESTIONS, RARITIES, RARITY_COLOR, coinsFor, matchAnswer, oddsAt, oneIn, percent, rollFish,
  type AnswerTier, type Fish, type Question,
} from "@/lib/krillion";
import { Mate } from "../mate";
import { FishArt } from "./fish-art";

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
  #f2c9a2 0px, #f7e6c9 ${SURFACE - 40}px, #f4ead6 ${SURFACE}px,
  #63c1cc ${SURFACE}px, #2f8bb0 ${metersToY(120)}px, #1c5c8f ${metersToY(400)}px,
  #123a6b ${metersToY(1000)}px, #0b2147 ${metersToY(2500)}px, #071431 ${metersToY(4000)}px,
  #050a1c ${metersToY(6000)}px, #12061f ${metersToY(9000)}px, #1d0830 ${WORLD}px)`;

/** Same every render, so the server and browser draw identical scenery. */
const seeded = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return Math.round((x - Math.floor(x)) * 1000) / 1000;
};

// ---------------------------------------------------------------- the game

type Phase = "pick" | "answer" | "cast" | "fish" | "hooked" | "leap" | "caught" | "snapped";

type Swimmer = {
  key: number;
  fish: Fish;
  w: number;
  x: number; y: number; vx: number; vy: number;
  dir: 1 | -1; tilt: number;
  interest: number;
  wx: number; wy: number; wander: number; orbit: number;
  state: "swim" | "bite" | "hooked" | "flee" | "gone";
  swim: string;
};

type Landed = { fish: Fish; tier: AnswerTier; answer: string; coins: number; oddsHere: number };

/** How interested a fish has to get before it bites. */
const BITE = 0.95;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const rand = (lo: number, hi: number) => lo + Math.random() * (hi - lo);
const ease = (u: number) => (u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2);

export function KrillionGame({ me, canSave }: { me: { id: string; name: string; color: string }; canSave: boolean }) {
  const [phase, setPhase] = useState<Phase>("pick");
  const [question, setQuestion] = useState<Question | null>(null);
  const [typed, setTyped] = useState("");
  const [miss, setMiss] = useState<string | null>(null);
  const [cast, setCast] = useState<{ tier: AnswerTier; answer: string } | null>(null);
  const [banner, setBanner] = useState(false);
  const [swimmers, setSwimmers] = useState<Swimmer[]>([]);
  const [landed, setLanded] = useState<Landed | null>(null);
  const [lost, setLost] = useState<Fish | null>(null);
  const [saved, setSaved] = useState<{ total?: number; error?: string } | null>(null);
  const [hint, setHint] = useState("");
  const [fighting, setFighting] = useState(false);

  const view = useRef<HTMLDivElement>(null);
  const world = useRef<HTMLDivElement>(null);
  const line = useRef<SVGPathElement>(null);
  const lure = useRef<HTMLDivElement>(null);
  const ripple = useRef<HTMLSpanElement>(null);
  const meter = useRef<HTMLSpanElement>(null);
  const interestBar = useRef<HTMLSpanElement>(null);
  const tensionBar = useRef<HTMLSpanElement>(null);
  const knob = useRef<HTMLDivElement>(null);
  const fishEls = useRef(new Map<number, HTMLDivElement>());

  // Everything that changes every frame lives here, outside React.
  const g = useRef({
    phase: "pick" as Phase,
    W: 360, H: 560, camera: 0,
    lure: { x: 0, y: 0, vy: 0, baseY: 0 },
    t: 0, castT: 0, tier: 0 as AnswerTier, sinkDur: 2,
    splashX: 0,
    swimmers: [] as Swimmer[],
    reelAccum: 0, reelSpeed: 0, burst: 0, steady: 0, keyReel: false, knobAngle: 0,
    hooked: null as Swimmer | null, tension: 0, fighting: false, fightT: 0, fightAge: 0, pxPerRad: 10, leapT: 0,
    hint: "", meters: -1,
  });

  const go = (p: Phase) => {
    g.current.phase = p;
    setPhase(p);
  };
  const say = (text: string) => {
    if (g.current.hint === text) return;
    g.current.hint = text;
    setHint(text);
  };

  // A quick shake of the whole view, for big moments.
  const jolt = () => {
    const el = view.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.classList.remove("kr-shake");
    void el.offsetWidth;
    el.classList.add("kr-shake");
  };

  const tip = () => ({ x: g.current.W * 0.28 + 66, y: SURFACE - 132 });

  // Keep the view's size current.
  useEffect(() => {
    const el = view.current!;
    const measure = () => {
      g.current.W = el.clientWidth;
      g.current.H = el.clientHeight;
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

    const twitch = (strength: number) => {
      const s = g.current;
      s.lure.vy = -150 * strength;
      const r = ripple.current;
      if (r) {
        r.classList.remove("kr-ring");
        void r.offsetWidth;
        r.classList.add("kr-ring");
      }
      for (const f of s.swimmers) {
        if (f.state !== "swim") continue;
        const d = Math.hypot(f.x - s.lure.x, f.y - s.lure.y);
        if (d > 520) continue;
        f.interest = Math.min(1, f.interest + strength * 0.34 * (1 - d / 600) * rand(0.7, 1.3));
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
      setLost(f.fish);
      jolt();
      setFighting(false);
      go("snapped");
    };

    const step = (now: number) => {
      const s = g.current;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      s.t += dt;
      const { W, H } = s;
      const L = s.lure;

      // How fast the reel is turning, in radians a second.
      const turning = s.keyReel ? 9 : s.reelAccum / Math.max(dt, 0.001);
      s.reelAccum = 0;
      s.reelSpeed += (turning - s.reelSpeed) * Math.min(1, dt * 12);

      let cameraTarget = 0;

      if (s.phase === "cast") {
        s.castT += dt;
        const t0 = tip();
        if (s.castT < 0.55) {
          L.x = t0.x; L.y = t0.y;
        } else if (s.castT < 1.25) {
          const u = (s.castT - 0.55) / 0.7;
          L.x = t0.x + (s.splashX - t0.x) * u;
          L.y = t0.y + (SURFACE - t0.y) * u - Math.sin(u * Math.PI) * 150;
        } else {
          const u = clamp((s.castT - 1.25) / s.sinkDur, 0, 1);
          L.y = SURFACE + ease(u) * (L.baseY - SURFACE);
          L.x = s.splashX + (W * 0.5 - s.splashX) * ease(u) + Math.sin(s.t * 1.8) * 14 * u;
          cameraTarget = L.y - H * 0.45;
          if (u >= 1) {
            spawn();
            go("fish");
            setBanner(true);
            say("Twitch the reel: a quick little spin, then stop.");
          }
        }
      }

      if (s.phase === "fish") {
        // A burst of turning then a stop is a twitch; steady winding scares fish.
        if (s.reelSpeed > 1.2) {
          s.burst += s.reelSpeed * dt;
          s.steady += dt;
        } else {
          if (s.burst > 0.4) twitch(Math.min(1, s.burst / 3));
          s.burst = 0;
          s.steady = 0;
        }
        if (s.steady > 1.2) say("Too steady, they're spooked. Twitch it instead!");
        else if (s.swimmers.some((f) => f.interest > 0.6)) say("They're interested… keep twitching!");
        else say("Twitch the reel: a quick little spin, then stop.");

        L.vy += (L.baseY - L.y) * 7 * dt - L.vy * 3.2 * dt;
        L.y += L.vy * dt;
        L.x += (W * 0.5 + Math.sin(s.t * 0.9) * 12 - L.x) * dt;
        cameraTarget = L.y - H * 0.45;
        let best = 0;
        for (const f of s.swimmers) if (f.state === "swim") best = Math.max(best, f.interest);
        if (interestBar.current) interestBar.current.style.transform = `scaleX(${Math.min(1, best / BITE)})`;
      }

      if (s.phase === "hooked") {
        const f = s.hooked!;
        const rank = RARITIES.indexOf(f.fish.rarity);
        const strength = 0.7 + rank * 0.22;
        s.fightT -= dt;
        if (s.fightT <= 0) {
          s.fighting = !s.fighting;
          s.fightT = s.fighting ? rand(1, 2) * (1 + rank * 0.12) : rand(1.4, 3);
          s.fightAge = 0;
          setFighting(s.fighting);
          if (s.fighting) jolt();
        }
        const reeling = s.reelSpeed > 0.8;
        s.fightAge += dt;
        if (s.fighting) {
          // A moment to react before a fight starts pulling hard.
          const ramp = Math.min(1, s.fightAge / 0.45);
          if (reeling) {
            s.tension += (0.18 + s.reelSpeed * 0.07) * strength * ramp * dt;
            L.y -= s.reelSpeed * s.pxPerRad * 0.15 * dt;
          } else {
            s.tension -= 0.45 * dt;
            L.y = Math.min(L.baseY + 240, L.y + 55 * strength * dt);
          }
          say("It's fighting! Let go of the reel!");
        } else {
          if (reeling) {
            s.tension += (s.reelSpeed * 0.012 - 0.06) * dt;
            L.y -= s.reelSpeed * s.pxPerRad * dt;
          } else s.tension -= 0.3 * dt;
          say("Reel it in! Wind the reel round and round.");
        }
        s.tension = clamp(s.tension, 0, 1);
        if (tensionBar.current) tensionBar.current.style.transform = `scaleY(${s.tension})`;
        const lx = s.fighting ? W * 0.5 + Math.sin(s.t * 1.7) * W * 0.28 : W * 0.5;
        L.x += (lx - L.x) * dt * (s.fighting ? 2.5 : 1);
        if (s.tension >= 1) snap();
        else if (L.y <= SURFACE + 6) {
          L.y = SURFACE;
          s.leapT = 0;
          setFighting(false);
          go("leap");
        }
        cameraTarget = L.y - H * 0.5;
      }

      if (s.phase === "leap") {
        s.leapT += dt;
        const u = clamp(s.leapT / 1.1, 0, 1);
        const f = s.hooked;
        if (f) {
          f.x = L.x + (W * 0.35 - L.x) * u;
          f.y = SURFACE - Math.sin(u * Math.PI) * 220;
          f.tilt = -1.2 + u * 2.4 + (RARITIES.indexOf(f.fish.rarity) >= 3 ? u * Math.PI * 2 : 0);
        }
        if (u >= 1) {
          if (f) f.state = "gone";
          land();
        }
      }

      if (s.phase === "pick" || s.phase === "answer" || s.phase === "caught") cameraTarget = 0;
      if (s.phase === "snapped") cameraTarget = s.camera;
      if (s.phase === "leap") cameraTarget = 0;

      // Fish.
      for (const f of s.swimmers) {
        if (f.state === "gone") continue;
        let speed = 0;
        if (f.state === "hooked" && s.phase === "hooked") {
          const thrash = s.fighting ? Math.sin(s.t * 18) * 0.35 : Math.sin(s.t * 8) * 0.12;
          const goingLeft = s.fighting && Math.cos(s.t * 1.7) < 0;
          f.dir = goingLeft ? -1 : 1;
          f.tilt = (s.fighting ? 0.1 : -1.15) + thrash;
          f.x = L.x - (s.fighting ? f.dir * f.w * 0.32 : 0);
          f.y = L.y + (s.fighting ? 6 : f.w * 0.38);
          speed = s.fighting ? 400 : 160;
        } else if (f.state !== "hooked") {
          let tx = f.wx, ty = f.wy, want = 50 + f.interest * 70;
          if (f.state === "flee") {
            f.vx += f.dir * 300 * dt;
            want = 0;
          } else if (f.state === "bite") {
            tx = L.x; ty = L.y;
            want = 280;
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
            f.interest = Math.max(0, f.interest - dt * (0.05 + (s.steady > 1.2 ? 0.22 : 0)));
          }
          if (want) {
            const dx = tx - f.x, dy = ty - f.y, d = Math.hypot(dx, dy) || 1;
            const v = Math.min(want, d * 1.6);
            f.vx += ((dx / d) * v - f.vx) * Math.min(1, dt * (f.state === "bite" ? 5 : 1.6));
            f.vy += ((dy / d) * v - f.vy) * Math.min(1, dt * (f.state === "bite" ? 5 : 1.6));
          }
          f.x += f.vx * dt;
          f.y += f.vy * dt;
          if (Math.abs(f.vx) > 6) f.dir = f.vx > 0 ? 1 : -1;
          f.tilt += (clamp(Math.atan2(f.vy, Math.abs(f.vx) + 1), -0.5, 0.5) - f.tilt) * Math.min(1, dt * 4);
          speed = Math.hypot(f.vx, f.vy);
          if (f.state === "swim" && f.interest >= BITE && s.phase === "fish" && !s.swimmers.some((o) => o.state === "bite")) {
            f.state = "bite";
            say("Bite! Here it comes…");
          }
          if (f.state === "bite" && Math.hypot(f.x - L.x, f.y - L.y) < f.w * 0.4) hook(f);
          if (f.state === "flee" && (f.x < -300 || f.x > W + 300)) f.state = "gone";
        }
        const el = fishEls.current.get(f.key);
        if (el) {
          const swim = speed > 300 ? "0.1s" : speed > 110 ? "0.22s" : "0.45s";
          if (swim !== f.swim) {
            f.swim = swim;
            el.style.setProperty("--swim", swim);
          }
          el.style.transform = `translate3d(${f.x - f.w / 2}px, ${f.y - f.w * 0.31}px, 0) scaleX(${f.dir}) rotate(${f.tilt}rad)`;
          el.style.opacity = f.state === "gone" ? "0" : "1";
          el.classList.toggle("kr-fighting", f.state === "hooked" && s.fighting);
        }
      }

      // Camera, line and lure.
      s.camera += (clamp(cameraTarget, 0, WORLD - H) - s.camera) * Math.min(1, dt * 5);
      if (world.current) world.current.style.transform = `translate3d(0, ${-s.camera}px, 0)`;
      const lineOn = (s.phase === "cast" && s.castT > 0.55) || s.phase === "fish" || s.phase === "hooked";
      const t0 = tip();
      if (line.current) {
        const sag = s.phase === "hooked" ? (1 - s.tension) * 50 : 30;
        line.current.setAttribute("d", lineOn
          ? `M${t0.x} ${t0.y} Q${(t0.x + L.x) / 2 + sag} ${(t0.y + L.y) / 2 + sag} ${L.x} ${L.y}`
          : "");
        line.current.classList.toggle("kr-taut", s.phase === "hooked" && s.tension > 0.75);
      }
      if (lure.current) {
        lure.current.style.transform = `translate3d(${L.x - 7}px, ${L.y - 7}px, 0)`;
        lure.current.style.opacity = lineOn ? "1" : "0";
      }
      const m = s.phase === "pick" || s.phase === "answer" ? 0 : yToMeters(Math.max(L.y, SURFACE));
      if (m !== s.meters && meter.current) {
        s.meters = m;
        meter.current.textContent = `${m.toLocaleString("en-US")} m`;
      }

      frame = requestAnimationFrame(step);
    };

    const spawn = () => {
      const s = g.current;
      const n = 3 + (s.tier >= 2 ? 1 : 0);
      s.swimmers = Array.from({ length: n }, (_, i) => {
        const fish = rollFish(s.tier);
        const side = i % 2 ? 1 : -1;
        const w = Math.min(200, 92 * fish.size);
        return {
          key: Date.now() + i, fish, w,
          x: side < 0 ? -w : s.W + w, y: s.lure.y + rand(-170, 170), vx: 0, vy: 0,
          dir: side < 0 ? 1 : -1, tilt: 0, interest: rand(0, 0.12),
          wx: s.lure.x, wy: s.lure.y, wander: 0, orbit: rand(0, 6), state: "swim", swim: "",
        } satisfies Swimmer;
      });
      setSwimmers(s.swimmers);
    };

    const hook = (f: Swimmer) => {
      const s = g.current;
      f.state = "hooked";
      s.hooked = f;
      for (const o of s.swimmers) if (o !== f) { o.state = "flee"; o.dir = o.x < s.lure.x ? -1 : 1; }
      s.pxPerRad = Math.max(9, (s.lure.y - SURFACE) / 85);
      s.tension = 0.1;
      s.fighting = false;
      s.fightT = rand(1.2, 2);
      setBanner(false);
      jolt();
      go("hooked");
    };

    const land = () => {
      const s = g.current;
      const f = s.hooked!;
      s.hooked = null;
      const tier = s.tier;
      setLanded({ fish: f.fish, tier, answer: "", coins: coinsFor(f.fish, tier), oddsHere: oddsAt(tier).get(f.fish.id)! });
      go("caught");
      setSaved(null);
      if (canSave)
        recordCatch(f.fish.id, tier).then(setSaved, () => setSaved({ error: "That catch didn't save." }));
    };

    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [canSave]);

  // Space or the up arrow reel while held, for keyboards.
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if ((e.key === " " || e.key === "ArrowUp") && (g.current.phase === "fish" || g.current.phase === "hooked")) {
        e.preventDefault();
        g.current.keyReel = true;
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

  // ------------------------------------------------------------ actions

  const usedKey = `krillion-used-${me.id}`;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!question) return;
    const found = matchAnswer(question, typed);
    if (!found) {
      setMiss(typed.trim() ? `“${typed.trim()}” isn't on the list. Try another answer.` : "Type an answer first.");
      return;
    }
    const used: Record<string, string[]> = JSON.parse(localStorage.getItem(usedKey) ?? "{}");
    if (used[question.id]?.includes(found.answer)) {
      setMiss(`You've already cast with “${found.answer}”. Try a different one.`);
      return;
    }
    used[question.id] = [...(used[question.id] ?? []), found.answer];
    localStorage.setItem(usedKey, JSON.stringify(used));

    const s = g.current;
    s.tier = found.tier;
    s.castT = 0;
    s.sinkDur = 1.4 + found.tier * 0.85;
    s.splashX = Math.min(s.W * 0.62, tip().x + s.W * 0.3);
    s.lure = { x: tip().x, y: tip().y, vy: 0, baseY: metersToY(TIER_METERS[found.tier]) };
    s.swimmers = [];
    s.tension = 0;
    s.reelSpeed = s.burst = s.steady = 0;
    setSwimmers([]);
    setMiss(null);
    setCast(found);
    setBanner(false);
    say("");
    if (found.tier >= 3) jolt();
    go("cast");
  };

  const reset = () => {
    const s = g.current;
    s.swimmers = [];
    s.hooked = null;
    setSwimmers([]);
    setLanded(null);
    setLost(null);
    setCast(null);
    setBanner(false);
    setTyped("");
    setFighting(false);
    say("");
    go(question ? "answer" : "pick");
  };

  const next = () => {
    reset();
    setQuestion(null);
    go("pick");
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
      data-noswipe
      className="kr-view relative overflow-clip rounded-2xl"
      style={{ height: "min(78svh, 680px)", minHeight: 480 }}
    >
      <div className="absolute inset-0">
        {/* The world: sky, boat, and the whole ocean below, moved by the camera. */}
        <div ref={world} className="absolute inset-x-0 top-0 will-change-transform" style={{ height: WORLD, background: WATER }}>
          <Scenery />
          <Boat me={me} casting={phase === "cast"} />
          <svg className="pointer-events-none absolute inset-0 size-full overflow-visible" aria-hidden="true">
            <path ref={line} className="kr-line" fill="none" />
          </svg>
          <div ref={lure} className="kr-lure absolute top-0 left-0 size-3.5 opacity-0" style={{ color: tierInfo?.color }}>
            <span ref={ripple} className="kr-ripple" />
          </div>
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
        </div>
      </div>

      {/* Depth readout. */}
      {(phase === "cast" || fishing || phase === "snapped") && (
        <div className="absolute top-3 left-3 rounded-full bg-black/45 px-3 py-1 font-mono text-sm text-white backdrop-blur-sm">
          <span ref={meter}>0 m</span>
        </div>
      )}

      {/* Question picker and answer box. */}
      {phase === "pick" && (
        <div className="kr-panel absolute inset-x-3 top-3 max-h-[62%] overflow-y-auto p-3 sm:p-4">
          <p className="eyebrow">Pick a question</p>
          <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
            {QUESTIONS.map((q) => (
              <li key={q.id}>
                <button
                  type="button"
                  onClick={() => { setQuestion(q); setTyped(""); setMiss(null); go("answer"); }}
                  className="w-full rounded-xl border border-line bg-panel px-3 py-2 text-left text-[0.9375rem] font-medium hover:border-accent"
                >
                  {q.text}
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-soft">The rarer your answer, the deeper you cast, and the rarer the fish.</p>
        </div>
      )}
      {phase === "answer" && question && (
        <form onSubmit={submit} className="kr-panel absolute inset-x-3 top-3 p-4">
          <p className="font-display text-xl leading-snug">{question.text}</p>
          <div className="mt-3 flex gap-2">
            <input
              autoFocus
              value={typed}
              onChange={(e) => { setTyped(e.target.value); setMiss(null); }}
              placeholder="Your answer"
              aria-label="Your answer"
              enterKeyHint="go"
              autoComplete="off"
              className={`min-w-0 flex-1 rounded-xl border border-line bg-panel px-3 py-2 text-lg ${miss ? "kr-nope" : ""}`}
            />
            <button className="btn shrink-0">Cast</button>
          </div>
          <p className="mt-2 min-h-5 text-sm text-alarm" role="status">{miss}</p>
          <button type="button" className="textlink text-sm" onClick={() => go("pick")}>Pick a different question</button>
        </form>
      )}

      {/* How rare the answer was, once the lure settles. */}
      {banner && tierInfo && cast && (
        <div key={cast.answer} className={`kr-banner kr-banner-${cast.tier} pointer-events-none absolute inset-x-6 top-14 text-center`}>
          <p className="font-display text-2xl font-bold" style={{ color: tierInfo.color }}>{tierInfo.name}!</p>
          <p className="text-sm text-white/85">“{cast.answer}” · {tierInfo.share}</p>
          <p className="text-sm text-white/85">Down to {TIER_METERS[cast.tier].toLocaleString("en-US")} m, {zoneAt(TIER_METERS[cast.tier]).name.toLowerCase()}</p>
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
          <span className={`text-[0.65rem] font-bold tracking-wide uppercase ${fighting ? "kr-fight-label text-[#ff6a6a]" : "text-white/80"}`}>
            {fighting ? "Fight!" : "Line"}
          </span>
          <span className={`relative block h-48 w-4 overflow-hidden rounded-full border border-white/40 bg-black/35 ${fighting ? "kr-fight-bar" : ""}`}>
            <span className="absolute inset-x-0 top-0 h-[18%] bg-[#ff4d4d]/25" />
            <span ref={tensionBar} className="absolute inset-0 origin-bottom bg-[linear-gradient(0deg,#5fd38a,#ffd25e_60%,#ff4d4d)]" style={{ transform: "scaleY(0)" }} />
          </span>
        </div>
      )}

      {/* The reel. */}
      {fishing && (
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

      {hint && (fishing) && (
        <p className={`pointer-events-none absolute inset-x-0 bottom-36 px-4 text-center text-sm font-semibold text-white drop-shadow ${fighting ? "kr-fight-label" : ""}`} role="status">
          {hint}
        </p>
      )}

      {/* Results. */}
      {phase === "caught" && landed && (
        <div className={`kr-result kr-result-${landed.fish.rarity} absolute inset-3 grid place-items-center overflow-y-auto p-4 text-center`}>
          <div className="relative z-10 grid justify-items-center">
            <p className="font-semibold tracking-widest uppercase" style={{ color: RARITY_COLOR[landed.fish.rarity] }}>{landed.fish.rarity}</p>
            <div className="kr-catch my-2">
              <FishArt fish={landed.fish} width={Math.min(260, 150 * Math.sqrt(landed.fish.size))} />
            </div>
            <p className="font-display text-3xl">{landed.fish.name} <span lang="ja" className="text-base text-soft">{landed.fish.jp}</span></p>
            <p className="mt-1 text-soft">{percent(landed.fish.odds)} chance, {oneIn(landed.fish.odds)} · {percent(landed.oddsHere)} at this depth</p>
            <p className="kr-coins mt-3 font-display text-4xl font-bold">+{landed.coins} <span className="kr-coin" aria-hidden="true" /></p>
            <p className="mt-1 min-h-5 text-sm text-soft" role="status">
              {!canSave ? "Coins aren't saved yet: the database needs the Krillion update."
                : !saved ? "Saving…"
                : saved.error ?? `You have ${saved.total?.toLocaleString("en-US")} coins.`}
            </p>
            <button type="button" className="btn mt-4" onClick={next}>
              Next question
            </button>
          </div>
        </div>
      )}
      {phase === "snapped" && lost && (
        <div className="kr-result absolute inset-x-3 top-1/4 grid justify-items-center p-5 text-center">
          <p className="font-display text-3xl">Snap!</p>
          <p className="mt-1 text-soft">The line broke and it got away: <b style={{ color: RARITY_COLOR[lost.rarity] }}>{lost.name}</b>, {lost.rarity}, {percent(lost.odds)}. Next time, let go of the reel while it fights.</p>
          <button type="button" className="btn mt-4" onClick={next}>
            Try another question
          </button>
        </div>
      )}
    </div>
  );
}

const zoneAt = (m: number) => [...ZONES].reverse().find((z) => m >= z.m)!;

/** The fisherman: you, in a little boat. */
function Boat({ me, casting }: { me: { id: string; name: string; color: string }; casting: boolean }) {
  return (
    <div className="kr-boat absolute" style={{ left: "calc(28% - 90px)", top: SURFACE - 150, width: 180, height: 170 }}>
      <svg viewBox="0 0 180 170" className="absolute inset-0 size-full overflow-visible" aria-hidden="true">
        {/* rod */}
        <g className={casting ? "kr-rod kr-rod-cast" : "kr-rod"} style={{ transformOrigin: "98px 96px" }}>
          <path d="M98 96 L156 18" stroke="#3b2a1e" strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="104" cy="88" r="4" fill="#6b625a" />
        </g>
        {/* body */}
        <path d="M78 124 L80 92 Q90 82 100 92 L102 124 Z" fill="#b8432f" />
        <path d="M96 96 L104 92" stroke="#e8c4a0" strokeWidth="5" strokeLinecap="round" />
        {/* hull */}
        <path d="M14 122 L166 122 L148 152 Q90 160 32 152 Z" fill="#7a4a2b" />
        <path d="M14 122 L166 122 L162 130 L18 130 Z" fill="#a0653c" />
        <path d="M40 140 L140 140" stroke="#5e3820" strokeWidth="2" />
        <circle cx="140" cy="134" r="5" fill="#f5efe3" stroke="#b8432f" strokeWidth="2" />
      </svg>
      <div className="absolute" style={{ left: 66, top: 44 }}>
        <Mate id={me.id} name={me.name} color={me.color} size={48} label={false} />
      </div>
    </div>
  );
}

/** Everything that doesn't move with the game: sky, waves, zones, critters. */
function Scenery() {
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden="true">
      {/* sky */}
      <span className="absolute rounded-full bg-[#d9573f]" style={{ right: "14%", top: 70, width: 84, height: 84 }} />
      <svg viewBox="0 0 400 100" preserveAspectRatio="none" className="absolute inset-x-0 w-full" style={{ top: SURFACE - 100, height: 100 }}>
        <path d="M0 100 L0 70 L60 62 L120 76 L200 40 L230 22 L250 22 L280 40 L340 70 L400 64 L400 100 Z" fill="#8fa4b8" opacity="0.6" />
        <path d="M222 28 L230 22 L250 22 L258 28 L250 32 L240 28 L230 32 Z" fill="#fff" opacity="0.9" />
      </svg>
      {[0, 1, 2].map((i) => (
        <span key={i} className="kr-cloud absolute h-5 rounded-full bg-white/70" style={{ top: 40 + i * 50, left: `${10 + i * 30}%`, width: 70 + i * 20, animationDelay: `${-i * 9}s` }} />
      ))}
      {/* waves */}
      <div className="kr-waves absolute inset-x-0 overflow-hidden" style={{ top: SURFACE - 12, height: 24 }} />

      {/* light from above */}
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
        <span key={z.m} className="absolute right-10 text-right text-white/60" style={{ top: metersToY(z.m) + 16 }}>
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
