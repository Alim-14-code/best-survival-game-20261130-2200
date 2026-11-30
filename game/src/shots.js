// shots.js — deterministic staged scenes for the four screenshots, driven
// by ?shot=start|gather|night|build&seed=N. Each one sets up the same
// world the player actually plays in, then poses the state for the shot.

export const SHOTS = ['start', 'gather', 'night', 'build'];

export function applyShot(state, name) {
  const p = state.player;
  const W = state.world;
  if (name === 'start') {
    state.mode = 'title';
    state.timeOfDay = 0.28; // late morning, bright
    state.day = 1;
    state.nightsSurvived = 0;
    state.inv = { wood: 2, stone: 1, berry: 3, mushroom: 0, fibre: 1, torch: 0, spear: 0, meat: 0 };
    // A couple of pines and a bush right by the player so the scene reads.
    W.trees.push({ kind: 'tree', x: p.x - 190, y: p.y - 120, hp: 3, maxHp: 3, shake: 0, size: 1.2, sway: 1 });
    W.trees.push({ kind: 'tree', x: p.x + 220, y: p.y - 90, hp: 3, maxHp: 3, shake: 0, size: 1.0, sway: 2 });
    W.bushes.push({ kind: 'bush', x: p.x + 130, y: p.y + 110, berries: 3, shake: 0, size: 1.1 });
    W.stones.push({ kind: 'stone', x: p.x - 150, y: p.y + 130, hp: 3, maxHp: 3, shake: 0, size: 1.1 });
    state.addMessage('Welcome to Ashenvale — press ENTER to begin.', 99);
  } else if (name === 'gather') {
    state.mode = 'play';
    state.timeOfDay = 0.22; // bright midday
    state.day = 1;
    state.inv = { wood: 6, stone: 4, berry: 3, mushroom: 1, fibre: 2, torch: 0, spear: 0, meat: 0 };
    p.hp = 96;
    p.hunger = 82;
    // Put the player right beside a pine, mid-chop: tree shaking, chips flying.
    const tree = { kind: 'tree', x: p.x + 52, y: p.y - 26, hp: 2, maxHp: 3, shake: 0.4, size: 1.25, sway: 0.5 };
    W.trees.push(tree);
    W.trees.push({ kind: 'tree', x: p.x - 210, y: p.y - 150, hp: 3, maxHp: 3, shake: 0, size: 1.1, sway: 1.2 });
    W.stones.push({ kind: 'stone', x: p.x + 150, y: p.y + 120, hp: 2, maxHp: 3, shake: 0, size: 1.1 });
    W.bushes.push({ kind: 'bush', x: p.x - 120, y: p.y + 140, berries: 2, shake: 0, size: 1.1 });
    state.gather.target = tree;
    state.gather.progress = 0.62;
    p.facing = Math.atan2(tree.y - p.y, tree.x - p.x);
    p.swing = 0.2;
    state.burst(tree.x, tree.y - 20, '#c98f4e', 10);
    state.addMessage('Chopping… 2/3 left', 99);
  } else if (name === 'night') {
    state.mode = 'play';
    state.timeOfDay = 0.78; // deep night
    state.day = 2;
    state.nightsSurvived = 1;
    state.inv = { wood: 4, stone: 2, berry: 1, mushroom: 2, fibre: 3, torch: 1, spear: 1, meat: 1 };
    p.hp = 64;
    p.hunger = 22; // low — the hunger bar reads red-orange
    p.stamina = 71;
    // A lit campfire beside the player, and a wolf closing in just outside the light.
    W.structures.push({ kind: 'campfire', x: p.x - 110, y: p.y - 70, lit: true, built: 0 });
    W.structures.push({ kind: 'shelter', x: p.x + 190, y: p.y + 130, lit: false, built: 0 });
    state.spawnWolfAt(p.x + 150, p.y - 95);
    state.spawnWolfAt(p.x - 260, p.y + 160);
    state.addMessage('A howl rolls through the pines…', 99);
  } else if (name === 'build') {
    state.mode = 'play';
    state.timeOfDay = 0.32; // afternoon
    state.day = 2;
    state.nightsSurvived = 1;
    state.inv = { wood: 14, stone: 9, berry: 4, mushroom: 2, fibre: 6, torch: 1, spear: 1, meat: 0 };
    p.hp = 88;
    p.hunger = 74;
    // Put the structures where they peek out from behind the crafting menu.
    W.structures.push({ kind: 'campfire', x: p.x - 330, y: p.y - 190, lit: true, built: 0 });
    W.structures.push({ kind: 'shelter', x: p.x + 340, y: p.y + 170, lit: false, built: 0 });
    W.trees.push({ kind: 'tree', x: p.x - 230, y: p.y + 140, hp: 3, maxHp: 3, shake: 0, size: 1.15, sway: 0.8 });
    W.stones.push({ kind: 'stone', x: p.x + 210, y: p.y + 120, hp: 3, maxHp: 3, shake: 0, size: 1.0 });
    state.craftOpen = true;
    state.addMessage('Built a campfire and a shelter!', 99);
  } else {
    state.mode = 'title';
  }
  state.updateCamera(true);
  state.gatherTarget = state.gather.target; // HUD prompt + progress bar read this
  if (name === 'start') {
    // Frame the forager off-centre, clear of the title text.
    state.camera.x -= 300;
    state.camera.y += 30;
  }
}
