// physics.js — original verlet physics engine for Tumble Yard.
// Particles + distance sticks + slack ropes, gravity, ground/segment collision,
// circle collision, breakable sticks with stress, wheels with spin, motors,
// explosions. No library, no copied code: written for this game.

import { PHYS, GROUND } from './config.js';

let nextId = 1;

export class Particle {
  constructor(x, y, opts = {}) {
    this.id = nextId++;
    this.x = x; this.y = y;
    this.px = x; this.py = y;
    this.r = opts.r ?? 4;
    this.mass = opts.mass ?? 1;
    this.invMass = this.mass > 0 ? 1 / this.mass : 0;
    this.fixed = !!opts.fixed;
    this.wheel = !!opts.wheel;      // rolling circle: spins, couples to ground
    this.angle = opts.angle ?? 0;
    this.angVel = 0;
    this.motor = !!opts.motor;      // motor hub: drives nearby wheels
    this.motorOn = false;
    this.kind = opts.kind ?? 'point'; // point | ball | crate | barrel | wheel | motor | anchor
    this.color = opts.color ?? '#888';
    this.dead = false;
    this.grounded = false;
    this.spin = 0;                  // visual spin for wheels
  }
  get vx() { return this.x - this.px; }
  get vy() { return this.y - this.py; }
}

export class Stick {
  constructor(a, b, opts = {}) {
    this.a = a; this.b = b;
    this.rest = opts.rest ?? Math.hypot(b.x - a.x, b.y - a.y);
    this.material = opts.material ?? 'wood';
    this.rope = !!opts.rope;        // rope: only pulls when stretched
    this.breakStrain = opts.breakStrain ?? 0.16;
    this.stress = 0;                // 0..1, smoothed, drives colour
    this.overSteps = 0;             // consecutive over-strained steps
    this.broken = false;
    this.width = opts.width ?? 6;
    this.color = opts.color ?? '#b07a3e';
    this.dark = opts.dark ?? '#7d5527';
  }
}

export class Physics {
  constructor() {
    this.particles = [];
    this.sticks = [];
    this.wind = 0;                  // -1..1, set by the Wind tool
    this.shake = 0;                 // screen shake magnitude (decays)
    this.flash = 0;                 // explosion flash 0..1 (decays)
    this.events = [];               // {type:'snap'|'thud'|'boom'|'land', x, y, mag}
    this.pending = [];              // events raised outside step() (explosions) — merged at the next step
    this.time = 0;
    this._thudStep = -1;
  }

  addParticle(p) { this.particles.push(p); return p; }
  addStick(s) { this.sticks.push(s); return s; }

  removeParticle(p) {
    p.dead = true;
    this.sticks = this.sticks.filter((s) => s.a !== p && s.b !== p);
    this.particles = this.particles.filter((q) => q !== p);
  }

  breakStick(s, silent = false, toPending = false) {
    if (s.broken) return;
    s.broken = true;
    this.sticks = this.sticks.filter((q) => q !== s);
    const mx = (s.a.x + s.b.x) / 2, my = (s.a.y + s.b.y) / 2;
    if (!silent) (toPending ? this.pending : this.events).push({ type: 'snap', x: mx, y: my, mag: 0.8 });
  }

  explode(x, y) {
    const R = PHYS.blastRadius;
    for (const p of this.particles) {
      if (p.fixed || p.dead) continue;
      const dx = p.x - x, dy = p.y - y;
      const d = Math.hypot(dx, dy);
      if (d < R && d > 0.01) {
        const f = (1 - d / R) * PHYS.blastImpulse * p.invMass;
        p.px -= (dx / d) * f;
        p.py -= (dy / d) * f;
      }
    }
    // blast snaps nearby sticks
    for (const s of [...this.sticks]) {
      const mx = (s.a.x + s.b.x) / 2, my = (s.a.y + s.b.y) / 2;
      if (Math.hypot(mx - x, my - y) < R * 0.8 && s.material !== 'steel') this.breakStick(s, false, true);
    }
    this.shake = Math.max(this.shake, 14);
    this.flash = 1;
    this.pending.push({ type: 'boom', x, y, mag: 1 });
  }

  quake() {
    for (const p of this.particles) {
      if (p.fixed || p.dead) continue;
      p.px -= (Math.random() - 0.5) * 6;
      p.py -= Math.random() * 3;
    }
    this.shake = Math.max(this.shake, 10);
    this.pending.push({ type: 'quake', x: 640, y: 700, mag: 1 });
  }

