/**
 * Small physics pieces for the Krillion scene: a sea surface that ripples
 * when things hit it, a fishing line that hangs and sinks like a real one,
 * springs for the rod and the boat, and spray and bubbles. Nothing here
 * knows about React; the game steps them every frame and draws them on a
 * canvas.
 */

/** A value pulled toward a target by a spring, so it overshoots and settles like a real thing. */
export class Spring {
  v = 0;
  constructor(public x = 0, public k = 120, public c = 12) {}
  step(target: number, dt: number) {
    this.v += (this.k * (target - this.x) - this.c * this.v) * dt;
    this.x += this.v * dt;
    return this.x;
  }
  kick(v: number) {
    this.v += v;
  }
}

/**
 * The sea surface: rolling swells, plus a row of little water columns on
 * springs that pass ripples to their neighbours when something splashes.
 * Heights are in pixels, positive down, measured from the calm surface.
 */
/** Wave number, height, speed (from deep-water dispersion), phase, and sharpness. */
const WAVES: [number, number, number, number, number][] = [
  [0.011, 3.6, 0, 0, 0.75],
  [0.023, 1.7, 0, 1.3, 0.7],
  [0.047, 0.8, 0, 0.4, 0.6],
  [0.093, 0.35, 0, 2.2, 0.5],
].map(([k, a, , ph, q]) => [k, a, Math.sqrt(9.8 * k * 8), ph, q / (k * a * 4)] as [number, number, number, number, number]);

export class Surface {
  h: Float32Array;
  v: Float32Array;
  t = 0;
  constructor(public width: number, public gap = 6) {
    const n = Math.ceil(width / gap) + 3;
    this.h = new Float32Array(n);
    this.v = new Float32Array(n);
  }
  resize(width: number) {
    if (Math.abs(width - this.width) < 1) return;
    const s = new Surface(width, this.gap);
    Object.assign(this, { width, h: s.h, v: s.v });
  }
  /**
   * The swell that is always running: a few trochoidal (Gerstner) waves, so
   * crests come up sharp and troughs stay wide and flat like real sea, each
   * travelling at the speed deep water gives its length.
   */
  swell(x: number, t = this.t) {
    // Where the water now at x started out: Gerstner waves move water in circles.
    let x0 = x;
    for (let it = 0; it < 3; it++) {
      let dx = 0;
      for (const [k, a, w, ph, q] of WAVES) dx += q * a * Math.sin(k * x0 - w * t + ph);
      x0 = x + dx;
    }
    let h = 0;
    for (const [k, a, w, ph] of WAVES) h -= a * Math.cos(k * x0 - w * t + ph);
    return h;
  }
  /** How steep the surface is at x (rise over run), for light and foam. */
  slope(x: number) {
    return (this.height(x + 2) - this.height(x - 2)) / 4;
  }
  height(x: number) {
    const f = Math.max(0, Math.min(this.h.length - 1.001, x / this.gap + 1));
    const i = Math.floor(f);
    const u = f - i;
    return this.swell(x) + this.h[i] * (1 - u) + this.h[i + 1] * u;
  }
  /** Something hit the water at x: push the columns there down (or up, for a fish leaving it). */
  splash(x: number, speed: number, radius = 22) {
    const c = x / this.gap + 1;
    const r = radius / this.gap;
    for (let i = Math.max(0, Math.floor(c - r)); i <= Math.min(this.h.length - 1, Math.ceil(c + r)); i++) {
      const fall = 1 - Math.abs(i - c) / (r + 1);
      if (fall > 0) this.v[i] += speed * fall;
    }
  }
  step(dt: number) {
    this.t += dt;
    const { h, v } = this;
    const n = h.length;
    // Small fixed steps keep the ripples stable at any frame rate.
    const steps = Math.ceil(dt / (1 / 120));
    const d = dt / steps;
    for (let s = 0; s < steps; s++) {
      for (let i = 0; i < n; i++) {
        v[i] += (-90 * h[i] - 2.2 * v[i]) * d;
      }
      // Each column pulls on its neighbours: that's what makes ripples travel.
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < n; i++) {
          const l = i > 0 ? h[i - 1] - h[i] : 0;
          const r = i < n - 1 ? h[i + 1] - h[i] : 0;
          v[i] += (l + r) * 260 * d;
        }
      }
      for (let i = 0; i < n; i++) h[i] += v[i] * d;
    }
  }
}

export type Point = { x: number; y: number; px: number; py: number };

/**
 * The fishing line, as a chain of points (Verlet integration). It falls
 * fast in air, drifts slowly in water, and hangs in a curve unless it's
 * pulled tight.
 */
