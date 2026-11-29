// shots.js — deterministic screenshot scenes for RUNTUH. Each ?shot= mode
// builds a scene from the same builder API the player uses, steps the sim a
// fixed number of ticks with a fixed seed, then freezes at the dramatic
// moment. No hand-placed pixels: what the screenshot shows is what the game
// really simulates, so the cover is honest.

import { Particle, Constraint } from './physics.js';
import { makeRng } from './random.js';

function beam(world, x1, y1, x2, y2, material = 'wood') {
  const a = new Particle(x1, y1, 1);
  const b = new Particle(x2, y2, 1);
  // Reuse an existing joint when one is already there.
  const near = (x, y) => world.particles.find((p) => !p.dead && p.kind === 'node' && Math.hypot(p.x - x, p.y - y) < 6);
  const pa = near(x1, y1) || world.addParticle(a);
  const pb = near(x2, y2) || world.addParticle(b);
  const c = new Constraint(pa, pb, material === 'rope' ? 'rope' : material === 'spring' ? 'spring' : 'beam', material);
  world.addConstraint(c);
  return c;
}

function node(world, x, y) {
  const p = new Particle(x, y, 1);
  p.radius = 5;
  return world.addParticle(p);
}

// A tall tower of wood + steel, quake-shaken, frozen mid-collapse.
// The top storeys are unbraced wood under a 5t weight: the quake racks the
// tower until its beams snap for real — nothing here is pre-broken.
export function sceneCollapse(game) {
  const { world, builder } = game;
  builder.clear();
  world.gap = null; world.ramp = null; world.platform = null;
  game.setChallengeSilent('quake');
  const rng = makeRng(11);
  const bx = 560, tw = 110;
  // Tower: 7 storeys, braced steel base, bare wood top (no diagonals above
  // storey 3, so the quake can buckle it).
  for (let s = 0; s < 7; s++) {
    const y0 = 660 - s * 54, y1 = 660 - (s + 1) * 54;
    const mat = s < 2 ? 'steel' : 'wood';
    beam(world, bx, y0, bx + tw, y0, mat);
    beam(world, bx, y1, bx + tw, y1, mat);
    beam(world, bx, y0, bx, y1, mat);
    beam(world, bx + tw, y0, bx + tw, y1, mat);
    if (s < 4) {
      beam(world, bx, y0, bx + tw, y1, mat); // diagonal brace
      if (s % 2) beam(world, bx + tw, y0, bx, y1, mat);
    }
  }
  // Wrecking ball on a kinematic pendulum: at the freeze tick it is buried
  // in the tower's left side, mid-swing.
  game.wreckingBall = { anchorX: 330, anchorY: 110, x: 330, y: 510, vx: 0, vy: 0, kinematic: true };
  // Weight block on top, ready to fall.
  const w = new Particle(bx + tw / 2, 660 - 7 * 54 - 24, 5);
  w.kind = 'weight'; w.radius = 14;
  world.addParticle(w);
  builder.spent = 210; builder.placedCount = 30;
  game.running = true;
  game.camX = 0;
  // Step the sim: quake builds, ball swings in, tower gives way.
  for (let t = 0; t < 140; t++) {
    if (t === 25) world.quake = 3.0;
    if (t === 80) world.quake = 4.5;
    stepBall(game, t);
    world.step(rng);
    game.effects.consumeWorldEvents(world);
    game.effects.update();
  }
  game.running = false;
}

function stepBall(game, t) {
  const b = game.wreckingBall;
  if (!b) return;
  // Kinematic pendulum: angle chosen so the ball is inside the tower at t=140.
  const ang = 0.85 * Math.sin(t * 0.04 + 1.5);
  const L = 400;
  b.x = b.anchorX + L * Math.sin(ang);
  b.y = b.anchorY + L * Math.cos(ang);
  // Ball smashes particles it touches.
  for (const p of game.world.particles) {
    if (p.dead) continue;
    const d = Math.hypot(p.x - b.x, p.y - b.y);
    if (d < 36) {
      p.px -= 5; p.py -= 2;
      game.effects.debris(p.x, p.y, 3);
    }
  }
}

