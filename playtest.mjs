// Scrap Brawl playtest: 15 checks driving the REAL game in headless Chromium
// with real key presses. Fails (exit 1) on any failed check or console error.
import { chromium } from '/home/hatch/workspace/tools/makefun/node_modules/playwright-core/index.mjs';
import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { join, extname } from 'node:path';

const GAME = '/home/hatch/workspace/repos/fighting-game-20261129-r3/game';
const MIME = { '.html': 'text/html', '.js': 'text/javascript' };
const server = createServer((req, res) => {
  const path = decodeURIComponent(req.url.split('?')[0]);
  if (path === '/favicon.ico') { res.writeHead(204); res.end(); return; }
  const file = join(GAME, path === '/' ? 'index.html' : path);
  if (!file.startsWith(GAME) || !existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': MIME[extname(file)] || 'application/octet-stream' });
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(8904, r));
const browser = await chromium.launch({
  executablePath: '/home/hatch/.cache/ms-playwright/chromium-1187/chrome-linux/chrome',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
page.on('requestfailed', (r) => errors.push(`request failed: ${r.url()}`));

const sleep = (ms) => page.waitForTimeout(ms);
const G = () => page.evaluate(() => {
  const g = window.__game;
  return {
    phase: g.phase, round: g.round, timer: g.timer,
    f: g.fighters.map((f) => ({
      x: Math.round(f.x), y: Math.round(f.y), hp: f.hp, meter: Math.round(f.meter),
      state: f.state, moveId: f.moveId, roundsWon: f.roundsWon,
    })),
    banner: g.fx.banner?.text ?? null,
    projectiles: g.fx.projectiles.length,
    sparks: g.fx.sparks.length,
  };
});
const results = [];
function check(name, ok, detail) {
  results.push({ name, ok: !!ok, detail: detail ?? '' });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
}
const set = (fn) => page.evaluate(fn);
// Poll until fn returns a truthy state (or timeout). Headless rAF can run
// slower than wall clock, so fixed sleeps under-wait.
async function waitFor(fn, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const v = await fn();
    if (v) return v;
    await sleep(150);
  }
  return null;
}

await page.goto('http://localhost:8904/', { waitUntil: 'load', timeout: 60000 });
await sleep(600);

// 1. Title screen shows.
let s = await G();
check('1 title screen', s.phase === 'title', s.phase);

// 2. Enter starts the fight.
await page.keyboard.press('Enter');
await sleep(400);
s = await G();
check('2 start fight', s.phase === 'fight' && s.banner === 'FIGHT!', `${s.phase} / ${s.banner}`);

// 3. P1 walks right (A/D).
const x0 = (await G()).f[0].x;
await page.keyboard.down('d'); await sleep(500); await page.keyboard.up('d');
s = await G();
check('3 P1 walk right', s.f[0].x > x0 + 30, `${x0} -> ${s.f[0].x}`);

// 4. P1 jumps (W) and lands.
await page.keyboard.press('w');
await sleep(250);
const midJump = await G();
await sleep(900);
s = await G();
check('4 P1 jump + land', midJump.f[0].y < 622 && s.f[0].y === 622, `mid y=${midJump.f[0].y} end y=${s.f[0].y}`);

// 5. P1 block (S hold) shows shield state.
await page.keyboard.down('s'); await sleep(300);
s = await G();
check('5 P1 block', s.f[0].state === 'block', s.f[0].state);
await page.keyboard.up('s'); await sleep(200);

// 6. P1 jab (F) executes.
await page.keyboard.press('f');
await sleep(120);
s = await G();
check('6 P1 jab', s.f[0].moveId === 'jab' || s.f[0].state === 'attack', `${s.f[0].state}/${s.f[0].moveId}`);
await sleep(600);

// 7. P1 kick (V) executes.
await page.keyboard.press('v');
await sleep(150);
s = await G();
check('7 P1 kick', s.f[0].moveId === 'kick' || s.f[0].state === 'attack', `${s.f[0].state}/${s.f[0].moveId}`);
await sleep(700);

// 8. P1 heavy (G) executes.
await page.keyboard.press('g');
await sleep(250);
s = await G();
check('8 P1 heavy', s.f[0].moveId === 'heavy', `${s.f[0].state}/${s.f[0].moveId}`);
await sleep(1200);

// 9. P1 projectile (H) spawns a projectile. Headless rAF can lag, so the
// heavy before it may still be finishing: retry the press until it lands.
let proj = null;
for (let attempt = 0; attempt < 4 && !proj; attempt++) {
  await page.keyboard.press('h');
  proj = await waitFor(async () => {
    const t = await G();
    return (t.projectiles >= 1 || t.f[0].moveId === 'projectile') ? t : null;
  }, 900);
}
s = proj || (await G());
check('9 P1 projectile', !!proj, `projectiles=${s.projectiles} move=${s.f[0].moveId}`);
await sleep(900);

// 10. P1 special (J) with a full meter executes.
await set(() => { window.__game.fighters[0].meter = 100; });
await page.keyboard.press('j');
await sleep(350);
s = await G();
check('10 P1 special', s.f[0].moveId === 'special' || s.banner === 'SPECIAL!', `${s.f[0].state}/${s.f[0].moveId} banner=${s.banner}`);
await sleep(1200);

// 11. P2 moves + attacks (arrows, comma jab, period heavy, slash spray).
const rx0 = (await G()).f[1].x;
await page.keyboard.down('ArrowLeft'); await sleep(400); await page.keyboard.up('ArrowLeft');
s = await G();
const p2moved = s.f[1].x < rx0 - 20;
await page.keyboard.press('ArrowUp'); await sleep(1100); // land first: no air attacks
await page.keyboard.press(','); await sleep(150);
s = await G();
const p2jab = s.f[1].moveId === 'jab' || s.f[1].state === 'attack';
await sleep(500);
await page.keyboard.press('.'); await sleep(200);
s = await G();
const p2heavy = s.f[1].moveId === 'heavy' || s.f[1].state === 'attack';
await sleep(800);
await page.keyboard.press('/'); await sleep(350);
s = await G();
const p2spray = s.projectiles >= 1 || s.f[1].moveId === 'projectile';
await sleep(700);
check('11 P2 move+jab+heavy+spray', p2moved && p2jab && p2heavy && p2spray, `moved=${p2moved} jab=${p2jab} heavy=${p2heavy} spray=${p2spray}`);

// 12. KO ends the round with a winner + round pip.
await sleep(1200); // let any projectile/hitstun settle
await set(() => {
  const g = window.__game;
  g.fighters[1].hp = 5;
  g.fighters[0].x = g.fighters[1].x - 120; g.fighters[0].facing = 1;
  for (const f of g.fighters) { f.state = 'idle'; f.stateFrame = 0; f.move = null; f.moveId = null; f.vx = 0; }
});
await page.keyboard.press('g');
s = await waitFor(async () => { const t = await G(); return t.phase === 'roundEnd' ? t : null; }, 4000);
check('12 KO round end', s && s.banner === 'K.O.!' && s.f[0].roundsWon === 1, s ? `${s.phase} banner=${s.banner} pips=${s.f[0].roundsWon}` : 'never reached roundEnd');

// 13. Round 2 starts after the round-end pause.
s = await waitFor(async () => { const t = await G(); return t.phase === 'fight' && t.round === 2 ? t : null; }, 8000);
check('13 round 2 starts', s && s.f[1].hp === 100, s ? `${s.phase} round=${s.round} hp=${s.f[1].hp}` : 'round 2 never started');

// 14. Timer expiry ends the round (TIME!) — P2 ahead on HP takes it, so
// the match goes to a deciding round 3 (P1 took round 1, P2 takes round 2).
await set(() => { window.__game.timer = 2; window.__game.timerFrame = 0; window.__game.fighters[0].hp = 60; window.__game.fighters[1].hp = 80; });
s = await waitFor(async () => { const t = await G(); return t.phase === 'roundEnd' ? t : null; }, 8000);
check('14 timer expiry', s && s.banner === 'TIME!', s ? `${s.phase} banner=${s.banner}` : 'no round end');
s = await waitFor(async () => { const t = await G(); return t.phase === 'fight' && t.round === 3 ? t : null; }, 8000);
check('14b round 3 starts', !!s, s ? `${s.phase} round=${s.round}` : 'round 3 never started');

// 15. Match end (second round win) + rematch returns to title, then fight.
await sleep(800);
await set(() => {
  const g = window.__game;
  g.fighters[1].hp = 5;
  g.fighters[0].x = g.fighters[1].x - 120; g.fighters[0].facing = 1;
  for (const f of g.fighters) { f.state = 'idle'; f.stateFrame = 0; f.move = null; f.moveId = null; f.vx = 0; }
});
await page.keyboard.press('g');
s = await waitFor(async () => { const t = await G(); return t.phase === 'matchEnd' ? t : null; }, 10000);
const atMatchEnd = !!s;
await page.keyboard.press('Enter'); // -> title
await sleep(500);
s = await G();
const atTitle = s.phase === 'title';
await page.keyboard.press('Enter'); // -> fight
await sleep(500);
s = await G();
check('15 match end + rematch', atMatchEnd && atTitle && s.phase === 'fight', `matchEnd=${atMatchEnd} title=${atTitle} fight=${s.phase}`);

// No console errors.
check('0 no console/page errors', errors.length === 0, errors.slice(0, 3).join(' | '));

const failed = results.filter((r) => !r.ok);
console.log(`\nPLAYTEST ${results.length - failed.length}/${results.length} PASS`);
await browser.close();
server.close();
process.exit(failed.length ? 1 : 0);
