// rng.js — seeded deterministic random for Scrap Brawl.
// One job: a small repeatable PRNG. No Math.random, no wall clock anywhere
// in the game: every number the game needs comes from a seed in the URL
// (?seed=) or the default seed, so two runs with the same seed play alike.
export function makeRng(seed) {
  let a = seed >>> 0;
  if (a === 0) a = 0x9e3779b9;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Integer in [min, max] from a rng function.
export function rngInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

// Pick one element from an array using a rng function.
export function rngPick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}
