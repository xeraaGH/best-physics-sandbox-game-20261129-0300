// builder.js — placement tools for RUNTUH: snap-to-grid, ghost preview,
// drag-to-draw beams, undo, delete, and the budget meter. The builder owns
// the "build phase": while the sim is paused the player places parts; when
// they hit TEST the world runs and everything they built is on its own.

import { Particle, Constraint } from './physics.js';
import { PARTS } from './parts.js';

export const GRID = 20;

export function snap(v) { return Math.round(v / GRID) * GRID; }

export class Builder {
  constructor(world) {
    this.world = world;
    this.selected = 'wood';
    this.snapOn = true;
    this.rotation = 0; // radians, for point parts that care (rocket)
    this.ghost = null; // {x, y, valid, part}
    this.dragStart = null; // {x, y, particle} while drawing a beam
    this.budget = 400;
    this.spent = 0;
    this.history = []; // undo stack of {particles, constraints}
    this.placedCount = 0;
  }

  get remaining() { return this.budget - this.spent; }

  snapPoint(x, y) {
    return this.snapOn ? { x: snap(x), y: snap(y) } : { x, y };
  }

  canAfford(part) { return this.spent + part.cost <= this.budget; }

  // Find or create the joint particle at a snapped point.
  jointAt(x, y) {
    const p = this.world.nearestParticle(x, y, 14);
    if (p && p.kind === 'node') return p;
    const np = new Particle(x, y, 1);
    np.radius = 5;
    this.world.addParticle(np);
    return np;
  }

  // Place a point part (wheel, balloon, rocket, weight, barrel) at a point.
  // It hangs from the nearest joint within reach, or stands free.
  placePoint(part, x, y) {
    if (!this.canAfford(part)) return { ok: false, why: 'Over budget!' };
    const p = new Particle(x, y, Math.max(0.4, part.weight));
    p.kind = part.id;
    p.radius = part.id === 'wheel' ? 16 : part.id === 'balloon' ? 18 : part.id === 'weight' ? 14 : part.id === 'barrel' ? 13 : 10;
    if (part.id === 'wheel') { p.motor = true; p.motorDir = 1; }
    if (part.id === 'rocket') { p.thrustX = Math.sin(this.rotation) * 0.9; p.thrustY = -Math.cos(this.rotation) * 0.9; }
    this.world.addParticle(p);
    const added = { particles: [p], constraints: [] };
    // Tie it to the nearest joint so it is part of the build, not a loose ball.
    const near = this.world.nearestParticle(x, y, 90);
    if (near && near !== p && near.kind === 'node') {
      const c = new Constraint(near, p, 'beam', part.id === 'balloon' || part.id === 'rocket' ? 'rope' : 'wood');
      c.breakStrain = part.id === 'balloon' ? 1.5 : 1.12;
      this.world.addConstraint(c);
      added.constraints.push(c);
    }
    this.spent += part.cost;
    this.placedCount++;
    this.history.push({ ...added, cost: part.cost });
    return { ok: true, added };
  }

  // A beam part is drawn by dragging from one joint to another.
  placeBeam(part, x1, y1, x2, y2) {
    if (!this.canAfford(part)) return { ok: false, why: 'Over budget!' };
    const len = Math.hypot(x2 - x1, y2 - y1);
    if (len < 12) return { ok: false, why: 'Too short' };
    if (len > part.maxLen) return { ok: false, why: 'Too long — max ' + part.maxLen + 'px' };
    const a = this.jointAt(x1, y1);
    const b = this.jointAt(x2, y2);
    if (a === b) return { ok: false, why: 'Same joint' };
    // One link per pair of joints.
    if (this.world.constraints.some((c) => !c.broken && ((c.a === a && c.b === b) || (c.a === b && c.b === a)))) {
      return { ok: false, why: 'Already linked' };
    }
    const kind = part.material === 'rope' ? 'rope' : part.material === 'spring' ? 'spring' : 'beam';
    const c = new Constraint(a, b, kind, part.material);
    this.world.addConstraint(c);
    const added = { particles: [], constraints: [c] };
    // Count the fresh joints as part of this placement for undo.
    for (const j of [a, b]) if (j.placedBy === undefined) { j.placedBy = this.placedCount; added.particles.push(j); }
    this.spent += part.cost;
    this.placedCount++;
    this.history.push({ ...added, cost: part.cost });
    return { ok: true, added };
  }

  // Weld two nearby joints with a pin: a short, very stiff link.
  placePin(x, y) {
    const part = PARTS.pin;
    if (!this.canAfford(part)) return { ok: false, why: 'Over budget!' };
    const near = this.world.particles.filter((p) => !p.dead && p.kind === 'node' && Math.hypot(p.x - x, p.y - y) < 70);
    if (near.length < 2) return { ok: false, why: 'Need 2 joints nearby' };
    near.sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
    const [a, b] = near;
    const c = new Constraint(a, b, 'beam', 'steel');
    c.breakStrain = 1.03; c.stiffness = 1;
    this.world.addConstraint(c);
    this.spent += part.cost;
    this.placedCount++;
    this.history.push({ particles: [], constraints: [c], cost: part.cost });
    return { ok: true };
  }

  place(partId, x, y, x2 = null, y2 = null) {
    const part = PARTS[partId];
    if (!part) return { ok: false, why: 'No such part' };
    const pt = this.snapPoint(x, y);
    if (part.mode === 'beam') {
      if (x2 === null) return { ok: false, why: 'Drag to draw a beam' };
      const pt2 = this.snapPoint(x2, y2);
      return this.placeBeam(part, pt.x, pt.y, pt2.x, pt2.y);
    }
    if (part.mode === 'pin') return this.placePin(pt.x, pt.y);
    return this.placePoint(part, pt.x, pt.y);
  }

  // Undo the last placement, refunding its cost.
  undo() {
    const last = this.history.pop();
    if (!last) return false;
    for (const c of last.constraints) {
      this.world.constraints = this.world.constraints.filter((x) => x !== c);
    }
    for (const p of last.particles) {
      // Only remove a joint if nothing else still uses it.
      const used = this.world.constraints.some((c) => !c.broken && (c.a === p || c.b === p));
      if (!used) this.world.removeParticle(p);
    }
    if (last.cost) this.spent = Math.max(0, this.spent - last.cost);
    this.placedCount = Math.max(0, this.placedCount - 1);
    return true;
  }

  clear() {
    this.world.particles = this.world.particles.filter((p) => p.fixed);
    this.world.constraints = [];
    this.history = [];
    this.spent = 0;
    this.placedCount = 0;
  }
}
