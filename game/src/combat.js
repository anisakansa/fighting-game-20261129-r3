// combat.js — hits, sparks, damage numbers, hitstop and shake.
// One job: resolve an attack landing and run the feel effects (hitstop,
// starburst sparks, floating damage numbers, screen shake) on a fixed frame
// counter. Nothing here reads the clock or rolls unseeded dice.
import { BLOCK } from './moves.js';
import { rngInt } from './rng.js';

export function createEffects() {
  return {
    sparks: [],      // {x, y, vx, vy, life, maxLife, size, color, kind}
    numbers: [],     // {x, y, text, life, maxLife, color, big}
    projectiles: [], // {x, y, vx, owner, damage, knockback, hitstop, trail: [{x,y}], color}
    hitstop: 0,
    shake: 0,
    banner: null,    // {text, sub, life, maxLife, color}
    counter: false,
  };
}

// Big starburst spark at an impact point. `big` doubles the shard count.
export function spawnSpark(fx, rng, x, y, big) {
  const count = big ? 26 : 14;
  const colors = ['#ffd23e', '#ff8c2e', '#fff6c8', '#ff5a1f', '#ffe9a8'];
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + rng() * 0.5;
    const speed = (big ? 7 : 5) * (0.4 + rng() * 0.9);
    fx.sparks.push({
      x, y,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 2,
      life: 0, maxLife: rngInt(rng, 12, 22),
      size: big ? rngInt(rng, 5, 11) : rngInt(rng, 3, 7),
      color: colors[i % colors.length], kind: 'shard',
    });
  }
  // The star core: a bright flash that reads at contact-sheet size.
  // Kept small: a big white disc would swallow the fighter it hits.
  fx.sparks.push({
    x, y, vx: 0, vy: 0, life: 0, maxLife: big ? 10 : 7,
    size: big ? 36 : 28, color: '#fff6c8', kind: 'flash',
  });
  // Ring shockwave.
  fx.sparks.push({
    x, y, vx: 0, vy: 0, life: 0, maxLife: big ? 16 : 11,
    size: big ? 26 : 18, color: '#ffd23e', kind: 'ring',
  });
}

export function spawnDamageNumber(fx, x, y, text, big, color) {
  fx.numbers.push({
    x, y, text: String(text), life: 0, maxLife: big ? 46 : 34,
    color: color || '#ffffff', big: !!big,
  });
}

export function showBanner(fx, text, sub, life, color) {
  fx.banner = { text, sub: sub || '', life: 0, maxLife: life || 70, color: color || '#ffd23e' };
}

// Resolve one strike landing. Returns 'hit' | 'blocked' | 'ko' | null.
// `wasPunish` marks a counter hit (opponent was mid-attack): shows COUNTER!.
export function applyHit(fx, rng, attacker, defender, move, wasPunish) {
  const blocked = defender.state === 'block' || defender.blocking;
  let damage = move.damage;
  if (blocked) damage = Math.max(1, Math.round(move.damage * BLOCK.chipRatio));
  defender.hp = Math.max(0, defender.hp - damage);
  attacker.meter = Math.min(100, attacker.meter + (move.meterGain || 0));
  defender.meter = Math.min(100, defender.meter + 4);

  const impactX = defender.x - defender.facing * (defender.def.width / 2 - 6);
  const impactY = defender.y - defender.def.height * 0.62;
  const big = move.damage >= 12 || move.kind === 'special';
  spawnSpark(fx, rng, impactX, impactY, big);
  spawnDamageNumber(fx, impactX, impactY - 46, blocked ? `-${damage} BLOCK` : `-${damage}`, big, blocked ? '#9fd8ff' : '#ffd23e');
  if (wasPunish) showBanner(fx, 'COUNTER!', '', 46, '#ff5a1f');
  if (move.kind === 'special') showBanner(fx, 'SPECIAL!', move.name.toUpperCase(), 60, '#ffd23e');

  fx.hitstop = move.hitstop;
  fx.shake = big ? 9 : 5;
  defender.flash = 4;
  defender.recoil = 10;
  defender.vx = attacker.facing * move.knockback * (blocked ? 0.4 : 1);

  if (blocked) {
    defender.state = 'blockstun'; defender.stateFrame = 0;
    defender.stunFrames = BLOCK.blockstunBase + move.hitstop;
    return 'blocked';
  }
  defender.state = 'hit'; defender.stateFrame = 0;
  defender.stunFrames = 10 + move.hitstop;
  if (defender.hp <= 0) return 'ko';
  return 'hit';
}

export function spawnProjectile(fx, owner, move) {
  const startX = owner.x + owner.facing * (owner.def.width / 2 + 14);
  const startY = owner.y - owner.def.height * 0.58;
  fx.projectiles.push({
    x: startX, y: startY,
    vx: owner.facing * move.projectileSpeed,
    owner, damage: move.damage, knockback: move.knockback,
    hitstop: move.hitstop, trail: [{ x: startX, y: startY }],
    color: owner.defId === 'rivet' ? '#37e0d4' : '#ff8c2e',
    life: 0,
  });
}

// One fixed frame of effects. During hitstop the world freezes but sparks
// keep sparkling for exactly the hitstop frames, then resume.
export function stepEffects(fx) {
  if (fx.hitstop > 0) fx.hitstop -= 1;
  if (fx.shake > 0) fx.shake -= 1;
  for (const s of fx.sparks) {
    s.life += 1;
    if (s.kind === 'shard') { s.x += s.vx; s.y += s.vy; s.vy += 0.35; s.vx *= 0.96; }
    if (s.kind === 'ring') s.size += 5;
  }
  fx.sparks = fx.sparks.filter((s) => s.life < s.maxLife);
  for (const n of fx.numbers) { n.life += 1; n.y -= 1.6; }
  fx.numbers = fx.numbers.filter((n) => n.life < n.maxLife);
  if (fx.banner) {
    fx.banner.life += 1;
    if (fx.banner.life >= fx.banner.maxLife) fx.banner = null;
  }
  for (const p of fx.projectiles) {
    p.life += 1;
    p.x += p.vx;
    p.trail.push({ x: p.x, y: p.y });
    if (p.trail.length > 14) p.trail.shift();
  }
  fx.projectiles = fx.projectiles.filter((p) => p.life < 120 && p.x > -40 && p.x < 1320);
}
