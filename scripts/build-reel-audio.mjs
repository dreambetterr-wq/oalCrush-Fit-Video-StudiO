#!/usr/bin/env node
/**
 * Procedural music bed + SFX for GOALCRUSH reels (deterministic, no samples).
 *   node scripts/build-reel-audio.mjs [outDir=public/audio/reel-1230] [seconds=60]
 *
 * music.wav  low, tense modern beat (96 BPM, A minor): sub kick, ticking hats,
 *            pulsing filtered bass, dark pad. Normalised to -20 dBFS RMS; the
 *            reel plays it at -18 dB under the narration.
 * whoosh.wav soft air sweep for label reveals
 * swish.wav  short, lighter whoosh for small UI
 * tick.wav   counter tick
 * hit.wav    low impact for "WINS" / title punches
 * freeze.wav tape-stop drop for the freeze frame
 * riser.wav  short tension riser
 * sting.wav  final brand sting
 */
import fs from 'node:fs';
import path from 'node:path';

const SR = 44100;
const outDir = process.argv[2] ?? 'public/audio/reel-1230';
const seconds = Number(process.argv[3] ?? 60);
fs.mkdirSync(outDir, {recursive: true});

let seed = 1234567;
const rand = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};
const noise = () => rand() * 2 - 1;

const writeWav = (file, L, R = L) => {
  const n = L.length;
  const buf = Buffer.alloc(44 + n * 4);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + n * 4, 4);
  buf.write('WAVEfmt ', 8);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) {
    buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i])) * 32767), 44 + i * 4);
    buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i])) * 32767), 46 + i * 4);
  }
  fs.writeFileSync(path.join(outDir, file), buf);
  console.log(file, (n / SR).toFixed(2) + 's');
};

const normalize = (chans, targetRms, peakMax = 0.95) => {
  let s = 0;
  let pk = 0;
  for (const c of chans) for (const v of c) { s += v * v; pk = Math.max(pk, Math.abs(v)); }
  const rms = Math.sqrt(s / (chans.length * chans[0].length));
  const g = Math.min(targetRms / rms, peakMax / pk);
  for (const c of chans) for (let i = 0; i < c.length; i++) c[i] *= g;
};
const lp = (cut) => { // one-pole lowpass state machine
  let y = 0;
  return (x, c = cut) => {
    const a = 1 - Math.exp((-2 * Math.PI * c) / SR);
    y += a * (x - y);
    return y;
  };
};
const db = (d) => 10 ** (d / 20);

// ── music ──────────────────────────────────────────────────────────────
{
  const N = Math.round(seconds * SR);
  const L = new Float32Array(N);
  const R = new Float32Array(N);
  const bpm = 96;
  const beat = 60 / bpm;
  const bar = beat * 4;
  const roots = [55, 43.65, 65.41, 49.0]; // A1 F1 C2 G1
  const bassF = lp(300);
  const padF = lp(900);
  const hatF = lp(9000);
  let hatHP = 0;
  let phB = 0;
  const phP = [0, 0, 0];
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const barIdx = Math.floor(t / bar);
    const root = roots[barIdx % 4];
    const tb = t % beat;
    const t8 = t % (beat / 2);
    const t16 = t % (beat / 4);
    const intro = Math.min(1, t / 3.6); // builds through the hook
    // sub kick on every beat (pitch drop 110→45 Hz)
    const kEnv = Math.exp(-tb * 9);
    const kick = Math.sin(2 * Math.PI * (45 * tb + (65 / 18) * (1 - Math.exp(-tb * 18)))) * kEnv * 0.9;
    // off-beat sidechain pump
    const pump = 0.55 + 0.45 * Math.min(1, tb / (beat * 0.6));
    // pulsing 16th bass, filter opens and closes per beat
    phB += root / SR;
    const saw = 2 * (phB % 1) - 1;
    const bEnv = Math.exp(-t16 * 14) * 0.7 + 0.3;
    const bass = bassF(saw, 140 + 380 * Math.exp(-tb * 5)) * bEnv * 0.55 * pump;
    // dark pad: minor triad, slow filter
    const triad = [root * 4, root * 4 * 1.189, root * 4 * 1.498];
    let pad = 0;
    triad.forEach((f, k) => {
      phP[k] += (f * (1 + 0.002 * Math.sin(t * 0.7 + k))) / SR;
      pad += 2 * (phP[k] % 1) - 1;
    });
    pad = padF(pad / 3, 500 + 300 * Math.sin(t * 0.25)) * 0.22 * pump;
    // closed hats on 8ths, ghost 16ths
    const n = noise();
    const hp = n - hatHP;
    hatHP = n;
    const hEnv = Math.exp(-t8 * 60) * 0.18 + Math.exp(-t16 * 90) * 0.05;
    const hat = hatF(hp) * hEnv * intro;
    // clap/snare on 2 and 4 (filtered noise burst)
    const beatIdx = Math.floor(t / beat) % 4;
    const sn = beatIdx % 2 === 1 ? noise() * Math.exp(-tb * 22) * 0.22 * (t > 3.6 ? 1 : 0) : 0;
    const mix = (kick * (t > 0.6 ? 1 : 0.4) + bass * intro + pad + sn) * 0.6;
    L[i] = mix + hat * 0.8;
    R[i] = mix + hat * 1.0;
  }
  // gentle fades
  for (let i = 0; i < SR * 0.5; i++) { L[i] *= i / (SR * 0.5); R[i] *= i / (SR * 0.5); }
  for (let i = 0; i < SR * 1.2; i++) { const k = i / (SR * 1.2); L[N - 1 - i] *= k; R[N - 1 - i] *= k; }
  normalize([L, R], db(-20));
  writeWav('music.wav', L, R);
}

