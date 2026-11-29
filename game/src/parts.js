// parts.js — placement API and structure builders for Tumble Yard.
// Everything the player (or a ?shot= preset) builds goes through these helpers,
// so screenshots stage scenes with the game's own placement code.

import { Particle, Stick } from './physics.js';
import { MATERIALS, GROUND } from './config.js';

export function makeParticle(phys, x, y, opts) {
  const p = new Particle(x, y, opts);
  phys.addParticle(p);
  return p;
}

export function makeStick(phys, a, b, material) {
  const m = MATERIALS[material];
  const s = new Stick(a, b, {
    material,
    rope: material === 'rope',
    breakStrain: m.breakStrain,
    width: m.width,
    color: m.color,
    dark: m.dark,
  });
  phys.addStick(s);
  return s;
}

// A beam/girder/rope between two points: end particles + a stick between them.
// Ends snap to a nearby existing particle (within 14 px) so structures join up.
export function drawMember(phys, x0, y0, x1, y1, material) {
  const a = snapEnd(phys, x0, y0);
  const b = snapEnd(phys, x1, y1);
  if (a === b) return null;
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  if (len < 12) return null;
  const s = makeStick(phys, a, b, material);
  return s;
}

export function snapEnd(phys, x, y) {
  let best = null, bestD = 16;
  for (const p of phys.particles) {
    if (p.kind === 'anchor') continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) { best = p; bestD = d; }
  }
  if (best) return best;
  return makeParticle(phys, x, y, { r: 4, mass: 1, kind: 'point' });
}

// Drop a free part at (x, y). Returns the particles created.
export function dropPart(phys, kind, x, y) {
  const m = MATERIALS[kind];
  if (kind === 'ball') {
    return [makeParticle(phys, x, y, { r: 14, mass: 1, kind: 'ball', color: m.color })];
  }
  if (kind === 'wheel') {
    return [makeParticle(phys, x, y, { r: 20, mass: 3, kind: 'wheel', wheel: true, color: m.color })];
  }
  if (kind === 'motor') {
    const hub = makeParticle(phys, x, y, { r: 12, mass: 3, kind: 'motor', motor: true, color: m.color });
    return [hub];
  }
  if (kind === 'barrel') {
    return [makeParticle(phys, x, y, { r: 14, mass: 2, kind: 'barrel', color: m.color })];
  }
  if (kind === 'crate') {
    // a crate is 4 corner particles + 6 sticks (square with cross braces)
    const s = 17;
    const c = [
      makeParticle(phys, x - s, y - s, { r: 5, mass: 1, kind: 'crate', color: m.color }),
      makeParticle(phys, x + s, y - s, { r: 5, mass: 1, kind: 'crate', color: m.color }),
      makeParticle(phys, x + s, y + s, { r: 5, mass: 1, kind: 'crate', color: m.color }),
      makeParticle(phys, x - s, y + s, { r: 5, mass: 1, kind: 'crate', color: m.color }),
    ];
    const wood = MATERIALS.wood;
    for (const [i, j] of [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2], [1, 3]]) {
      phys.addStick(new Stick(c[i], c[j], {
        material: 'wood', breakStrain: 0.35, width: 5, color: wood.color, dark: wood.dark,
      }));
    }
    return c;
  }
  return [];
}

// Attach a wheel to a chassis particle with two axle sticks (keeps it rolling
// under the body instead of bouncing free). Axle sticks are sturdy: they carry
// the motor torque and must not snap under normal driving.
export function attachWheel(phys, wheel, hub) {
  const steel = MATERIALS.steel;
  const axle = (a, b) => phys.addStick(new Stick(a, b, {
    material: 'steel', breakStrain: 0.4, width: 5, color: steel.color, dark: steel.dark,
  }));
  axle(wheel, hub);
  // strut node off to the side so the axle forms a real triangle (never a
  // near-zero-length stick, which would snap at the slightest strain)
  const a = makeParticle(phys, wheel.x + 24, wheel.y - 12, { r: 4, mass: 1, kind: 'point' });
  axle(wheel, a);
  axle(a, hub);
}

// ---- scene builders (used by ?shot= presets and the demo) ----

