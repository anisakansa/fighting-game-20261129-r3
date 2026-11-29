// main.js — Scrap Brawl: two junkyard robots, best of 3.
// One job: own the game state machine (title -> fight -> round end ->
// match end), step it one fixed 60 fps frame at a time, and render it.
// Deterministic: a seeded rng plus a frame counter. No wall clock
// (no Date, no performance.now) and no Math.random in game logic.
// With ?shot=cover|range|special|ko&seed=N the demo driver (demo.js) runs
// the real game with scripted inputs and freezes it for a screenshot.
import { makeRng } from './rng.js';
import { ROUND_START_GAP } from './moves.js';
import {
  createFighter, resetForRound, startMove, startBlock, stopBlock,
  stepFighter, attackIsActive, separateBodies,
} from './fighter.js';
import {
  createEffects, applyHit, spawnProjectile, stepEffects, showBanner,
} from './combat.js';
import { buildStageDecor, drawStage } from './stage.js';
import { drawFighter, drawEffects, drawHUD, drawTitle, drawMatchEnd } from './render.js';
import {
  createInput, attachInput, fighterIntent, endFrameInput, startPressed,
  P1_KEYS, P2_KEYS,
} from './input.js';
import { createAudio, unlockAudio, playHit, playBlock, playJump, playKO, playSpecial } from './audio.js';
import { runShot } from './demo.js';

export const ARENA = { left: 60, right: 1220 };
export const GROUND_Y = 622;

export function createGame(seed) {
  const rng = makeRng(seed);
  const game = {
    seed,
    rng,
    decor: buildStageDecor(seed),
    fighters: [
      createFighter('bolt', 640 - ROUND_START_GAP / 2, 1, GROUND_Y),
      createFighter('rivet', 640 + ROUND_START_GAP / 2, -1, GROUND_Y),
    ],
    fx: createEffects(),
    phase: 'title',
    round: 1,
    timer: 60,
    timerFrame: 0,
    roundEndTimer: 0,
    frame: 0,
    audio: createAudio(),
    dashTap: { p1: { dir: 0, frame: -99 }, p2: { dir: 0, frame: -99 } },
  };
  return game;
}

function startRound(game) {
  const [a, b] = game.fighters;
  resetForRound(a, 640 - ROUND_START_GAP / 2, 1);
  resetForRound(b, 640 + ROUND_START_GAP / 2, -1);
  game.fx = createEffects();
  game.timer = 60; game.timerFrame = 0; game.roundEndTimer = 0;
  game.phase = 'fight';
  showBanner(game.fx, 'FIGHT!', `ROUND ${game.round}`, 55, '#ffd23e');
}

function startMatch(game) {
  game.fighters[0].roundsWon = 0;
  game.fighters[1].roundsWon = 0;
  game.round = 1;
  startRound(game);
}

function endRound(game, winner, loser, reason) {
  // A draw replays the round: nobody takes a pip.
  if (reason !== 'draw') winner.roundsWon += 1;
  loser.state = 'down'; loser.stateFrame = 0; loser.down = true; loser.vx = 0;
  winner.winPose = true; winner.state = 'idle'; winner.stateFrame = 0;
  game.phase = 'roundEnd';
  game.roundEndTimer = 0;
  if (reason === 'ko') {
    showBanner(game.fx, 'K.O.!', `${winner.def.name} TAKES THE ROUND`, 110, '#ff5a1f');
    playKO(game.audio);
  } else if (reason === 'time') {
    showBanner(game.fx, 'TIME!', `${winner.def.name} TAKES THE ROUND`, 110, '#ffd23e');
  } else {
    showBanner(game.fx, 'DRAW!', 'ROUND REPLAYED', 90, '#ffffff');
  }
}

// Double-tap of a direction = dash. Tracked per fighter on the frame counter.
function resolveDash(game, who, intent) {
  const tap = game.dashTap[who];
  let dash = false; let dashDir = 0;
  if (intent.leftPressed) {
    if (tap.dir === -1 && game.frame - tap.frame <= 14) { dash = true; dashDir = -1; }
    tap.dir = -1; tap.frame = game.frame;
  } else if (intent.rightPressed) {
    if (tap.dir === 1 && game.frame - tap.frame <= 14) { dash = true; dashDir = 1; }
    tap.dir = 1; tap.frame = game.frame;
  }
  intent.dash = dash; intent.dashDir = dashDir;
  return intent;
}

