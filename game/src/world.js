// world.js — generates the pine vale: trees, boulders, berry bushes,
// mushrooms, fibre grass and decorative ground detail. Pure data; drawing
// lives in render.js. Everything is placed with the seeded RNG.

import { CFG } from './config.js';

export function genWorld(rng) {
  const world = {
    trees: [],
    stones: [],
    bushes: [],
    mushrooms: [],
    grass: [], // fibre tufts
    flowers: [],
    pebbles: [],
    structures: [], // campfire / shelter / signal fire, placed by the player
  };

  const margin = 90;
  const scatter = (count, fn) => {
    for (let i = 0; i < count; i++) {
      fn(rng.range(margin, CFG.WORLD_W - margin), rng.range(margin, CFG.WORLD_H - margin));
    }
  };

  // Keep the spawn clearing in the middle free of big obstacles.
  const cx = CFG.WORLD_W / 2;
  const cy = CFG.WORLD_H / 2;
  const clearOfSpawn = (x, y, r) => Math.hypot(x - cx, y - cy) > r;

  // Pines grow in groves: a few cluster centres, then lone trees between them.
  const groves = [];
  for (let i = 0; i < 9; i++) {
    groves.push([rng.range(margin, CFG.WORLD_W - margin), rng.range(margin, CFG.WORLD_H - margin)]);
  }
  scatter(120, (x, y) => {
    if (!clearOfSpawn(x, y, 190)) return;
    // Pull most trees toward the nearest grove so the vale reads as forest.
    const g = groves.reduce((best, c) => (Math.hypot(x - c[0], y - c[1]) < Math.hypot(x - best[0], y - best[1]) ? c : best), groves[0]);
    const d = Math.hypot(x - g[0], y - g[1]);
    if (d > 260 && rng.next() < 0.7) return; // lone trees are rarer
    world.trees.push({ kind: 'tree', x, y, hp: 3, maxHp: 3, shake: 0, size: rng.range(0.85, 1.35), sway: rng.range(0, Math.PI * 2) });
  });
  scatter(46, (x, y) => {
    if (!clearOfSpawn(x, y, 150)) return;
    world.stones.push({ kind: 'stone', x, y, hp: 3, maxHp: 3, shake: 0, size: rng.range(0.8, 1.4) });
  });
  scatter(34, (x, y) => {
    if (!clearOfSpawn(x, y, 130)) return;
    world.bushes.push({ kind: 'bush', x, y, berries: 3, shake: 0, size: rng.range(0.9, 1.25) });
  });
  scatter(30, (x, y) => {
    world.mushrooms.push({ kind: 'mushroom', x, y, taken: false, size: rng.range(0.8, 1.2) });
  });
  scatter(60, (x, y) => {
    world.grass.push({ kind: 'grass', x, y, taken: false, sway: rng.range(0, Math.PI * 2) });
  });
  scatter(70, (x, y) => {
    world.flowers.push({ x, y, hue: rng.pick(['#e8a2c0', '#f2d16b', '#b9a7f2', '#f6f6f6']) });
  });
  scatter(90, (x, y) => {
    world.pebbles.push({ x, y, r: rng.range(2, 5) });
  });

  return world;
}

// Everything the player can gather, in one flat list, for interaction scans.
export function gatherables(world) {
  return [
    ...world.trees,
    ...world.stones,
    ...world.bushes,
    ...world.mushrooms.filter((m) => !m.taken),
    ...world.grass.filter((g) => !g.taken),
  ];
}

// A resource is exhausted when its hits run out; it is removed from the world.
export function removeExhausted(world, res) {
  const list =
    res.kind === 'tree' ? world.trees
    : res.kind === 'stone' ? world.stones
    : res.kind === 'bush' ? world.bushes
    : res.kind === 'mushroom' ? world.mushrooms
    : world.grass;
  const i = list.indexOf(res);
  if (i !== -1) list.splice(i, 1);
}

// Is this point blocked by a solid obstacle (tree trunk / boulder / structure)?
export function blockedAt(world, x, y, radius) {
  for (const t of world.trees) {
    if (Math.hypot(x - t.x, y - t.y) < 13 * t.size + radius) return true;
  }
  for (const s of world.stones) {
    if (Math.hypot(x - s.x, y - s.y) < 17 * s.size + radius) return true;
  }
  for (const st of world.structures) {
    const r = st.kind === 'shelter' ? 46 : 26;
    if (Math.hypot(x - st.x, y - st.y) < r + radius) return true;
  }
  return false;
}
