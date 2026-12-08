// MONSOON DERBY — audio.js
// One job: every sound the game makes, synthesized live with WebAudio.
// No audio files, no network: whistle, kick thump, crowd cheer, UI click.

let ctx = null;
let muted = false;
let cheerGain = null;

function ensureCtx() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    return ctx;
  } catch {
    return null;
  }
}

export function unlockAudio() {
  const c = ensureCtx();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
}

export function toggleMute() {
  muted = !muted;
  if (cheerGain) cheerGain.gain.value = 0;
  return muted;
}
export function isMuted() { return muted; }

// Two-tone pea whistle: 2100 Hz square-ish, with a fast tremolo.
export function playWhistle(long) {
  if (muted) return;
  const c = ensureCtx();
  if (!c) return;
  const dur = long ? 0.9 : 0.32;
  const osc = c.createOscillator();
  const trem = c.createOscillator();
  const tremGain = c.createGain();
  const gain = c.createGain();
  osc.type = 'square';
  osc.frequency.value = 2150;
  trem.type = 'sine';
  trem.frequency.value = 28;
  tremGain.gain.value = 900;
  trem.connect(tremGain);
  tremGain.connect(osc.frequency);
  gain.gain.setValueAtTime(0.0001, c.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.12, c.currentTime + 0.02);
  gain.gain.setValueAtTime(0.12, c.currentTime + dur - 0.08);
  gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start();
  trem.start();
  osc.stop(c.currentTime + dur + 0.05);
  trem.stop(c.currentTime + dur + 0.05);
  if (long) {
    setTimeout(() => playWhistle(false), 420);
    setTimeout(() => playWhistle(false), 840);
  }
}

// Low thump for a kick: sine drop 160 -> 50 Hz plus a noise click.
export function playKick(power) {
  if (muted) return;
  const c = ensureCtx();
  if (!c) return;
  const p = 0.35 + 0.65 * Math.min(1, Math.max(0, power));
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(170, c.currentTime);
  osc.frequency.exponentialRampToValueAtTime(48, c.currentTime + 0.12);
  gain.gain.setValueAtTime(0.0001, c.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.35 * p + 0.1, c.currentTime + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.16);
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start();
  osc.stop(c.currentTime + 0.2);
}

// Crowd roar: looped filtered noise that swells, then decays over ~2.5 s.
export function playCheer(big) {
  if (muted) return;
  const c = ensureCtx();
  if (!c) return;
  const len = Math.floor(c.sampleRate * 2.6);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource();
  src.buffer = buf;
  const filter = c.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 900;
  filter.Q.value = 0.6;
  const gain = c.createGain();
  const peak = big ? 0.5 : 0.28;
  gain.gain.setValueAtTime(0.0001, c.currentTime);
  gain.gain.exponentialRampToValueAtTime(peak, c.currentTime + 0.18);
  gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 2.6);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(c.destination);
  src.start();
}

// Short UI click for menu buttons.
export function playClick() {
  if (muted) return;
  const c = ensureCtx();
  if (!c) return;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = 'triangle';
  osc.frequency.value = 660;
  gain.gain.setValueAtTime(0.08, c.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.07);
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start();
  osc.stop(c.currentTime + 0.08);
}
