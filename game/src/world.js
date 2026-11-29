// world.js — game state: budget, score, challenges, particles (dust/splinters),
// and the TEST runs that judge each challenge.

import { Physics } from './physics.js';
import { MATERIALS, START_BOLTS, CHALLENGES, STARS, GROUND, TOWER_LINE_Y, FLAG_X, TEST_BALL_START } from './config.js';
import { dropPart, buildCrane } from './parts.js';

export class World {
  constructor(rng) {
    this.rng = rng;
    this.phys = new Physics();
    this.bolts = START_BOLTS;
    this.spent = 0;
    this.score = 0;
    this.partsPlaced = 0;
    this.smashed = 0;              // sticks broken so far
    this.paused = false;
    this.muted = false;
    this.snap = true;
    this.test = null;              // active challenge test or null
    this.results = {};             // challengeId -> {stars, done}
    this.particles = [];           // visual fx: dust, splinters, sparks
    this.banner = null;            // {text, sub, until}
    this.crane = null;
    this.windOn = false;
    this.windDir = 1;
    this.flashMsg = '';
    this.testBall = null;
    this.testStartBolts = 0;
    this._brokeCount = 0;
  }

  cost(kind) { return MATERIALS[kind]?.cost ?? 0; }

  canAfford(kind) { return this.bolts >= this.cost(kind); }

  spend(kind) {
    const c = this.cost(kind);
    if (this.bolts < c) return false;
    this.bolts -= c; this.spent += c;
    this.partsPlaced++;
    this.score += 2;
    return true;
  }

  refund(kind) { this.bolts += this.cost(kind); this.spent -= this.cost(kind); }

  clear() {
    this.phys = new Physics();
    this.crane = null;
    this.test = null; this.testBall = null;
    this.particles.length = 0;
    this.bolts = START_BOLTS; this.spent = 0;
    this.score = 0; this.partsPlaced = 0; this.smashed = 0;
    this.flashMsg = 'Yard cleared — build something new!';
  }

  ensureCrane() {
    if (!this.crane) this.crane = buildCrane(this.phys, 980, 60);
    return this.crane;
  }

  // --- visual fx ---
  dust(x, y, n, color = '#c9b18a') {
    for (let i = 0; i < n; i++) {
      this.particles.push({
        x, y, vx: (this.rng() - 0.5) * 2.4, vy: -this.rng() * 1.6,
        life: 30 + this.rng() * 30, max: 60, size: 2 + this.rng() * 4, color, kind: 'dust',
      });
    }
  }
  splinters(x, y, n) {
    const colors = ['#b07a3e', '#7d5527', '#d8a860'];
    for (let i = 0; i < n; i++) {
      this.particles.push({
        x, y, vx: (this.rng() - 0.5) * 5, vy: -this.rng() * 3.5,
        life: 25 + this.rng() * 25, max: 50, size: 2 + this.rng() * 3,
        color: colors[Math.floor(this.rng() * colors.length)], kind: 'chip', rot: this.rng() * 6, vr: (this.rng() - 0.5) * 0.4,
      });
    }
  }
  sparks(x, y, n) {
    for (let i = 0; i < n; i++) {
      this.particles.push({
        x, y, vx: (this.rng() - 0.5) * 8, vy: (this.rng() - 0.5) * 8,
        life: 12 + this.rng() * 14, max: 26, size: 1.5 + this.rng() * 2, color: '#ffd76a', kind: 'spark',
      });
    }
  }
  updateFx() {
    for (const f of this.particles) {
      f.x += f.vx; f.y += f.vy; f.vy += 0.06; f.vx *= 0.98; f.life--;
      if (f.rot !== undefined) f.rot += f.vr;
    }
    this.particles = this.particles.filter((f) => f.life > 0);
  }

  showBanner(text, sub = '', ms = 2600) {
    this.banner = { text, sub, until: performance.now() + ms };
  }

