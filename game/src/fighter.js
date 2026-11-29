// fighter.js — one robot's body and state.
// One job: hold a fighter's state (position, health, meter, current action)
// and step it one fixed frame. Rendering lives in render.js; hit math lives
// in combat.js; this file only moves bodies and tracks what they are doing.
import { MOVES, WALK_SPEED, DASH_SPEED, DASH_FRAMES, JUMP_SPEED, GRAVITY } from './moves.js';

export const FIGHTER_DEFS = {
  bolt: {
    id: 'bolt', name: 'BOLT', title: 'Wrecking-Ball Bruiser',
    width: 150, height: 400, weight: 'bulky',
    body: '#c85a17', bodyDark: '#8a3a0c', bodyLight: '#ff8c2e',
    trim: '#ffd23e', accent: '#3a2a1a', eye: '#ffe9a8',
    walkSpeed: 3.6, jumpSpeed: 13.5,
  },
  rivet: {
    id: 'rivet', name: 'RIVET', title: 'Spark-Spray Striker',
    width: 96, height: 392, weight: 'slim',
    body: '#0f8a8a', bodyDark: '#075a5e', bodyLight: '#37e0d4',
    trim: '#e8f4ff', accent: '#123a44', eye: '#d8fbff',
    walkSpeed: 4.8, jumpSpeed: 15.5,
  },
};

export function createFighter(defId, x, facing, groundY) {
  const def = FIGHTER_DEFS[defId];
  return {
    def, defId,
    x, y: groundY, vx: 0, vy: 0, facing, groundY,
    hp: 100, meter: 0, roundsWon: 0,
    state: 'idle', stateFrame: 0,
    move: null, moveId: null, hasHit: false,
    blocking: false, onGround: true,
    dashing: 0, dashDir: 0,
    recoil: 0, flash: 0, down: false, winPose: false,
    walkPhase: 0,
  };
}

export function resetForRound(f, x, facing) {
  f.x = x; f.y = f.groundY; f.vx = 0; f.vy = 0; f.facing = facing;
  f.hp = 100; f.state = 'idle'; f.stateFrame = 0;
  f.move = null; f.moveId = null; f.hasHit = false;
  f.blocking = false; f.onGround = true; f.dashing = 0;
  f.recoil = 0; f.flash = 0; f.down = false; f.winPose = false;
}

// Try to start a move. Returns true when the move began.
export function startMove(f, moveId) {
  if (f.state === 'ko' || f.state === 'down' || !f.onGround) return false;
  if (f.state === 'attack' || f.state === 'hit' || f.state === 'blockstun') return false;
  const move = MOVES[f.defId][moveId];
  if (!move) return false;
  if (move.kind === 'special' && f.meter < (move.meterCost || 100)) return false;
  if (move.kind === 'special') f.meter = 0;
  f.move = move; f.moveId = moveId; f.hasHit = false; f.projectileSpawned = false;
  f.state = 'attack'; f.stateFrame = 0; f.blocking = false;
  return true;
}

export function startBlock(f) {
  if (f.state !== 'idle' && f.state !== 'walk') return;
  f.state = 'block'; f.stateFrame = 0; f.blocking = true;
}

export function stopBlock(f) {
  if (f.state === 'block') { f.state = 'idle'; f.stateFrame = 0; f.blocking = false; }
}

// One fixed frame of body motion. `input` is {left, right, jump, dash}
// already resolved for this fighter; attacks are driven by startMove.
export function stepFighter(f, input, arena) {
  f.stateFrame += 1;
  if (f.flash > 0) f.flash -= 1;
  if (f.recoil > 0) f.recoil -= 1;

  if (f.state === 'ko' || f.state === 'down') return;
  if (f.state === 'hit' || f.state === 'blockstun') {
    // Stagger: no control, small slide from the knockback already applied.
    f.x += f.vx; f.vx *= 0.82;
    if (f.stateFrame > (f.stunFrames || 10)) {
      f.state = 'idle'; f.stateFrame = 0;
    }
    clampToArena(f, arena);
    return;
  }
  if (f.state === 'attack') {
    const total = f.move.startup + f.move.active + f.move.recovery;
    if (f.moveId === 'special' && f.defId === 'rivet' && f.stateFrame > f.move.startup) {
      f.x += f.facing * 7; // Overdrive Rush carries Rivet forward.
    }
    if (f.stateFrame >= total) {
      f.state = 'idle'; f.stateFrame = 0; f.move = null; f.moveId = null;
    }
    clampToArena(f, arena);
    return;
  }

  // Blocking roots the fighter: no walking while the guard is up.
  if (f.state === 'block') { clampToArena(f, arena); return; }

  // Free movement.
  const speed = f.def.walkSpeed;
  let moving = false;
  if (input.dash && f.dashing === 0 && f.onGround) {
    f.dashing = DASH_FRAMES; f.dashDir = input.dashDir || (input.left ? -1 : 1);
  }
  if (f.dashing > 0) {
    f.dashing -= 1;
    f.x += f.dashDir * DASH_SPEED;
    f.state = 'dash'; moving = true;
  } else if (input.left) {
    f.x -= speed; f.state = 'walk'; moving = true;
  } else if (input.right) {
    f.x += speed; f.state = 'walk'; moving = true;
  } else if (f.state !== 'block') {
    f.state = 'idle';
  }
  if (moving) f.walkPhase += 1;
  if (input.jump && f.onGround) {
    f.vy = -f.def.jumpSpeed; f.onGround = false; f.state = 'jump';
  }
  if (!f.onGround) {
    f.vy += GRAVITY; f.y += f.vy;
    if (f.y >= f.groundY) { f.y = f.groundY; f.vy = 0; f.onGround = true; f.state = 'idle'; f.stateFrame = 0; }
  }
  clampToArena(f, arena);
}

function clampToArena(f, arena) {
  const half = f.def.width / 2;
  if (f.x < arena.left + half) f.x = arena.left + half;
  if (f.x > arena.right - half) f.x = arena.right - half;
}

// Is this fighter in the active frames of an attack right now?
export function attackIsActive(f) {
  if (f.state !== 'attack' || !f.move) return false;
  return f.stateFrame > f.move.startup && f.stateFrame <= f.move.startup + f.move.active;
}

// Push two fighters apart so their bodies never overlap.
export function separateBodies(a, b) {
  const minGap = (a.def.width + b.def.width) / 2 - 18;
  const gap = b.x - a.x;
  if (Math.abs(gap) >= minGap) return;
  const push = (minGap - Math.abs(gap)) / 2;
  const dir = gap >= 0 ? 1 : -1;
  a.x -= dir * push; b.x += dir * push;
}