// ── SFX ────────────────────────────────────────────────────────────────
const sfx = (file, dur, fn, rms = -20) => {
  const N = Math.round(dur * SR);
  const L = new Float32Array(N);
  const R = new Float32Array(N);
  fn(L, R, N);
  normalize([L, R], db(rms));
  writeWav(file, L, R);
};
const whoosh = (dur, f0, f1, bright = 1) => (L, R) => {
  const f = lp(800);
  const g = lp(800);
  let hpPrev = 0;
  for (let i = 0; i < L.length; i++) {
    const k = i / L.length;
    const env = Math.sin(Math.PI * k ** 0.7) ** 2;
    const cut = f0 + (f1 - f0) * Math.sin(Math.PI * k);
    const n = noise();
    const a = f(n, cut);
    const b = g(a, cut * 1.3);
    const hp = b - hpPrev * 0.6;
    hpPrev = b;
    L[i] = hp * env * bright * (1 - 0.3 * k);
    R[i] = hp * env * bright * (0.7 + 0.3 * k);
  }
};
sfx('whoosh.wav', 0.55, whoosh(0.55, 300, 2600), -22);
sfx('swish.wav', 0.28, whoosh(0.28, 900, 5000), -24);
sfx('tick.wav', 0.06, (L, R, N) => {
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const v = Math.sin(2 * Math.PI * 2400 * t) * Math.exp(-t * 160) + noise() * Math.exp(-t * 400) * 0.3;
    L[i] = R[i] = v;
  }
}, -22);
sfx('hit.wav', 1.4, (L, R, N) => {
  const f = lp(2000);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const body = Math.sin(2 * Math.PI * (38 * t + 40 * (1 - Math.exp(-t * 12)))) * Math.exp(-t * 3.2);
    const click = f(noise(), 1800) * Math.exp(-t * 40) * 0.7;
    L[i] = R[i] = Math.tanh((body + click) * 1.6);
  }
}, -16);
sfx('freeze.wav', 1.0, (L, R, N) => {
  let ph = 0;
  const f = lp(1200);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const freq = 220 * Math.exp(-t * 3.2);
    ph += freq / SR;
    const v = f(2 * (ph % 1) - 1, 300 + 2000 * Math.exp(-t * 4)) * Math.exp(-t * 2.2) + noise() * Math.exp(-t * 30) * 0.15;
    L[i] = R[i] = v;
  }
}, -19);
sfx('riser.wav', 1.2, (L, R, N) => {
  const f = lp(500);
  for (let i = 0; i < N; i++) {
    const k = i / N;
    const n = f(noise(), 300 + 5000 * k * k);
    L[i] = n * k * k * (k < 0.96 ? 1 : (1 - k) / 0.04);
    R[i] = L[i];
  }
}, -24);
sfx('sting.wav', 2.6, (L, R, N) => {
  const notes = [110, 164.81, 220, 277.18, 329.63]; // A major-add9 lift → resolve
  const f = lp(3000);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    let v = 0;
    notes.forEach((fr, k) => {
      v += Math.sin(2 * Math.PI * fr * t + 0.3 * Math.sin(2 * Math.PI * fr * 2 * t)) * Math.exp(-t * (1.2 + k * 0.25)) * (k === 0 ? 1 : 0.5);
    });
    const boom = Math.sin(2 * Math.PI * (40 * t + 30 * (1 - Math.exp(-t * 10)))) * Math.exp(-t * 3);
    const air = f(noise(), 2500) * Math.exp(-t * 6) * 0.3;
    L[i] = Math.tanh((v * 0.4 + boom * 0.8 + air) * 1.2);
    R[i] = Math.tanh((v * 0.4 + boom * 0.8 + air * 0.8) * 1.2);
  }
}, -16);
