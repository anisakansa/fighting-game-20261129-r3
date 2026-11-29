// Scrap Brawl screenshot runner: serves game/ on localhost, renders the 4
// staged shots (?shot=cover|range|special|ko) from the real game in headless
// Chromium, and saves them as JPEGs straight into screenshots/.
// Also used for playtests: --playtest drives scripted key presses.
import { chromium } from '/home/hatch/workspace/tools/makefun/node_modules/playwright-core/index.mjs';
import { createServer } from 'node:http';
import { readFileSync, existsSync, writeFileSync } from 'node:fs';
import { join, extname } from 'node:path';

const REPO = '/home/hatch/workspace/repos/fighting-game-20261129-r3';
const GAME = join(REPO, 'game');
const OUT = join(REPO, 'screenshots');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };

const server = createServer((req, res) => {
  const path = decodeURIComponent(req.url.split('?')[0]);
  if (path === '/favicon.ico') { res.writeHead(204); res.end(); return; }
  const file = join(GAME, path === '/' ? 'index.html' : path);
  if (!file.startsWith(GAME) || !existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': MIME[extname(file)] || 'application/octet-stream' });
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(8902, r));

const browser = await chromium.launch({
  executablePath: '/home/hatch/.cache/ms-playwright/chromium-1187/chrome-linux/chrome',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
const shots = [
  ['cover', '01-cover.jpg'],
  ['range', '02-range.jpg'],
  ['special', '03-special.jpg'],
  ['ko', '04-ko.jpg'],
];
let failed = false;
for (const [shot, name] of shots) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('requestfailed', (r) => { if (!r.url().endsWith('/favicon.ico')) errors.push(`request failed: ${r.url()}`); });
  await page.goto(`http://localhost:8902/?shot=${shot}&seed=7`, { waitUntil: 'load', timeout: 60000 });
  await page.waitForTimeout(1200);
  const state = await page.evaluate(() => ({
    ready: window.__shotReady ?? null,
    error: window.__shotError ?? null,
    phase: window.__game?.phase,
    hp: window.__game?.fighters.map((f) => f.hp),
    rounds: window.__game?.fighters.map((f) => f.roundsWon),
    banner: window.__game?.fx.banner?.text ?? null,
    sparks: window.__game?.fx.sparks.length,
    projectiles: window.__game?.fx.projectiles.length,
    numbers: window.__game?.fx.numbers.map((n) => n.text),
  }));
  console.log(`${name}:`, JSON.stringify(state));
  if (state.error) { console.log(`  SHOT ERROR: ${state.error}`); failed = true; }
  await page.screenshot({ path: join(OUT, name), type: 'jpeg', quality: 82 });
  console.log(`  errors=${errors.length}`);
  for (const e of errors) console.log(`  - ${e}`);
  if (errors.length) failed = true;
  await page.close();
}
await browser.close();
server.close();
if (failed) { console.log('SHOTS WITH ERRORS'); process.exit(1); }
console.log('ALL SHOTS CLEAN');