  // --- challenges ---
  startTest(id) {
    if (this.test) return;
    const def = CHALLENGES.find((c) => c.id === id);
    if (!def) return;
    this.testStartBolts = this.spent;
    this.test = { id, def, t: 0, seconds: def.testSeconds, passed: false, ballSpawned: false, startX: 0 };
    if (id === 'bridge') {
      this.testBall = dropPart(this.phys, 'ball', TEST_BALL_START.x, TEST_BALL_START.y)[0];
      // roll it toward the gap: a running start so it can cross the bridge deck
      this.testBall.px = this.testBall.x - 11;
      this.test.startX = TEST_BALL_START.x;
    }
    if (id === 'roller') {
      // switch every motor on for the run
      for (const p of this.phys.particles) if (p.motor) p.motorOn = true;
      this.test.startX = this.leftmostVehicleX();
    }
    this.showBanner(`${def.icon} ${def.name} — TEST running`, 'Hold it together…', 1800);
  }

  leftmostVehicleX() {
    let min = Infinity;
    for (const p of this.phys.particles) if (p.wheel) min = Math.min(min, p.x);
    return min === Infinity ? 0 : min;
  }

  cancelTest(reason = 'Test stopped') {
    if (this.test?.id === 'roller') {
      for (const p of this.phys.particles) if (p.motor) p.motorOn = false;
    }
    this.test = null;
    this.flashMsg = reason;
  }

  updateTest(dt) {
    if (!this.test) return;
    const t = this.test;
    t.t += dt;
    if (t.id === 'bridge') {
      const ball = this.testBall;
      if (!ball || ball.dead) { this.failTest('The test ball fell into the gap!'); return; }
      if (ball.x > GROUND.gapX1 + 20 && ball.y < GROUND.gapY - 10) t.crossed = true;
      if (t.crossed && t.t >= t.seconds) return this.passTest();
      if (ball.y > GROUND.pitY - 20) { this.failTest('The test ball fell into the gap!'); return; }
      if (t.t > 20) { this.failTest('The ball never made it across.'); return; }
    }
    if (t.id === 'tower') {
      const top = this.highestStructureY();
      if (top <= TOWER_LINE_Y) t.above = true;
      if (t.t >= t.seconds) {
        if (t.above && this.highestStructureY() <= TOWER_LINE_Y + 4) return this.passTest();
        return this.failTest('Nothing is holding above the height line.');
      }
    }
    if (t.id === 'roller') {
      const x = this.rightmostVehicleX();
      if (x >= FLAG_X) return this.passTest();
      if (t.t >= t.seconds) return this.failTest('The vehicle never reached the flag.');
    }
  }

  highestStructureY() {
    let min = Infinity;
    for (const p of this.phys.particles) {
      if (p.kind === 'point' && !p.fixed) min = Math.min(min, p.y);
    }
    return min;
  }

  rightmostVehicleX() {
    let max = -Infinity;
    for (const p of this.phys.particles) if (p.wheel || p.kind === 'motor') max = Math.max(max, p.x);
    return max;
  }

  starsFor(id) {
    const spent = this.spent - this.testStartBolts;
    const table = STARS[id] ?? STARS.bridge;
    for (const row of table) if (spent <= row.max) return row.stars;
    return 1;
  }

  passTest() {
    const t = this.test;
    const stars = this.starsFor(t.id);
    this.results[t.id] = { stars, done: true };
    this.score += stars * 50;
    this.test = null;
    if (t.id === 'roller') for (const p of this.phys.particles) if (p.motor) p.motorOn = false;
    this.showBanner(`★ ${'★'.repeat(stars - 1)} ${t.def.name} — PASSED!`, `+${stars * 50} points · ${stars} star${stars > 1 ? 's' : ''}`, 3200);
    return true;
  }

  failTest(msg) {
    const t = this.test;
    this.test = null;
    if (t.id === 'roller') for (const p of this.phys.particles) if (p.motor) p.motorOn = false;
    this.showBanner('Test failed', msg, 3000);
    return false;
  }

  // per-frame bookkeeping: count broken sticks, consume physics events
  update(dt) {
    const broke = this.phys.sticks.length;
    // (breaks are observed via events below)
    for (const ev of this.phys.events) {
      if (ev.type === 'snap') {
        this.smashed++;
        this.score += 5;
        this.splinters(ev.x, ev.y, 6);
      } else if (ev.type === 'thud') {
        this.dust(ev.x, ev.y, Math.round(ev.mag * 5));
      } else if (ev.type === 'boom') {
        this.sparks(ev.x, ev.y, 26);
        this.dust(ev.x, ev.y, 18);
      }
    }
    this.updateFx();
    this.updateTest(dt);
  }
}
