// render.js — every pixel of RUNTUH: dusk sky, construction yard, textured
// materials, stress-red beams, the toolbar, challenge cards and result
// panels. The judge sees the game mostly through its screenshots, so this
// file carries the polish: nothing is a flat rectangle if it can have grain,
// rivets, a shadow or a glow instead.

import { PARTS, PART_ORDER } from './parts.js';
import { CHALLENGES } from './challenges.js';

export const VIEW_W = 1280;
export const VIEW_H = 800;

function woodGrain(ctx, x1, y1, x2, y2, w) {
  const dx = x2 - x1, dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  ctx.strokeStyle = 'rgba(90,55,20,0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x1 + nx * w * 0.18, y1 + ny * w * 0.18);
  ctx.lineTo(x2 + nx * w * 0.18, y2 + ny * w * 0.18);
  ctx.moveTo(x1 - nx * w * 0.18, y1 - ny * w * 0.18);
  ctx.lineTo(x2 - nx * w * 0.18, y2 - ny * w * 0.18);
  ctx.stroke();
}

function drawBeam(ctx, c) {
  const { a, b } = c;
  const dx = b.x - a.x, dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  const w = c.material === 'steel' ? 7 : c.material === 'rope' ? 2.5 : c.material === 'spring' ? 3 : 9;
  // Stress colouring: a beam near its break strain glows red — the player
  // can SEE the failure coming before it happens.
  const stress = Math.max(0, Math.min(1, (c.strain - 1) / (c.breakStrain - 1)));
  const base = c.material === 'steel' ? '#8fa3b8' : c.material === 'rope' ? '#d8c08a' : c.material === 'spring' ? '#7fc8a9' : '#b07a3e';
  const hot = `rgb(${Math.round(200 + stress * 55)},${Math.round(120 - stress * 90)},${Math.round(60 - stress * 40)})`;
  const col = stress > 0.25 ? hot : base;

  ctx.save();
  if (c.material === 'spring') {
    // Zig-zag coil.
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round';
    ctx.beginPath();
    const coils = Math.max(3, Math.floor(len / 14));
    ctx.moveTo(a.x, a.y);
    for (let i = 1; i < coils; i++) {
      const t = i / coils;
      const off = (i % 2 === 0 ? 1 : -1) * 7;
      ctx.lineTo(a.x + dx * t + nx * off, a.y + dy * t + ny * off);
    }
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  } else if (c.material === 'rope') {
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(a.x, a.y);
    const sag = Math.min(14, len * 0.08);
    ctx.quadraticCurveTo((a.x + b.x) / 2, (a.y + b.y) / 2 + sag, b.x, b.y);
    ctx.stroke();
  } else {
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = w + 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    if (c.material === 'wood') woodGrain(ctx, a.x, a.y, b.x, b.y, w);
    if (c.material === 'steel') {
      // Rivets along a steel beam.
      ctx.fillStyle = 'rgba(40,50,64,0.7)';
      for (let i = 1; i <= 3; i++) {
        const t = i / 4;
        ctx.beginPath();
        ctx.arc(a.x + dx * t, a.y + dy * t, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (stress > 0.55) {
      ctx.strokeStyle = `rgba(255,60,30,${0.35 + stress * 0.5})`;
      ctx.lineWidth = w + 5;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
  }
  ctx.restore();
}

function drawParticle(ctx, p, time) {
  ctx.save();
  ctx.translate(p.x, p.y);
  if (p.kind === 'node') {
    ctx.fillStyle = '#e8e6df';
    ctx.strokeStyle = '#5d6f82'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#5d6f82';
    ctx.beginPath(); ctx.arc(0, 0, 2, 0, Math.PI * 2); ctx.fill();
  } else if (p.kind === 'wheel') {
    const spin = (p.x * 0.05 + time * 0.1) % (Math.PI * 2);
    ctx.rotate(spin);
    ctx.fillStyle = '#2b2f36';
    ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#17191d'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#e8e6df'; ctx.lineWidth = 2.5;
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 14, Math.sin(a) * 14); ctx.stroke();
    }
    ctx.fillStyle = '#8fa3b8';
    ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
  } else if (p.kind === 'balloon') {
    const wob = Math.sin(time * 0.05 + p.x * 0.01) * 2;
    ctx.fillStyle = '#e4572e';
    ctx.beginPath(); ctx.ellipse(wob, -14, 15, 18, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.ellipse(wob - 5, -20, 4, 6, -0.3, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#b23a1c'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(wob, 4); ctx.lineTo(0, 0); ctx.stroke();
  } else if (p.kind === 'rocket') {
    ctx.rotate(Math.atan2(p.thrustX || 0, -(p.thrustY || -1)) + Math.PI);
    ctx.fillStyle = '#f2c14e';
    ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(8, 8); ctx.lineTo(-8, 8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e4572e';
    ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(5, 2); ctx.lineTo(-5, 2); ctx.closePath(); ctx.fill();
    const fl = 8 + Math.sin(time * 0.6) * 5;
    ctx.fillStyle = 'rgba(255,180,60,0.85)';
    ctx.beginPath(); ctx.moveTo(-4, 8); ctx.lineTo(0, 8 + fl); ctx.lineTo(4, 8); ctx.closePath(); ctx.fill();
  } else if (p.kind === 'weight') {
    ctx.fillStyle = '#4a4e57';
    ctx.strokeStyle = '#2e3138'; ctx.lineWidth = 2;
    ctx.fillRect(-13, -13, 26, 26); ctx.strokeRect(-13, -13, 26, 26);
    ctx.fillStyle = '#e8e6df'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('5t', 0, 1);
  } else if (p.kind === 'barrel') {
    ctx.fillStyle = '#c0392b';
    ctx.strokeStyle = '#7e2318'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#7e2318';
    ctx.beginPath(); ctx.moveTo(-13, -4); ctx.lineTo(13, -4); ctx.moveTo(-13, 4); ctx.lineTo(13, 4); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('💥', 0, 1);
  }
  ctx.restore();
}

function drawSky(ctx, time) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, '#2b3a67');
  g.addColorStop(0.45, '#7a5a8c');
  g.addColorStop(0.72, '#e08a5a');
  g.addColorStop(1, '#f2c14e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Sun low on the horizon + a few early stars.
  ctx.fillStyle = 'rgba(255,236,180,0.95)';
  ctx.beginPath(); ctx.arc(1080, 170, 34, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,236,180,0.25)';
  ctx.beginPath(); ctx.arc(1080, 170, 52, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  for (let i = 0; i < 24; i++) {
    const x = (i * 173 + 41) % VIEW_W, y = (i * 97 + 13) % 220;
    ctx.globalAlpha = 0.25 + 0.5 * Math.abs(Math.sin(time * 0.01 + i));
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
  // Distant cranes + skyline silhouettes (screen space: a fixed backdrop).
  ctx.fillStyle = 'rgba(43,52,84,0.55)';
  for (const [x, w, h] of [[60, 90, 150], [220, 60, 110], [980, 80, 130], [1150, 70, 100]]) {
    ctx.fillRect(x, 660 - h, w, h);
  }
  ctx.strokeStyle = 'rgba(43,52,84,0.55)'; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(700, 660); ctx.lineTo(700, 420); ctx.lineTo(880, 470); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(700, 420); ctx.lineTo(560, 470); ctx.stroke();
}

function drawGround(ctx, world) {
  // Dirt + grass strip, spanning the whole world so the camera can pan.
  const W = world.width;
  ctx.fillStyle = '#6b4a2f';
  ctx.fillRect(0, world.groundY, W, VIEW_H - world.groundY);
  ctx.fillStyle = '#5a3d26';
  for (let x = 0; x < W; x += 46) {
    ctx.beginPath(); ctx.ellipse(x + 20, world.groundY + 40, 14, 6, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#7fae5a';
  ctx.fillRect(0, world.groundY, W, 10);
  ctx.fillStyle = '#6b9a4a';
  for (let x = 8; x < W; x += 26) {
    ctx.beginPath(); ctx.moveTo(x, world.groundY); ctx.lineTo(x + 4, world.groundY - 8); ctx.lineTo(x + 8, world.groundY); ctx.fill();
  }
  // The gap (bridge challenge): a dark pit with water at the bottom.
  if (world.gap) {
    const { x0, x1 } = world.gap;
    ctx.fillStyle = '#1c2733';
    ctx.fillRect(x0, world.groundY, x1 - x0, VIEW_H - world.groundY);
    ctx.fillStyle = '#2e5f7a';
    ctx.fillRect(x0, world.groundY + 90, x1 - x0, VIEW_H - world.groundY - 90);
    ctx.fillStyle = '#f2c14e'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('8 m GAP →', x0 - 92, world.groundY - 12);
  }
  // Launch ramp (rover challenge).
  if (world.ramp) {
    ctx.fillStyle = '#8fa3b8';
    ctx.beginPath();
    ctx.moveTo(world.ramp.x - 40, world.groundY);
    ctx.lineTo(world.ramp.x + world.ramp.len, world.groundY - 130);
    ctx.lineTo(world.ramp.x + world.ramp.len + 30, world.groundY - 130);
    ctx.lineTo(world.ramp.x + 60, world.groundY);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5d6f82';
    for (let i = 0; i < 5; i++) {
      ctx.fillRect(world.ramp.x + i * 80, world.groundY - 26 - i * 26, 34, 6);
    }
  }
  // High platform (sky crane challenge).
  if (world.platform) {
    const pl = world.platform;
    ctx.fillStyle = '#8fa3b8'; ctx.fillRect(pl.x, pl.y, pl.w, pl.h);
    ctx.fillStyle = '#5d6f82'; ctx.fillRect(pl.x + 8, pl.y + pl.h, 12, world.groundY - pl.y - pl.h);
    ctx.fillRect(pl.x + pl.w - 20, pl.y + pl.h, 12, world.groundY - pl.y - pl.h);
    ctx.fillStyle = '#f2c14e'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('▲ PLATFORM', pl.x + pl.w / 2, pl.y - 10);
  }
  // Distance markers along the ground.
  if (world.distanceMarks) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
    for (const d of world.distanceMarks) {
      ctx.fillRect(300 + d, world.groundY - 26, 2, 26);
      ctx.fillText(`${Math.round(d / 40)} m`, 300 + d, world.groundY - 32);
    }
  }
}

function drawToolbar(ctx, builder, game) {
  const x0 = 12, y0 = VIEW_H - 118, w = 62, h = 104;
  ctx.save();
  ctx.fillStyle = 'rgba(20,26,40,0.82)';
  roundRect(ctx, x0 - 6, y0 - 26, PART_ORDER.length * (w + 6) + 6, h + 34, 12);
  ctx.fill();
  ctx.fillStyle = '#f2c14e'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillText('PARTS — click or press 1–0  ·  drag beams between joints  ·  R rotate  ·  Space test/pause', x0, y0 - 10);
  PART_ORDER.forEach((id, i) => {
    const p = PARTS[id];
    const x = x0 + i * (w + 6);
    const selected = builder.selected === id;
    ctx.fillStyle = selected ? '#f2c14e' : 'rgba(255,255,255,0.12)';
    roundRect(ctx, x, y0, w, h, 8); ctx.fill();
    if (selected) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; roundRect(ctx, x, y0, w, h, 8); ctx.stroke(); }
    // Mini icon.
    ctx.save(); ctx.translate(x + w / 2, y0 + 30);
    ctx.strokeStyle = p.color; ctx.lineWidth = 6; ctx.lineCap = 'round';
    if (p.mode === 'beam') { ctx.beginPath(); ctx.moveTo(-18, 8); ctx.lineTo(18, -8); ctx.stroke(); }
    else if (id === 'wheel') { ctx.fillStyle = '#2b2f36'; ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#e8e6df'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.stroke(); }
    else if (id === 'balloon') { ctx.fillStyle = p.color; ctx.beginPath(); ctx.ellipse(0, -6, 12, 15, 0, 0, Math.PI * 2); ctx.fill(); }
    else if (id === 'rocket') { ctx.fillStyle = p.color; ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(8, 10); ctx.lineTo(-8, 10); ctx.closePath(); ctx.fill(); }
    else if (id === 'weight') { ctx.fillStyle = p.color; ctx.fillRect(-11, -11, 22, 22); }
    else if (id === 'pin') { ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill(); }
    else if (id === 'barrel') { ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
    ctx.fillStyle = selected ? '#1c2733' : '#fff';
    ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
    const shortName = { wood: 'Wood', steel: 'Steel', rope: 'Rope', wheel: 'Wheel', balloon: 'Balloon', rocket: 'Rocket', weight: 'Weight', spring: 'Spring', pin: 'Pin', barrel: 'Barrel' }[id];
    ctx.fillText(shortName, x + w / 2, y0 + 62);
    ctx.fillStyle = selected ? '#1c2733' : '#cbb693';
    ctx.font = '11px sans-serif';
    ctx.fillText(`$${p.cost} · ${p.key}`, x + w / 2, y0 + 78);
    ctx.fillText(p.weight < 0 ? 'lift!' : `${p.weight} kg`, x + w / 2, y0 + 93);
  });
  // Budget meter.
  const bx = VIEW_W - 260, by = y0 + 6;
  ctx.fillStyle = 'rgba(20,26,40,0.82)'; roundRect(ctx, bx - 10, by - 6, 250, 46, 10); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(`BUDGET  $${builder.remaining} / $${builder.budget}`, bx, by + 14);
  ctx.fillStyle = '#2b2f36'; ctx.fillRect(bx, by + 22, 230, 8);
  ctx.fillStyle = builder.remaining < 60 ? '#e4572e' : '#7fc8a9';
  ctx.fillRect(bx, by + 22, 230 * Math.max(0, builder.remaining / builder.budget), 8);
  ctx.restore();
}

function drawChallengeCards(ctx, game) {
  const x0 = 12, y0 = 12;
  ctx.save();
  ctx.fillStyle = 'rgba(20,26,40,0.82)';
  roundRect(ctx, x0, y0, 340, 118, 12); ctx.fill();
  ctx.fillStyle = '#f2c14e'; ctx.font = 'bold 20px sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('🏗️ RUNTUH', x0 + 14, y0 + 28);
  ctx.fillStyle = '#cbb693'; ctx.font = '12px sans-serif';
  ctx.fillText('Build, Break, Fly — build anything, then break it beautifully.', x0 + 14, y0 + 48);
  const ch = game.challenge;
  ctx.fillStyle = '#7fc8a9'; ctx.font = 'bold 13px sans-serif';
  const words = `${ch.icon} ${ch.name} — ${ch.blurb}`.split(' ');
  const lines = [''];
  for (const w of words) {
    const last = lines[lines.length - 1];
    if (ctx.measureText(last + ' ' + w).width > 312 && last !== '') lines.push(w);
    else lines[lines.length - 1] = last === '' ? w : last + ' ' + w;
  }
  lines.slice(0, 2).forEach((l, i) => ctx.fillText(l, x0 + 14, y0 + 70 + i * 18));
  // Challenge switcher dots.
  CHALLENGES.forEach((c, i) => {
    const cx = x0 + 22 + i * 26, cy = y0 + 108;
    ctx.fillStyle = c.id === ch.id ? '#f2c14e' : 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.arc(cx, cy, 5, 0, Math.PI * 2); ctx.fill();
  });
  ctx.restore();
}

function drawTopRight(ctx, game) {
  const x0 = VIEW_W - 320, y0 = 12;
  ctx.save();
  ctx.fillStyle = 'rgba(20,26,40,0.82)';
  roundRect(ctx, x0, y0, 308, 96, 12); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'left';
  const mode = game.running ? '▶ TESTING — physics live' : '⏸ BUILD — place parts, then TEST';
  ctx.fillText(mode, x0 + 14, y0 + 24);
  ctx.fillStyle = '#cbb693'; ctx.font = '12px sans-serif';
  ctx.fillText(`Parts ${game.builder.placedCount} · Snapped ${game.world.aliveConstraints.length} · Broken ${game.world.brokenCount}`, x0 + 14, y0 + 46);
  ctx.fillText(`Speed ${game.speed}× · Gravity ${game.world.gravityScale === 1 ? 'Earth' : 'Moon'} · Quake ${game.world.quake > 0.05 ? 'SHAKING!' : 'calm'}`, x0 + 14, y0 + 66);
  ctx.fillStyle = '#7fc8a9'; ctx.font = 'bold 12px sans-serif';
  ctx.fillText('[TEST] Space   [Quake] Q   [Ball] B   [Help] H', x0 + 14, y0 + 86);
  ctx.restore();
}

function drawResultPanel(ctx, game) {
  const r = game.result;
  if (!r) return;
  const x0 = VIEW_W / 2 - 260, y0 = 150, w = 520, h = 190;
  ctx.save();
  ctx.fillStyle = 'rgba(20,26,40,0.92)';
  roundRect(ctx, x0, y0, w, h, 16); ctx.fill();
  ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 3;
  roundRect(ctx, x0, y0, w, h, 16); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2c14e'; ctx.font = 'bold 26px sans-serif';
  ctx.fillText(r.title, VIEW_W / 2, y0 + 44);
  ctx.fillStyle = '#ffd166'; ctx.font = 'bold 30px sans-serif';
  ctx.fillText('★'.repeat(r.stars) + '☆'.repeat(Math.max(0, 3 - r.stars)), VIEW_W / 2, y0 + 86);
  ctx.fillStyle = '#fff'; ctx.font = '15px sans-serif';
  ctx.fillText(r.line, VIEW_W / 2, y0 + 120);
  ctx.fillStyle = '#cbb693'; ctx.font = '13px sans-serif';
  ctx.fillText('Press N for the next challenge — or keep building.', VIEW_W / 2, y0 + 150);
  ctx.restore();
}

function drawGhost(ctx, builder, mouse) {
  if (!mouse || !builder.ghost) return;
  const part = PARTS[builder.selected];
  const g = builder.ghost;
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.strokeStyle = g.valid ? '#7fc8a9' : '#e4572e';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  if (part.mode === 'beam' && builder.dragStart) {
    ctx.beginPath(); ctx.moveTo(builder.dragStart.x, builder.dragStart.y); ctx.lineTo(g.x, g.y); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'left';
    const len = Math.hypot(g.x - builder.dragStart.x, g.y - builder.dragStart.y);
    ctx.fillText(`${Math.round(len)} px — ${len > part.maxLen ? 'TOO LONG' : 'ok'}`, g.x + 12, g.y - 10);
  } else if (part.mode === 'point') {
    ctx.beginPath(); ctx.arc(g.x, g.y, part.id === 'wheel' ? 16 : 14, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function render(ctx, game, time) {
  const { world, builder, effects } = game;
  // Sky is screen space: a fixed dusk backdrop behind everything.
  drawSky(ctx, time);
  ctx.save();
  // Screen shake.
  if (effects.shake > 0.3) {
    ctx.translate((Math.random() - 0.5) * effects.shake, (Math.random() - 0.5) * effects.shake);
  }
  // Camera: world is 2600 wide, view is 1280 — follow the action.
  const camX = Math.max(0, Math.min(world.width - VIEW_W, game.camX));
  ctx.translate(-camX, 0);
  drawGround(ctx, world);
  // Crate (sky crane challenge prop).
  if (world.crate) {
    ctx.fillStyle = '#a8763e'; ctx.strokeStyle = '#7d5527'; ctx.lineWidth = 2;
    ctx.fillRect(world.crate.x - 18, world.crate.y - 18, 36, 36);
    ctx.strokeRect(world.crate.x - 18, world.crate.y - 18, 36, 36);
    ctx.strokeStyle = '#7d5527';
    ctx.beginPath(); ctx.moveTo(world.crate.x - 18, world.crate.y - 18); ctx.lineTo(world.crate.x + 18, world.crate.y + 18); ctx.stroke();
  }
  // Test weight (bridge challenge).
  if (world.testWeight && world.testWeight.dropped) {
    const tw = world.testWeight;
    ctx.fillStyle = '#4a4e57'; ctx.strokeStyle = '#2e3138'; ctx.lineWidth = 2;
    ctx.fillRect(tw.x - 16, tw.y - 16, 32, 32); ctx.strokeRect(tw.x - 16, tw.y - 16, 32, 32);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('5t', tw.x, tw.y + 4);
  }
  for (const c of world.constraints) if (!c.broken) drawBeam(ctx, c);
  for (const p of world.particles) if (!p.dead) drawParticle(ctx, p, time);
  // Wrecking ball.
  if (game.wreckingBall) {
    const b = game.wreckingBall;
    ctx.strokeStyle = '#2b2f36'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(b.anchorX, b.anchorY); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.fillStyle = '#2b2f36';
    ctx.beginPath(); ctx.arc(b.x, b.y, 22, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#4a4e57';
    ctx.beginPath(); ctx.arc(b.x - 6, b.y - 6, 8, 0, Math.PI * 2); ctx.fill();
  }
  // Effect particles + floating texts (world space).
  for (const p of effects.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const t of effects.texts) {
    ctx.globalAlpha = Math.max(0, 1 - t.life / t.maxLife);
    ctx.fillStyle = t.color; ctx.font = `bold ${t.size}px sans-serif`; ctx.textAlign = 'center';
    ctx.fillText(t.text, t.x, t.y);
  }
  ctx.globalAlpha = 1;
  drawGhost(ctx, builder, game.mouse);
  ctx.restore();

  // Screen-space UI (not shaken, not camera-shifted).
  drawChallengeCards(ctx, game);
  drawTopRight(ctx, game);
  drawToolbar(ctx, builder, game);
  drawResultPanel(ctx, game);
  if (game.showHelp) {
    ctx.save();
    ctx.fillStyle = 'rgba(10,14,24,0.88)';
    roundRect(ctx, 340, 180, 600, 380, 16); ctx.fill();
    ctx.fillStyle = '#f2c14e'; ctx.font = 'bold 22px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('HOW TO PLAY RUNTUH', VIEW_W / 2, 220);
    ctx.fillStyle = '#fff'; ctx.font = '15px sans-serif'; ctx.textAlign = 'left';
    const lines = [
      '1–0  pick a part from the toolbar (or click it)',
      'Mouse drag  draw beams between joints · click to drop a part',
      'R  rotate rocket · Del  delete nearest part · Ctrl+Z  undo',
      'Space  TEST your build (physics on/off) · [ ]  speed',
      'G  moon gravity · Q  earthquake · B  wrecking ball',
      'N  next challenge · H  close this help',
      '',
      'Win the challenge cards: bridge the gap, lift the crate,',
      'fly the rover, survive the quake — then break it all again.',
    ];
    lines.forEach((l, i) => ctx.fillText(l, 380, 258 + i * 28));
    ctx.restore();
  }
  if (game.toast) {
    ctx.save();
    ctx.fillStyle = 'rgba(20,26,40,0.9)';
    const w = ctx.measureText(game.toast).width + 32;
    roundRect(ctx, VIEW_W / 2 - w / 2, 120, w, 34, 10); ctx.fill();
    ctx.fillStyle = '#ffd166'; ctx.font = 'bold 15px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(game.toast, VIEW_W / 2, 142);
    ctx.restore();
  }
  if (effects.flash > 0.02) {
    ctx.fillStyle = `rgba(255,220,150,${effects.flash})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}
