// threats.js — the wolves. They stalk at night, circle at the edge of
// firelight, and bite when they close in. The player fights back with a
// click or Space — a spear makes the difference.

import { CFG } from './config.js';

export function spawnWolf(state, x, y) {
  state.wolves.push({
    x, y,
    hp: CFG.WOLF_HP,
    maxHp: CFG.WOLF_HP,
    biteCd: 0,
    growlCd: Math.random() * 4,
    state: 'stalk', // stalk → chase → attack
    phase: Math.random() * Math.PI * 2,
    flash: 0,
  });
}

export function updateThreats(state, dt) {
  const p = state.player;

  // Spawn a wolf now and then while it is dark.
  if (state.isNight() && state.mode === 'play') {
    state.wolfTimer -= dt;
    if (state.wolfTimer <= 0 && state.wolves.length < CFG.MAX_WOLVES) {
      state.wolfTimer = CFG.WOLF_SPAWN_INTERVAL * (0.7 + Math.random() * 0.6);
      const a = Math.random() * Math.PI * 2;
      spawnWolf(state, p.x + Math.cos(a) * 520, p.y + Math.sin(a) * 520);
      state.addMessage('A howl rolls through the pines…', 3);
      state.audio.play('howl');
    }
  }

  for (const w of state.wolves) {
    w.biteCd = Math.max(0, w.biteCd - dt);
    w.growlCd = Math.max(0, w.growlCd - dt);
    w.flash = Math.max(0, w.flash - dt);
    const dx = p.x - w.x;
    const dy = p.y - w.y;
    const d = Math.hypot(dx, dy) || 1;
    const nearFire = state.nearCampfire(w.x, w.y, CFG.WOLF_FEAR_RADIUS);
    const hurtBadly = w.hp < 15;

    if (hurtBadly) {
      // A badly wounded wolf breaks off and limps away from the player.
      w.state = 'flee';
      w.x -= (dx / d) * CFG.WOLF_SPEED * 0.9 * dt;
      w.y -= (dy / d) * CFG.WOLF_SPEED * 0.9 * dt;
      if (d > 420) {
        state.wolves.splice(state.wolves.indexOf(w), 1);
      }
    } else if (nearFire && d > 130) {
      // Wolves pace at the edge of the light, unwilling to come closer.
      w.state = 'stalk';
      const orbit = Math.atan2(dy, dx) + Math.PI / 2;
      w.x += Math.cos(orbit) * 40 * dt;
      w.y += Math.sin(orbit) * 40 * dt;
      if (w.growlCd <= 0) {
        w.growlCd = 5 + Math.random() * 4;
        state.audio.play('growl');
      }
    } else {
      w.state = 'chase';
      const speed = CFG.WOLF_SPEED * (state.isNight() ? 1 : 0.8);
      w.x += (dx / d) * speed * dt;
      w.y += (dy / d) * speed * dt;
    }

    // Bite when close enough — only a chasing wolf bites, never a fleeing one.
    if (w.state === 'chase' && d < 34 && w.biteCd <= 0 && state.mode === 'play') {
      w.biteCd = CFG.WOLF_BITE_CD;
      state.damagePlayer(CFG.WOLF_BITE);
      state.addMessage('A wolf bites you! (-9 HP)', 2);
      state.audio.play('hurt');
      state.burst(p.x, p.y - 10, '#c0392b', 10);
    }
  }
}

// Player attack: click or Space swings toward the mouse / facing.
export function playerAttack(state, tx, ty) {
  const p = state.player;
  if (state.mode !== 'play' || p.swingCd > 0) return;
  p.swingCd = 0.42;
  p.swing = 0.28;
  const hasSpear = (state.inv.spear || 0) > 0;
  const range = CFG.ATTACK_RANGE + (hasSpear ? 26 : 0);
  const dmg = hasSpear ? CFG.SPEAR_DAMAGE : CFG.FIST_DAMAGE;
  const aim = tx !== undefined ? Math.atan2(ty - p.y, tx - p.x) : p.facing;
  p.facing = aim;
  state.audio.play(hasSpear ? 'spear' : 'swing');
  let hitAny = false;
  for (const w of [...state.wolves]) {
    const d = Math.hypot(w.x - p.x, w.y - p.y);
    const ang = Math.abs(angleDiff(Math.atan2(w.y - p.y, w.x - p.x), aim));
    // A wolf right on top of you cannot be missed, whatever the angle.
    if (d < range + 20 && (d < 30 || ang < CFG.ATTACK_ARC / 2 + 0.35)) {
      w.hp -= dmg;
      w.flash = 0.2;
      hitAny = true;
      state.burst(w.x, w.y - 8, '#e74c3c', 10);
      // A hard hit knocks the wolf back a little.
      w.x += Math.cos(aim) * 26;
      w.y += Math.sin(aim) * 26;
      if (w.hp <= 0) {
        state.wolves.splice(state.wolves.indexOf(w), 1);
        state.addItem('meat', 2);
        state.kills += 1;
        state.addMessage('Wolf down! +2 wolf meat.', 3);
        state.audio.play('kill');
      }
    }
  }
  if (!hitAny) state.addMessage(hasSpear ? 'Spear swings through empty air.' : 'You swing at the air.', 1.2);
}

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}
