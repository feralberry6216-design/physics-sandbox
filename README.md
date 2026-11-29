# Tumble Yard — Physics Sandbox

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![make.fun rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/feralberry6216-design/physics-sandbox/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard)
[![make.fun reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/feralberry6216-design/physics-sandbox/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

A complete 2D physics sandbox construction game that plays offline in a desktop browser from its own files. Build with beams, girders, ropes, wheels and motors on an original verlet physics engine (no library), then smash it all down with a wrecking ball, blast barrels, quakes and wind.

## Play

Serve `game/` with any static server and open it in a browser:

```sh
node serve.ts
# then open http://localhost:8080
```

- **Build** — drag to draw wooden beams, steel girders and ropes; click to drop wheels, motors, balls, crates and blast barrels. Snap-to-grid (G), ghost preview with length + cost, a bolts budget per part.
- **Break** — sticks bend, glow green → amber → red under stress, then snap with splinters. Erase a blast barrel to detonate it. Grab parts with a spring, swing the crane's wrecking ball, shake the yard with Quake, blow Wind across it.
- **Challenges** — Gap Bridge (roll a ball across the cliff and hold 5 s), Sky Tower (build past the height line and survive 5 s), Roller (build a motor vehicle that reaches the flag). Stars are scored by bolts spent.
- **Feel** — WebAudio synth sounds (snap, thud, boom, win chime, motor hum), dust/impact particles, explosion flash + screen shake, motor wheel spin with dust trails. Pause (Space), mute (M), clear (C).

## How it works

Original verlet engine in `game/src/physics.js`: particles + distance sticks + slack ropes, fixed 1/60 s step, 4 constraint iterations, particle/segment and particle/particle collision, breakable sticks with stress tracking, wheels with spin coupled to ground motion, motors driving nearby wheels. Seeded RNG makes the `?shot=` screenshot scenes reproducible.

## Build

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to the output directory and writes `dossier.json`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Screenshots

Staged with the game's own placement API via `?shot=` presets (`shots.json`): a truss bridge with the test ball mid-crossing, a tower past the height line, a motor cart racing for the flag, and the wrecking ball smashing a tower.
