// challenges.js — goals beyond free play. Each challenge is a card with a
// setup (terrain + props the world spawns), a win test the game checks every
// second, and a star rating. A sandbox with nothing to beat is a toy; a
// sandbox with five things to beat is a game.

export const CHALLENGES = [
  {
    id: 'bridge', name: 'Gap Bridge', icon: '🌉',
    blurb: 'Span the 8 m gap with ≤ 12 parts. Hold the test weight 5 s.',
    budget: 200, maxParts: 12,
    setup(world) {
      // Two cliffs with a gap between them; a test weight drops on command.
      world.gap = { x0: 1080, x1: 1420, depth: 660 };
      world.testWeight = { x: 1250, y: 300, dropped: false };
    },
    win(world, stats) {
      return stats.weightHeldSec >= 5 && stats.brokenCount === 0;
    },
    stars(world, stats) {
      if (stats.partsUsed <= 8) return 3;
      if (stats.partsUsed <= 10) return 2;
      return 1;
    },
  },
  {
    id: 'crane', name: 'Sky Crane', icon: '🎈',
    blurb: 'Lift the cargo crate onto the high platform. Balloons + rope.',
    budget: 260, maxParts: 16,
    setup(world) {
      world.platform = { x: 1750, y: 420, w: 220, h: 18 };
      world.crate = { x: 1500, y: 600 };
    },
    win(world, stats) { return stats.crateOnPlatform; },
    stars(world, stats) { return stats.partsUsed <= 8 ? 3 : stats.partsUsed <= 12 ? 2 : 1; },
  },
  {
    id: 'rover', name: 'Rover Run', icon: '🚀',
    blurb: 'Build a vehicle, launch it down the ramp. Distance is scored.',
    budget: 300, maxParts: 20,
    setup(world) {
      world.ramp = { x: 300, y: 660, angle: -0.35, len: 420 };
      world.distanceMarks = [400, 800, 1200, 1600, 2000];
    },
    win(world, stats) { return stats.roverDistance >= 1200; },
    stars(world, stats) {
      if (stats.roverDistance >= 2000) return 3;
      if (stats.roverDistance >= 1600) return 2;
      return 1;
    },
  },
  {
    id: 'quake', name: 'Quake Test', icon: '🌋',
    blurb: 'Build a tower, then survive 10 s of earthquake. Standing wins.',
    budget: 260, maxParts: 18,
    setup(world) { world.quakePlanned = true; },
    win(world, stats) { return stats.quakeSurvivedSec >= 10 && stats.standingRatio >= 0.6; },
    stars(world, stats) {
      if (stats.standingRatio >= 0.9) return 3;
      if (stats.standingRatio >= 0.75) return 2;
      return 1;
    },
  },
  {
    id: 'free', name: 'Free Build', icon: '🧱',
    blurb: 'No goal, no budget pressure. Build, break, fly. Your yard.',
    budget: 999, maxParts: 99,
    setup() {},
    win() { return false; },
    stars() { return 0; },
  },
];

export function challengeById(id) {
  return CHALLENGES.find((c) => c.id === id) || CHALLENGES[CHALLENGES.length - 1];
}

// Score line for the result panel: parts, distance, survival, collapse style.
export function scoreLine(stats) {
  const bits = [];
  if (stats.partsUsed) bits.push(`${stats.partsUsed} parts`);
  if (stats.roverDistance) bits.push(`${Math.round(stats.roverDistance / 40)} m flown`);
  if (stats.quakeSurvivedSec) bits.push(`survived ${stats.quakeSurvivedSec.toFixed(1)} s`);
  if (stats.brokenCount) bits.push(stats.brokenCount >= 12 ? 'SPECTACULAR collapse 💥' : `${stats.brokenCount} beams snapped`);
  return bits.join(' · ') || 'Free build — no score, just vibes.';
}
