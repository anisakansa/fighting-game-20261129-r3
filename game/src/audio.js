// audio.js — tiny WebAudio bleeps, no audio files.
// One job: short synthesized sounds for hits, blocks and KOs. Created lazily
// on the first user gesture (browsers block audio before that); silent when
// the AudioContext is unavailable. No files, no network.
export function createAudio() {
  return { ctx: null, enabled: true };
}

export function unlockAudio(audio) {
  if (audio.ctx || typeof window === 'undefined' || !window.AudioContext) return;
  try {
    audio.ctx = new window.AudioContext();
  } catch {
    audio.ctx = null;
  }
}

function blip(audio, freq, dur, type, gain) {
  if (!audio.ctx || !audio.enabled) return;
  try {
    const ctx = audio.ctx;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type || 'square';
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq * 0.4), ctx.currentTime + dur);
    g.gain.setValueAtTime(gain || 0.12, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(g); g.connect(ctx.destination);
    osc.start(); osc.stop(ctx.currentTime + dur);
  } catch {
    // Sound is garnish: a failure must never break the fight.
  }
}

export function playHit(audio, big) {
  blip(audio, big ? 140 : 220, big ? 0.16 : 0.09, 'square', big ? 0.18 : 0.12);
}
export function playBlock(audio) {
  blip(audio, 520, 0.07, 'triangle', 0.09);
}
export function playJump(audio) {
  blip(audio, 330, 0.08, 'sine', 0.06);
}
export function playKO(audio) {
  blip(audio, 90, 0.5, 'sawtooth', 0.2);
  blip(audio, 60, 0.6, 'square', 0.14);
}
export function playSpecial(audio) {
  blip(audio, 700, 0.22, 'sawtooth', 0.12);
}
