// render.js — draw the fight: robots, HUD, effects.
// One job: turn game state into pixels. Fighters are drawn BIG (about 400px
// tall on a 720px frame) with very different silhouettes — BOLT a bulky
// rust-orange bruiser with a wrecking-ball fist, RIVET a slim teal-chrome
// striker — plus a thick HUD that reads at contact-sheet size.
import { FIGHTER_DEFS } from './fighter.js';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Pose numbers from a fighter's state, so every action reads in silhouette.
export function poseOf(f, frame) {
  const p = {
    lean: 0, crouch: 0, armF: 0.5, armB: -0.4, legF: 0.12, legB: -0.12,
    ballSwing: 0, lying: false, guard: false, jump: false,
  };
  const bob = Math.sin((frame + f.walkPhase * 4) / 14) * 3;
  if (f.state === 'walk' || f.state === 'dash') {
    p.legF = 0.45; p.legB = -0.45; p.lean = 0.12 * f.facing; p.armF = -0.5; p.armB = 0.5;
  } else if (f.state === 'jump') {
    p.legF = 0.5; p.legB = -0.3; p.armF = -1.2; p.armB = -1.0; p.jump = true;
  } else if (f.state === 'block' || f.state === 'blockstun') {
    p.guard = true; p.crouch = 14; p.armF = 1.5; p.armB = 1.3; p.lean = -0.08 * f.facing;
  } else if (f.state === 'hit') {
    p.lean = -0.28 * f.facing; p.armF = -1.4; p.armB = -1.2; p.crouch = 6;
  } else if (f.state === 'attack' && f.move) {
    const m = f.move;
    const t = f.stateFrame;
    if (f.moveId === 'jab') { p.armF = t <= m.startup ? 0.2 : 1.9; p.lean = 0.18 * f.facing; }
    if (f.moveId === 'kick') { p.legF = t <= m.startup ? 0.2 : 1.5; p.lean = -0.15 * f.facing; p.armB = -1.0; }
    if (f.moveId === 'heavy') {
      p.ballSwing = t <= m.startup ? -1.1 : 1.6;
      p.armF = p.ballSwing; p.lean = t <= m.startup ? -0.22 * f.facing : 0.3 * f.facing;
    }
    if (f.moveId === 'projectile') { p.armF = t <= m.startup ? -0.6 : 1.7; p.lean = 0.15 * f.facing; }
    if (f.moveId === 'special') {
      p.armF = -2.2; p.armB = -2.2; p.crouch = 22; p.ballSwing = t <= m.startup ? -1.4 : 2.0;
    }
  } else if (f.state === 'ko' || f.state === 'down') {
    p.lying = true;
  } else if (f.winPose) {
    p.armF = -2.6; p.armB = -2.4; p.lean = -0.1 * f.facing;
  } else {
    p.armF = 0.5 + bob * 0.02; p.armB = -0.4 - bob * 0.02;
  }
  p.bob = f.state === 'idle' ? bob : 0;
  return p;
}

