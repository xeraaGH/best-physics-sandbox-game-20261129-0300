// physics.js — the verlet point-mass engine at the heart of RUNTUH.
// Particles carry position + previous position (velocity is implicit).
// Constraints are beams / ropes / springs with a break strain: stretch one
// past its limit and it snaps, which is what makes a tower fall apart
// beautifully instead of just sagging. Fixed timestep 1/60, deterministic.

export const GRAVITY = 0.42; // px per tick^2 at 60 Hz
export const ITERATIONS = 10;

export class Particle {
  constructor(x, y, mass = 1, fixed = false) {
    this.x = x; this.y = y; this.px = x; this.py = y;
    this.mass = mass; this.invMass = fixed ? 0 : 1 / mass;
    this.fixed = fixed;
    this.kind = 'node'; // node | wheel | balloon | rocket | weight | barrel | flag
    this.radius = 4;
    this.onGround = false;
    this.dead = false;
  }
  get vx() { return this.x - this.px; }
  get vy() { return this.y - this.py; }
}

export class Constraint {
  constructor(a, b, kind = 'beam', material = 'wood') {
    this.a = a; this.b = b; this.kind = kind; // beam | rope | spring | pin
    this.material = material; // wood | steel | rope | spring
    this.rest = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    // Break strain: how far past rest length the link may stretch before it snaps.
    this.breakStrain = material === 'steel' ? 1.04 : material === 'rope' ? 1.25 : material === 'spring' ? 1.9 : 1.07;
    this.stiffness = kind === 'spring' ? 0.35 : 1;
    this.strain = 0; // updated each step: current length / rest
    this.overTicks = 0; // consecutive ticks past the break strain
    this.broken = false;
  }
  length() { return Math.hypot(this.b.x - this.a.x, this.b.y - this.a.y); }
}

export class World {
  constructor(width = 2600, groundY = 660) {
    this.width = width;
    this.groundY = groundY;
    this.particles = [];
    this.constraints = [];
    this.gravityScale = 1; // 1 normal, 0.16 moon
    this.quake = 0; // quake strength, decays each tick
    this.tick = 0;
    this.brokenCount = 0;
    this.maxImpact = 0;
    this.events = []; // {type:'break'|'impact'|'explode', x, y, mag}
  }

  addParticle(p) { this.particles.push(p); return p; }
  addConstraint(c) { this.constraints.push(c); return c; }

  removeParticle(p) {
    p.dead = true;
    this.constraints = this.constraints.filter((c) => c.a !== p && c.b !== p);
  }

  nearestParticle(x, y, maxDist = 26) {
    let best = null; let bestD = maxDist;
    for (const p of this.particles) {
      if (p.dead || p.fixed) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }

  explode(x, y, radius, power) {
    this.events.push({ type: 'explode', x, y, mag: power });
    for (const p of this.particles) {
      if (p.dead || p.invMass === 0) continue;
      const dx = p.x - x, dy = p.y - y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < radius) {
        const f = (1 - d / radius) * power;
        p.px -= (dx / d) * f; p.py -= (dy / d) * f;
      }
    }
    for (const c of this.constraints) {
      if (c.broken) continue;
      const mx = (c.a.x + c.b.x) / 2, my = (c.a.y + c.b.y) / 2;
      if (Math.hypot(mx - x, my - y) < radius * 0.8) {
        c.broken = true; this.brokenCount++;
        this.events.push({ type: 'break', x: mx, y: my, mag: 1 });
      }
    }
  }

