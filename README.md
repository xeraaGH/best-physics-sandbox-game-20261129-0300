# 🏗️ RUNTUH — Build, Break, Fly

[![make.fun](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/xeraaGH/best-physics-sandbox-game-20261129-0300/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/xeraaGH/best-physics-sandbox-game-20261129-0300/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

A 2D physics sandbox construction yard — entry for the [make.fun bounty "Make the best physics sandbox game"](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300).

**Build anything. Then break it beautifully.** A construction yard at dusk: cranes, girders, a launch ramp, a gap to bridge, a demolition ball. Build structures and vehicles from parts, then test them to destruction or launch them into the sky.

## Play

Open `game/index.html` in a desktop browser, or serve the repo root and visit `/game/`:

```sh
node serve.ts
# http://localhost:8080/game/
```

## Parts (toolbar, keys 1–0)

| Part | Cost | What it does |
| --- | --- | --- |
| Wood Beam | $10 | Light beam. Snaps under strain. |
| Steel Beam | $25 | Heavy, strong. Hard to break. |
| Rope | $6 | Pulls only, never pushes. Great for hangs. |
| Motor Wheel | $30 | Drives forward when it touches ground. |
| Balloon | $20 | Lifts. Tie it on with a rope. |
| Rocket | $35 | Thrust up. Smoke included. |
| Weight Block | $12 | A heavy 5t block. Test your bridge with it. |
| Spring | $15 | Bouncy link. Stores a kick. |
| Joint Pin | $4 | Welds two nearby joints solid. |
| Powder Barrel | $18 | Explodes on hard impact. Spectacular. |

## Controls

- **Mouse drag** — draw beams between joints · **click** — drop a part
- **1–0** — pick a part · **R** — rotate rocket · **Del** — delete nearest part
- **Ctrl+Z** — undo · **Space** — TEST your build (physics on/off)
- **[ ]** — sim speed · **G** — moon gravity · **Q** — earthquake · **B** — wrecking ball
- **N** — next challenge · **H** — help

## Challenges

1. **Gap Bridge** 🌉 — span the 8 m gap with ≤ 12 parts, hold the test weight 5 s.
2. **Sky Crane** 🎈 — lift the cargo crate onto the high platform.
3. **Rover Run** 🚀 — build a vehicle, launch it down the ramp. Distance is scored.
4. **Quake Test** 🌋 — build a tower, survive 10 s of earthquake.
5. **Free Build** 🧱 — no goal, no budget pressure. Your yard.

Score = parts used, distance, survival time, collapse style ("spectacular collapse" bonus). Progress saves in localStorage.

## How it works

A custom deterministic verlet point-mass engine (`game/src/physics.js`): particles + distance constraints with break thresholds, gravity, ground collision, motor wheels, buoyant balloons, thrust rockets, springs. Fixed 1/60 timestep, seeded RNG — every scene reproduces exactly.

- `game/src/physics.js` — verlet engine, breakable constraints, quake, explosions
- `game/src/parts.js` — the part palette: cost, weight, strength
- `game/src/builder.js` — snap grid, ghost preview, undo, budget
- `game/src/challenges.js` — goals, win tests, star ratings
- `game/src/render.js` — dusk sky, textured materials, stress-red beams, HUD
- `game/src/effects.js` — dust, debris, smoke, screen shake, floating text
- `game/src/audio.js` — synthesised WebAudio SFX, no audio files
- `game/src/input.js` — mouse + keyboard
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=collapse|flight|build|result`)
- `game/src/main.js` — game state, loop, win checks

Screenshots are real renders of the game's own code via `?shot=<name>&seed=<n>`.

## License

MIT
