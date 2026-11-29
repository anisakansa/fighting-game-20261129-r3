// moves.js — the move table for Scrap Brawl.
// One job: every attack both robots can throw, with reach and recovery that
// are clearly different per move, so the match-up can be learned: BOLT hits
// far and hard but recovers slowly; RIVET hits fast and often but lightly.
// Ranges are in pixels from the attacker's chest; damage is HP out of 100.
export const MOVES = {
  bolt: {
    jab: {
      id: 'jab', name: 'Scrap Jab', kind: 'strike',
      reach: 105, startup: 5, active: 3, recovery: 9,
      damage: 6, knockback: 7, hitstop: 4, meterGain: 7,
    },
    kick: {
      id: 'kick', name: 'Rust Kick', kind: 'strike',
      reach: 130, startup: 9, active: 4, recovery: 14,
      damage: 9, knockback: 11, hitstop: 5, meterGain: 9,
    },
    heavy: {
      id: 'heavy', name: 'Wrecking Ball', kind: 'strike',
      reach: 185, startup: 15, active: 5, recovery: 26,
      damage: 16, knockback: 20, hitstop: 6, meterGain: 14,
    },
    projectile: {
      id: 'projectile', name: 'Scrap Toss', kind: 'projectile',
      reach: 0, startup: 12, active: 2, recovery: 18,
      damage: 8, knockback: 9, hitstop: 4, meterGain: 10,
      projectileSpeed: 7,
    },
    special: {
      id: 'special', name: 'Magnet Slam', kind: 'special',
      reach: 220, startup: 18, active: 6, recovery: 30,
      damage: 20, knockback: 26, hitstop: 6, meterGain: 0,
      meterCost: 100,
    },
  },
  rivet: {
    jab: {
      id: 'jab', name: 'Needle Jab', kind: 'strike',
      reach: 85, startup: 3, active: 2, recovery: 6,
      damage: 4, knockback: 5, hitstop: 4, meterGain: 8,
    },
    kick: {
      id: 'kick', name: 'Chrome Kick', kind: 'strike',
      reach: 110, startup: 7, active: 3, recovery: 11,
      damage: 7, knockback: 9, hitstop: 5, meterGain: 9,
    },
    heavy: {
      id: 'heavy', name: 'Pile Driver', kind: 'strike',
      reach: 135, startup: 12, active: 4, recovery: 20,
      damage: 12, knockback: 15, hitstop: 5, meterGain: 12,
    },
    projectile: {
      id: 'projectile', name: 'Spark Spray', kind: 'projectile',
      reach: 0, startup: 10, active: 2, recovery: 14,
      damage: 5, knockback: 6, hitstop: 4, meterGain: 10,
      projectileSpeed: 10,
    },
    special: {
      id: 'special', name: 'Overdrive Rush', kind: 'special',
      reach: 260, startup: 10, active: 10, recovery: 24,
      damage: 18, knockback: 22, hitstop: 6, meterGain: 0,
      meterCost: 100,
    },
  },
};

// Block: holding block cuts an incoming hit to chip damage and shows a
// shield. Blockstun frames scale with the blocked move's hitstop.
export const BLOCK = { chipRatio: 0.15, blockstunBase: 8 };

// How far apart the robots stand when a round opens.
export const ROUND_START_GAP = 460;
// Walk and dash speeds, pixels per frame (60 fps fixed step).
export const WALK_SPEED = 4.2;
export const DASH_SPEED = 11;
export const DASH_FRAMES = 9;
// Jump physics, pixels per frame.
export const JUMP_SPEED = 15;
export const GRAVITY = 0.9;
