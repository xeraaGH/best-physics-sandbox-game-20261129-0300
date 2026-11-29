// effects.js — dust, debris, smoke, screen shake and floating score text.
// Physics sells weight only if the eye sees it: a beam that snaps silently
// reads as a bug; a beam that snaps with a puff, a shake and a *crack* reads
// as a collapse.

import { makeRng } from './random.js';

export class Effects {
  constructor(seed = 7) {
    this.rng = makeRng(seed);
    this.particles = []; // {x,y,vx,vy,life,maxLife,size,color,grav}
    this.texts = []; // {x,y,text,life,color,size}
    this.shake = 0;
    this.flash = 0;
  }

  burst(x, y, n, colors, speed = 3, grav = 0.25, size = 4) {
    for (let i = 0; i < n; i++) {
      const a = this.rng() * Math.PI * 2;
      const s = speed * (0.3 + this.rng() * 0.9);
      this.particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1,
        life: 0, maxLife: 30 + this.rng() * 40,
        size: size * (0.5 + this.rng()), color: colors[Math.floor(this.rng() * colors.length)],
        grav,
      });
    }
  }

  dust(x, y, n = 6) { this.burst(x, y, n, ['#cbb693', '#b3a284', '#d8cdb4'], 1.6, 0.08, 5); }
  smoke(x, y, n = 3) { this.burst(x, y, n, ['#9aa0a8', '#7d838c', '#b9bec4'], 0.8, -0.06, 7); }
  debris(x, y, n = 10) { this.burst(x, y, n, ['#b07a3e', '#8fa3b8', '#5d6f82'], 4, 0.35, 3); }
  sparks(x, y, n = 8) { this.burst(x, y, n, ['#ffd166', '#f2c14e', '#fff3b0'], 5, 0.15, 2); }

  addShake(amount) { this.shake = Math.min(18, this.shake + amount); }
  addFlash(amount) { this.flash = Math.min(0.5, this.flash + amount); }

  floatText(x, y, text, color = '#fff', size = 18) {
    this.texts.push({ x, y, text, life: 0, maxLife: 70, color, size });
  }

  update() {
    for (const p of this.particles) {
      p.life++;
      p.x += p.vx; p.y += p.vy;
      p.vy += p.grav; p.vx *= 0.98;
      if (p.y > 660) { p.y = 660; p.vy *= -0.3; }
    }
    this.particles = this.particles.filter((p) => p.life < p.maxLife);
    for (const t of this.texts) { t.life++; t.y -= 0.7; }
    this.texts = this.texts.filter((t) => t.life < t.maxLife);
    this.shake *= 0.88;
    if (this.shake < 0.2) this.shake = 0;
    this.flash *= 0.9;
  }

  // Drain world events (breaks, impacts, explosions) into visible feedback.
  consumeWorldEvents(world) {
    for (const e of world.events) {
      if (e.type === 'break') {
        this.debris(e.x, e.y, 6);
        this.dust(e.x, e.y, 4);
        this.addShake(Math.min(6, e.mag * 2));
      } else if (e.type === 'impact') {
        this.dust(e.x, e.y, Math.min(14, Math.floor(e.mag)));
        this.addShake(Math.min(8, e.mag * 0.5));
      } else if (e.type === 'explode') {
        this.burst(e.x, e.y, 30, ['#ff9f1c', '#e4572e', '#ffd166', '#5d6f82'], 7, 0.2, 6);
        this.smoke(e.x, e.y, 12);
        this.addShake(14);
        this.addFlash(0.35);
        this.floatText(e.x, e.y - 30, 'BOOM!', '#ffd166', 26);
      }
    }
    world.events.length = 0;
  }
}
