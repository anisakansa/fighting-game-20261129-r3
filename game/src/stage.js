// stage.js — the junkyard arena at dusk.
// One job: paint the stage behind the fighters — sunset sky, crane
// silhouette, scrap piles, a warm hanging lamp — in flat warm tones with a
// dark floor, so the two robots pop instead of fighting the background.
// All decor positions come from the seeded rng once, so the stage is the
// same every run with the same seed.
import { makeRng, rngInt } from './rng.js';

export function buildStageDecor(seed) {
  const rng = makeRng(seed);
  const piles = [];
  for (let i = 0; i < 7; i++) {
    piles.push({
      x: rngInt(rng, 30, 1250), baseY: 622,
      w: rngInt(rng, 90, 210), h: rngInt(rng, 26, 78),
      tone: rngInt(rng, 0, 2),
    });
  }
  const plates = [];
  for (let i = 0; i < 9; i++) {
    plates.push({ x: rngInt(rng, 20, 1240), w: rngInt(rng, 60, 150), tone: rngInt(rng, 0, 2) });
  }
  return { piles, plates, lampX: 640 + rngInt(rng, -160, 160) };
}

export function drawStage(ctx, decor, frame) {
  // Dusk sky.
  const sky = ctx.createLinearGradient(0, 0, 0, 640);
  sky.addColorStop(0, '#2b1a3e');
  sky.addColorStop(0.45, '#7a2f3d');
  sky.addColorStop(0.75, '#d96b2b');
  sky.addColorStop(1, '#f2a541');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1280, 640);
  // Low sun.
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath(); ctx.arc(990, 430, 64, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255, 217, 138, 0.25)';
  ctx.beginPath(); ctx.arc(990, 430, 110, 0, Math.PI * 2); ctx.fill();
  // Distant crane silhouette.
  ctx.fillStyle = '#241426';
  ctx.fillRect(120, 150, 26, 480);
  ctx.fillRect(120, 150, 420, 22);
  ctx.fillRect(430, 172, 18, 130);
  ctx.beginPath(); ctx.moveTo(146, 150); ctx.lineTo(300, 250); ctx.lineTo(300, 172); ctx.closePath(); ctx.fill();
  ctx.fillRect(96, 300, 74, 18);
  // Far scrap skyline.
  ctx.fillStyle = '#3a2140';
  ctx.beginPath();
  ctx.moveTo(0, 622);
  ctx.lineTo(0, 540); ctx.lineTo(90, 500); ctx.lineTo(180, 545); ctx.lineTo(300, 490);
  ctx.lineTo(420, 550); ctx.lineTo(560, 505); ctx.lineTo(700, 555); ctx.lineTo(860, 495);
  ctx.lineTo(1000, 548); ctx.lineTo(1140, 505); ctx.lineTo(1280, 545); ctx.lineTo(1280, 622);
  ctx.closePath(); ctx.fill();
  // Scrap piles (mid-ground, dark warm tones).
  const tones = ['#4a2c22', '#5d3a26', '#3c241c'];
  for (const p of decor.piles) {
    ctx.fillStyle = tones[p.tone];
    ctx.beginPath();
    ctx.moveTo(p.x - p.w / 2, p.baseY);
    ctx.lineTo(p.x - p.w / 4, p.baseY - p.h);
    ctx.lineTo(p.x + p.w / 6, p.baseY - p.h - 12);
    ctx.lineTo(p.x + p.w / 2, p.baseY);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255, 190, 90, 0.20)';
    ctx.fillRect(p.x - p.w / 4, p.baseY - p.h + 4, 10, 6);
    ctx.fillRect(p.x + p.w / 8, p.baseY - p.h + 2, 8, 5);
  }
  // Hanging lamp with a warm pool of light over the fight.
  const sway = Math.sin(frame / 90) * 6;
  const lampX = decor.lampX + sway;
  ctx.strokeStyle = '#1d1210'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(lampX, 0); ctx.lineTo(lampX, 118); ctx.stroke();
  ctx.fillStyle = '#2a1a12';
  ctx.beginPath(); ctx.moveTo(lampX - 26, 118); ctx.lineTo(lampX + 26, 118); ctx.lineTo(lampX + 14, 142); ctx.lineTo(lampX - 14, 142); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath(); ctx.arc(lampX, 146, 10, 0, Math.PI * 2); ctx.fill();
  const glow = ctx.createRadialGradient(lampX, 160, 10, lampX, 300, 340);
  glow.addColorStop(0, 'rgba(255, 210, 62, 0.20)');
  glow.addColorStop(1, 'rgba(255, 210, 62, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(lampX - 340, 120, 680, 520);
  // Floor: dark steel plates.
  ctx.fillStyle = '#241a16';
  ctx.fillRect(0, 622, 1280, 98);
  ctx.fillStyle = '#31241d';
  ctx.fillRect(0, 622, 1280, 6);
  const plateTones = ['#2e211a', '#3a2a20', '#241a16'];
  for (const p of decor.plates) {
    ctx.fillStyle = plateTones[p.tone];
    ctx.fillRect(p.x, 640, p.w, 4);
  }
  // Center hazard stripe on the floor.
  ctx.fillStyle = '#ffd23e';
  for (let x = 560; x < 720; x += 28) {
    ctx.save();
    ctx.translate(x, 668); ctx.rotate(0.5);
    ctx.fillRect(-8, -4, 16, 8);
    ctx.restore();
  }
}
