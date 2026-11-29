// shots.js — ?shot= presets: staged scenes built with the game's own placement API,
// stepped deterministically, then frozen for a screenshot.
//   ?shot=bridge&seed=1  — truss bridge, test ball mid-crossing
//   ?shot=tower&seed=1   — tall tower at the height line, dust in the air
//   ?shot=car&seed=1     — motor cart racing toward the flag
//   ?shot=wreck&seed=1   — wrecking ball smashing a tower, debris mid-flight

import { buildBridge, buildTower, buildCar, buildCrane, dropPart } from './parts.js';
import { GROUND } from './config.js';

export const SHOT_STEPS = { bridge: 58, tower: 150, car: 45, wreck: 150 };
export function applyShot(world, name, seed) {
  const phys = world.phys;
  const rng = world.rng;
  let steps = 120;
  if (name === 'bridge') {
    buildBridge(phys, rng);
    const ball = dropPart(phys, 'ball', 300, 620)[0];
    ball.px = ball.x - 11; // running start toward the gap
    world.testBall = ball;
    // let the ball roll onto the bridge and partway across
    steps = SHOT_STEPS.bridge;
    world.showBanner('Gap Bridge — TEST', 'Ball rolling across… hold together!', 999999);
  } else if (name === 'tower') {
    buildTower(phys, 280, GROUND.left.y, 11, 200);
    buildTower(phys, 480, GROUND.left.y, 7, 140);
    world.dust(280, 300, 10);
    steps = SHOT_STEPS.tower;
    world.showBanner('Sky Tower', '11 levels high — past the height line!', 999999);
  } else if (name === 'car') {
    const car = buildCar(phys, 200, GROUND.left.y - 30);
    car.motor.motorOn = true;
    steps = SHOT_STEPS.car;
    world.showBanner('Roller — go!', 'Motor cart racing for the flag 🏁', 999999);
  } else if (name === 'wreck') {
    buildTower(phys, 380, GROUND.left.y, 7, 160);
    buildTower(phys, 560, GROUND.left.y, 5, 160);
    const crane = buildCrane(phys, 520, 60);
    world.crane = crane;
    // swing the ball into the first tower (re-tension the rope at the new start)
    crane.ball.x = 700; crane.ball.y = 320;
    crane.ball.px = 718; crane.ball.py = 320;
    crane.rope.rest = Math.hypot(700 - 520, 320 - 60);
    const b1 = dropPart(phys, 'barrel', 380, 620)[0];
    const b2 = dropPart(phys, 'barrel', 560, 620)[0];
    // let the ball swing in, then blow both barrels at the tower bases
    for (let i = 0; i < 70; i++) { phys.step(); world.updateFx(); }
    phys.explode(b1.x, b1.y); phys.removeParticle(b1);
    phys.explode(b2.x, b2.y); phys.removeParticle(b2);
    steps = 80;
    world.showBanner('Wrecking Ball!', 'Smash it all down — then rebuild.', 999999);
  } else {
    return 0;
  }
  // deterministic settle: fixed steps, no player input
  for (let i = 0; i < steps; i++) {
    phys.step();
    world.updateFx();
  }
  if (name === 'car') {
    // fresh dust trail behind the rear wheel, so the frozen frame reads "speed"
    const wheels = phys.particles.filter((p) => p.wheel);
    if (wheels.length > 0) {
      const x = Math.min(...wheels.map((w) => w.x));
      world.dust(x - 34, GROUND.left.y - 8, 14);
    }
  }
  world.paused = true; // freeze the frame for the screenshot
  return steps;
}
