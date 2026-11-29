// demo.js — scripted demo driver for screenshots.
// One job: drive the REAL game with scripted inputs for a fixed number of
// frames, then freeze it at the exact moment a shot needs. Every screenshot
// is a render of the real game state — no editing, no compositing.
// Intents use the same shape fighterIntent() returns in input.js.
import { MOVES } from './moves.js';
import { applyHit } from './combat.js';

const IDLE = {
  left: false, right: false, jump: false, dash: false, dashDir: 0,
  blockHeld: false, jab: false, kick: false, heavy: false,
  projectile: false, special: false, leftPressed: false, rightPressed: false,
};
const intent = (patch) => ({ ...IDLE, ...patch });

export const SHOTS = {
  // COVER: Bolt's wrecking-ball heavy lands on Rivet's guard — big starburst
  // spark, Rivet recoiling in blockstun, health bar already showing damage
  // from the jab and kick that came before. Never a "FIGHT!" screen.
  cover: {
    frames: 118,
    setup() {},
    at(frame) {
      // Hitstop freezes frames, so attacks end 2-3 frames later than their
      // raw totals: walk back in 89-99, heavy only once the kick is done.
      const p1 = intent({ right: frame <= 37 || (frame >= 89 && frame <= 99) });
      const p2 = intent({ left: frame <= 37, blockHeld: frame >= 84 });
      if (frame === 38) p1.jab = true;
      if (frame === 58) p1.kick = true;
      if (frame === 100) p1.heavy = true;
      return { p1, p2 };
    },
  },
  // RANGE: Rivet's Spark Spray mid-flight with a long trail while Bolt
  // double-tap dashes in. Shows a ranged move with real reach.
  range: {
    frames: 46,
    setup() {},
    at(frame) {
      const p1 = intent({ right: frame <= 30 });
      const p2 = intent({});
      if (frame === 21) p2.projectile = true;
      if (frame === 42 || frame === 45) { p1.right = true; p1.rightPressed = true; }
      return { p1, p2 };
    },
  },
  // SPECIAL: Bolt's Magnet Slam connects — big effect, damage number,
  // SPECIAL! banner. Bolt's meter is full because the demo starts him
  // charged; the special itself is the real move, resolved by combat.js.
  special: {
    frames: 62,
    setup(game) { game.fighters[0].meter = 100; },
    at(frame) {
      const p1 = intent({ right: frame <= 40 });
      const p2 = intent({ left: frame <= 30 });
      if (frame === 41) p1.special = true;
      return { p1, p2 };
    },
  },
  // KO: Rivet is softened through the real damage pipeline, then Bolt's
  // heavy finishes the round — K.O. banner, Rivet down smoking, Bolt in
  // victory pose, round pip filled.
  ko: {
    frames: 100,
    setup(game) {
      const [bolt, rivet] = game.fighters;
      for (let i = 0; i < 6; i++) applyHit(game.fx, game.rng, bolt, rivet, MOVES.bolt.jab, false);
      for (let i = 0; i < 3; i++) applyHit(game.fx, game.rng, bolt, rivet, MOVES.bolt.heavy, false);
      game.fx.sparks = []; game.fx.numbers = []; game.fx.banner = null;
      game.fx.hitstop = 0; game.fx.shake = 0;
      rivet.state = 'idle'; rivet.stateFrame = 0; rivet.vx = 0;
      rivet.recoil = 0; rivet.flash = 0;
      bolt.state = 'idle'; bolt.stateFrame = 0; bolt.vx = 0;
    },
    at(frame) {
      const p1 = intent({ right: frame <= 37 });
      const p2 = intent({ left: frame <= 37 });
      if (frame === 38) p1.heavy = true;
      return { p1, p2 };
    },
  },
};

// Run one shot: simulate its scripted frames on the live game, then stop.
// Returns the frozen game.
export function runShot(game, shotName, stepGame) {
  const shot = SHOTS[shotName];
  if (!shot) throw new Error(`unknown shot: ${shotName}`);
  if (shot.setup) shot.setup(game);
  game.trace = [];
  for (let frame = 0; frame < shot.frames; frame++) {
    const { p1, p2 } = shot.at(frame);
    stepGame(game, p1, p2);
    game.trace.push({
      frame, gap: Math.round(Math.abs(game.fighters[0].x - game.fighters[1].x)),
      p1x: Math.round(game.fighters[0].x), p1state: game.fighters[0].state,
      p1sf: game.fighters[0].stateFrame, p1move: game.fighters[0].moveId,
      p2x: Math.round(game.fighters[1].x), p2state: game.fighters[1].state,
      p2hp: game.fighters[1].hp, hitstop: game.fx.hitstop,
    });
  }
  return game;
}
