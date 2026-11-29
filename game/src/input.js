// input.js — mouse + keyboard for Tumble Yard.
// Drag draws beams/girders/ropes, click drops parts, Grab springs a particle to the
// mouse, Erase deletes, Wrecking Ball drags the crane ball, Quake shakes, Wind blows.

import { TOOLS, GRID, MATERIALS } from './config.js';
import { drawMember, dropPart, snapEnd } from './parts.js';

export class Input {
  constructor(world, sounds, onToolChange) {
    this.world = world;
    this.sounds = sounds;
    this.onToolChange = onToolChange;
    this.tool = 'beam';
    this.down = false;
    this.start = null;      // drag start {x, y}
    this.cur = null;        // current mouse {x, y}
    this.grabbed = null;    // particle held by Grab
    this.erasing = false;
    this.canvas = null;
  }

  attach(canvas) {
    this.canvas = canvas;
    canvas.addEventListener('mousedown', (e) => this.onDown(e));
    canvas.addEventListener('mousemove', (e) => this.onMove(e));
    window.addEventListener('mouseup', (e) => this.onUp(e));
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', (e) => this.onKey(e));
  }

  pos(e) {
    const r = this.canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * 1280,
      y: ((e.clientY - r.top) / r.height) * 800,
    };
  }

  snapPt(p) {
    if (!this.world.snap) return p;
    return { x: Math.round(p.x / GRID) * GRID, y: Math.round(p.y / GRID) * GRID };
  }

  setTool(id) {
    this.tool = id;
    this.grabbed = null;
    this.world.grabLine = null;
    this.world.ghost = null;
    if (this.onToolChange) this.onToolChange(id);
    this.sounds.click();
  }

  onDown(e) {
    if (e.button !== 0) return;
    this.sounds.ensure();
    const p = this.snapPt(this.pos(e));
    this.down = true;
    this.start = p;
    this.cur = p;
    const tool = TOOLS.find((t) => t.id === this.tool);
    const w = this.world;
    if (tool.kind === 'draw') {
      w.ghost = { kind: 'draw', x0: p.x, y0: p.y, x1: p.x, y1: p.y, cost: MATERIALS[tool.material].cost, ok: true };
      return;
    }
    if (tool.kind === 'drop') {
      if (!w.canAfford(tool.material)) { w.flashMsg = 'Not enough bolts!'; this.sounds.lose(); return; }
      w.spend(tool.material);
      const parts = dropPart(w.phys, tool.material, p.x, p.y);
      if (tool.material === 'barrel') {
        // barrels go off on a short fuse when placed next to a blast? No — click one to detonate.
        w.dust(p.x, p.y, 4);
      }
      this.sounds.place();
      return;
    }
    if (this.tool === 'grab') {
      this.grabbed = this.nearestParticle(p.x, p.y, 40);
      return;
    }
    if (this.tool === 'erase') {
      this.erasing = true;
      this.eraseAt(p.x, p.y);
      return;
    }
    if (this.tool === 'wreck') {
      const crane = w.ensureCrane();
      crane.ball.px = crane.ball.x; crane.ball.py = crane.ball.y;
      this.grabbed = crane.ball;
      return;
    }
    if (this.tool === 'quake') {
      w.phys.quake();
      this.sounds.thud(1);
      return;
    }
    if (this.tool === 'wind') {
      w.windOn = !w.windOn;
      w.phys.wind = w.windOn ? w.windDir * 1 : 0;
      w.flashMsg = w.windOn ? 'Wind blowing → (press E again to stop)' : 'Wind stopped';
      this.sounds.click();
      return;
    }
  }

  onMove(e) {
    const p = this.snapPt(this.pos(e));
    this.cur = p;
    const w = this.world;
    const tool = TOOLS.find((t) => t.id === this.tool);
    if (this.grabbed) {
      w.grabLine = { x0: this.grabbed.x, y0: this.grabbed.y, x1: p.x, y1: p.y };
      // spring the grabbed particle toward the mouse
      const g = this.grabbed;
      if (!g.fixed) {
        const k = 0.12;
        g.px += (g.x - p.x) * k * 0.4;
        g.py += (g.y - p.y) * k * 0.4;
        g.x += (p.x - g.x) * k;
        g.y += (p.y - g.y) * k;
      }
      return;
    }
    if (this.erasing) { this.eraseAt(p.x, p.y); return; }
    if (this.down && tool && tool.kind === 'draw' && this.start) {
      const len = Math.hypot(p.x - this.start.x, p.y - this.start.y);
      const ok = len >= 12 && w.canAfford(tool.material);
      w.ghost = { kind: 'draw', x0: this.start.x, y0: this.start.y, x1: p.x, y1: p.y, cost: MATERIALS[tool.material].cost, ok };
      return;
    }
    if (tool && tool.kind === 'drop') {
      const r = tool.material === 'wheel' ? 20 : tool.material === 'ball' ? 16 : 14;
      w.ghost = { kind: 'drop', x: p.x, y: p.y, r, ok: w.canAfford(tool.material) };
    } else {
      w.ghost = null;
    }
  }

  onUp(e) {
    const w = this.world;
    const tool = TOOLS.find((t) => t.id === this.tool);
    if (this.down && tool && tool.kind === 'draw' && this.start && this.cur) {
      const len = Math.hypot(this.cur.x - this.start.x, this.cur.y - this.start.y);
      if (len >= 12) {
        if (!w.canAfford(tool.material)) { w.flashMsg = 'Not enough bolts!'; this.sounds.lose(); }
        else {
          w.spend(tool.material);
          drawMember(w.phys, this.start.x, this.start.y, this.cur.x, this.cur.y, tool.material);
          this.sounds.place();
        }
      }
    }
    if (this.tool === 'grab' || this.tool === 'wreck') {
      if (this.grabbed && this.tool === 'wreck') {
        // fling: give the ball the mouse velocity
        const g = this.grabbed;
        g.px = g.x - (this.cur.x - this.start.x) * 0.15;
        g.py = g.y - (this.cur.y - this.start.y) * 0.15;
      }
      this.grabbed = null;
      w.grabLine = null;
    }
    this.down = false;
    this.start = null;
    this.erasing = false;
    w.ghost = null;
  }

  onKey(e) {
    const w = this.world;
    const k = e.key.toLowerCase();
    if (k === ' ') { w.paused = !w.paused; e.preventDefault(); return; }
    if (k === 'm') { w.muted = !w.muted; this.sounds.setMuted(w.muted); return; }
    if (k === 'g') { w.snap = !w.snap; w.flashMsg = w.snap ? 'Snap-to-grid ON (G)' : 'Snap-to-grid OFF (G)'; return; }
    if (k === 'c') { w.clear(); this.sounds.click(); return; }
    if (k === 'e') { this.setTool('wind'); w.windOn = !w.windOn; w.phys.wind = w.windOn ? w.windDir : 0; return; }
    const tool = TOOLS.find((t) => t.hotkey.toLowerCase() === k);
    if (tool) this.setTool(tool.id);
  }

  nearestParticle(x, y, maxD) {
    let best = null, bestD = maxD;
    for (const p of this.world.phys.particles) {
      if (p.fixed || p.dead || p.kind === 'anchor') continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) { best = p; bestD = d; }
    }
    return best;
  }

  eraseAt(x, y) {
    const w = this.world;
    // barrels detonate when erased (clicked) — the fun way to demolish
    for (const p of [...w.phys.particles]) {
      if (p.dead) continue;
      if (Math.hypot(p.x - x, p.y - y) < p.r + 12) {
        if (p.kind === 'barrel') {
          w.phys.explode(p.x, p.y);
          w.phys.removeParticle(p);
          this.sounds.boom();
          return;
        }
      }
    }
    // otherwise remove the nearest stick end / particle
    let best = null, bestD = 26;
    for (const s of [...w.phys.sticks]) {
      const mx = (s.a.x + s.b.x) / 2, my = (s.a.y + s.b.y) / 2;
      const d = Math.hypot(mx - x, my - y);
      if (d < bestD) { best = s; bestD = d; }
    }
    if (best) {
      const a = best.a, b = best.b;
      w.phys.sticks = w.phys.sticks.filter((s) => s !== best);
      w.refund(best.material === 'rope' ? 'rope' : best.material);
      // drop orphan end particles with no sticks left
      for (const p of [a, b]) {
        if (!w.phys.sticks.some((s) => s.a === p || s.b === p) && p.kind === 'point') {
          w.phys.removeParticle(p);
        }
      }
      this.sounds.click();
      return;
    }
    const p = this.nearestParticle(x, y, 26);
    if (p && p.kind !== 'point') {
      w.phys.removeParticle(p);
      this.sounds.click();
    }
  }
}
