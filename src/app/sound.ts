/**
 * Quiet sounds, synthesized on the phone: nothing recorded, nothing downloaded. Off unless the
 * player turns them on. Every cue is short and soft enough for a cabin.
 */
import { settings } from './settings';

export type Cue = 'place' | 'buy' | 'seal' | 'shatter' | 'refuse' | 'fall' | 'win' | 'lose' | 'pick'
  | 'grow' | 'pop' | 'boom' | 'coin' | 'horn' | 'boss' | 'eaten' | 'sting' | 'quack' | 'acorns' | 'rain' | 'gift';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
const lastPlayed = new Map<Cue, number>();
/** The fewest milliseconds between two plays of a cue, so quick moves stay a murmur. */
const SPACING: Partial<Record<Cue, number>> = { place: 40, shatter: 80, pop: 70, sting: 160, eaten: 120, boom: 200 };

function audio(): AudioContext | null {
  if (ctx) return ctx;
  const AC = (window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext
    ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.22;
  master.connect(ctx.destination);
  return ctx;
}

/** Phones only allow sound after a touch; call this from a tap to wake the audio. */
export function unlockAudio() {
  if (!settings.value.sound) return;
  const a = audio();
  if (a?.state === 'suspended') void a.resume();
}

function tone(a: AudioContext, freq: number, start: number, dur: number, type: OscillatorType, peak: number, glide?: number) {
  const o = a.createOscillator(), g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, start);
  if (glide) o.frequency.exponentialRampToValueAtTime(glide, start + dur);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(peak, start + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  o.connect(g).connect(master!);
  o.start(start); o.stop(start + dur + 0.02);
}

function noise(a: AudioContext, start: number, dur: number, peak: number, filter: BiquadFilterType, freq: number) {
  const len = Math.max(1, Math.floor(a.sampleRate * dur));
  const buf = a.createBuffer(1, len, a.sampleRate);
  const d = buf.getChannelData(0);
  // A fixed pattern, not Math.random: the same cue always sounds the same.
  let x = 0x2545f491;
  for (let i = 0; i < len; i++) { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; d[i] = ((x >>> 0) / 4294967296) * 2 - 1; }
  const src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  src.buffer = buf; f.type = filter; f.frequency.value = freq;
  g.gain.setValueAtTime(peak, start);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  src.connect(f).connect(g).connect(master!);
  src.start(start);
}

export function play(cue: Cue) {
  if (!settings.value.sound) return;
  const a = audio();
  if (!a || a.state !== 'running') { if (a?.state === 'suspended') void a.resume(); if (!a || a.state !== 'running') return; }
  const now = performance.now();
  const gap = SPACING[cue];
  if (gap && now - (lastPlayed.get(cue) ?? -1e9) < gap) return;
  lastPlayed.set(cue, now);
  const t = a.currentTime + 0.005;
  switch (cue) {
    case 'place': noise(a, t, 0.05, 0.5, 'bandpass', 1800); tone(a, 520, t, 0.06, 'triangle', 0.15); break;
    case 'buy': tone(a, 1568, t, 0.09, 'sine', 0.18); tone(a, 2093, t + 0.05, 0.12, 'sine', 0.14); break;
    case 'seal': tone(a, 784, t, 0.5, 'sine', 0.22); tone(a, 1175, t + 0.06, 0.55, 'sine', 0.16); tone(a, 1568, t + 0.12, 0.6, 'sine', 0.1); break;
    case 'shatter': noise(a, t, 0.22, 0.6, 'highpass', 2500); tone(a, 1900, t, 0.12, 'square', 0.04, 900); break;
    case 'refuse': tone(a, 196, t, 0.12, 'triangle', 0.18); tone(a, 185, t + 0.09, 0.12, 'triangle', 0.14); break;
    case 'fall': tone(a, 220, t, 0.25, 'sine', 0.16, 110); break;
    case 'pick': tone(a, 988, t, 0.12, 'sine', 0.16); tone(a, 1319, t + 0.07, 0.18, 'sine', 0.12); break;
    // Garden Siege: a garden at work, kept soft enough to play over an engine.
    case 'grow': noise(a, t, 0.07, 0.22, 'lowpass', 900); [392, 523, 659].forEach((f, i) => tone(a, f, t + i * 0.05, 0.16, 'triangle', 0.12)); break;
    case 'pop': tone(a, 620, t, 0.07, 'sine', 0.13, 300); break;
    case 'boom': noise(a, t, 0.3, 0.5, 'lowpass', 420); tone(a, 110, t, 0.35, 'sine', 0.26, 46); break;
    case 'coin': tone(a, 1319, t, 0.07, 'square', 0.05); tone(a, 1760, t + 0.06, 0.14, 'square', 0.045); break;
    case 'horn': [196, 294].forEach((f, i) => tone(a, f, t + i * 0.13, 0.26, 'sawtooth', 0.055)); break;
    case 'boss': [131, 123, 98].forEach((f, i) => tone(a, f, t + i * 0.17, 0.4, 'sawtooth', 0.075)); noise(a, t, 0.5, 0.2, 'lowpass', 260); break;
    case 'eaten': noise(a, t, 0.09, 0.45, 'bandpass', 700); tone(a, 330, t + 0.02, 0.2, 'triangle', 0.16, 165); break;
    case 'sting': tone(a, 1480, t, 0.12, 'sawtooth', 0.035, 740); break;
    case 'quack': tone(a, 420, t, 0.09, 'sawtooth', 0.08, 300); tone(a, 400, t + 0.12, 0.11, 'sawtooth', 0.08, 260); break;
    case 'acorns': for (let i = 0; i < 6; i++) { noise(a, t + i * 0.045, 0.05, 0.4, 'bandpass', 500 + i * 90); tone(a, 180 + i * 14, t + i * 0.045, 0.08, 'triangle', 0.12); } break;
    case 'rain': noise(a, t, 0.9, 0.22, 'highpass', 3200); noise(a, t + 0.1, 0.7, 0.18, 'bandpass', 1500); break;
    case 'gift': [523, 659, 784, 988].forEach((f, i) => tone(a, f, t + i * 0.07, 0.5, 'sine', 0.14)); break;
    case 'win': [523, 659, 784, 1047].forEach((f, i) => tone(a, f, t + i * 0.11, 0.35, 'sine', 0.18)); break;
    case 'lose': [392, 330, 262].forEach((f, i) => tone(a, f, t + i * 0.16, 0.4, 'triangle', 0.14)); break;
  }
}