function drawBolt(ctx, f, p, frame) {
  const d = f.def;
  const w = d.width, h = d.height;
  const top = f.y - h - p.crouch + (p.bob || 0);
  const cx = f.x;
  ctx.save();
  ctx.translate(cx, top + h);
  ctx.scale(f.facing, 1);
  if (p.lying) { ctx.rotate(-Math.PI / 2 * 0.94); ctx.translate(-h * 0.32, -w * 0.42); }
  else ctx.rotate(p.lean);
  const flash = f.flash > 0;
  const body = flash ? '#ffd9a8' : d.body;
  const dark = d.bodyDark;
  const light = flash ? '#fff6c8' : d.bodyLight;
  // Legs: thick treads.
  ctx.fillStyle = dark;
  ctx.save(); ctx.translate(-34, -108); ctx.rotate(p.legF); rr(ctx, -26, 0, 52, 108, 14); ctx.fill(); ctx.restore();
  ctx.save(); ctx.translate(34, -108); ctx.rotate(p.legB); rr(ctx, -26, 0, 52, 108, 14); ctx.fill(); ctx.restore();
  ctx.fillStyle = '#1d1210';
  ctx.fillRect(-62, -16, 52, 16); ctx.fillRect(10, -16, 52, 16);
  // Torso: wide boiler chest with rivets and a furnace grill.
  ctx.fillStyle = body;
  rr(ctx, -75, -268, 150, 168, 26); ctx.fill();
  ctx.fillStyle = light;
  rr(ctx, -75, -268, 150, 34, 26); ctx.fill();
  ctx.fillStyle = '#2a1608';
  rr(ctx, -44, -216, 88, 52, 8); ctx.fill();
  ctx.fillStyle = '#ff5a1f';
  for (let i = 0; i < 3; i++) ctx.fillRect(-36 + i * 26, -204, 16, 28);
  ctx.fillStyle = d.trim;
  for (const [rx, ry] of [[-62, -252], [62, -252], [-62, -118], [62, -118]]) {
    ctx.beginPath(); ctx.arc(rx, ry, 6, 0, Math.PI * 2); ctx.fill();
  }
  // Shoulders: big rust pauldrons.
  ctx.fillStyle = dark;
  ctx.beginPath(); ctx.arc(-78, -246, 34, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(78, -246, 34, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = light;
  ctx.beginPath(); ctx.arc(-78, -252, 20, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(78, -252, 20, 0, Math.PI * 2); ctx.fill();
  // Back arm (small, behind torso).
  ctx.strokeStyle = dark; ctx.lineWidth = 26; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-72, -240); ctx.lineTo(-72 + Math.sin(p.armB) * 46, -240 + Math.cos(p.armB) * 52); ctx.stroke();
  // Head: square helm with a single glowing visor slit and a smokestack.
  ctx.fillStyle = body;
  rr(ctx, -38, -338, 76, 76, 12); ctx.fill();
  ctx.fillStyle = dark;
  ctx.fillRect(-8, -386, 16, 52);
  ctx.fillStyle = '#666'; ctx.fillRect(-12, -392, 24, 10);
  ctx.fillStyle = d.eye;
  ctx.fillRect(-28, -312, 56, 12);
  ctx.fillStyle = d.trim;
  ctx.fillRect(-38, -276, 76, 8);
  // Front arm + chain + wrecking ball.
  const armAng = p.armF;
  const handX = 78 + Math.sin(armAng) * 62;
  const handY = -240 + Math.cos(armAng) * 62;
  ctx.strokeStyle = dark; ctx.lineWidth = 30; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(72, -240); ctx.lineTo(handX, handY); ctx.stroke();
  const ballX = handX + Math.sin(p.ballSwing || armAng) * 46;
  const ballY = handY + Math.cos(p.ballSwing || armAng) * 46 + 18;
  ctx.strokeStyle = '#8a8a8a'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(handX, handY); ctx.lineTo(ballX, ballY); ctx.stroke();
  ctx.fillStyle = '#3a3a3a';
  ctx.beginPath(); ctx.arc(ballX, ballY, 40, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5a5a5a';
  ctx.beginPath(); ctx.arc(ballX - 10, ballY - 12, 22, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = d.trim;
  for (const [bx, by] of [[-14, 6], [12, -8], [0, 16]]) {
    ctx.beginPath(); ctx.arc(ballX + bx, ballY + by, 4, 0, Math.PI * 2); ctx.fill();
  }
  // Rim light on the sun side.
  ctx.strokeStyle = 'rgba(255, 200, 110, 0.85)'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(74, -266); ctx.lineTo(74, -110); ctx.stroke();
  ctx.restore();
  // Block shield.
  if (p.guard) drawShield(ctx, f, p);
  // Smoke when down.
  if (p.lying) drawSmoke(ctx, f.x, f.y - 30, frame);
}

function drawRivet(ctx, f, p, frame) {
  const d = f.def;
  const w = d.width, h = d.height;
  const top = f.y - h - p.crouch + (p.bob || 0);
  ctx.save();
  ctx.translate(f.x, top + h);
  ctx.scale(f.facing, 1);
  if (p.lying) { ctx.rotate(-Math.PI / 2 * 0.94); ctx.translate(-h * 0.3, -w * 0.4); }
  else ctx.rotate(p.lean);
  const flash = f.flash > 0;
  const body = flash ? '#aee9ff' : d.body;
  const dark = d.bodyDark;
  const light = flash ? '#eaffff' : d.bodyLight;
  // Legs: slim chrome stilts.
  ctx.strokeStyle = dark; ctx.lineWidth = 18; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-14, -120); ctx.lineTo(-14 + Math.sin(p.legF) * 52, -8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(14, -120); ctx.lineTo(14 + Math.sin(p.legB) * 52, -8); ctx.stroke();
  ctx.fillStyle = '#0d2a30';
  ctx.fillRect(-40, -16, 34, 16); ctx.fillRect(6, -16, 34, 16);
  // Torso: narrow chrome wedge with a glowing core line.
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-42, -252); ctx.lineTo(42, -252); ctx.lineTo(30, -118); ctx.lineTo(-30, -118);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = light;
  ctx.beginPath(); ctx.moveTo(-42, -252); ctx.lineTo(-8, -252); ctx.lineTo(-16, -118); ctx.lineTo(-30, -118); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d8fbff';
  ctx.fillRect(-4, -240, 8, 112);
  ctx.fillStyle = d.trim;
  for (const [rx, ry] of [[-30, -238], [30, -238], [-24, -132], [24, -132]]) {
    ctx.beginPath(); ctx.arc(rx, ry, 4, 0, Math.PI * 2); ctx.fill();
  }
  // Back arm.
  ctx.strokeStyle = dark; ctx.lineWidth = 14; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-34, -238); ctx.lineTo(-34 + Math.sin(p.armB) * 40, -238 + Math.cos(p.armB) * 44); ctx.stroke();
  // Head: slim helm, antenna with a blinking tip, wide visor.
  ctx.fillStyle = body;
  rr(ctx, -26, -322, 52, 74, 14); ctx.fill();
  ctx.strokeStyle = dark; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(0, -322); ctx.lineTo(18, -362); ctx.stroke();
  ctx.fillStyle = (frame % 40 < 20) ? '#ff5a1f' : '#ffd23e';
  ctx.beginPath(); ctx.arc(18, -366, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = d.eye;
  ctx.fillRect(-20, -300, 40, 10);
  // Front arm: spark-spray gun.
  const armAng = p.armF;
  const handX = 36 + Math.sin(armAng) * 52;
  const handY = -238 + Math.cos(armAng) * 52;
  ctx.strokeStyle = dark; ctx.lineWidth = 15; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(34, -238); ctx.lineTo(handX, handY); ctx.stroke();
  ctx.fillStyle = '#123a44';
  ctx.save(); ctx.translate(handX, handY); ctx.rotate(armAng * 0.4);
  rr(ctx, -6, -12, 52, 24, 8); ctx.fill();
  ctx.fillStyle = light; ctx.fillRect(40, -8, 12, 16);
  ctx.restore();
  // Rim light.
  ctx.strokeStyle = 'rgba(120, 240, 230, 0.9)'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(40, -250); ctx.lineTo(30, -120); ctx.stroke();
  ctx.restore();
  if (p.guard) drawShield(ctx, f, p);
  if (p.lying) drawSmoke(ctx, f.x, f.y - 30, frame);
}

function drawShield(ctx, f, p) {
  const sx = f.x + f.facing * (f.def.width / 2 + 26);
  const sy = f.y - f.def.height * 0.55;
  ctx.save();
  ctx.globalAlpha = 0.85;
  ctx.strokeStyle = '#9fd8ff'; ctx.lineWidth = 6;
  ctx.fillStyle = 'rgba(120, 200, 255, 0.25)';
  ctx.beginPath();
  ctx.moveTo(sx, sy - 78);
  ctx.lineTo(sx + f.facing * 34, sy - 40);
  ctx.lineTo(sx + f.facing * 34, sy + 30);
  ctx.lineTo(sx, sy + 78);
  ctx.lineTo(sx - f.facing * 34, sy + 30);
  ctx.lineTo(sx - f.facing * 34, sy - 40);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}

function drawSmoke(ctx, x, y, frame) {
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = '#9a9a9a';
  for (let i = 0; i < 4; i++) {
    const t = ((frame / 24 + i * 0.25) % 1);
    ctx.beginPath();
    ctx.arc(x - 40 + i * 26, y - 18 - t * 46, 10 + t * 16, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawFighter(ctx, f, frame) {
  const p = poseOf(f, frame);
  if (f.defId === 'bolt') drawBolt(ctx, f, p, frame);
  else drawRivet(ctx, f, p, frame);
  // Ground shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(f.x, f.y + 4, f.def.width * 0.62, 10, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function drawEffects(ctx, fx, frame) {
  // Projectiles with trails.
  for (const pr of fx.projectiles) {
    for (let i = 0; i < pr.trail.length; i++) {
      const t = pr.trail[i];
      const a = (i + 1) / pr.trail.length;
      ctx.globalAlpha = a * 0.85;
      ctx.fillStyle = pr.color;
      ctx.beginPath(); ctx.arc(t.x, t.y, 3 + a * 9, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#fff6c8';
    ctx.beginPath(); ctx.arc(pr.x, pr.y, 12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = pr.color;
    ctx.beginPath(); ctx.arc(pr.x, pr.y, 7, 0, Math.PI * 2); ctx.fill();
  }
  // Sparks.
  for (const s of fx.sparks) {
    const a = 1 - s.life / s.maxLife;
    if (s.kind === 'flash') {
      ctx.globalAlpha = a;
      ctx.fillStyle = s.color;
      ctx.beginPath(); ctx.arc(s.x, s.y, s.size * (1 + s.life * 0.2), 0, Math.PI * 2); ctx.fill();
    } else if (s.kind === 'ring') {
      ctx.globalAlpha = a;
      ctx.strokeStyle = s.color; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2); ctx.stroke();
    } else {
      ctx.globalAlpha = a;
      ctx.fillStyle = s.color;
      ctx.save();
      ctx.translate(s.x, s.y); ctx.rotate(s.vx * 0.2 + s.vy * 0.1);
      ctx.fillRect(-s.size / 2, -s.size / 6, s.size, s.size / 3);
      ctx.restore();
    }
  }
  ctx.globalAlpha = 1;
  // Damage numbers.
  for (const n of fx.numbers) {
    const a = 1 - n.life / n.maxLife;
    ctx.globalAlpha = Math.min(1, a * 1.6);
    ctx.font = n.big ? '900 44px system-ui, sans-serif' : '900 30px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 7; ctx.strokeStyle = '#1d1210';
    ctx.strokeText(n.text, n.x, n.y);
    ctx.fillStyle = n.color;
    ctx.fillText(n.text, n.x, n.y);
  }
  ctx.globalAlpha = 1;
}

export function drawHUD(ctx, game) {
  const { fighters, timer, round, banner } = game;
  const [a, b] = fighters;
  // Health bars: thick, with names big above them.
  drawHealthBar(ctx, 40, 38, 520, 34, a, false);
  drawHealthBar(ctx, 720, 38, 520, 34, b, true);
  // Timer.
  ctx.fillStyle = '#1d1210';
  rr(ctx, 596, 30, 88, 62, 10); ctx.fill();
  ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 3;
  rr(ctx, 596, 30, 88, 62, 10); ctx.stroke();
  ctx.fillStyle = '#ffd23e';
  ctx.font = '900 44px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(Math.max(0, timer)), 640, 63);
  ctx.textBaseline = 'alphabetic';
  // Round pips under each health bar.
  drawPips(ctx, 40, 84, a.roundsWon);
  drawPips(ctx, 1240, 84, b.roundsWon, true);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '900 20px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(`ROUND ${round}  ·  FIRST TO 2`, 40, 120);
  // Special meters.
  drawMeter(ctx, 40, 660, 300, 16, a);
  drawMeter(ctx, 940, 660, 300, 16, b);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '900 16px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('SPECIAL', 40, 652);
  ctx.textAlign = 'right';
  ctx.fillText('SPECIAL', 1240, 652);
  ctx.textAlign = 'left';
  // Center banner (FIGHT! / COUNTER! / SPECIAL! / K.O.!).
  if (banner) {
    const t = banner.life / banner.maxLife;
    const alpha = t < 0.12 ? t / 0.12 : t > 0.8 ? (1 - t) / 0.2 : 1;
    const scale = t < 0.12 ? 0.7 + t * 2.5 : 1;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.translate(640, 200); ctx.scale(scale, scale);
    ctx.font = '900 96px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.lineWidth = 12; ctx.strokeStyle = '#1d1210';
    ctx.strokeText(banner.text, 0, 0);
    ctx.fillStyle = banner.color;
    ctx.fillText(banner.text, 0, 0);
    if (banner.sub) {
      ctx.font = '900 34px system-ui, sans-serif';
      ctx.lineWidth = 8; ctx.strokeStyle = '#1d1210';
      ctx.strokeText(banner.sub, 0, 52);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(banner.sub, 0, 52);
    }
    ctx.restore();
  }
}

function drawHealthBar(ctx, x, y, w, h, f, flip) {
  ctx.fillStyle = '#1d1210';
  rr(ctx, x - 4, y - 4, w + 8, h + 8, 8); ctx.fill();
  ctx.fillStyle = '#3a1512';
  rr(ctx, x, y, w, h, 6); ctx.fill();
  const frac = Math.max(0, f.hp / 100);
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#ffd23e'); grad.addColorStop(1, '#ff5a1f');
  ctx.fillStyle = grad;
  const bw = w * frac;
  if (flip) { rr(ctx, x + w - bw, y, bw, h, 6); ctx.fill(); }
  else { rr(ctx, x, y, bw, h, 6); ctx.fill(); }
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 26px system-ui, sans-serif';
  ctx.textAlign = flip ? 'right' : 'left';
  ctx.fillText(f.def.name, flip ? x + w : x, y - 10);
  ctx.textAlign = 'left';
}

function drawPips(ctx, x, y, won, right) {
  for (let i = 0; i < 2; i++) {
    const px = right ? x - i * 30 : x + i * 30;
    ctx.fillStyle = i < won ? '#ffd23e' : 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.arc(px - (right ? 12 : -12), y, 11, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#1d1210'; ctx.lineWidth = 2; ctx.stroke();
  }
}

function drawMeter(ctx, x, y, w, h, f) {
  ctx.fillStyle = '#1d1210';
  rr(ctx, x - 3, y - 3, w + 6, h + 6, 6); ctx.fill();
  ctx.fillStyle = '#123a44';
  rr(ctx, x, y, w, h, 5); ctx.fill();
  const frac = f.meter / 100;
  ctx.fillStyle = frac >= 1 ? '#ffd23e' : '#37e0d4';
  if (frac > 0) { rr(ctx, x, y, w * frac, h, 5); ctx.fill(); }
  if (frac >= 1) {
    ctx.fillStyle = '#1d1210';
    ctx.font = '900 13px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('READY', x + w / 2, y + h - 3);
    ctx.textAlign = 'left';
  }
}

export function drawTitle(ctx, game) {
  ctx.fillStyle = 'rgba(20, 10, 16, 0.55)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.font = '900 110px system-ui, sans-serif';
  ctx.lineWidth = 14; ctx.strokeStyle = '#1d1210';
  ctx.strokeText('SCRAP BRAWL', 640, 220);
  const grad = ctx.createLinearGradient(380, 0, 900, 0);
  grad.addColorStop(0, '#ff8c2e'); grad.addColorStop(0.5, '#ffd23e'); grad.addColorStop(1, '#37e0d4');
  ctx.fillStyle = grad;
  ctx.fillText('SCRAP BRAWL', 640, 220);
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText('BOLT  vs  RIVET  —  two robots, one junkyard', 640, 272);
  ctx.font = '700 24px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('Best of 3  ·  60 seconds a round  ·  first to 2 rounds takes the scrap', 640, 316);
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillStyle = '#cfd8dc';
  ctx.fillText('P1 BOLT:  A/D move · W jump · S block · F jab · V kick · G heavy · H toss · J special', 640, 420);
  ctx.fillText('P2 RIVET:  ←/→ move · ↑ jump · ↓ block · , jab · 2 kick · . heavy · / spray · Right Shift special', 640, 452);
  ctx.fillText('Click START or press Enter to fight. Mouse: Start / Rematch.', 640, 484);
  // Start button.
  ctx.fillStyle = '#ffd23e';
  rr(ctx, 540, 520, 200, 64, 12); ctx.fill();
  ctx.fillStyle = '#1d1210';
  ctx.font = '900 32px system-ui, sans-serif';
  ctx.fillText('START', 640, 563);
  ctx.textAlign = 'left';
}

export function drawMatchEnd(ctx, game) {
  const winner = game.fighters[0].roundsWon > game.fighters[1].roundsWon ? game.fighters[0] : game.fighters[1];
  ctx.fillStyle = 'rgba(20, 10, 16, 0.6)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.font = '900 88px system-ui, sans-serif';
  ctx.lineWidth = 12; ctx.strokeStyle = '#1d1210';
  ctx.strokeText(`${winner.def.name} WINS!`, 640, 300);
  ctx.fillStyle = '#ffd23e';
  ctx.fillText(`${winner.def.name} WINS!`, 640, 300);
  ctx.font = '700 28px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('Champion of the junkyard — click REMATCH or press Enter to run it back.', 640, 360);
  ctx.fillStyle = '#ffd23e';
  rr(ctx, 520, 420, 240, 64, 12); ctx.fill();
  ctx.fillStyle = '#1d1210';
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.fillText('REMATCH', 640, 463);
  ctx.textAlign = 'left';
}