function applyIntent(game, f, intent, other) {
  if (intent.jump && f.state !== 'attack') playJump(game.audio);
  if (intent.blockHeld) {
    if (f.state === 'idle' || f.state === 'walk') startBlock(f);
  } else if (f.state === 'block') {
    stopBlock(f);
  }
  const attack = intent.special ? 'special'
    : intent.heavy ? 'heavy'
    : intent.projectile ? 'projectile'
    : intent.kick ? 'kick'
    : intent.jab ? 'jab' : null;
  if (attack) {
    if (f.state === 'block') stopBlock(f);
    const started = startMove(f, attack);
    if (started && attack === 'special') playSpecial(game.audio);
  }
}

// One fixed frame of the fight. Intents are per-fighter objects shaped like
// fighterIntent() returns. Pure game logic: no DOM, no clock.
export function stepGame(game, intent1, intent2) {
  if (game.phase === 'title' || game.phase === 'matchEnd') return;
  game.frame += 1;

  if (game.phase === 'roundEnd') {
    stepEffects(game.fx);
    game.roundEndTimer += 1;
    if (game.roundEndTimer >= 150) {
      const [a, b] = game.fighters;
      if (a.roundsWon >= 2 || b.roundsWon >= 2) {
        game.phase = 'matchEnd';
      } else {
        game.round += 1;
        startRound(game);
      }
    }
    return;
  }

  // Fight phase.
  if (game.fx.hitstop > 0) { stepEffects(game.fx); return; }

  game.timerFrame += 1;
  if (game.timerFrame >= 60) {
    game.timerFrame = 0;
    game.timer -= 1;
    if (game.timer <= 0) {
      const [a, b] = game.fighters;
      if (a.hp === b.hp) { endRound(game, a, b, 'draw'); return; }
      const winner = a.hp > b.hp ? a : b;
      endRound(game, winner, winner === a ? b : a, 'time');
      return;
    }
  }

  const [a, b] = game.fighters;
  // Face the opponent whenever free to turn.
  for (const [f, o] of [[a, b], [b, a]]) {
    if (['idle', 'walk', 'block', 'dash'].includes(f.state)) f.facing = o.x >= f.x ? 1 : -1;
  }

  resolveDash(game, 'p1', intent1);
  resolveDash(game, 'p2', intent2);
  applyIntent(game, a, intent1, b);
  applyIntent(game, b, intent2, a);
  stepFighter(a, intent1, ARENA);
  stepFighter(b, intent2, ARENA);
  separateBodies(a, b);
  for (const f of [a, b]) {
    if (f.x < ARENA.left + f.def.width / 2) f.x = ARENA.left + f.def.width / 2;
    if (f.x > ARENA.right - f.def.width / 2) f.x = ARENA.right - f.def.width / 2;
  }

  // Resolve strikes that are in their active frames.
  for (const [attacker, defender] of [[a, b], [b, a]]) {
    if (attacker.state !== 'attack' || !attacker.move) continue;
    if (attacker.moveId === 'projectile' && attacker.stateFrame === attacker.move.startup + 1 && !attacker.projectileSpawned) {
      attacker.projectileSpawned = true;
      spawnProjectile(game.fx, attacker, attacker.move);
      continue;
    }
    if (attacker.move.kind === 'projectile') continue;
    if (!attackIsActive(attacker) || attacker.hasHit) continue;
    const gap = Math.abs(attacker.x - defender.x);
    const reach = attacker.move.reach + defender.def.width / 2;
    const heightOk = Math.abs(attacker.y - defender.y) < 240;
    if (gap > reach || !heightOk) continue;
    attacker.hasHit = true;
    const wasPunish = defender.state === 'attack';
    const result = applyHit(game.fx, game.rng, attacker, defender, attacker.move, wasPunish);
    playHit(game.audio, attacker.move.damage >= 12);
    if (result === 'blocked') playBlock(game.audio);
    if (result === 'ko') { endRound(game, attacker, defender, 'ko'); return; }
  }

  // Projectile collisions.
  for (const p of [...game.fx.projectiles]) {
    const defender = p.owner === a ? b : a;
    const dx = Math.abs(p.x - defender.x);
    const dy = Math.abs(p.y - (defender.y - defender.def.height * 0.55));
    if (dx < defender.def.width / 2 + 12 && dy < 130 && defender.state !== 'down') {
      game.fx.projectiles = game.fx.projectiles.filter((q) => q !== p);
      const pseudo = {
        damage: p.damage, knockback: p.knockback, hitstop: p.hitstop,
        kind: 'projectile', name: 'Spark Spray', meterGain: 0,
      };
      const result = applyHit(game.fx, game.rng, p.owner, defender, pseudo, false);
      playHit(game.audio, false);
      if (result === 'ko') { endRound(game, p.owner, defender, 'ko'); return; }
    }
  }

  stepEffects(game.fx);
}

