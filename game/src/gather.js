// gather.js — gathering: chop pines, crack boulders, pick berries and
// mushrooms, cut fibre grass. Hold E (or click) near a resource; a short
// progress ring fills and the yield lands in the inventory.

import { CFG } from './config.js';
import { gatherables, removeExhausted } from './world.js';

const YIELDS = {
  tree: { item: 'wood', amount: 2, hits: 3, verb: 'Chopping', sound: 'chop', color: '#c98f4e' },
  stone: { item: 'stone', amount: 2, hits: 3, verb: 'Mining', sound: 'stone', color: '#b9bec6' },
  bush: { item: 'berry', amount: 2, hits: 1, verb: 'Picking berries', sound: 'pick', color: '#d64570' },
  mushroom: { item: 'mushroom', amount: 1, hits: 1, verb: 'Picking mushroom', sound: 'pick', color: '#e8e0c8' },
  grass: { item: 'fibre', amount: 2, hits: 1, verb: 'Cutting fibre', sound: 'cut', color: '#c9b458' },
};

const HIT_TIME = 0.55; // seconds per hit

export function nearestResource(state) {
  const p = state.player;
  let best = null;
  let bestD = CFG.INTERACT_RANGE;
  for (const res of gatherables(state.world)) {
    const d = Math.hypot(res.x - p.x, res.y - p.y);
    if (d < bestD) {
      bestD = d;
      best = res;
    }
  }
  return best;
}

// Called every frame while the gather key / mouse is held.
export function updateGather(state, holding, dt) {
  const g = state.gather;
  // Berry bushes regrow: a picked-clean bush fruits again after a while,
  // so the vale never runs dry of food.
  for (const b of state.world.bushes) {
    if (b.berries === 0) {
      b.regrow = (b.regrow ?? 45) - dt;
      if (b.regrow <= 0) {
        b.berries = 3;
        b.regrow = 45;
      }
    }
  }
  const target = nearestResource(state);
  if (!holding || !target || state.mode !== 'play' || state.craftOpen) {
    g.target = null;
    g.progress = 0;
    return;
  }
  if (g.target !== target) {
    g.target = target;
    g.progress = 0;
  }
  g.progress += dt / HIT_TIME;
  if (g.progress >= 1) {
    g.progress = 0;
    applyHit(state, target);
  }
}

function applyHit(state, res) {
  const spec = YIELDS[res.kind];
  res.shake = 0.25;
  state.audio.play(spec.sound);
  state.burst(res.x, res.y - 10, spec.color, 8);
  state.player.swing = 0.28;

  if (res.kind === 'tree' || res.kind === 'stone') {
    res.hp -= 1;
    if (res.hp <= 0) {
      state.addItem(spec.item, spec.amount);
      state.addMessage(`+${spec.amount} ${spec.item} — ${res.kind === 'tree' ? 'the pine comes down' : 'the boulder cracks'}`, 2.5);
      state.burst(res.x, res.y - 20, spec.color, 16);
      removeExhausted(state.world, res);
      state.gather.target = null;
      return;
    }
    state.addMessage(`${spec.verb}… ${res.hp}/${res.maxHp} left`, 0.8);
    return;
  }

  // One-hit pickables.
  if (res.kind === 'bush') {
    if (res.berries > 0) {
      res.berries -= 1;
      state.addItem('berry', 2);
      state.addMessage('+2 berries', 2);
      if (res.berries <= 0) res.regrow = 45; // fruits again later, never removed
    }
    return;
  }
  state.addItem(spec.item, spec.amount);
  state.addMessage(`+${spec.amount} ${spec.item}`, 2);
  res.taken = true;
  removeExhausted(state.world, res);
  state.gather.target = null;
}

export function gatherLabel(res) {
  if (!res) return '';
  return YIELDS[res.kind].verb;
}
