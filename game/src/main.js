// main.js — ASHENVALE: wires every system together, runs the loop, and
// owns the shared game state every module reads and writes.

import { CFG } from './config.js';
import { makeRng } from './random.js';
import { genWorld, blockedAt } from './world.js';
import { createPlayer, updatePlayer, damagePlayer } from './player.js';
import { updateGather, nearestResource } from './gather.js';
import { craft, trySleep, RECIPES } from './craft.js';
import { updateThreats, playerAttack, spawnWolf } from './threats.js';
import { createRenderer, drawWorld } from './render.js';
import { drawHud } from './hud.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const renderer = createRenderer(canvas);
const input = createInput(canvas);
const audio = createAudio();
const statusEl = document.getElementById('status');

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7) >>> 0;
const shot = params.get('shot');
const SHOT_MODE = shot !== null;

let state = null;

function createState() {
  const rng = makeRng(seed);
  const s = {
    seed,
    time: 0,
    timeOfDay: CFG.DAY_START, // morning of day one
    day: 1,
    nightsSurvived: 0,
    kills: 0,
    stats: { wood: 0 },
    mode: 'title',
    endReason: '',
    craftOpen: false,
    selectedSlot: 0,
    wolfTimer: 14,
    gather: { target: null, progress: 0 },
    gatherTarget: null,
    nearShelter: false,
    messages: [],
    particles: [],
    wolves: [],
    view: { w: 1280, h: 720 },
    camera: { x: 0, y: 0 },
    audio,
    player: null,
    world: null,
    inv: { wood: 0, stone: 0, berry: 2, mushroom: 0, fibre: 0, torch: 0, spear: 0, meat: 0 },

    // --- helpers the modules call back into -------------------------------
    isNight() {
      return s.timeOfDay >= CFG.NIGHT_START && s.timeOfDay < CFG.NIGHT_END;
    },
    clockLabel() {
      const mins = Math.floor(((6 + s.timeOfDay * 24) % 24) * 60);
      const hh = String(Math.floor(mins / 60)).padStart(2, '0');
      const mm = String(mins % 60).padStart(2, '0');
      return `${hh}:${mm}`;
    },
    blocked(x, y) {
      return blockedAt(s.world, x, y, CFG.PLAYER_RADIUS);
    },
    nearCampfire(x, y, r) {
      return s.world.structures.some(
        (st) => (st.kind === 'campfire' || st.kind === 'signal') && st.lit && Math.hypot(st.x - x, st.y - y) < r,
      );
    },
    addItem(item, n) {
      s.inv[item] = (s.inv[item] || 0) + n;
      if (item === 'wood') s.stats.wood += n;
      if (item === 'berry' || item === 'mushroom' || item === 'meat') audio.play('pickup');
    },
    addMessage(text, ttl = 3) {
      s.messages.push({ text, ttl });
      if (s.messages.length > 5) s.messages.shift();
      statusEl.textContent = text;
    },
    burst(x, y, color, n) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 30 + Math.random() * 70;
        s.particles.push({
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30,
          r: 2 + Math.random() * 2.5, color, ttl: 0.5 + Math.random() * 0.4, max: 0.9,
        });
      }
    },
    damagePlayer(amount) { damagePlayer(s, amount); },
    spawnWolfAt(x, y) { spawnWolf(s, x, y); },
    gameOver(reason) {
      if (s.mode === 'play') {
        s.mode = 'over';
        s.endReason = reason;
        audio.play('over');
      }
    },
    win(reason) {
      if (s.mode === 'play') {
        s.mode = 'win';
        s.endReason = reason;
        audio.play('win');
      }
    },
    checkNightWin() {
      if (s.nightsSurvived >= CFG.WIN_NIGHTS) {
        s.win(`Five nights in the vale — and you are still standing. Rescue is coming.`);
      }
    },
    updateCamera(snap) {
      const tx = Math.max(0, Math.min(CFG.WORLD_W - s.view.w, s.player.x - s.view.w / 2));
      const ty = Math.max(0, Math.min(CFG.WORLD_H - s.view.h, s.player.y - s.view.h / 2));
      if (snap) {
        s.camera.x = tx;
        s.camera.y = ty;
      } else {
        s.camera.x += (tx - s.camera.x) * 0.12;
        s.camera.y += (ty - s.camera.y) * 0.12;
      }
    },
  };
  s.world = genWorld(rng);
  s.player = createPlayer();
  return s;
}

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  state.view.w = canvas.width;
  state.view.h = canvas.height;
  state.updateCamera(true);
}

function restart() {
  state = createState();
  resize();
  window.__ashenvale = state;
}

// --- eating ------------------------------------------------------------------
function eatSelected() {
  const SLOT_ORDER = ['wood', 'stone', 'berry', 'mushroom', 'fibre', 'torch', 'spear', 'meat'];
  const key = SLOT_ORDER[state.selectedSlot];
  const FOOD = { berry: 18, mushroom: 12, meat: 30 };
  if (!(key in FOOD)) {
    state.addMessage('That slot is not food — select berries, mushrooms or meat.', 2.5);
    return;
  }
  if ((state.inv[key] || 0) <= 0) {
    state.addMessage(`No ${key} left to eat.`, 2);
    return;
  }
  state.inv[key] -= 1;
  state.player.hunger = Math.min(100, state.player.hunger + FOOD[key]);
  if (key === 'mushroom') state.player.hp = Math.min(100, state.player.hp + 5);
  state.addMessage(`Ate ${key} (+${FOOD[key]} hunger).`, 2.5);
  audio.play('eat');
}

