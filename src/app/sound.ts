import { settings } from './settings.svelte';

/** Synthesised cues: no audio files to download or license. */
let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (!settings.sound) return null;
  ctx ??= new AudioContext();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = 'sine', gain = 0.15): void {
  const a = audio();
  if (!a) return;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  g.gain.setValueAtTime(gain, a.currentTime + start);
  g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + start + dur);
  osc.connect(g).connect(a.destination);
  osc.start(a.currentTime + start);
  osc.stop(a.currentTime + start + dur + 0.02);
}

function noise(start: number, dur: number, gain = 0.08): void {
  const a = audio();
  if (!a) return;
  const buf = a.createBuffer(1, Math.floor(a.sampleRate * dur), a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = a.createBufferSource();
  const filter = a.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 1800;
  const g = a.createGain();
  g.gain.value = gain;
  src.buffer = buf;
  src.connect(filter).connect(g).connect(a.destination);
  src.start(a.currentTime + start);
}

/** Radio squelch + two-tone "traffic cleared". */
export function radioCleared(): void {
  noise(0, 0.12);
  tone(880, 0.12, 0.09, 'square', 0.05);
  tone(1320, 0.23, 0.12, 'square', 0.05);
  noise(0.38, 0.08, 0.05);
}

export function chime(): void {
  tone(660, 0, 0.18);
  tone(990, 0.12, 0.25);
}

export function alarm(): void {
  for (let i = 0; i < 3; i++) {
    tone(520, i * 0.3, 0.14, 'sawtooth', 0.08);
    tone(390, i * 0.3 + 0.15, 0.14, 'sawtooth', 0.08);
  }
}

export function click(): void {
  tone(1200, 0, 0.03, 'square', 0.03);
}