  step(rng) {
    this.tick++;
    const g = GRAVITY * this.gravityScale;
    // Quake: horizontal jitter that decays.
    const qx = this.quake > 0.01 ? (rng() - 0.5) * this.quake : 0;
    if (this.quake > 0) this.quake *= 0.985;

    for (const p of this.particles) {
      if (p.dead || p.fixed) continue;
      const vx = p.x - p.px, vy = p.y - p.py;
      p.px = p.x; p.py = p.y;
      let ax = qx, ay = g;
      if (p.kind === 'balloon') ay -= 0.85; // buoyancy beats gravity
      if (p.kind === 'rocket') { ax += p.thrustX || 0; ay += (p.thrustY ?? -0.9); }
      if (p.kind === 'wheel' && p.motor) {
        // Motor torque: push along the ground when touching it.
        if (p.onGround) ax += p.motorDir * 0.55;
      }
      p.x += vx * 0.995 + ax;
      p.y += vy * 0.995 + ay;
      p.onGround = false;
    }

    // Break check BEFORE relaxation: the strain right after integration is
    // the true deformation — after 10 relaxation passes every beam reads
    // ~1.0 and nothing ever snaps, however hard the structure is racked.
    // A single over-strained tick is a launch jerk, not a failure: a beam
    // snaps only after 4 consecutive over-strained ticks, so a rover
    // survives its launch and a tower still fails under a sustained quake.
    for (const c of this.constraints) {
      if (c.broken) continue;
      const s = c.length() / c.rest;
      c.strain = s;
      if (s > c.breakStrain) {
        c.overTicks++;
        if (c.overTicks >= 4) {
          c.broken = true; this.brokenCount++;
          this.events.push({ type: 'break', x: (c.a.x + c.b.x) / 2, y: (c.a.y + c.b.y) / 2, mag: s });
        }
      } else {
        c.overTicks = 0;
      }
    }

    // Constraints, relaxed several times for a stiff structure.
    for (let it = 0; it < ITERATIONS; it++) {
      for (const c of this.constraints) {
        if (c.broken) continue;
        const a = c.a, b = c.b;
        if (a.dead || b.dead) { c.broken = true; continue; }
        let dx = b.x - a.x, dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 0.0001;
        const strain = dist / c.rest;
        c.strain = strain;
        if (c.kind === 'rope' && strain <= 1) continue; // ropes never push
        if (c.kind === 'spring') {
          const diff = (dist - c.rest) / dist * c.stiffness * 0.5;
          const w = a.invMass + b.invMass || 1;
          const fa = a.invMass / w, fb = b.invMass / w;
          a.x += dx * diff * fa * 2; a.y += dy * diff * fa * 2;
          b.x -= dx * diff * fb * 2; b.y -= dy * diff * fb * 2;
          continue;
        }
        const diff = (dist - c.rest) / dist;
        const w = a.invMass + b.invMass || 1;
        const fa = (a.invMass / w) * c.stiffness, fb = (b.invMass / w) * c.stiffness;
        a.x += dx * diff * fa; a.y += dy * diff * fa;
        b.x -= dx * diff * fb; b.y -= dy * diff * fb;
      }
    }

    // Break checks (post-relaxation leftovers) + ground / wall collision.
    for (const c of this.constraints) {
      if (c.broken) continue;
      if (c.strain > c.breakStrain) {
        c.broken = true; this.brokenCount++;
        this.events.push({ type: 'break', x: (c.a.x + c.b.x) / 2, y: (c.a.y + c.b.y) / 2, mag: c.strain });
      }
    }
    for (const p of this.particles) {
      if (p.dead || p.fixed) continue;
      const r = p.radius;
      // The gap is a real hole: over it the floor is the pit bottom, not the grass.
      const inGap = this.gap && p.x > this.gap.x0 && p.x < this.gap.x1;
      const floorY = inGap ? this.groundY + 140 : this.groundY;
      if (p.y + r > floorY) {
        const impact = Math.abs(p.y - p.py);
        if (impact > 6 && impact > this.maxImpact) {
          this.maxImpact = impact;
          this.events.push({ type: 'impact', x: p.x, y: floorY, mag: impact });
        }
        p.y = floorY - r;
        p.px = p.x - (p.x - p.px) * 0.92; // light ground friction: wheels keep rolling
        p.onGround = true;
      }
      if (p.x < r) { p.x = r; }
      if (p.x > this.width - r) { p.x = this.width - r; }
      if (p.y < -400) { p.y = -400; }
    }
  }

  get aliveConstraints() { return this.constraints.filter((c) => !c.broken); }
  get aliveParticles() { return this.particles.filter((p) => !p.dead); }
}
