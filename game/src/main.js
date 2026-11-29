// main.js — Tumble Yard entry point: fixed-step loop, DOM toolbar + challenge panel,
// HUD wiring, and ?shot= staging for screenshots.

import { World } from './world.js';
import { drawScene } from './render.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { applyShot } from './shots.js';
import { mulberry32 } from './rng.js';
import { TOOLS, CHALLENGES, MATERIALS, VIEW } from './config.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? 1) || 1;
const rng = mulberry32(seed);
const world = new World(rng);
const sounds = new SoundBank();
const input = new Input(world, sounds, (id) => syncToolbar());
input.attach(canvas);

// ---- DOM: toolbar ----
const toolbar = document.getElementById('toolbar');
for (const t of TOOLS) {
  const b = document.createElement('button');
  b.className = 'tool';
  b.dataset.tool = t.id;
  b.title = `${t.label} (${t.hotkey})`;
  b.innerHTML = `<span class="t-ico">${toolIcon(t.id)}</span><span class="t-label">${t.label}</span><span class="t-key">${t.hotkey}</span>`;
  b.addEventListener('click', () => input.setTool(t.id));
  toolbar.appendChild(b);
}

function toolIcon(id) {
  return {
    beam: '▬', girder: '▭', rope: '〰', wheel: '◎', motor: '✦',
    ball: '●', crate: '▣', barrel: '💥', grab: '✋', erase: '⌫',
    wreck: '🔨', quake: '〰', wind: '🌬',
  }[id] ?? '•';
}

function syncToolbar() {
  for (const b of toolbar.querySelectorAll('.tool')) {
    b.classList.toggle('active', b.dataset.tool === input.tool);
  }
  const tool = TOOLS.find((t) => t.id === input.tool);
  document.getElementById('tool-hint').textContent = toolHint(tool);
}

function toolHint(tool) {
  return {
    beam: 'Drag to draw a wooden beam.',
    girder: 'Drag to draw a steel girder.',
    rope: 'Drag to draw a rope (2 bolts).',
    wheel: 'Click to drop a wheel (8 bolts).',
    motor: 'Click to drop a motor (12 bolts).',
    ball: 'Click to drop a ball (3 bolts).',
    crate: 'Click to drop a crate (5 bolts).',
    barrel: 'Drop a blast barrel — erase to boom!',
    grab: 'Drag parts around with a spring.',
    erase: 'Click a part to remove it (refund).',
    wreck: 'Drag the wrecking ball and fling it.',
    quake: 'Click to shake the whole yard.',
    wind: 'Click to toggle the wind on/off.',
  }[tool.id] ?? '';
}

// ---- DOM: challenge panel ----
const panel = document.getElementById('challenges');
for (const c of CHALLENGES) {
  const card = document.createElement('div');
  card.className = 'challenge';
  card.id = `ch-${c.id}`;
  card.innerHTML = `
    <div class="ch-head"><span class="ch-icon">${c.icon}</span><span class="ch-name">${c.name}</span><span class="ch-stars" id="stars-${c.id}">☆☆☆</span></div>
    <div class="ch-hint">${c.hint}</div>
    <button class="ch-test" data-ch="${c.id}">▶ TEST</button>
    <div class="ch-status" id="status-${c.id}"></div>`;
  card.querySelector('.ch-test').addEventListener('click', () => {
    if (world.test) { world.cancelTest('Test stopped'); sounds.lose(); }
    else { world.startTest(c.id); sounds.click(); }
  });
  panel.appendChild(card);
}

// ---- DOM: HUD buttons ----
document.getElementById('btn-pause').addEventListener('click', () => { world.paused = !world.paused; });
document.getElementById('btn-mute').addEventListener('click', () => {
  world.muted = !world.muted; sounds.setMuted(world.muted);
});
document.getElementById('btn-clear').addEventListener('click', () => { world.clear(); sounds.click(); });
document.getElementById('btn-snap').addEventListener('click', () => { world.snap = !world.snap; });
document.getElementById('btn-crane').addEventListener('click', () => {
  world.ensureCrane();
  input.setTool('wreck');
  world.showBanner('Wrecking ball ready!', 'Drag the ball and fling it.', 2200);
});

