// ASHENVALE — Survive the Long Night
// config.js — every tuning number for the game lives here, in one place.

export const CFG = {
  WORLD_W: 2600,
  WORLD_H: 1900,
  VIEW_W: 1280,
  VIEW_H: 720,

  // One full day/night cycle, in seconds of real play.
  DAY_LENGTH: 150,
  DAY_START: 0.12, // morning of day one
  // timeOfDay runs 0..1: 0.00 dawn, 0.25 noon, 0.50 dusk, 0.75 midnight.
  NIGHT_START: 0.55,
  NIGHT_END: 0.97,

  PLAYER_SPEED: 175,
  SPRINT_MULT: 1.55,
  PLAYER_RADIUS: 16,
  INTERACT_RANGE: 84,
  ATTACK_RANGE: 78,
  ATTACK_ARC: 1.9, // radians of swing in front of the player

  HUNGER_DRAIN: 0.55, // per second, day
  HUNGER_DRAIN_NIGHT: 0.9, // per second, night
  STARVE_DAMAGE: 2.2, // hp per second at 0 hunger
  STAMINA_DRAIN: 26, // per second while sprinting
  STAMINA_REGEN: 16, // per second while not sprinting
  CAMPFIRE_HEAL: 1.6, // hp per second while standing in campfire warmth
  WOLF_SPAWN_INTERVAL: 26, // seconds between night wolf spawns
  MAX_WOLVES: 5,
  WOLF_HP: 50,
  WOLF_SPEED: 132,
  WOLF_BITE: 9,
  WOLF_BITE_CD: 1.4,
  SPEAR_DAMAGE: 34,
  FIST_DAMAGE: 12,
  WOLF_FEAR_RADIUS: 190, // wolves will not enter lit campfire light

  WIN_NIGHTS: 5, // survive this many nights, or light the signal fire
};

// Inventory slot order for the HUD bar (fixed, so the bar never reflows).
export const SLOT_ORDER = ['wood', 'stone', 'berry', 'mushroom', 'fibre', 'torch', 'spear', 'meat'];

export const ITEM_INFO = {
  wood: { name: 'Wood', color: '#8a5a2b', icon: '🪵' },
  stone: { name: 'Stone', color: '#9aa0a8', icon: '🪨' },
  berry: { name: 'Berries', color: '#d64570', icon: '🫐' },
  mushroom: { name: 'Shroom', color: '#e8e0c8', icon: '🍄' },
  fibre: { name: 'Fibre', color: '#c9b458', icon: '🌾' },
  torch: { name: 'Torch', color: '#ff9a2a', icon: '🔥' },
  spear: { name: 'Spear', color: '#b8c4cc', icon: '🔱' },
  meat: { name: 'Meat', color: '#a34d3d', icon: '🍖' },
};