// --- one-shot keys -------------------------------------------------------------
function handleKeys() {
  if (input.consume('Enter')) {
    audio.unlock();
    if (state.mode === 'title') {
      state.mode = 'play';
      state.addMessage('Day 1 — gather wood and stone before dark. Wolves hunt at night.', 5);
    }
  }
  if (input.consume('KeyR') && (state.mode === 'over' || state.mode === 'win')) restart();
  if (input.consume('KeyM')) {
    const muted = audio.toggleMute();
    state.addMessage(muted ? 'Sound off.' : 'Sound on.', 1.5);
  }
  if (state.mode !== 'play') return;

  if (input.consume('KeyC') || input.consume('Escape')) {
    state.craftOpen = !state.craftOpen;
    audio.unlock();
  }
  if (input.consume('KeyF')) trySleep(state);
  if (input.consume('KeyQ')) eatSelected();
  if (input.consume('Space')) {
    // Aim assist: if a wolf is within spear reach, swing at the nearest one;
    // otherwise swing in the facing direction.
    const p = state.player;
    let nearest = null;
    let nearestD = CFG.ATTACK_RANGE + 46;
    for (const w of state.wolves) {
      const d = Math.hypot(w.x - p.x, w.y - p.y);
      if (d < nearestD) {
        nearestD = d;
        nearest = w;
      }
    }
    if (nearest) playerAttack(state, nearest.x, nearest.y);
    else playerAttack(state, p.x + Math.cos(p.facing) * 60, p.y + Math.sin(p.facing) * 60);
  }
  for (let i = 0; i < 8; i++) {
    if (input.consume(`Digit${i + 1}`)) {
      if (state.craftOpen && RECIPES[i]) craft(state, RECIPES[i].id);
      else state.selectedSlot = i;
    }
  }
  // Mouse click: craft menu rows, a wolf under the cursor, a nearby
  // resource (gather), otherwise an attack toward the click.
  if (input.consume('MouseClick')) {
    audio.unlock();
    const wx = state.camera.x + input.mouseX;
    const wy = state.camera.y + input.mouseY;
    if (state.craftOpen) {
      const W = state.view.w;
      const H = state.view.h;
      const mw = 560;
      const mh = 66 + RECIPES.length * 62;
      const mx = (W - mw) / 2;
      const my = (H - mh) / 2;
      RECIPES.forEach((r, i) => {
        const ry = my + 66 + i * 62;
        if (input.mouseX >= mx + 12 && input.mouseX <= mx + mw - 12 && input.mouseY >= ry && input.mouseY <= ry + 54) {
          craft(state, r.id);
        }
      });
      return;
    }
    const wolfNear = state.wolves.some((w) => Math.hypot(w.x - wx, w.y - wy) < 46);
    if (wolfNear || !nearestResource(state)) playerAttack(state, wx, wy);
  }
}

// --- the loop ------------------------------------------------------------------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  state.time += dt;
  handleKeys();

  // The title screen stays alive: the sun drifts slowly so the vale behind
  // the title feels like a place, not a still image.
  if (state.mode === 'title' && !SHOT_MODE) {
    state.timeOfDay = (state.timeOfDay + dt / (CFG.DAY_LENGTH * 4)) % 1;
    state.updateCamera(false);
  }

  if (state.mode === 'play' && !SHOT_MODE) {
    const prevT = state.timeOfDay;
    state.timeOfDay = (state.timeOfDay + dt / CFG.DAY_LENGTH) % 1;
    if (state.timeOfDay < prevT) {
      // A full day rolled over: a night was survived.
      state.day += 1;
      state.nightsSurvived += 1;
      state.wolves.length = 0;
      state.addMessage(`Day ${state.day} — you survived the night.`, 4);
      state.checkNightWin();
    }
    updatePlayer(state, input, dt);
    updateGather(state, input.gatherHeld, dt);
    updateThreats(state, dt);
    state.gatherTarget = state.gather.target;
    state.nearShelter = state.world.structures.some(
      (s) => s.kind === 'shelter' && Math.hypot(s.x - state.player.x, s.y - state.player.y) < 110,
    );
    for (const m of state.messages) m.ttl -= dt;
    state.messages = state.messages.filter((m) => m.ttl > 0);
    for (const pt of state.particles) {
      pt.ttl -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 60 * dt;
    }
    state.particles = state.particles.filter((pt) => pt.ttl > 0);
    for (const list of [state.world.trees, state.world.stones, state.world.bushes]) {
      for (const r of list) r.shake = Math.max(0, r.shake - dt);
    }
    state.updateCamera(false);
  }

  drawWorld(renderer, state);
  drawHud(renderer.ctx, state);
  requestAnimationFrame(frame);
}

// --- boot ----------------------------------------------------------------------
restart();
resize();
if (shot) applyShot(state, shot);
window.addEventListener('resize', resize);
window.__ashenvale = state;
requestAnimationFrame(frame);
