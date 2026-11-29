[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/anisakansa/fighting-game-20261129-r3/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/anisakansa/fighting-game-20261129-r3/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

# Scrap Brawl — Bolt vs Rivet

A complete two-player fighting game that runs offline in a desktop browser.
Two junkyard robots duel at dusk in a best-of-3: **BOLT**, a bulky
rust-orange bruiser with a wrecking-ball fist, against **RIVET**, a slim
teal-chrome striker with a spark-spray gun.

## How to play

Open `game/index.html` in desktop Chrome (or serve `game/` with any static
server). No network, no build step, no files outside `game/`.

| | P1 — BOLT | P2 — RIVET |
|---|---|---|
| Move | A / D | ← / → (double-tap to dash) |
| Jump | W | ↑ |
| Block | S (hold — shows a shield) | ↓ (hold) |
| Jab | F | , or 1 |
| Kick | V | 2 |
| Heavy | G — Wrecking Ball, long reach, slow recovery | . or 3 — Pile Driver |
| Projectile | H — Scrap Toss | / — Spark Spray (long trail) |
| Special | J — Magnet Slam (needs a full meter) | Right Shift — Overdrive Rush |

Rounds last 60 seconds; first to 2 rounds takes the scrap. Click START or
press Enter to fight, REMATCH to run it back.

## Depth

Every move has its own reach, startup and recovery (see `game/src/moves.js`):
Bolt hits far and hard but recovers slowly; Rivet hits fast and often but
lightly. Hits freeze the action for a few frames, land a big starburst
spark, pop a damage number, and shake the screen; punishing an opponent
mid-attack flashes COUNTER!. Blocking cuts a hit to chip damage and shows
a shield. The game is deterministic: a seeded RNG plus a frame counter —
no wall clock, no unseeded random.

## Shots

The four screenshots in `screenshots/` are real renders of the game,
staged by the demo driver in `game/src/demo.js`, which plays the real game
with scripted inputs and freezes it at the exact moment:

1. `01-cover.jpg` — Bolt's heavy lands on Rivet's guard, big spark.
2. `02-range.jpg` — Rivet's Spark Spray mid-flight, Bolt dashing in.
3. `03-special.jpg` — Bolt's Magnet Slam, SPECIAL! banner.
4. `04-ko.jpg` — K.O., Rivet down smoking, Bolt's victory pose.

## Files

- `game/src/main.js` — state machine, fixed-step loop, rendering glue
- `game/src/fighter.js` — one robot's body and state
- `game/src/moves.js` — the move table (reach / recovery per move)
- `game/src/combat.js` — hits, sparks, damage numbers, hitstop, shake
- `game/src/stage.js` — the junkyard arena at dusk
- `game/src/render.js` — robots, HUD, effects
- `game/src/input.js` — keyboard and mouse input
- `game/src/audio.js` — WebAudio bleeps, no audio files
- `game/src/demo.js` — scripted demo driver for screenshots
- `game/src/rng.js` — seeded deterministic RNG
- `main.ts` — hands the game in: copies `game/` + `screenshots/` to
  `/output` and writes `dossier.json` with the vendored make.fun library

## License

MIT — see `LICENSE`.
