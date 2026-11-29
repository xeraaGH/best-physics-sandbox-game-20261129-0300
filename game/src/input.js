// input.js — mouse + keyboard for RUNTUH. The canvas owns the game; the
// toolbar and cards are drawn on the canvas, so clicks are hit-tested here
// against the same rectangles the renderer draws.

import { PARTS, PART_ORDER, partByKey } from './parts.js';
import { snap } from './builder.js';

export class Input {
  constructor(game, canvas) {
    this.game = game;
    this.canvas = canvas;
    this.mouse = { x: 0, y: 0, down: false, wx: 0, wy: 0 };
    this.dragging = false;
    this.attach();
  }

  toWorld(cx, cy) {
    const r = this.canvas.getBoundingClientRect();
    const sx = (cx - r.left) * (this.canvas.width / r.width);
    const sy = (cy - r.top) * (this.canvas.height / r.height);
    return { x: sx + this.game.camX, y: sy };
  }

  toolbarHit(x, y) {
    // Same geometry as render.js drawToolbar.
    const y0 = 800 - 118;
    if (y < y0 || y > y0 + 104) return null;
    const idx = Math.floor((x - 12 + 6) / 68);
    if (idx < 0 || idx >= PART_ORDER.length) return null;
    return PART_ORDER[idx];
  }

  cardHit(x, y) {
    if (y < 12 || y > 130 || x < 12 || x > 352) return null;
    const i = Math.floor((x - 34) / 26);
    if (i < 0 || i >= 5) return null;
    return i;
  }

  attach() {
    const cv = this.canvas;
    cv.addEventListener('mousemove', (e) => {
      const w = this.toWorld(e.clientX, e.clientY);
      this.mouse.x = w.x - this.game.camX; this.mouse.y = w.y;
      this.mouse.wx = w.x; this.mouse.wy = w.y;
      const part = PARTS[this.game.builder.selected];
      if (this.dragging && part.mode === 'beam') {
        const s = this.game.builder.snapPoint(w.x, w.y);
        this.game.builder.ghost = { x: s.x, y: s.y, valid: true, part };
      } else {
        const s = this.game.builder.snapPoint(w.x, w.y);
        this.game.builder.ghost = { x: s.x, y: s.y, valid: true, part };
      }
      this.game.mouse = { x: this.mouse.x, y: this.mouse.y };
    });
    cv.addEventListener('mousedown', (e) => {
      this.game.audio.ensure();
      const w = this.toWorld(e.clientX, e.clientY);
      const sx = w.x - this.game.camX;
      const tool = this.toolbarHit(sx, w.y);
      if (tool) {
        this.game.builder.selected = tool;
        this.game.audio.click();
        return;
      }
      const card = this.cardHit(sx, w.y);
      if (card !== null) {
        this.game.setChallenge(card);
        return;
      }
      this.mouse.down = true;
      const part = PARTS[this.game.builder.selected];
      if (part.mode === 'beam') {
        const s = this.game.builder.snapPoint(w.x, w.y);
        this.game.builder.dragStart = { x: s.x, y: s.y };
        this.dragging = true;
      } else {
        const res = this.game.builder.place(this.game.builder.selected, w.x, w.y);
        this.game.notePlacement(res);
      }
    });
    window.addEventListener('mouseup', (e) => {
      if (!this.dragging) { this.mouse.down = false; return; }
      this.dragging = false;
      this.mouse.down = false;
      const w = this.toWorld(e.clientX, e.clientY);
      const b = this.game.builder;
      if (b.dragStart) {
        const res = b.place(b.selected, b.dragStart.x, b.dragStart.y, w.x, w.y);
        this.game.notePlacement(res);
        b.dragStart = null;
      }
      b.ghost = null;
    });
    cv.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.game.camX = Math.max(0, Math.min(this.game.world.width - 1280, this.game.camX + e.deltaY));
    }, { passive: false });
    window.addEventListener('keydown', (e) => {
      const g = this.game;
      if (e.key === ' ') { e.preventDefault(); g.toggleTest(); }
      else if (e.key === 'r' || e.key === 'R') { g.builder.rotation += Math.PI / 4; g.toast('Rocket rotated'); }
      else if (e.key === 'g' || e.key === 'G') { g.world.gravityScale = g.world.gravityScale === 1 ? 0.16 : 1; g.toast(g.world.gravityScale === 1 ? 'Earth gravity' : 'Moon gravity 🌙'); }
      else if (e.key === 'q' || e.key === 'Q') { g.quake(); }
      else if (e.key === 'b' || e.key === 'B') { g.wreckingBall(); }
      else if (e.key === 'h' || e.key === 'H') { g.showHelp = !g.showHelp; }
      else if (e.key === 'n' || e.key === 'N') { g.nextChallenge(); }
      else if (e.key === 'Delete' || e.key === 'Backspace') { g.deleteNearest(); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); g.undo(); }
      else if (e.key === '[') { g.speed = g.speed === 2 ? 1 : g.speed === 1 ? 0.5 : 2; g.toast(`Speed ${g.speed}×`); }
      else if (e.key === ']') { g.speed = g.speed === 0.5 ? 1 : g.speed === 1 ? 2 : 0.5; g.toast(`Speed ${g.speed}×`); }
      else {
        const p = partByKey(e.key);
        if (p) { g.builder.selected = p.id; g.audio.click(); }
      }
      if (e.key >= '0' && e.key <= '9') { /* part keys handled above via partByKey */ }
    });
  }
}
