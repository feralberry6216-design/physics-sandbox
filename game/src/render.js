// render.js — all canvas drawing for Tumble Yard: sky, yard, ground, parts with
// stress colouring, wheels, motors, fx particles, ghost preview, height line, flag.

import { GROUND, TOWER_LINE_Y, FLAG_X, MATERIALS } from './config.js';

export function stressColor(s) {
  // green -> amber -> red as a stick approaches its breaking strain
  const t = Math.min(1, Math.max(0, s.stress));
  if (t < 0.5) {
    const k = t / 0.5;
    return mix('#7ec850', '#e8a83c', k);
  }
  const k = (t - 0.5) / 0.5;
  return mix('#e8a83c', '#d9382b', k);
}

function mix(a, b, k) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return '#' + pa.map((v, i) => Math.round(v + (pb[i] - v) * k).toString(16).padStart(2, '0')).join('');
}

export function drawScene(ctx, world, view) {
  const { phys } = world;
  ctx.save();
  if (phys.shake > 0.3) {
    ctx.translate((Math.random() - 0.5) * phys.shake, (Math.random() - 0.5) * phys.shake);
  }
  drawSky(ctx, view);
  drawYard(ctx, world);
  drawGround(ctx);
  drawHeightLine(ctx);
  drawFlag(ctx);
  drawSticks(ctx, phys);
  drawParticles(ctx, phys);
  drawFx(ctx, world);
  if (world.ghost) drawGhost(ctx, world);
  if (world.grabLine) drawGrabLine(ctx, world);
  ctx.restore();
  if (phys.flash > 0.05) {
    ctx.fillStyle = `rgba(255, 220, 120, ${phys.flash * 0.45})`;
    ctx.fillRect(0, 0, view.w, view.h);
  }
  drawBanner(ctx, world, view);
}

