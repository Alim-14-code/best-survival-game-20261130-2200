// render.js — draws the vale: grass, pines, boulders, bushes, structures,
// the forager, the wolves, floating particles — then the day/night light.
// Night is a darkness layer with warm holes cut out where firelight falls.

import { CFG } from './config.js';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const light = document.createElement('canvas');
  const lctx = light.getContext('2d');
  return { ctx, light, lctx };
}

export function drawWorld(r, state) {
  const { ctx, light, lctx } = r;
  const cam = state.camera;
  const W = state.view.w;
  const H = state.view.h;
  light.width = W;
  light.height = H;

  // --- sky-tinted ground -----------------------------------------------------
  const t = state.timeOfDay;
  const dayF = daylightFactor(t);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, shade('#7fae62', dayF));
  g.addColorStop(1, shade('#5d8f4a', dayF));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Ground patches, flowers and pebbles (world space, culled to the camera).
  const world = state.world;
  const vis = (x, y, m) => x > cam.x - m && x < cam.x + W + m && y > cam.y - m && y < cam.y + H + m;
  for (const p of world.pebbles) {
    if (!vis(p.x, p.y, 10)) continue;
    ctx.fillStyle = shade('#8b8f7a', dayF);
    ctx.beginPath();
    ctx.arc(p.x - cam.x, p.y - cam.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const f of world.flowers) {
    if (!vis(f.x, f.y, 10)) continue;
    ctx.fillStyle = shade(f.hue, dayF);
    ctx.beginPath();
    ctx.arc(f.x - cam.x, f.y - cam.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Structures first (they sit on the ground), then gatherables sorted by y.
  for (const s of world.structures) drawStructure(ctx, s, cam, state);
  const drawables = [];
  for (const tr of world.trees) drawables.push({ y: tr.y, fn: () => drawTree(ctx, tr, cam, state) });
  for (const s of world.stones) drawables.push({ y: s.y, fn: () => drawStone(ctx, s, cam, state) });
  for (const b of world.bushes) drawables.push({ y: b.y, fn: () => drawBush(ctx, b, cam, state) });
  for (const m of world.mushrooms) if (!m.taken) drawables.push({ y: m.y, fn: () => drawMushroom(ctx, m, cam, state) });
  for (const gr of world.grass) if (!gr.taken) drawables.push({ y: gr.y, fn: () => drawGrass(ctx, gr, cam, state) });
  for (const w of state.wolves) drawables.push({ y: w.y, fn: () => drawWolf(ctx, w, cam, state) });
  drawables.push({ y: state.player.y, fn: () => drawPlayer(ctx, state, cam) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.fn();

  // Particles float above everything.
  for (const pt of state.particles) {
    ctx.globalAlpha = Math.max(0, pt.ttl / pt.max);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x - cam.x, pt.y - cam.y, pt.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // --- night light ------------------------------------------------------------
  const night = 1 - dayF;
  if (night > 0.02) {
    lctx.clearRect(0, 0, W, H);
    lctx.fillStyle = `rgba(8, 12, 34, ${0.82 * night})`;
    lctx.fillRect(0, 0, W, H);
    lctx.globalCompositeOperation = 'destination-out';
    const holes = [];
    const p = state.player;
    holes.push({ x: p.x - cam.x, y: p.y - cam.y, r: 130 + (state.inv.torch > 0 ? 70 : 0) });
    for (const s of world.structures) {
      if (s.kind === 'campfire' || s.kind === 'signal') {
        const flick = 8 * Math.sin(state.time * 9 + s.x) + 6 * Math.sin(state.time * 13);
        holes.push({ x: s.x - cam.x, y: s.y - cam.y, r: (s.kind === 'signal' ? 300 : 185) + flick });
      }
    }
    for (const h of holes) {
      const grad = lctx.createRadialGradient(h.x, h.y, 10, h.x, h.y, h.r);
      grad.addColorStop(0, 'rgba(0,0,0,1)');
      grad.addColorStop(0.7, 'rgba(0,0,0,0.75)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = grad;
      lctx.beginPath();
      lctx.arc(h.x, h.y, h.r, 0, Math.PI * 2);
      lctx.fill();
    }
    lctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(light, 0, 0);

    // Warm tint inside the firelight so the night feels lit, not just cut.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const s of world.structures) {
      if (s.kind !== 'campfire' && s.kind !== 'signal') continue;
      const flick = 6 * Math.sin(state.time * 11 + s.y);
      const grad = ctx.createRadialGradient(s.x - cam.x, s.y - cam.y, 4, s.x - cam.x, s.y - cam.y, 120 + flick);
      grad.addColorStop(0, 'rgba(255,150,50,0.20)');
      grad.addColorStop(1, 'rgba(255,150,50,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(s.x - cam.x, s.y - cam.y, 120 + flick, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Moon / sun disc in the sky corner, so the time of day reads at a glance.
  drawSkyBody(ctx, state);
}

function drawSkyBody(ctx, state) {
  const W = state.view.w;
  const t = state.timeOfDay;
  const isDay = daylightFactor(t) > 0.5;
  const x = 90 + t * (W - 180);
  const y = 120 - Math.sin(t * Math.PI) * 55;
  ctx.save();
  if (isDay) {
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.arc(x, y, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,217,77,0.5)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(x, y, 34, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#e8ecf5';
    ctx.beginPath();
    ctx.arc(x, y, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c3cad9';
    ctx.beginPath();
    ctx.arc(x - 7, y - 4, 5, 0, Math.PI * 2);
    ctx.arc(x + 8, y + 7, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// 1 at noon, 0 in deep night: a cosine daylight curve peaking at t=0.25.
export function daylightFactor(t) {
  const c = Math.cos((t - 0.25) * Math.PI * 2);
  return Math.max(0, Math.min(1, 0.5 + 0.5 * c));
}

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * (0.25 + 0.75 * f));
  const gg = Math.round(((n >> 8) & 255) * (0.25 + 0.75 * f));
  const b = Math.round((n & 255) * (0.3 + 0.7 * f));
  return `rgb(${r},${gg},${b})`;
}

function drawTree(ctx, tr, cam, state) {
  const x = tr.x - cam.x + (tr.shake > 0 ? Math.sin(state.time * 40) * 3 : 0);
  const y = tr.y - cam.y;
  const s = tr.size;
  const sway = Math.sin(state.time * 0.8 + tr.sway) * 2;
  const f = daylightFactor(state.timeOfDay);
  ctx.fillStyle = shade('#5a3a22', f);
  ctx.fillRect(x - 4 * s, y - 6 * s, 8 * s, 22 * s);
  const tiers = [
    { w: 46, y0: -58, h: 34 },
    { w: 36, y0: -82, h: 30 },
    { w: 24, y0: -102, h: 26 },
  ];
  for (const tier of tiers) {
    ctx.fillStyle = shade('#2e6b34', f);
    ctx.beginPath();
    ctx.moveTo(x + sway, y + tier.y0 * s);
    ctx.lineTo(x - (tier.w / 2) * s, y + (tier.y0 + tier.h) * s);
    ctx.lineTo(x + (tier.w / 2) * s, y + (tier.y0 + tier.h) * s);
    ctx.closePath();
    ctx.fill();
  }
  if (tr.hp < tr.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(x - 16, y - 122 * s, 32, 5);
    ctx.fillStyle = '#8fd07a';
    ctx.fillRect(x - 16, y - 122 * s, 32 * (tr.hp / tr.maxHp), 5);
  }
}

function drawStone(ctx, s, cam, state) {
  const x = s.x - cam.x + (s.shake > 0 ? Math.sin(state.time * 40) * 2 : 0);
  const y = s.y - cam.y;
  const f = daylightFactor(state.timeOfDay);
  ctx.fillStyle = shade('#8d939c', f);
  ctx.beginPath();
  ctx.moveTo(x - 20 * s.size, y + 8);
  ctx.lineTo(x - 12 * s.size, y - 14 * s.size);
  ctx.lineTo(x + 8 * s.size, y - 18 * s.size);
  ctx.lineTo(x + 20 * s.size, y + 4);
  ctx.lineTo(x + 10 * s.size, y + 12);
  ctx.lineTo(x - 12 * s.size, y + 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = shade('#b9bec6', f);
  ctx.beginPath();
  ctx.moveTo(x - 12 * s.size, y - 14 * s.size);
  ctx.lineTo(x + 8 * s.size, y - 18 * s.size);
  ctx.lineTo(x + 2 * s.size, y - 4);
  ctx.closePath();
  ctx.fill();
  if (s.hp < s.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(x - 16, y - 30 * s.size, 32, 5);
    ctx.fillStyle = '#d8dde3';
    ctx.fillRect(x - 16, y - 30 * s.size, 32 * (s.hp / s.maxHp), 5);
  }
}

function drawBush(ctx, b, cam, state) {
  const x = b.x - cam.x + (b.shake > 0 ? Math.sin(state.time * 40) * 2 : 0);
  const y = b.y - cam.y;
  const f = daylightFactor(state.timeOfDay);
  ctx.fillStyle = shade('#3c7a3a', f);
  for (const [ox, oy, r] of [[-12, 0, 13], [0, -8, 15], [12, 0, 13], [0, 4, 14]]) {
    ctx.beginPath();
    ctx.arc(x + ox * b.size, y + oy * b.size, r * b.size, 0, Math.PI * 2);
    ctx.fill();
  }
  if (b.berries > 0) {
    ctx.fillStyle = shade('#d64570', f);
    for (let i = 0; i < b.berries; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.6;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * 11 * b.size, y - 6 + Math.sin(a) * 8 * b.size, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawMushroom(ctx, m, cam, state) {
  const x = m.x - cam.x;
  const y = m.y - cam.y;
  const f = daylightFactor(state.timeOfDay);
  ctx.fillStyle = shade('#e8e0c8', f);
  ctx.fillRect(x - 2.5 * m.size, y - 8 * m.size, 5 * m.size, 9 * m.size);
  ctx.fillStyle = shade('#c96a3b', f);
  ctx.beginPath();
  ctx.arc(x, y - 8 * m.size, 9 * m.size, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = shade('#f6ead2', f);
  ctx.beginPath();
  ctx.arc(x - 3 * m.size, y - 12 * m.size, 1.8, 0, Math.PI * 2);
  ctx.arc(x + 4 * m.size, y - 10 * m.size, 1.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawGrass(ctx, gr, cam, state) {
  const x = gr.x - cam.x;
  const y = gr.y - cam.y;
  const f = daylightFactor(state.timeOfDay);
  const sway = Math.sin(state.time * 1.4 + gr.sway) * 3;
  ctx.strokeStyle = shade('#c9b458', f);
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (const ox of [-6, 0, 6]) {
    ctx.moveTo(x + ox, y);
    ctx.quadraticCurveTo(x + ox + sway, y - 10, x + ox + sway * 1.6, y - 16);
  }
  ctx.stroke();
}

function drawStructure(ctx, s, cam, state) {
  const x = s.x - cam.x;
  const y = s.y - cam.y;
  const f = daylightFactor(state.timeOfDay);
  if (s.kind === 'campfire' || s.kind === 'signal') {
    const big = s.kind === 'signal';
    ctx.fillStyle = shade('#7d7f85', f);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * (big ? 30 : 20), y + Math.sin(a) * (big ? 30 : 20) * 0.6, big ? 8 : 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = shade('#5a3a22', f);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(0.6);
    ctx.fillRect(-16, -3, 32, 6);
    ctx.rotate(-1.2);
    ctx.fillRect(-16, -3, 32, 6);
    ctx.restore();
    // Flames, flickering with time.
    const fl = 1 + 0.18 * Math.sin(state.time * 11 + s.x) + 0.12 * Math.sin(state.time * 17);
    const fh = (big ? 46 : 26) * fl;
    ctx.fillStyle = '#ff7a1a';
    ctx.beginPath();
    ctx.moveTo(x - 12, y);
    ctx.quadraticCurveTo(x - 10, y - fh, x, y - fh - 8);
    ctx.quadraticCurveTo(x + 10, y - fh, x + 12, y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.moveTo(x - 6, y);
    ctx.quadraticCurveTo(x - 5, y - fh * 0.55, x, y - fh * 0.7);
    ctx.quadraticCurveTo(x + 5, y - fh * 0.55, x + 6, y);
    ctx.closePath();
    ctx.fill();
    if (big) {
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('SIGNAL FIRE — rescue is coming', x, y - 62);
    }
  } else if (s.kind === 'shelter') {
    ctx.fillStyle = shade('#6b4a2a', f);
    ctx.beginPath();
    ctx.moveTo(x - 46, y + 14);
    ctx.lineTo(x - 46, y - 26);
    ctx.lineTo(x + 46, y - 26);
    ctx.lineTo(x + 46, y + 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = shade('#4a6b34', f);
    ctx.beginPath();
    ctx.moveTo(x - 52, y - 24);
    ctx.lineTo(x, y - 58);
    ctx.lineTo(x + 52, y - 24);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#1c2418';
    ctx.fillRect(x - 14, y - 8, 28, 22);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SHELTER — press F at night to sleep', x, y - 66);
  }
}

function drawPlayer(ctx, state, cam) {
  const p = state.player;
  const x = p.x - cam.x;
  const y = p.y - cam.y;
  const bob = p.moving ? Math.sin(p.steps) * 2 : 0;
  const f = daylightFactor(state.timeOfDay);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(x, y + 13, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body: hooded forager cloak.
  ctx.fillStyle = p.hurtFlash > 0 ? '#e74c3c' : shade('#7a5c3e', f);
  ctx.beginPath();
  ctx.arc(x, y + bob * 0.4, 15, 0, Math.PI * 2);
  ctx.fill();
  // Hood + face.
  ctx.fillStyle = shade('#5d4630', f);
  ctx.beginPath();
  ctx.arc(x, y - 4 + bob * 0.4, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = shade('#e8c39a', f);
  ctx.beginPath();
  ctx.arc(x + Math.cos(p.facing) * 4, y - 4 + Math.sin(p.facing) * 4 + bob * 0.4, 6, 0, Math.PI * 2);
  ctx.fill();
  // Spear in hand when owned; swing arc while attacking.
  const hasSpear = (state.inv.spear || 0) > 0;
  if (hasSpear || p.swing > 0) {
    const swingA = p.swing > 0 ? Math.sin((0.28 - p.swing) / 0.28 * Math.PI) * 1.2 : 0;
    const a = p.facing - 0.5 + swingA;
    ctx.strokeStyle = '#c8b18a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * 8, y + Math.sin(a) * 8);
    ctx.lineTo(x + Math.cos(a) * 34, y + Math.sin(a) * 34);
    ctx.stroke();
    ctx.fillStyle = '#dfe6ea';
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * 34, y + Math.sin(a) * 34);
    ctx.lineTo(x + Math.cos(a + 0.25) * 26, y + Math.sin(a + 0.25) * 26);
    ctx.lineTo(x + Math.cos(a - 0.25) * 26, y + Math.sin(a - 0.25) * 26);
    ctx.closePath();
    ctx.fill();
  }
  if (p.swing > 0) {
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, 44, p.facing - 0.9, p.facing + 0.9);
    ctx.stroke();
  }
  // Torch glow marker when carrying one.
  if ((state.inv.torch || 0) > 0) {
    ctx.fillStyle = '#ff9a2a';
    ctx.beginPath();
    ctx.arc(x - 12, y - 10, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWolf(ctx, w, cam, state) {
  const x = w.x - cam.x;
  const y = w.y - cam.y;
  const f = daylightFactor(state.timeOfDay);
  const run = w.state === 'chase' ? Math.sin(state.time * 14 + w.phase) * 3 : 0;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(x, y + 10, 16, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = w.flash > 0 ? '#e74c3c' : shade('#5b5f6b', f);
  ctx.beginPath();
  ctx.ellipse(x, y + run * 0.3, 20, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  // Head toward the player (wolves always face their prey).
  const ang = Math.atan2(state.player.y - w.y, state.player.x - w.x);
  const hx = x + Math.cos(ang) * 20;
  const hy = y + Math.sin(ang) * 10;
  ctx.beginPath();
  ctx.arc(hx, hy - 2, 9, 0, Math.PI * 2);
  ctx.fill();
  // Ears.
  ctx.beginPath();
  ctx.moveTo(hx - 5, hy - 8);
  ctx.lineTo(hx - 8, hy - 16);
  ctx.lineTo(hx - 1, hy - 10);
  ctx.moveTo(hx + 5, hy - 8);
  ctx.lineTo(hx + 8, hy - 16);
  ctx.lineTo(hx + 1, hy - 10);
  ctx.fill();
  // Glowing eyes — the thing you see first at night.
  ctx.fillStyle = '#ffcf3d';
  ctx.beginPath();
  ctx.arc(hx + Math.cos(ang) * 4 - 3, hy - 4, 2.2, 0, Math.PI * 2);
  ctx.arc(hx + Math.cos(ang) * 4 + 3, hy - 4, 2.2, 0, Math.PI * 2);
  ctx.fill();
  // Tail.
  ctx.strokeStyle = shade('#4a4e59', f);
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x - 18, y);
  ctx.quadraticCurveTo(x - 30, y - 6 + run, x - 32, y - 12);
  ctx.stroke();
  // HP bar when hurt.
  if (w.hp < w.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x - 18, y - 26, 36, 5);
    ctx.fillStyle = '#e74c3c';
    ctx.fillRect(x - 18, y - 26, 36 * (w.hp / w.maxHp), 5);
  }
}
