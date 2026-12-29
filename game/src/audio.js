// Tiny WebAudio sounds, synthesised live: stone clicks, the hush of a
// sliding stone, brush strokes while sweeping, and a soft end-of-end chime.
// No audio files, so the game stays fully offline.

let ctx = null;
let muted = false;
let slideNodes = null;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureContext() {
  if (ctx || muted) return ctx;
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch { ctx = null; }
  return ctx;
}

export function unlockAudio() {
  const ac = ensureContext();
  if (ac && ac.state === 'suspended') ac.resume();
}

function noiseBuffer(ac, seconds) {
  const buffer = ac.createBuffer(1, ac.sampleRate * seconds, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

// Granite on granite: a short bright click, louder for a harder take-out.
export function playStoneClick(strength = 0.5) {
  const ac = ensureContext();
  if (!ac || muted) return;
  const t = ac.currentTime;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(1900 + strength * 900, t);
  osc.frequency.exponentialRampToValueAtTime(700, t + 0.07);
  gain.gain.setValueAtTime(0.05 + strength * 0.22, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
  osc.connect(gain).connect(ac.destination);
  osc.start(t); osc.stop(t + 0.13);
}

export function playRelease() {
  const ac = ensureContext();
  if (!ac || muted) return;
  const t = ac.currentTime;
  const src = ac.createBufferSource();
  src.buffer = noiseBuffer(ac, 0.35);
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass'; filter.frequency.value = 900;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(0.12, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
  src.connect(filter).connect(gain).connect(ac.destination);
  src.start(t);
}

// Looping filtered noise while a stone slides; pitch follows its speed,
// and sweeping adds a rhythmic brush swish on top.
export function updateSlideSound(speed, sweeping) {
  const ac = ensureContext();
  if (!ac || muted || speed < 12) { stopSlideSound(); return; }
  if (!slideNodes) {
    const src = ac.createBufferSource();
    src.buffer = noiseBuffer(ac, 2); src.loop = true;
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass'; filter.Q.value = 0.8;
    const gain = ac.createGain(); gain.gain.value = 0;
    src.connect(filter).connect(gain).connect(ac.destination);
    src.start();
    slideNodes = { src, filter, gain };
  }
  const t = ac.currentTime;
  slideNodes.filter.frequency.setTargetAtTime(320 + speed * 1.6, t, 0.08);
  slideNodes.gain.gain.setTargetAtTime(
    Math.min(0.09, speed / 4200) + (sweeping ? 0.05 : 0), t, 0.08);
}

export function stopSlideSound() {
  if (!slideNodes || !ctx) return;
  const nodes = slideNodes; slideNodes = null;
  nodes.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
  setTimeout(() => { try { nodes.src.stop(); } catch { /* already stopped */ } }, 250);
}

export function playEndChime(scored) {
  const ac = ensureContext();
  if (!ac || muted) return;
  const notes = scored ? [523.25, 659.25, 783.99] : [392, 329.63];
  notes.forEach((freq, i) => {
    const t = ac.currentTime + i * 0.14;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = 'sine'; osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.12, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    osc.connect(gain).connect(ac.destination);
    osc.start(t); osc.stop(t + 0.55);
  });
}