function drawSky(ctx, view) {
  const g = ctx.createLinearGradient(0, 0, 0, view.h);
  g.addColorStop(0, '#8ec8ee');
  g.addColorStop(0.55, '#cfe8f7');
  g.addColorStop(1, '#f6e8c8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, view.w, view.h);
  // sun + soft clouds
  ctx.fillStyle = '#fff3b0';
  ctx.beginPath(); ctx.arc(1120, 90, 42, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (const [cx, cy, s] of [[220, 110, 1], [480, 70, 0.7], [820, 130, 0.85], [150, 240, 0.6]]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 26 * s, 0, Math.PI * 2);
    ctx.arc(cx + 24 * s, cy + 4, 20 * s, 0, Math.PI * 2);
    ctx.arc(cx - 24 * s, cy + 5, 18 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  // distant hills
  ctx.fillStyle = '#a8c98a';
  ctx.beginPath();
  ctx.moveTo(0, 700);
  ctx.quadraticCurveTo(200, 620, 420, 690);
  ctx.quadraticCurveTo(640, 640, 900, 690);
  ctx.quadraticCurveTo(1120, 650, 1280, 690);
  ctx.lineTo(1280, 800); ctx.lineTo(0, 800);
  ctx.closePath(); ctx.fill();
}

function drawYard(ctx, world) {
  // yard floor shadow strip + painted zone labels
  ctx.fillStyle = 'rgba(0,0,0,0.06)';
  ctx.fillRect(0, 690, 1280, 10);
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(60,50,30,0.55)';
  ctx.fillText('BUILD YARD', 24, 682);
  ctx.fillText('CLIFF GAP — bridge it!', 600, 682);
  ctx.fillText('FLAG', FLAG_X - 14, 682);
}

function drawGround(ctx) {
  // two plateaus + cliff walls + pit floor, with grass tops
  ctx.fillStyle = '#9a6b3f';
  ctx.fillRect(0, GROUND.left.y, GROUND.left.x1, 100);
  ctx.fillRect(GROUND.right.x0, GROUND.right.y, 1280 - GROUND.right.x0, 100);
  ctx.fillStyle = '#7d5527';
  ctx.fillRect(GROUND.gapX0, GROUND.left.y, GROUND.gapX1 - GROUND.gapX0, GROUND.pitY - GROUND.left.y + 20);
  // dirt speckles
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  for (let i = 0; i < 90; i++) {
    const x = (i * 137) % 1280, y = 706 + ((i * 53) % 84);
    if (x > GROUND.gapX0 - 8 && x < GROUND.gapX1 + 8 && y < GROUND.pitY) continue;
    ctx.fillRect(x, y, 3, 2);
  }
  // grass
  ctx.fillStyle = '#5da24a';
  ctx.fillRect(0, GROUND.left.y - 6, GROUND.left.x1, 10);
  ctx.fillRect(GROUND.right.x0, GROUND.right.y - 6, 1280 - GROUND.right.x0, 10);
  ctx.fillStyle = '#6fb457';
  for (let x = 8; x < 1280; x += 26) {
    if (x > GROUND.gapX0 - 4 && x < GROUND.gapX1 + 4) continue;
    ctx.beginPath();
    ctx.moveTo(x, GROUND.left.y - 6);
    ctx.lineTo(x + 4, GROUND.left.y - 16);
    ctx.lineTo(x + 8, GROUND.left.y - 6);
    ctx.closePath(); ctx.fill();
  }
  // pit water at the bottom of the gap
  ctx.fillStyle = '#6fb7d8';
  ctx.fillRect(GROUND.gapX0, GROUND.pitY - 6, GROUND.gapX1 - GROUND.gapX0, 26);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillRect(GROUND.gapX0 + 10, GROUND.pitY - 2, 60, 2);
  ctx.fillRect(GROUND.gapX0 + 90, GROUND.pitY + 2, 70, 2);
}

function drawHeightLine(ctx) {
  ctx.save();
  ctx.setLineDash([10, 8]);
  ctx.strokeStyle = 'rgba(201,79,61,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(40, TOWER_LINE_Y); ctx.lineTo(1240, TOWER_LINE_Y); ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillStyle = '#c94f3d';
  ctx.fillText('▲ SKY TOWER HEIGHT LINE', 44, TOWER_LINE_Y - 8);
  ctx.restore();
}

function drawFlag(ctx) {
  ctx.strokeStyle = '#444';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(FLAG_X, 700); ctx.lineTo(FLAG_X, 600); ctx.stroke();
  ctx.fillStyle = '#c94f3d';
  ctx.beginPath();
  ctx.moveTo(FLAG_X, 600); ctx.lineTo(FLAG_X + 44, 612); ctx.lineTo(FLAG_X, 624);
  ctx.closePath(); ctx.fill();
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillStyle = '#c94f3d';
  ctx.fillText('FINISH', FLAG_X - 8, 592);
}

function drawSticks(ctx, phys) {
  for (const s of phys.sticks) {
    if (s.broken) continue;
    const { a, b } = s;
    if (s.rope) {
      // slack rope sags
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      ctx.strokeStyle = s.dark;
      ctx.lineWidth = s.width;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      if (d < s.rest * 0.98) {
        const sag = (s.rest - d) * 0.45 + 6;
        ctx.quadraticCurveTo((a.x + b.x) / 2, (a.y + b.y) / 2 + sag, b.x, b.y);
      } else {
        ctx.lineTo(b.x, b.y);
      }
      ctx.stroke();
      continue;
    }
    const col = s.stress > 0.25 ? stressColor(s) : s.color;
    ctx.strokeStyle = col;
    ctx.lineWidth = s.width;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    // wood grain / steel highlight
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(a.x, a.y - 1.5); ctx.lineTo(b.x, b.y - 1.5); ctx.stroke();
    // joint bolts
    ctx.fillStyle = s.dark;
    ctx.beginPath(); ctx.arc(a.x, a.y, 3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(b.x, b.y, 3, 0, Math.PI * 2); ctx.fill();
  }
}

function drawParticles(ctx, phys) {
  for (const p of phys.particles) {
    if (p.dead) continue;
    if (p.kind === 'point') {
      ctx.fillStyle = '#6b4a26';
      ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, Math.PI * 2); ctx.fill();
      continue;
    }
    if (p.kind === 'anchor') {
      ctx.fillStyle = '#5a5f68';
      ctx.fillRect(p.x - 14, p.y - 8, 28, 10);
      ctx.fillStyle = '#3a3f47';
      ctx.fillRect(p.x - 4, p.y - 8, 8, 18);
      continue;
    }
    if (p.kind === 'wheel') {
      ctx.fillStyle = '#22252b';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#4a505c';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r - 6, 0, Math.PI * 2); ctx.fill();
      // spokes show the spin
      ctx.strokeStyle = '#d8dce2';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i < 3; i++) {
        const a = p.spin + (i * Math.PI * 2) / 3;
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + Math.cos(a) * (p.r - 5), p.y + Math.sin(a) * (p.r - 5));
      }
      ctx.stroke();
      ctx.fillStyle = '#c94f3d';
      ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, Math.PI * 2); ctx.fill();
      continue;
    }
    if (p.kind === 'motor') {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.fillStyle = '#c94f3d';
      ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#8f2f22';
      ctx.beginPath(); ctx.arc(0, 0, p.r - 5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffd76a';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, -p.r + 2); ctx.lineTo(0, p.r - 2); ctx.stroke();
      ctx.restore();
      if (p.motorOn) {
        ctx.fillStyle = 'rgba(255,215,106,0.9)';
        ctx.font = '700 11px system-ui, sans-serif';
        ctx.fillText('ON', p.x - 8, p.y - p.r - 4);
      }
      continue;
    }
    if (p.kind === 'ball') {
      const g = ctx.createRadialGradient(p.x - 5, p.y - 6, 2, p.x, p.y, p.r);
      g.addColorStop(0, '#7fb5e8');
      g.addColorStop(1, p.color);
      ctx.fillStyle = p.r > 20 ? '#3a3f47' : g;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.lineWidth = 2;
      ctx.stroke();
      continue;
    }
    if (p.kind === 'barrel') {
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd76a';
      ctx.font = '700 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('💥', p.x, p.y + 5);
      ctx.textAlign = 'left';
      ctx.strokeStyle = '#3d2760';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.stroke();
      continue;
    }
    if (p.kind === 'crate') {
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#8f6222';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
}

function drawFx(ctx, world) {
  for (const f of world.particles) {
    const a = Math.max(0, f.life / f.max);
    ctx.globalAlpha = a;
    ctx.fillStyle = f.color;
    if (f.kind === 'chip') {
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.rot || 0);
      ctx.fillRect(-f.size / 2, -f.size / 4, f.size, f.size / 2);
      ctx.restore();
    } else if (f.kind === 'spark') {
      ctx.beginPath(); ctx.arc(f.x, f.y, f.size, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.beginPath(); ctx.arc(f.x, f.y, f.size * (1.6 - a * 0.6), 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawGhost(ctx, world) {
  const g = world.ghost;
  ctx.save();
  ctx.globalAlpha = 0.75;
  ctx.setLineDash([6, 5]);
  ctx.strokeStyle = g.ok ? '#2f7d2f' : '#c92f2f';
  ctx.lineWidth = 3;
  if (g.kind === 'draw') {
    ctx.beginPath(); ctx.moveTo(g.x0, g.y0); ctx.lineTo(g.x1, g.y1); ctx.stroke();
    const len = Math.round(Math.hypot(g.x1 - g.x0, g.y1 - g.y0));
    ctx.setLineDash([]);
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillStyle = g.ok ? '#2f7d2f' : '#c92f2f';
    ctx.fillText(`${len}px · ${g.cost} bolts`, (g.x0 + g.x1) / 2 + 8, (g.y0 + g.y1) / 2 - 8);
  } else {
    ctx.beginPath(); ctx.arc(g.x, g.y, g.r, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}

function drawGrabLine(ctx, world) {
  const gl = world.grabLine;
  ctx.save();
  ctx.strokeStyle = 'rgba(47,125,47,0.8)';
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 4]);
  ctx.beginPath(); ctx.moveTo(gl.x0, gl.y0); ctx.lineTo(gl.x1, gl.y1); ctx.stroke();
  ctx.restore();
}

function drawBanner(ctx, world, view) {
  if (!world.banner) return;
  if (performance.now() > world.banner.until) { world.banner = null; return; }
  const { text, sub } = world.banner;
  ctx.save();
  ctx.font = '800 30px system-ui, sans-serif';
  const w = Math.max(ctx.measureText(text).width, sub ? ctx.measureText(sub).width : 0) + 56;
  const x = (view.w - w) / 2, y = 96;
  ctx.fillStyle = 'rgba(20,28,38,0.82)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, sub ? 78 : 56, 12);
  ctx.fill();
  ctx.fillStyle = '#ffd76a';
  ctx.textAlign = 'center';
  ctx.fillText(text, view.w / 2, y + 36);
  if (sub) {
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillStyle = '#e8ecf0';
    ctx.fillText(sub, view.w / 2, y + 62);
  }
  ctx.restore();
}