function syncHud() {
  document.getElementById('hud-bolts').textContent = `🔩 ${world.bolts}`;
  document.getElementById('hud-score').textContent = `★ ${world.score}`;
  document.getElementById('hud-parts').textContent = `Parts ${world.partsPlaced} · Smashed ${world.smashed}`;
  document.getElementById('btn-pause').textContent = world.paused ? '▶ Play' : '⏸ Pause';
  document.getElementById('btn-mute').textContent = world.muted ? '🔇 Muted' : '🔊 Sound';
  document.getElementById('btn-snap').textContent = world.snap ? '🧲 Snap ON' : '🧲 Snap OFF';
  document.getElementById('hud-msg').textContent = world.flashMsg || '';
  for (const c of CHALLENGES) {
    const r = world.results[c.id];
    document.getElementById(`stars-${c.id}`).textContent = r ? '★'.repeat(r.stars) + '☆'.repeat(3 - r.stars) : '☆☆☆';
    document.getElementById(`ch-${c.id}`).classList.toggle('done', !!r);
    const st = document.getElementById(`status-${c.id}`);
    if (world.test?.id === c.id) {
      st.textContent = `Testing… ${Math.max(0, world.test.seconds - world.test.t).toFixed(1)}s`;
    } else if (r) {
      st.textContent = `Passed · ${r.stars} star${r.stars > 1 ? 's' : ''}`;
    } else {
      st.textContent = '';
    }
  }
  const testing = world.test;
  for (const b of panel.querySelectorAll('.ch-test')) {
    b.textContent = testing && b.dataset.ch === testing.id ? '■ STOP' : '▶ TEST';
  }
  statusEl.textContent = `Tumble Yard. ${world.bolts} bolts, score ${world.score}. Tool: ${input.tool}.`;
}

// ---- shot staging ----
const shot = params.get('shot');
if (shot) {
  applyShot(world, shot, seed);
  world.showBanner(
    { bridge: 'Gap Bridge — TEST', tower: 'Sky Tower', car: 'Roller — go!', wreck: 'Wrecking Ball!' }[shot] ?? 'Tumble Yard',
    { bridge: 'Ball rolling across… hold together!', tower: '11 levels high — past the height line!', car: 'Motor cart racing for the flag 🏁', wreck: 'Smash it all down — then rebuild.' }[shot] ?? '',
    999999,
  );
} else {
  world.showBanner('Tumble Yard', 'Build with beams, wheels & motors — then TEST a challenge!', 3600);
}

syncToolbar();
syncHud();
setInterval(syncHud, 120);

// ---- fixed-step loop ----
let last = performance.now();
let acc = 0;
const STEP_MS = 1000 / 60;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(100, now - last);
  last = now;
  if (!world.paused) {
    acc += dt;
    let n = 0;
    while (acc >= STEP_MS && n < 5) {
      world.phys.step();
      world.update(STEP_MS / 1000);
      acc -= STEP_MS;
      n++;
    }
    // sound effects from physics events
    for (const ev of world.phys.events) {
      if (ev.type === 'snap') sounds.snap();
      else if (ev.type === 'thud') sounds.thud(ev.mag);
      else if (ev.type === 'boom') sounds.boom();
    }
    const anyMotorOn = world.phys.particles.some((p) => p.motor && p.motorOn);
    if (anyMotorOn) sounds.startMotor(); else sounds.stopMotor();
    const banner = world.banner;
    if (banner && banner.text.includes('PASSED')) sounds.win();
  }
  // fit canvas to its wrap (not the window: the challenge panel takes 248 px)
  const wrap = document.getElementById('canvas-wrap');
  const scale = Math.min(wrap.clientWidth / VIEW.w, wrap.clientHeight / VIEW.h);
  canvas.width = VIEW.w; canvas.height = VIEW.h;
  canvas.style.width = `${Math.floor(VIEW.w * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.h * scale)}px`;
  drawScene(ctx, world, VIEW);
}

requestAnimationFrame(frame);
