// main.js — game state, loop and wiring for RUNTUH. Owns the world, the
// builder, the challenge, the camera and the per-second win checks. The loop
// runs a fixed 1/60 step so a screenshot seed replays the same collapse.

import { World, Particle } from './physics.js';
import { Builder } from './builder.js';
import { Effects } from './effects.js';
import { AudioEngine } from './audio.js';
import { render, VIEW_W, VIEW_H } from './render.js';
import { Input } from './input.js';
import { CHALLENGES, challengeById, scoreLine } from './challenges.js';
import { SHOTS } from './shots.js';
import { makeRng } from './random.js';

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.world = new World(2600, 660);
    this.builder = new Builder(this.world);
    this.effects = new Effects(7);
    this.audio = new AudioEngine();
    this.rng = makeRng(99);
    this.camX = 0;
    this.running = false; // sim paused while building
    this.speed = 1;
    this.time = 0;
    this.challenge = CHALLENGES[CHALLENGES.length - 1]; // Free Build default
    this.mouse = { x: 0, y: 0 };
    this.showHelp = false;
    this.toast = null;
    this.toastUntil = 0;
    this.result = null;
    this.wreckingBall = null;
    this.stats = this.freshStats();
    this.weightHeldSec = 0;
    this.quakeSurvivedSec = 0;
    this.input = new Input(this, canvas);
  }

  freshStats() {
    return {
      partsUsed: 0, brokenCount: 0, roverDistance: 0,
      weightHeldSec: 0, quakeSurvivedSec: 0, standingRatio: 1,
      crateOnPlatform: false, startTime: 0,
    };
  }

  setChallengeSilent(id) {
    this.challenge = challengeById(id);
    this.world.gap = null; this.world.ramp = null; this.world.platform = null;
    this.world.crate = null; this.world.testWeight = null;
    this.world.quakePlanned = false;
    this.builder.budget = this.challenge.budget;
    this.builder.spent = 0;
    this.result = null;
    this.stats = this.freshStats();
    this.challenge.setup(this.world);
  }

  setChallenge(i) {
    const ch = CHALLENGES[i];
    if (!ch) return;
    this.builder.clear();
    this.setChallengeSilent(ch.id);
    this.camX = 0;
    this.toast(`Challenge: ${ch.name} — ${ch.blurb}`);
    this.audio.click();
  }

  nextChallenge() {
    const i = CHALLENGES.findIndex((c) => c.id === this.challenge.id);
    this.setChallenge((i + 1) % CHALLENGES.length);
  }

  toggleTest() {
    this.running = !this.running;
    this.audio.click();
    if (this.running) {
      this.stats.startTime = this.time;
      if (this.challenge.id === 'quake') this.world.quake = 2.0;
      if (this.challenge.id === 'bridge' && this.world.testWeight && !this.world.testWeight.dropped) {
        // Drop the test weight as a real particle over the gap.
        this.world.testWeight.dropped = true;
        const tw = this.world.testWeight;
        const w = new Particle(tw.x, tw.y, 5);
        w.kind = 'weight'; w.radius = 14;
        this.world.addParticle(w);
      }
      this.toast('▶ TESTING — watch it hold… or fall!');
    } else {
      this.toast('⏸ Build mode — place parts');
    }
  }

  quake() {
    this.world.quake = 3.0;
    this.audio.thud(2);
    this.effects.addShake(10);
    this.toast('🌋 QUAKE!');
  }

  wreckingBall() {
    if (this.wreckingBall) { this.wreckingBall = null; return; }
    this.wreckingBall = { anchorX: this.camX + 300, anchorY: 120, x: this.camX + 300, y: 420, vx: 6, vy: 0 };
    this.toast('🏗️ Wrecking ball — swing it into your build!');
  }

  undo() {
    if (this.builder.undo()) { this.audio.click(); this.toast('Undone'); }
  }

  deleteNearest() {
    const p = this.world.nearestParticle(this.mouse.wx, this.mouse.wy, 60);
    if (p) {
      this.world.removeParticle(p);
      this.effects.debris(p.x, p.y, 5);
      this.audio.click();
    }
  }

  toast(msg) {
    this.toast = msg;
    this.toastUntil = this.time + 180;
  }

  notePlacement(res) {
    if (!res.ok) { this.toast(res.why || 'Cannot place here'); return; }
    this.audio.click();
    this.stats.partsUsed = this.builder.placedCount;
  }

  update() {
    this.time++;
    if (this.toast && this.time > this.toastUntil) this.toast = null;
    const steps = this.running ? this.speed : 0;
    for (let s = 0; s < steps; s++) {
      this.world.step(this.rng);
      // Wrecking ball swing.
      if (this.wreckingBall) {
        const b = this.wreckingBall;
        b.vx += (b.anchorX - b.x) * 0.0012;
        b.vy += 0.42;
        b.x += b.vx; b.y += b.vy;
        for (const p of this.world.particles) {
          if (p.dead) continue;
          if (Math.hypot(p.x - b.x, p.y - b.y) < 32) {
            p.px -= 5; p.py -= 2;
            this.effects.debris(p.x, p.y, 3);
            this.audio.thud(1);
          }
        }
      }
      // Barrels detonate on hard impact.
      for (const p of this.world.particles) {
        if (p.dead || p.kind !== 'barrel') continue;
        const impact = Math.abs(p.y - p.py) + Math.abs(p.x - p.px);
        if ((p.onGround && impact > 9) || this.world.events.some((e) => e.type === 'impact' && Math.hypot(e.x - p.x, e.y - p.y) < 60)) {
          this.world.explode(p.x, p.y, 170, 9);
          this.audio.boom();
          p.dead = true;
        }
      }
      // Rockets puff smoke while thrusting.
      for (const p of this.world.particles) {
        if (!p.dead && p.kind === 'rocket' && this.time % 3 === 0) this.effects.smoke(p.x, p.y + 16, 1);
      }
      this.effects.consumeWorldEvents(this.world);
      this.checkWin();
    }
    this.effects.update();
    // Camera follows the furthest live part (rover runs, collapses).
    if (this.running) {
      let maxX = 0;
      for (const p of this.world.particles) if (!p.dead && p.x > maxX) maxX = p.x;
      const target = Math.max(0, Math.min(this.world.width - VIEW_W, maxX - VIEW_W * 0.6));
      this.camX += (target - this.camX) * 0.05;
    }
    // Sound for fresh breaks.
    if (this.world.brokenCount > this.stats.brokenCount) {
      this.audio.crack();
      this.stats.brokenCount = this.world.brokenCount;
    }
    this.stats.brokenCount = this.world.brokenCount;
  }

  checkWin() {
    const s = this.stats;
    s.partsUsed = this.builder.placedCount;
    // Rover distance: furthest wheel/rocket from the ramp start.
    let maxX = 0;
    for (const p of this.world.particles) {
      if (!p.dead && (p.kind === 'wheel' || p.kind === 'rocket') && p.x > maxX) maxX = p.x;
    }
    if (maxX > 300) s.roverDistance = Math.max(s.roverDistance, maxX - 300);
    // Bridge: weight held over the gap.
    if (this.challenge.id === 'bridge' && this.world.gap) {
      const held = this.world.particles.some((p) => !p.dead && p.kind === 'weight' && p.x > this.world.gap.x0 && p.x < this.world.gap.x1 && Math.abs(p.y - 660) < 90 && Math.abs(p.y - p.py) < 1.5);
      if (held) s.weightHeldSec += 1 / 60;
    }
    // Quake survival.
    if (this.world.quake > 0.05) s.quakeSurvivedSec += 1 / 60;
    const total = this.world.particles.length;
    const standing = this.world.particles.filter((p) => !p.dead && p.y < 640).length;
    s.standingRatio = total ? standing / total : 1;
    // Crate on platform.
    if (this.world.platform && this.world.crate) {
      const c = this.world.crate;
      s.crateOnPlatform = c.x > this.world.platform.x && c.x < this.world.platform.x + this.world.platform.w && Math.abs(c.y - this.world.platform.y) < 40;
    }
    if (!this.result && this.challenge.win(this.world, s)) {
      const stars = this.challenge.stars(this.world, s);
      this.result = {
        title: `${this.challenge.name} — COMPLETE!`,
        stars,
        line: scoreLine(s),
      };
      this.audio.win();
      this.effects.floatText(640, 300, '★'.repeat(stars), '#ffd166', 40);
    }
  }

  frame() {
    this.update();
    render(this.ctx, this, this.time);
    requestAnimationFrame(() => this.frame());
  }

  start() {
    this.setChallengeSilent('free');
    const params = new URLSearchParams(location.search);
    const shot = params.get('shot');
    const seed = Number(params.get('seed') || 1);
    if (shot && SHOTS[shot]) {
      this.rng = makeRng(seed * 101 + 7);
      SHOTS[shot](this);
      render(this.ctx, this, this.time);
      document.title = `RUNTUH — shot ${shot}`;
      return; // frozen frame for the screenshot
    }
    this.frame();
  }
}

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const game = new Game(canvas);
window.__runtuh = game;
game.start();