  step() {
    this.time++;
    this.events.length = 0;
    if (this.pending.length > 0) {
      this.events.push(...this.pending);
      this.pending.length = 0;
    }
    this.shake *= 0.88;
    this.flash *= 0.9;
    const g = PHYS.gravity;

    // --- integrate (verlet) ---
    for (const p of this.particles) {
      if (p.fixed || p.dead) continue;
      const vx = (p.x - p.px) * PHYS.damping;
      const vy = (p.y - p.py) * PHYS.damping;
      p.px = p.x; p.py = p.y;
      p.x += vx + this.wind * 0.12;
      p.y += vy + g * p.mass * 0.6;
      p.angle += p.angVel;
      p.spin += p.angVel;
      p.grounded = false;
    }

    // --- motors drive wheels ---
    for (const p of this.particles) {
      if (!p.motor || !p.motorOn) continue;
      for (const q of this.particles) {
        if (!q.wheel || q === p) continue;
        if (Math.hypot(q.x - p.x, q.y - p.y) < 90) {
          q.angVel += PHYS.motorPower * 0.12;
          if (q.angVel > PHYS.motorMaxSpin) q.angVel = PHYS.motorMaxSpin;
        }
      }
    }

    // --- constraint iterations ---
    for (let it = 0; it < PHYS.iterations; it++) {
      for (const s of this.sticks) {
        if (s.broken) continue;
        const dx = s.b.x - s.a.x, dy = s.b.y - s.a.y;
        const d = Math.hypot(dx, dy);
        if (d === 0) continue;
        if (s.rope && d <= s.rest) continue; // slack rope does nothing
        const diff = (d - s.rest) / d;
        const wA = s.a.invMass, wB = s.b.invMass, w = wA + wB;
        if (w === 0) continue;
        const ox = dx * diff, oy = dy * diff;
        // stretched (d > rest): pull the ends together; compressed: push apart
        if (!s.a.fixed) { s.a.x += ox * (wA / w); s.a.y += oy * (wA / w); }
        if (!s.b.fixed) { s.b.x -= ox * (wB / w); s.b.y -= oy * (wB / w); }
      }
      this.collide();
    }

    // --- stress + breaking ---
    for (const s of [...this.sticks]) {
      if (s.broken) continue;
      const d = Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y);
      const strain = Math.abs(d - s.rest) / s.rest;
      const target = Math.min(1, strain / s.breakStrain);
      s.stress += (target - s.stress) * 0.35;
      if (strain > s.breakStrain) {
        s.overSteps++;
        if (s.overSteps >= PHYS.breakHoldSteps) this.breakStick(s);
      } else {
        s.overSteps = 0;
      }
    }

    // --- ground friction (once per step, not per iteration) ---
    for (const p of this.particles) {
      if (!p.grounded || p.fixed) continue;
      const keep = p.kind === 'ball' ? 0.992 : p.kind === 'crate' ? 0.9 : p.wheel ? 0.96 : 0.8;
      const vx = p.x - p.px, vy = p.y - p.py;
      p.px = p.x - vx * keep;
      p.py = p.y - vy * keep;
    }

    // --- wheel rolling on the ground ---
    for (const p of this.particles) {
      if (!p.wheel || p.fixed) continue;
      p.angVel *= 0.985;
      if (p.grounded) {
        // spin couples to horizontal motion
        const targetVx = p.angVel * p.r;
        p.x += (targetVx - (p.x - p.px)) * 0.35;
      }
    }
  }

  collide() {
    const ps = this.particles;
    // particle vs ground segments (two plateaus + pit floor)
    const segs = [
      [GROUND.left.x0, GROUND.left.y, GROUND.left.x1, GROUND.left.y],
      [GROUND.right.x0, GROUND.right.y, GROUND.right.x1, GROUND.right.y],
      [GROUND.gapX0, GROUND.pitY, GROUND.gapX1, GROUND.pitY],
      [GROUND.gapX0, GROUND.left.y, GROUND.gapX0, GROUND.pitY], // left cliff wall
      [GROUND.gapX1, GROUND.right.y, GROUND.gapX1, GROUND.pitY], // right cliff wall
    ];
    for (const p of ps) {
      if (p.fixed || p.dead) continue;
      for (const [x0, y0, x1, y1] of segs) {
        const dx = x1 - x0, dy = y1 - y0;
        const len2 = dx * dx + dy * dy;
        let t = len2 === 0 ? 0 : ((p.x - x0) * dx + (p.y - y0) * dy) / len2;
        t = Math.max(0, Math.min(1, t));
        const cx = x0 + dx * t, cy = y0 + dy * t;
        let ox = p.x - cx, oy = p.y - cy;
        const d = Math.hypot(ox, oy);
        const minD = p.r;
        if (d < minD && d > 0.0001) {
          const push = (minD - d) / d;
          p.x += ox * push; p.y += oy * push;
          // positional push-out only; friction is applied once per step in step().
          // Record a hard landing for sound/dust (at most one thud per step).
          const nx = ox / d, ny = oy / d;
          const vx = p.x - p.px, vy = p.y - p.py;
          const vn = vx * nx + vy * ny;
          if (ny < -0.5) p.grounded = true;
          if (Math.abs(vn) > 2.2 && this._thudStep !== this.time) {
            this._thudStep = this.time;
            this.events.push({ type: 'thud', x: p.x, y: p.y, mag: Math.min(1, Math.abs(vn) / 8) });
          }
        } else if (d < minD) {
          p.y = cy - minD;
          p.grounded = true;
        }
      }
      // keep inside the yard
      if (p.x < p.r) { p.x = p.r; }
      if (p.x > 1280 - p.r) { p.x = 1280 - p.r; }
      if (p.y > 800 - p.r) { p.y = 800 - p.r; p.grounded = true; }
    }
    // particle vs particle (cheap grid-free O(n^2) is fine at our counts)
    for (let i = 0; i < ps.length; i++) {
      const a = ps[i];
      if (a.dead) continue;
      for (let j = i + 1; j < ps.length; j++) {
        const b = ps[j];
        if (b.dead) continue;
        const dx = b.x - a.x, dy = b.y - a.y;
        const minD = a.r + b.r;
        if (Math.abs(dx) > minD || Math.abs(dy) > minD) continue;
        const d = Math.hypot(dx, dy);
        if (d < minD && d > 0.0001) {
          const push = (minD - d) / d;
          const wA = a.invMass, wB = b.invMass, w = wA + wB;
          if (w === 0) continue;
          const ox = dx * push, oy = dy * push;
          if (!a.fixed) { a.x -= ox * (wA / w); a.y -= oy * (wA / w); }
          if (!b.fixed) { b.x += ox * (wB / w); b.y += oy * (wB / w); }
        }
      }
    }
  }
}
