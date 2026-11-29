// One-off debug probe: load a shot and dump fighter state.
import { chromium } from '/home/hatch/workspace/tools/makefun/node_modules/playwright-core/index.mjs';
import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { join, extname } from 'node:path';

const GAME = '/home/hatch/workspace/repos/fighting-game-20261129-r3/game';
const MIME = { '.html': 'text/html', '.js': 'text/javascript' };
const server = createServer((req, res) => {
  const path = decodeURIComponent(req.url.split('?')[0]);
  const file = join(GAME, path === '/' ? 'index.html' : path);
  if (!file.startsWith(GAME) || !existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': MIME[extname(file)] || 'application/octet-stream' });
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(8903, r));
const browser = await chromium.launch({
  executablePath: '/home/hatch/.cache/ms-playwright/chromium-1187/chrome-linux/chrome',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
const shot = process.argv[2] || 'cover';
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => console.log('PAGEERROR', String(e)));
await page.goto(`http://localhost:8903/?shot=${shot}&seed=7`, { waitUntil: 'load', timeout: 60000 });
await page.waitForTimeout(800);
const state = await page.evaluate(() => {
  const g = window.__game;
  return {
    frame: g.frame, phase: g.phase, hitstop: g.fx.hitstop,
    fighters: g.fighters.map((f) => ({
      x: Math.round(f.x), hp: f.hp, state: f.state, stateFrame: f.stateFrame,
      moveId: f.moveId, hasHit: f.hasHit, facing: f.facing, vx: +f.vx.toFixed(2),
    })),
    gap: Math.round(Math.abs(g.fighters[0].x - g.fighters[1].x)),
    sparks: g.fx.sparks.length, numbers: g.fx.numbers.map((n) => n.text),
    trace: g.trace.filter((t) => [37, 38, 43, 44, 54, 55, 56, 57, 58, 67, 84, 85, 86, 87, 88, 89, 103, 104, 105].includes(t.frame)),
  };
});
console.log(JSON.stringify(state, null, 2));
await browser.close();
server.close();