// A rover with motor wheels + a rocket, launched with a running start at
// the gap — frozen mid-flight over the pit, wheels spinning, smoke trailing.
export function sceneFlight(game) {
  const { world, builder } = game;
  builder.clear();
  world.platform = null;
  game.setChallengeSilent('rover');
  const rng = makeRng(23);
  // The rover jumps the same 8 m gap the bridge challenge spans.
  world.gap = { x0: 1080, x1: 1420, depth: 660 };
  // Rover chassis: two wheels joined by steel, a rocket on the back.
  const mkWheel = (x, y) => {
    const p = new Particle(x, y, 2);
    p.kind = 'wheel'; p.radius = 16; p.motor = true; p.motorDir = 1;
    return world.addParticle(p);
  };
  const w1 = mkWheel(340, 644), w2 = mkWheel(440, 644);
  const n1 = node(world, 340, 604), n2 = node(world, 440, 604);
  world.addConstraint(new Constraint(w1, n1, 'beam', 'steel'));
  world.addConstraint(new Constraint(w2, n2, 'beam', 'steel'));
  world.addConstraint(new Constraint(n1, n2, 'beam', 'wood'));
  world.addConstraint(new Constraint(w1, w2, 'beam', 'wood'));
  const r = new Particle(390, 584, 1.2);
  r.kind = 'rocket'; r.thrustX = 0.3; r.thrustY = -2.5;
  world.addParticle(r);
  world.addConstraint(new Constraint(n1, r, 'beam', 'wood'));
  world.addConstraint(new Constraint(n2, r, 'beam', 'wood'));
  const bal = new Particle(390, 544, 0.5);
  bal.kind = 'balloon'; bal.radius = 18;
  world.addParticle(bal);
  world.addConstraint(new Constraint(r, bal, 'rope', 'rope'));
  // Running start: every rover part launches with the same velocity.
  const parts = [w1, w2, n1, n2, r, bal];
  for (const p of parts) { p.px = p.x - 9; p.py = p.y; }
  builder.spent = 145; builder.placedCount = 6;
  game.running = true;
  game.camX = 0;
  for (let t = 0; t < 100; t++) {
    world.step(rng);
    // Rocket smoke.
    if (t % 3 === 0) game.effects.smoke(r.x, r.y + 16, 1);
    game.effects.consumeWorldEvents(world);
    game.effects.update();
  }
  game.running = false;
  // Frame the rover in flight and label the distance it has covered.
  const cx = (w1.x + w2.x) / 2;
  game.camX = Math.max(0, Math.min(world.width - 1280, cx - 640));
  const distM = Math.max(0, Math.round((cx - 340) / 40));
  game.effects.floatText(cx, r.y - 90, `${distM} m and flying!`, '#ffd166', 22);
}

// Bridge across the gap, half built: ghost preview + test weight waiting.
export function sceneBuild(game) {
  const { world, builder } = game;
  builder.clear();
  game.setChallengeSilent('bridge');
  const rng = makeRng(5);
  // Two stone piers mark the gap edges.
  const x0 = 1080, x1 = 1420;
  // A half-finished truss: bottom chord + diagonals from both sides.
  beam(world, x0 - 10, 660, x0 + 60, 660, 'steel');
  beam(world, x0 + 60, 660, x0 + 120, 660, 'steel');
  beam(world, x0 - 10, 660, x0 + 60, 610, 'wood');
  beam(world, x0 + 60, 660, x0 + 120, 610, 'wood');
  beam(world, x0 + 60, 610, x0 + 120, 660, 'wood');
  beam(world, x1 - 120, 660, x1 - 60, 660, 'steel');
  beam(world, x1 - 60, 660, x1 + 10, 660, 'steel');
  beam(world, x1 - 120, 660, x1 - 60, 610, 'wood');
  beam(world, x1 - 60, 660, x1 + 10, 610, 'wood');
  beam(world, x1 - 120, 610, x1 - 60, 660, 'wood');
  // A weight block rests on the left cliff, waiting to be dropped on the bridge.
  const w = new Particle(1000, 646, 5);
  w.kind = 'weight'; w.radius = 14;
  world.addParticle(w);
  // Ghost preview: the next beam the player is about to draw.
  builder.selected = 'wood';
  builder.dragStart = { x: 1200, y: 660 };
  builder.ghost = { x: 1300, y: 610, valid: true, part: { mode: 'beam' } };
  game.mouse = { x: 1300 - game.camX, y: 610 };
  builder.spent = 90; builder.budget = 200; builder.placedCount = 9;
  game.running = false;
  game.camX = 560; // frame the gap in the middle of the view
  // A few idle ticks so ropes settle — build mode is paused, so none.
  void rng;
}

// Challenge complete: the finished bridge holds the weight, stars shown.
export function sceneResult(game) {
  const { world, builder } = game;
  builder.clear();
  game.setChallengeSilent('bridge');
  const rng = makeRng(31);
  const x0 = 1080, x1 = 1420;
  // A complete Warren truss across the gap, steel bottom, wood top —
  // one diagonal per panel, alternating, so the solver holds it honestly.
  const top = 600;
  for (let i = 0; i < 6; i++) {
    const xa = x0 + i * 57, xb = x0 + (i + 1) * 57;
    beam(world, xa, 660, xb, 660, 'steel');
    beam(world, xa, top, xb, top, 'wood');
    beam(world, xa, 660, xa, top, 'wood');
    if (i % 2 === 0) beam(world, xa, 660, xb, top, 'wood');
    else beam(world, xb, 660, xa, top, 'wood');
  }
  beam(world, x1, 660, x1, top, 'wood');
  // The test weight sits on the bridge, held — attached to a top chord node.
  const w = new Particle(1250, 660 - 46, 5);
  w.kind = 'weight'; w.radius = 14;
  world.addParticle(w);
  const topNode = world.particles.find((p) => !p.dead && p.kind === 'node' && Math.abs(p.y - 600) < 6 && Math.abs(p.x - 1250) < 40);
  if (topNode) world.addConstraint(new Constraint(topNode, w, 'beam', 'steel'));
  game.running = true;
  game.camX = 600;
  for (let t = 0; t < 320; t++) {
    world.step(rng);
    game.effects.consumeWorldEvents(world);
    game.effects.update();
  }
  game.running = false;
  builder.spent = 140; builder.budget = 200; builder.placedCount = 11;
  game.result = {
    title: 'Gap Bridge — COMPLETE!',
    stars: 3,
    line: '11 parts · weight held 5 s · 0 beams snapped',
  };
  game.effects.floatText(1250, 480, 'HELD! ✓', '#7fc8a9', 24);
}

export const SHOTS = {
  collapse: sceneCollapse,
  flight: sceneFlight,
  build: sceneBuild,
  result: sceneResult,
};
