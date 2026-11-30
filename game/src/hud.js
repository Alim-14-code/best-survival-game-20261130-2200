// hud.js — everything drawn on top of the world: health / hunger /
// stamina bars, day + clock, the inventory bar, toasts, the context prompt,
// and the crafting menu overlay.

import { CFG, SLOT_ORDER, ITEM_INFO } from './config.js';
import { RECIPES, canAfford } from './craft.js';
import { gatherLabel } from './gather.js';

function bar(ctx, x, y, w, h, frac, fill, label, text) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x - 2, y - 2, w + 4, h + 4, 6);
  ctx.fill();
  ctx.fillStyle = '#2a2f28';
  roundRect(ctx, x, y, w, h, 4);
  ctx.fill();
  ctx.fillStyle = fill;
  if (frac > 0) {
    roundRect(ctx, x, y, Math.max(6, w * Math.max(0, Math.min(1, frac))), h, 4);
    ctx.fill();
  }
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 6, y + h / 2 + 0.5);
  ctx.textAlign = 'right';
  ctx.fillText(text, x + w - 6, y + h / 2 + 0.5);
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawHud(ctx, state) {
  const p = state.player;
  const W = state.view.w;
  const H = state.view.h;

  // --- top-left vitals ------------------------------------------------------
  bar(ctx, 16, 14, 230, 18, p.hp / p.maxHp, p.hp < 30 ? '#e74c3c' : '#5ec96b', '♥ HEALTH', `${Math.ceil(p.hp)}`);
  const hungerColor = p.hunger < 25 ? '#e67e22' : '#f2c14e';
  bar(ctx, 16, 38, 230, 18, p.hunger / 100, hungerColor, '🍖 HUNGER', `${Math.ceil(p.hunger)}`);
  bar(ctx, 16, 62, 230, 14, p.stamina / 100, '#5aa9e6', '⚡ STAMINA', `${Math.ceil(p.stamina)}`);

  // --- top-right day / clock / objective ------------------------------------
  const clock = state.clockLabel();
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, W - 218, 12, 202, 84, 8);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText(`Day ${state.day}  •  ${clock}`, W - 28, 36);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = state.isNight() ? '#ffb347' : '#cfe8c0';
  ctx.fillText(state.isNight() ? '☾ Night — wolves hunt' : '☀ Day — gather & build', W - 28, 56);
  ctx.fillStyle = '#9fd0ff';
  ctx.fillText(`Nights survived ${state.nightsSurvived}/${CFG.WIN_NIGHTS}  •  Wolves down ${state.kills}`, W - 28, 72);
  // Signal-fire readiness: the other way to win, always visible.
  const signal = RECIPES.find((r) => r.id === 'signal');
  const ready = signal && canAfford(state, signal);
  ctx.fillStyle = ready ? '#7be495' : 'rgba(255,255,255,0.75)';
  ctx.fillText(ready ? '✓ Signal fire ready — press C to build it' : 'Signal fire: 20 wood + 10 stone + 1 torch', W - 28, 90);

  // --- toasts ----------------------------------------------------------------
  let ty = 96;
  ctx.textAlign = 'left';
  for (const m of state.messages) {
    ctx.globalAlpha = Math.min(1, m.ttl);
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    const w = ctx.measureText(m.text).width + 18;
    roundRect(ctx, 16, ty, w, 24, 6);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(m.text, 25, ty + 16);
    ty += 30;
  }
  ctx.globalAlpha = 1;

  // --- context prompt (gather progress / hint) ------------------------------
  if (state.mode === 'play' && !state.craftOpen) {
    const res = state.gatherTarget;
    const cx = W / 2;
    ctx.textAlign = 'center';
    if (res) {
      const label = `${gatherLabel(res)} — hold E or click`;
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      const w = ctx.measureText(label).width + 20;
      roundRect(ctx, cx - w / 2, H - 118, w, 26, 8);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.fillText(label, cx, H - 100);
      // progress ring under the prompt
      if (state.gather.progress > 0) {
        ctx.fillStyle = '#2a2f28';
        roundRect(ctx, cx - 60, H - 88, 120, 8, 4);
        ctx.fill();
        ctx.fillStyle = '#8fd07a';
        roundRect(ctx, cx - 60, H - 88, 120 * state.gather.progress, 8, 4);
        ctx.fill();
      }
    } else if (state.nearShelter) {
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      const label = 'Press F to sleep until dawn';
      const w = ctx.measureText(label).width + 20;
      roundRect(ctx, cx - w / 2, H - 118, w, 26, 8);
      ctx.fill();
      ctx.fillStyle = '#ffe9a8';
      ctx.fillText(label, cx, H - 100);
    }
  }

  drawInventory(ctx, state);

  if (state.craftOpen) drawCraftMenu(ctx, state);
  if (state.mode === 'title') drawTitle(ctx, state);
  if (state.mode === 'over') drawEnd(ctx, state, false);
  if (state.mode === 'win') drawEnd(ctx, state, true);
}

