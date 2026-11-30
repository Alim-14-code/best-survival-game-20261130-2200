// craft.js — crafting and building. Recipes cost inventory items; the
// campfire, shelter and signal fire are placed on the map and persist.
// Cooking and sleeping happen at the structures, not in thin air.

export const RECIPES = [
  {
    id: 'torch', name: 'Torch', desc: 'A pine torch. Lights the dark and keeps wolves at bay.',
    cost: { wood: 1, fibre: 1 }, kind: 'item', gives: { torch: 1 },
  },
  {
    id: 'spear', name: 'Spear', desc: 'A sharpened pine spear. +damage, +reach against wolves.',
    cost: { wood: 2, stone: 1 }, kind: 'item', gives: { spear: 1 },
  },
  {
    id: 'campfire', name: 'Campfire', desc: 'Stone ring + fire. Light, warmth, healing — and a place to cook.',
    cost: { wood: 5, stone: 3 }, kind: 'structure', structure: 'campfire',
  },
  {
    id: 'shelter', name: 'Shelter', desc: 'Lean-to of pine and fibre. Sleep here to skip the night and heal.',
    cost: { wood: 8, fibre: 4 }, kind: 'structure', structure: 'shelter',
  },
  {
    id: 'meal', name: 'Cooked meal', desc: 'Berries + mushroom roasted over a fire. +45 hunger, +15 health.',
    cost: { berry: 2, mushroom: 1 }, kind: 'meal', needsFire: true,
  },
  {
    id: 'signal', name: 'Signal fire', desc: 'A great pyre on the ridge. Light it and the rescue boat will see you. WINS the game.',
    cost: { wood: 20, stone: 10, torch: 1 }, kind: 'structure', structure: 'signal',
  },
];

export function canAfford(state, recipe) {
  return Object.entries(recipe.cost).every(([item, n]) => (state.inv[item] || 0) >= n);
}

export function payCost(state, recipe) {
  for (const [item, n] of Object.entries(recipe.cost)) state.inv[item] -= n;
}

export function craft(state, recipeId) {
  const recipe = RECIPES.find((r) => r.id === recipeId);
  if (!recipe) return false;
  if (recipe.needsFire && !state.nearCampfire(state.player.x, state.player.y, 170)) {
    state.addMessage('You need a lit campfire nearby to cook.', 3);
    state.audio.play('deny');
    return false;
  }
  if (!canAfford(state, recipe)) {
    state.addMessage(`Not enough for ${recipe.name} — check the cost.`, 3);
    state.audio.play('deny');
    return false;
  }
  payCost(state, recipe);

  if (recipe.kind === 'item') {
    for (const [item, n] of Object.entries(recipe.gives)) state.addItem(item, n);
    state.addMessage(`Crafted a ${recipe.name}!`, 3);
  } else if (recipe.kind === 'meal') {
    state.player.hunger = Math.min(100, state.player.hunger + 45);
    state.player.hp = Math.min(100, state.player.hp + 15);
    state.addMessage('Cooked meal eaten: +45 hunger, +15 health.', 3);
    state.burst(state.player.x, state.player.y - 20, '#ffb347', 12);
  } else if (recipe.kind === 'structure') {
    placeStructure(state, recipe.structure);
    state.addMessage(`Built a ${recipe.name}!`, 3);
    // A roof over your head steadies the nerves: a little health back.
    if (recipe.structure === 'shelter') state.player.hp = Math.min(100, state.player.hp + 10);
  }
  state.audio.play('craft');
  return true;
}

function placeStructure(state, kind) {
  const p = state.player;
  // Put it just in front of the player, nudged out of any obstacle.
  let x = p.x + Math.cos(p.facing) * 64;
  let y = p.y + Math.sin(p.facing) * 64;
  for (let tries = 0; tries < 12 && state.blocked(x, y, 10); tries++) {
    const a = (tries / 12) * Math.PI * 2;
    x = p.x + Math.cos(a) * 70;
    y = p.y + Math.sin(a) * 70;
  }
  const s = { kind, x, y, lit: kind !== 'shelter', built: state.time };
  state.world.structures.push(s);
  if (kind === 'signal') {
    state.win('The signal fire roars up the ridge — the rescue boat turns toward you.');
  }
  return s;
}

// Sleeping in a shelter skips to dawn, heals, and costs hunger.
export function trySleep(state) {
  const p = state.player;
  const shelter = state.world.structures.find(
    (s) => s.kind === 'shelter' && Math.hypot(s.x - p.x, s.y - p.y) < 110,
  );
  if (!shelter) {
    state.addMessage('No shelter nearby — build one first (C to craft).', 3);
    return false;
  }
  if (!state.isNight()) {
    state.addMessage('It is still day — rest when night falls.', 2.5);
    return false;
  }
  state.timeOfDay = 0.02; // dawn of the next day
  state.day += 1;
  state.nightsSurvived += 1;
  p.hp = Math.min(100, p.hp + 40);
  p.hunger = Math.max(5, p.hunger - 20);
  state.wolves.length = 0; // the night's wolves melt back into the pines
  state.addMessage(`You slept through the night. Day ${state.day} — ${state.nightsSurvived} night(s) survived.`, 4);
  state.audio.play('sleep');
  state.checkNightWin();
  return true;
}
