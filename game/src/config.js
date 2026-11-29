// config.js — Tumble Yard constants: materials, tool costs, world layout, challenges.
// No network, no library: every number below is tuned for the verlet engine in physics.js.

export const VIEW = { w: 1280, h: 800 };

export const PHYS = {
  gravity: 0.55,          // px per step^2
  damping: 0.999,         // verlet air drag
  iterations: 6,          // constraint solver passes per step
  step: 1 / 60,
  maxParticles: 600,
  maxSticks: 900,
  breakStrainWood: 0.22,  // stretch ratio that starts stressing a wood stick
  breakStrainSteel: 0.28,
  breakHoldSteps: 3,      // consecutive over-strained steps before a snap
  groundFriction: 0.82,
  wheelFriction: 0.12,
  motorPower: 0.22,       // angular acceleration a motor gives its wheels
  motorMaxSpin: 0.55,     // rad per step cap
  blastRadius: 150,
  blastImpulse: 26,
};

export const MATERIALS = {
  wood:   { name: 'Beam',    color: '#b07a3e', dark: '#7d5527', cost: 4,  breakStrain: 0.22, width: 7 },
  steel:  { name: 'Girder',  color: '#8fa3b8', dark: '#5d6f82', cost: 9,  breakStrain: 0.28, width: 6 },
  rope:   { name: 'Rope',    color: '#d8c08a', dark: '#a68d55', cost: 2,  breakStrain: 0.55, width: 2 },
  wheel:  { name: 'Wheel',   color: '#3a3f47', dark: '#22252b', cost: 8,  breakStrain: 1,    width: 0 },
  motor:  { name: 'Motor',   color: '#c94f3d', dark: '#8f2f22', cost: 12, breakStrain: 1,    width: 0 },
  ball:   { name: 'Ball',    color: '#4f8fd0', dark: '#2f5d8f', cost: 3,  breakStrain: 1,    width: 0 },
  crate:  { name: 'Crate',   color: '#c98f3d', dark: '#8f6222', cost: 5,  breakStrain: 1,    width: 0 },
  barrel: { name: 'Blast barrel', color: '#5d3d8f', dark: '#3d2760', cost: 6, breakStrain: 1, width: 0 },
};

// Toolbar tools in display order. kind: 'draw' | 'drop' | 'action'
export const TOOLS = [
  { id: 'beam',   label: 'Beam',    kind: 'draw',   material: 'wood',  hotkey: '1' },
  { id: 'girder', label: 'Girder',  kind: 'draw',   material: 'steel', hotkey: '2' },
  { id: 'rope',   label: 'Rope',    kind: 'draw',   material: 'rope',  hotkey: '3' },
  { id: 'wheel',  label: 'Wheel',   kind: 'drop',   material: 'wheel', hotkey: '4' },
  { id: 'motor',  label: 'Motor',   kind: 'drop',   material: 'motor', hotkey: '5' },
  { id: 'ball',   label: 'Ball',    kind: 'drop',   material: 'ball',  hotkey: '6' },
  { id: 'crate',  label: 'Crate',   kind: 'drop',   material: 'crate', hotkey: '7' },
  { id: 'barrel', label: 'Blast',   kind: 'drop',   material: 'barrel',hotkey: '8' },
  { id: 'grab',   label: 'Grab',    kind: 'action', hotkey: '9' },
  { id: 'erase',  label: 'Erase',   kind: 'action', hotkey: '0' },
  { id: 'wreck',  label: 'Wrecking ball', kind: 'action', hotkey: 'W' },
  { id: 'quake',  label: 'Quake',   kind: 'action', hotkey: 'Q' },
  { id: 'wind',   label: 'Wind',    kind: 'action', hotkey: 'E' },
];

export const START_BOLTS = 240;

// World layout (canvas pixels, y down). A cliff gap splits the yard in two.
export const GROUND = {
  left:  { x0: 0,   x1: 560, y: 700 },
  right: { x0: 760, x1: 1280, y: 700 },
  gapX0: 560, gapX1: 760, gapY: 700,
  // a shallow pit floor under the gap so dropped things land visibly
  pitY: 780,
};
export const TOWER_LINE_Y = 210;   // Sky Tower height line
export const FLAG_X = 1180;        // Roller finish flag
export const TEST_BALL_START = { x: 120, y: 640 };

export const CHALLENGES = [
  {
    id: 'bridge', name: 'Gap Bridge', icon: '🌉',
    hint: 'Span the cliff gap. Press TEST: a ball must roll across and the bridge must hold 5 s.',
    testSeconds: 5,
  },
  {
    id: 'tower', name: 'Sky Tower', icon: '🗼',
    hint: 'Build up to the dashed height line and survive 5 s — a wide pyramid base keeps it standing.',
    testSeconds: 5,
  },
  {
    id: 'roller', name: 'Roller', icon: '🏁',
    hint: 'Build a vehicle (2+ wheels, 1+ motor) that reaches the flag on the right.',
    testSeconds: 12,
  },
];

export const STARS = {
  bridge: [ // by bolts spent (lower is better)
    { max: 40, stars: 3 }, { max: 90, stars: 2 }, { max: 100000, stars: 1 },
  ],
  tower: [
    { max: 60, stars: 3 }, { max: 120, stars: 2 }, { max: 100000, stars: 1 },
  ],
  roller: [
    { max: 50, stars: 3 }, { max: 110, stars: 2 }, { max: 100000, stars: 1 },
  ],
};

export const GRID = 20; // snap-to-grid cell