export function buildBridge(phys, rng) {
  // A wooden truss bridge across the gap, deck + top chord + rope hangers.
  // The deck arcs slightly (ends near the cliff tops so a rolling ball can
  // climb on, middle a touch lower) and uses dense small nodes (20 px apart)
  // so a rolling ball rides smoothly instead of bouncing off each bump.
  const y0 = GROUND.gapY;
  const deck = [];
  const xs = [];
  for (let x = 560; x <= 760; x += 20) xs.push(x);
  const ys = xs.map((x, i) => {
    const t = i / (xs.length - 1); // 0 at the left cliff, 1 at the right
    // upward arch: the deck sags ~12 px under load, so build it cambered up
    return 698 - Math.sin(t * Math.PI) * 16;
  });
  for (let i = 0; i < xs.length; i++) {
    deck.push(makeParticle(phys, xs[i], ys[i], { r: 3.5, mass: 1, kind: 'point' }));
  }
  // pin the two ends to the cliffs
  deck[0].fixed = true; deck[deck.length - 1].fixed = true;
  for (let i = 0; i < deck.length - 1; i++) makeStick(phys, deck[i], deck[i + 1], 'wood');
  const top = [];
  for (let i = 1; i < xs.length - 1; i++) {
    // high top chord (110 px above the deck) so a motor cart fits underneath
    top.push(makeParticle(phys, xs[i], ys[i] - 110, { r: 4, mass: 1, kind: 'point' }));
    makeStick(phys, deck[i], top[i - 1], 'wood');
    makeStick(phys, top[i - 1], deck[i + 1], 'wood');
    makeStick(phys, deck[i], top[i - 1], 'rope');
  }
  for (let i = 0; i < top.length - 1; i++) makeStick(phys, top[i], top[i + 1], 'wood');
  return deck;
}

export function buildTower(phys, x, baseY, levels, baseW = 116) {
  // A tapered truss tower: wide base narrowing toward the top, levels share
  // their nodes, every bay X-braced (both diagonals), so the whole tower is
  // one rigid frame that stands instead of tipping like a 10:1 pole.
  const h = 52;
  const widthAt = (lvl) => baseW - lvl * 8; // baseW at the base, ~44 at the top
  let lower = null;
  let topNodes = null;
  for (let lvl = 0; lvl < levels; lvl++) {
    const y = baseY - lvl * h;
    const w = widthAt(lvl);
    const wTop = widthAt(lvl + 1);
    let left, right;
    if (lvl === 0) {
      left = makeParticle(phys, x - w / 2, y, { r: 5, mass: 1, kind: 'point' });
      right = makeParticle(phys, x + w / 2, y, { r: 5, mass: 1, kind: 'point' });
    } else {
      left = lower[0]; right = lower[1];
    }
    const topL = makeParticle(phys, x - wTop / 2, y - h, { r: 5, mass: 1, kind: 'point' });
    const topR = makeParticle(phys, x + wTop / 2, y - h, { r: 5, mass: 1, kind: 'point' });
    makeStick(phys, left, right, 'wood');
    makeStick(phys, left, topL, 'wood');
    makeStick(phys, right, topR, 'wood');
    makeStick(phys, topL, topR, 'wood');
    makeStick(phys, left, topR, 'steel');
    makeStick(phys, right, topL, 'steel');
    lower = [topL, topR];
    topNodes = [topL, topR];
  }
  return topNodes;
}

export function buildCar(phys, x, y) {
  // A little motor cart: chassis beam, two wheels on axles, motor hub on top.
  const hubL = makeParticle(phys, x - 34, y - 18, { r: 5, mass: 1, kind: 'point' });
  const hubR = makeParticle(phys, x + 34, y - 18, { r: 5, mass: 1, kind: 'point' });
  const topL = makeParticle(phys, x - 34, y - 52, { r: 5, mass: 1, kind: 'point' });
  const topR = makeParticle(phys, x + 34, y - 52, { r: 5, mass: 1, kind: 'point' });
  makeStick(phys, hubL, hubR, 'steel');
  makeStick(phys, hubL, topL, 'steel');
  makeStick(phys, hubR, topR, 'steel');
  makeStick(phys, topL, topR, 'steel');
  makeStick(phys, hubL, topR, 'steel');
  makeStick(phys, hubR, topL, 'steel');
  const motor = makeParticle(phys, x, y - 40, { r: 12, mass: 3, kind: 'motor', motor: true, color: MATERIALS.motor.color });
  makeStick(phys, motor, topL, 'steel');
  makeStick(phys, motor, topR, 'steel');
  const wL = makeParticle(phys, x - 34, y + 6, { r: 20, mass: 3, kind: 'wheel', wheel: true, color: MATERIALS.wheel.color });
  const wR = makeParticle(phys, x + 34, y + 6, { r: 20, mass: 3, kind: 'wheel', wheel: true, color: MATERIALS.wheel.color });
  attachWheel(phys, wL, hubL);
  attachWheel(phys, wR, hubR);
  motor.motorOn = true;
  return { motor, wheels: [wL, wR], chassis: [hubL, hubR, topL, topR] };
}

// Wrecking ball on a crane: fixed anchor high up, long rope, heavy ball.
export function buildCrane(phys, x, y) {
  const anchor = makeParticle(phys, x, y, { r: 6, mass: 0, fixed: true, kind: 'anchor', color: '#666' });
  const ball = makeParticle(phys, x + 130, y + 210, { r: 26, mass: 14, kind: 'ball', color: '#3a3f47' });
  const rope = makeStick(phys, anchor, ball, 'rope');
  rope.breakStrain = 10; // crane rope never snaps
  return { anchor, ball, rope };
}

export function dropBarrel(phys, x, y) {
  return dropPart(phys, 'barrel', x, y)[0];
}
