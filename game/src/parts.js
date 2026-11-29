// parts.js — the build palette of RUNTUH. Every part has a cost (the budget
// meter), a weight and a strength, so a bridge that is all steel is strong
// but heavy and broke, and a balloon rig is cheap but fragile. Parts are
// placed by the builder; each one is a small cluster of particles +
// constraints in the verlet world, so everything can break apart.

export const PARTS = {
  wood: {
    id: 'wood', name: 'Wood Beam', key: '1', cost: 10, weight: 1,
    color: '#b07a3e', dark: '#7d5527', desc: 'Light beam. Snaps under strain.',
    mode: 'beam', material: 'wood', maxLen: 130,
  },
  steel: {
    id: 'steel', name: 'Steel Beam', key: '2', cost: 25, weight: 2.4,
    color: '#8fa3b8', dark: '#5d6f82', desc: 'Heavy, strong. Hard to break.',
    mode: 'beam', material: 'steel', maxLen: 110,
  },
  rope: {
    id: 'rope', name: 'Rope', key: '3', cost: 6, weight: 0.3,
    color: '#d8c08a', dark: '#a68d55', desc: 'Pulls only, never pushes. Great for hangs.',
    mode: 'beam', material: 'rope', maxLen: 160,
  },
  wheel: {
    id: 'wheel', name: 'Motor Wheel', key: '4', cost: 30, weight: 2,
    color: '#2b2f36', dark: '#17191d', desc: 'Drives forward when it touches ground.',
    mode: 'point', material: 'wheel',
  },
  balloon: {
    id: 'balloon', name: 'Balloon', key: '5', cost: 20, weight: -1.6,
    color: '#e4572e', dark: '#b23a1c', desc: 'Lifts. Tie it on with a rope.',
    mode: 'point', material: 'balloon',
  },
  rocket: {
    id: 'rocket', name: 'Rocket', key: '6', cost: 35, weight: 1.2,
    color: '#f2c14e', dark: '#c08a1e', desc: 'Thrust up. Add smoke, add chaos.',
    mode: 'point', material: 'rocket',
  },
  weight: {
    id: 'weight', name: 'Weight Block', key: '7', cost: 12, weight: 5,
    color: '#4a4e57', dark: '#2e3138', desc: 'A heavy block. Test your bridge with it.',
    mode: 'point', material: 'weight',
  },
  spring: {
    id: 'spring', name: 'Spring', key: '8', cost: 15, weight: 0.6,
    color: '#7fc8a9', dark: '#4d9676', desc: 'Bouncy link. Stores a kick.',
    mode: 'beam', material: 'spring', maxLen: 120,
  },
  pin: {
    id: 'pin', name: 'Joint Pin', key: '9', cost: 4, weight: 0.2,
    color: '#e8e6df', dark: '#b9b6ab', desc: 'Welds two nearby joints solid.',
    mode: 'pin', material: 'pin',
  },
  barrel: {
    id: 'barrel', name: 'Powder Barrel', key: '0', cost: 18, weight: 1.6,
    color: '#c0392b', dark: '#7e2318', desc: 'Explodes on hard impact. Spectacular.',
    mode: 'point', material: 'barrel',
  },
};

export const PART_ORDER = ['wood', 'steel', 'rope', 'wheel', 'balloon', 'rocket', 'weight', 'spring', 'pin', 'barrel'];

export function partByKey(key) {
  return PART_ORDER.map((id) => PARTS[id]).find((p) => p.key === key) || null;
}