// ---- rendering ----

export function renderGame(ctx, game) {
  ctx.clearRect(0, 0, 1280, 720);
  drawStage(ctx, game.decor, game.frame);
  ctx.save();
  if (game.fx.shake > 0) {
    const s = game.fx.shake;
    const ox = Math.sin(game.frame * 12.9898) * s * 0.6;
    const oy = Math.cos(game.frame * 7.233) * s * 0.5;
    ctx.translate(ox, oy);
  }
  const [a, b] = game.fighters;
  drawFighter(ctx, a, game.frame);
  drawFighter(ctx, b, game.frame);
  drawEffects(ctx, game.fx, game.frame);
  drawSpecialAura(ctx, game);
  ctx.restore();
  if (game.phase === 'title') {
    drawHUD(ctx, { ...game, banner: null });
    drawTitle(ctx, game);
  } else if (game.phase === 'matchEnd') {
    drawHUD(ctx, { ...game, banner: game.fx.banner });
    drawMatchEnd(ctx, game);
  } else {
    drawHUD(ctx, { ...game, banner: game.fx.banner });
  }
}

// Magnet rings + pull streaks while a special is in its active frames.
function drawSpecialAura(ctx, game) {
  for (const f of game.fighters) {
    if (f.state !== 'attack' || f.moveId !== 'special') continue;
    if (f.stateFrame <= f.move.startup) continue;
    const cx = f.x + f.facing * 120;
    const cy = f.y - f.def.height * 0.55;
    const t = f.stateFrame - f.move.startup;
    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = f.defId === 'bolt' ? '#ffd23e' : '#37e0d4';
    ctx.lineWidth = 6;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(cx, cy, 30 + t * 14 + i * 26, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + t * 0.15;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * 150, cy + Math.sin(ang) * 150);
      ctx.lineTo(cx + Math.cos(ang) * 70, cy + Math.sin(ang) * 70);
      ctx.stroke();
    }
    ctx.restore();
  }
}

// ---- boot ----

function boot() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const params = new URLSearchParams(window.location.search);
  const seed = Number.parseInt(params.get('seed') || '7', 10) || 7;
  const shot = params.get('shot');
  const game = createGame(seed);
  window.__game = game;

  if (shot) {
    // Screenshot mode: run the scripted demo, render once, freeze.
    game.phase = 'fight';
    try {
      runShot(game, shot, stepGame);
    } catch (err) {
      window.__shotError = String(err);
    }
    renderGame(ctx, game);
    window.__shotReady = true;
    return;
  }

  const input = createInput();
  attachInput(input, canvas);
  window.addEventListener('keydown', () => unlockAudio(game.audio));
  canvas.addEventListener('click', () => unlockAudio(game.audio));

  function frame() {
    if (game.phase === 'title' || game.phase === 'matchEnd') {
      if (startPressed(input)) {
        if (game.phase === 'title') startMatch(game);
        else { game.phase = 'title'; }
      }
    } else {
      const i1 = fighterIntent(input, P1_KEYS);
      const i2 = fighterIntent(input, P2_KEYS);
      stepGame(game, i1, i2);
    }
    renderGame(ctx, game);
    endFrameInput(input);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

boot();