function drawInventory(ctx, state) {
  const W = state.view.w;
  const H = state.view.h;
  const slot = 62;
  const gap = 6;
  const total = SLOT_ORDER.length * slot + (SLOT_ORDER.length - 1) * gap;
  let x = (W - total) / 2;
  const y = H - slot - 12;
  ctx.textAlign = 'center';
  for (let i = 0; i < SLOT_ORDER.length; i++) {
    const key = SLOT_ORDER[i];
    const n = state.inv[key] || 0;
    const selected = state.selectedSlot === i;
    ctx.fillStyle = selected ? 'rgba(255,214,120,0.9)' : 'rgba(0,0,0,0.62)';
    roundRect(ctx, x, y, slot, slot, 8);
    ctx.fill();
    ctx.strokeStyle = selected ? '#ffd678' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = selected ? 2.5 : 1;
    roundRect(ctx, x, y, slot, slot, 8);
    ctx.stroke();
    ctx.font = '24px system-ui, sans-serif';
    ctx.fillText(ITEM_INFO[key].icon, x + slot / 2, y + 30);
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillStyle = n > 0 ? '#fff' : 'rgba(255,255,255,0.45)';
    ctx.fillText(`${ITEM_INFO[key].name} ×${n}`, x + slot / 2, y + 50);
    ctx.font = '10px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillText(`[${i + 1}]`, x + slot / 2, y + 12);
    x += slot + gap;
  }
  // Eating hint for the selected edible slot.
  const sel = SLOT_ORDER[state.selectedSlot];
  if (sel === 'berry' || sel === 'mushroom' || sel === 'meat') {
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.fillText('Press Q to eat the selected food', W / 2, y - 8);
  }
}

function drawCraftMenu(ctx, state) {
  const W = state.view.w;
  const H = state.view.h;
  const mw = 560;
  const mh = 66 + RECIPES.length * 62;
  const x = (W - mw) / 2;
  const y = (H - mh) / 2;
  ctx.fillStyle = 'rgba(8,12,10,0.82)';
  roundRect(ctx, x, y, mw, mh, 12);
  ctx.fill();
  ctx.strokeStyle = '#7fb069';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, mw, mh, 12);
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('🔨 Crafting  —  C / Esc to close', x + 22, y + 34);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#cfe8c0';
  ctx.fillText('Click a recipe or press its number key.', x + 22, y + 56);

  RECIPES.forEach((r, i) => {
    const ry = y + 66 + i * 62;
    const afford = canAfford(state, r);
    ctx.fillStyle = afford ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.03)';
    roundRect(ctx, x + 12, ry, mw - 24, 54, 8);
    ctx.fill();
    ctx.fillStyle = afford ? '#fff' : 'rgba(255,255,255,0.5)';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(`${i + 1}. ${r.name}`, x + 26, ry + 20);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = afford ? '#cfe8c0' : 'rgba(255,255,255,0.4)';
    ctx.fillText(r.desc, x + 26, ry + 40);
    const cost = Object.entries(r.cost).map(([k, n]) => `${n} ${k}`).join(' + ');
    ctx.textAlign = 'right';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillStyle = afford ? '#ffd678' : '#e74c3c';
    ctx.fillText(cost, x + mw - 26, ry + 20);
    ctx.textAlign = 'left';
  });
}

function drawTitle(ctx, state) {
  const W = state.view.w;
  const H = state.view.h;
  ctx.fillStyle = 'rgba(6,10,14,0.45)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('ASHENVALE', W / 2, H / 2 - 90);
  ctx.fillStyle = '#fff';
  ctx.font = 'italic 22px Georgia, serif';
  ctx.fillText('Survive the Long Night', W / 2, H / 2 - 52);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#d8ecd2';
  ctx.fillText('A stranded forager. Five nights. One signal fire.', W / 2, H / 2 - 16);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('Press ENTER to begin', W / 2, H / 2 + 34);
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText('WASD / arrows — move    •    E / click — gather & chop    •    C — craft    •    F — sleep in shelter', W / 2, H / 2 + 66);
  ctx.fillText('Space / click — attack    •    Q — eat    •    Shift — sprint    •    M — mute', W / 2, H / 2 + 88);
}

function drawEnd(ctx, state, won) {
  const W = state.view.w;
  const H = state.view.h;
  ctx.fillStyle = won ? 'rgba(10,26,14,0.72)' : 'rgba(20,6,6,0.72)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#ffe9a8' : '#ff9a8a';
  ctx.font = 'bold 52px Georgia, serif';
  ctx.fillText(won ? 'RESCUED' : 'YOU DID NOT SURVIVE', W / 2, H / 2 - 70);
  ctx.fillStyle = '#fff';
  ctx.font = '18px Georgia, serif';
  ctx.fillText(state.endReason || '', W / 2, H / 2 - 28);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#d8ecd2';
  ctx.fillText(
    `Days: ${state.day}   •   Nights survived: ${state.nightsSurvived}   •   Wolves defeated: ${state.kills}   •   Wood gathered: ${state.stats.wood}`,
    W / 2, H / 2 + 12,
  );
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('Press R to play again', W / 2, H / 2 + 56);
}
