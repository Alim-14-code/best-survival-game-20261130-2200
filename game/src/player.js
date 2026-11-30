// player.js — the forager: movement, stamina, hunger, health, and the
// little state that makes a survivor feel alive (facing, swing, warmth).

import { CFG } from './config.js';

export function createPlayer() {
  return {
    x: CFG.WORLD_W / 2,
    y: CFG.WORLD_H / 2,
    vx: 0,
    vy: 0,
    facing: -Math.PI / 2, // looking up the vale at spawn
    hp: 100,
    maxHp: 100,
    hunger: 100,
    stamina: 100,
    moving: false,
    sprinting: false,
    swing: 0, // attack swing animation timer, 0 = idle
    swingCd: 0,
    hurtFlash: 0,
    warm: false, // standing in campfire warmth right now
    steps: 0, // walk-cycle phase, drives the little leg bob
    dustTimer: 0, // footstep dust while sprinting
  };
}

export function updatePlayer(state, input, dt) {
  const p = state.player;
  p.swing = Math.max(0, p.swing - dt);
  p.swingCd = Math.max(0, p.swingCd - dt);
  p.hurtFlash = Math.max(0, p.hurtFlash - dt);

  // --- movement -----------------------------------------------------------
  let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const len = Math.hypot(mx, my);
  p.moving = len > 0;
  const wantSprint = input.sprint && p.stamina > 1 && p.moving;
  p.sprinting = wantSprint;
  if (p.moving) {
    mx /= len;
    my /= len;
    const speed = CFG.PLAYER_SPEED * (wantSprint ? CFG.SPRINT_MULT : 1);
    const nx = p.x + mx * speed * dt;
    const ny = p.y + my * speed * dt;
    // Slide along obstacles: try each axis on its own.
    if (!state.blocked(nx, p.y)) p.x = nx;
    if (!state.blocked(p.x, ny)) p.y = ny;
    p.x = Math.max(24, Math.min(CFG.WORLD_W - 24, p.x));
    p.y = Math.max(24, Math.min(CFG.WORLD_H - 24, p.y));
    p.facing = Math.atan2(my, mx);
    p.steps += dt * (wantSprint ? 13 : 9);
    if (wantSprint) p.stamina = Math.max(0, p.stamina - CFG.STAMINA_DRAIN * dt);
    // Sprinting kicks up a little dust so the run reads on screen.
    p.dustTimer -= dt;
    if (wantSprint && p.dustTimer <= 0) {
      p.dustTimer = 0.22;
      state.burst(p.x, p.y + 12, '#a89a7a', 1);
    }
  }
  if (!wantSprint) p.stamina = Math.min(100, p.stamina + CFG.STAMINA_REGEN * dt);

  // --- needs ----------------------------------------------------------------
  const night = state.isNight();
  p.hunger = Math.max(0, p.hunger - (night ? CFG.HUNGER_DRAIN_NIGHT : CFG.HUNGER_DRAIN) * dt);
  if (p.hunger <= 0) {
    p.hp = Math.max(0, p.hp - CFG.STARVE_DAMAGE * dt);
    state.addMessage('You are starving — eat berries or meat!', 0.4);
  }

  // Warmth from a lit campfire heals slowly; cold nights do not.
  p.warm = state.nearCampfire(p.x, p.y, 150);
  if (p.warm && p.hp < p.maxHp) {
    p.hp = Math.min(p.maxHp, p.hp + CFG.CAMPFIRE_HEAL * dt);
  }
}

export function damagePlayer(state, amount) {
  const p = state.player;
  if (p.hp <= 0) return;
  p.hp = Math.max(0, p.hp - amount);
  p.hurtFlash = 0.35;
  if (p.hp <= 0) state.gameOver('The vale keeps your bones.');
}

export function healPlayer(state, amount) {
  const p = state.player;
  p.hp = Math.min(p.maxHp, p.hp + amount);
}

export function feedPlayer(state, amount) {
  const p = state.player;
  p.hunger = Math.min(100, p.hunger + amount);
}