export class Rope {
  pts: Point[] = [];
  constructor(public n = 26) {}
  reset(ax: number, ay: number, bx: number, by: number) {
    this.pts = Array.from({ length: this.n + 1 }, (_, i) => {
      const u = i / this.n;
      const x = ax + (bx - ax) * u, y = ay + (by - ay) * u;
      return { x, y, px: x, py: y };
    });
  }
  /**
   * One step. a is the rod tip and b the lure; slack is how much longer the
   * line is than the straight distance between them (0.02 is 2% longer).
   */
  step(dt: number, ax: number, ay: number, bx: number, by: number, slack: number, waterAt: (x: number) => number) {
    if (!this.pts.length) this.reset(ax, ay, bx, by);
    const pts = this.pts;
    const len = Math.hypot(bx - ax, by - ay) * (1 + slack);
    const seg = len / this.n;
    const dt2 = dt * dt;
    for (let i = 1; i < pts.length - 1; i++) {
      const p = pts[i];
      const wet = p.y > waterAt(p.x);
      // In water: heavy drag and a slow sink. In air: it just falls.
      const keep = wet ? 0.9 : 0.99;
      const g = wet ? 60 : 900;
      const vx = (p.x - p.px) * keep, vy = (p.y - p.py) * keep;
      p.px = p.x; p.py = p.y;
      p.x += vx;
      p.y += vy + g * dt2;
    }
    const first = pts[0], last = pts[pts.length - 1];
    first.x = first.px = ax; first.y = first.py = ay;
    last.x = last.px = bx; last.y = last.py = by;
    for (let it = 0; it < 14; it++) {
      for (let i = 0; i < pts.length - 1; i++) {
        const p = pts[i], q = pts[i + 1];
        const dx = q.x - p.x, dy = q.y - p.y;
        const d = Math.hypot(dx, dy) || 0.0001;
        if (d <= seg) continue; // a line can go slack, but not stretch
        const diff = (d - seg) / d;
        const pinP = i === 0, pinQ = i + 1 === pts.length - 1;
        const wp = pinP ? 0 : pinQ ? 1 : 0.5;
        const wq = pinQ ? 0 : pinP ? 1 : 0.5;
        p.x += dx * diff * wp; p.y += dy * diff * wp;
        q.x -= dx * diff * wq; q.y -= dy * diff * wq;
      }
    }
  }
}

/** Spray drops, bubbles and foam: little things that live for a moment. */
export type Particle = { x: number; y: number; vx: number; vy: number; life: number; age: number; r: number; kind: "drop" | "bubble" | "foam" };

export class Particles {
  list: Particle[] = [];
  add(p: Omit<Particle, "age">) {
    if (this.list.length < 400) this.list.push({ ...p, age: 0 });
  }
  /** A burst of spray where something hits or leaves the water. */
  spray(x: number, y: number, power: number, dir = 0) {
    const n = Math.round(10 + power * 26);
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.6 + dir * 0.4;
      const sp = (120 + Math.random() * 320) * (0.5 + power * 0.7);
      this.add({ x: x + (Math.random() - 0.5) * 14, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1.4, r: 1 + Math.random() * 2.4 * (0.6 + power * 0.5), kind: "drop" });
    }
    for (let i = 0; i < n / 2; i++) {
      this.add({ x: x + (Math.random() - 0.5) * 40 * (0.5 + power), y: y + 2, vx: (Math.random() - 0.5) * 50, vy: 0, life: 1.2 + Math.random() * 1.5, r: 2 + Math.random() * 4, kind: "foam" });
      this.add({ x: x + (Math.random() - 0.5) * 20, y: y + 6 + Math.random() * 30, vx: (Math.random() - 0.5) * 40, vy: -20 - Math.random() * 40, life: 1 + Math.random() * 1.5, r: 1 + Math.random() * 3, kind: "bubble" });
    }
  }
  bubble(x: number, y: number, size = 1) {
    this.add({ x, y, vx: (Math.random() - 0.5) * 20, vy: -30 - Math.random() * 40, life: 1.2 + Math.random(), r: (0.8 + Math.random() * 2) * size, kind: "bubble" });
  }
  step(dt: number, water: Surface, surfaceY: number) {
    const next: Particle[] = [];
    for (const p of this.list) {
      p.age += dt;
      if (p.age >= p.life) continue;
      const top = surfaceY + water.height(p.x);
      if (p.kind === "drop") {
        p.vy += 900 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.vy > 0 && p.y > top) {
          water.splash(p.x, p.r * 6, 6);
          continue;
        }
      } else if (p.kind === "bubble") {
        p.vx += Math.sin(p.age * 9 + p.r) * 30 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy -= 30 * dt;
        if (p.y < top + 2) continue;
      } else {
        p.x += p.vx * dt;
        p.vx *= 1 - dt * 1.5;
        p.y = top + 1;
      }
      next.push(p);
    }
    this.list = next;
  }
}

/** Launch speed for a throw from a to b that takes `time` seconds under gravity g. */
export function throwFor(ax: number, ay: number, bx: number, by: number, time: number, g: number) {
  return { vx: (bx - ax) / time, vy: (by - ay - 0.5 * g * time * time) / time };
}
