#!/usr/bin/env node
/**
 * GoalCrush Fit — procedural sound design for one episode (no samples, no services):
 *  - ambience per location (street hum, lab room tone + treadmill whir, park wind + birds), crossfaded at the cuts
 *  - footsteps on the walkers' real foot contacts (from the gait), louder when the camera is close
 *  - heartbeats in the x-ray beats, in sync with the drawn heart (beatPulse peaks), per walker's rate
 *
 *   node scripts/gcf/build-foley.mjs slow-vs-brisk   → public/audio/gcf/<id>/foley.wav (48 kHz mono)
 */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {loadEpisode} from './load.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const id = process.argv[2];
if (!id) throw new Error('usage: node scripts/gcf/build-foley.mjs <episode-id>');
const {SCRIPT: e, motion} = await loadEpisode(id);

const SR = 48000;
const MIX = {ambience: 1, steps: 1, heart: 1, ...(e.foley?.mix ?? {})};
const N = Math.round(e.seconds * SR);
const out = new Float32Array(N);
let seed = 12345;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;

/** one-pole low-pass in place */
const lp = (x, fc) => {
  const a = 1 - Math.exp((-2 * Math.PI * fc) / SR);
  let y = 0;
  for (let i = 0; i < x.length; i++) x[i] = y += a * (x[i] - y);
  return x;
};
const hp = (x, fc) => {
  const l = lp(Float32Array.from(x), fc);
  for (let i = 0; i < x.length; i++) x[i] -= l[i];
  return x;
};
const noise = (n) => Float32Array.from({length: n}, rnd);
const rms = (x) => Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length);
const norm = (x, r) => {
  const k = r / (rms(x) + 1e-9);
  for (let i = 0; i < x.length; i++) x[i] *= k;
  return x;
};

// ── ambience beds (full length each), mixed per beat with 0.15 s crossfades
const bed = {
  street: (() => {
    const a = norm(lp(lp(noise(N), 180), 180), 0.03);
    const swell = norm(hp(lp(noise(N), 900), 200), 0.012);
    for (let i = 0; i < N; i++) a[i] += swell[i] * (0.5 + 0.5 * Math.sin((2 * Math.PI * i) / SR / 7.3));
    return a;
  })(),
  lab: (() => {
    const a = norm(lp(noise(N), 400), 0.012);
    for (let i = 0; i < N; i++) a[i] += 0.006 * Math.sin((2 * Math.PI * 120 * i) / SR) + 0.004 * Math.sin((2 * Math.PI * 240 * i) / SR);
    const whir = norm(hp(lp(noise(N), 2200), 700), 0.01);
    for (let i = 0; i < N; i++) a[i] += whir[i];
    return a;
  })(),
  park: (() => {
    const w = norm(hp(lp(noise(N), 700), 120), 0.022);
    for (let i = 0; i < N; i++) w[i] *= 0.55 + 0.45 * Math.sin((2 * Math.PI * i) / SR / 5.1) * Math.sin((2 * Math.PI * i) / SR / 2.3 + 1);
    // a few soft bird chirps
    for (let c = 0; c < e.seconds / 2.2; c++) {
      const at = Math.floor((c * 2.2 + 0.7 + Math.abs(rnd()) * 1.2) * SR);
      const f0 = 2800 + Math.abs(rnd()) * 1500;
      for (let k = 0; k < 3; k++) {
        const s0 = at + Math.floor(k * 0.11 * SR);
        const len = Math.floor(0.07 * SR);
        for (let j = 0; j < len && s0 + j < N; j++) {
          const u = j / len;
          w[s0 + j] += 0.018 * Math.sin(2 * Math.PI * (f0 + 900 * u) * (j / SR)) * Math.sin(Math.PI * u) ** 2;
        }
      }
    }
    return w;
  })(),
};
const fade = Math.floor(0.15 * SR);
for (const b of e.beats) {
  const a = Math.max(0, Math.floor(b.from * SR) - fade);
  const z = Math.min(N, Math.floor(b.to * SR) + fade);
  for (let i = a; i < z; i++) {
    const g = Math.min(1, (i - a) / fade, (z - i) / fade);
    out[i] += bed[b.set][i] * g * MIX.ambience;
  }
}

// ── footsteps
const step = (() => {
  const n = Math.floor(0.12 * SR);
  const x = lp(noise(n), 900);
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    x[i] = x[i] * Math.exp(-tt / 0.018) * 0.8 + Math.sin(2 * Math.PI * 85 * tt) * Math.exp(-tt / 0.03) * 0.5;
  }
  return x;
})();
const add = (x, at, g) => {
  const s0 = Math.floor(at * SR);
  for (let i = 0; i < x.length && s0 + i < N; i++) if (s0 + i >= 0) out[s0 + i] += x[i] * g;
};
let steps = 0;
for (const b of e.beats) {
  const close = b.cam.dist < 2.5;
  for (const side of motion.SIDES) {
    if (b.walkers[side].hidden) continue;
    const near = close ? (b.cam.follow === side ? 1 : 0.4) : Math.min(1, 3.2 / b.cam.dist);
    const g = (b.set === 'lab' ? 0.09 : b.set === 'park' ? 0.11 : 0.14) * near * (b.dim ? 0.6 : 1) * MIX.steps;
    // stair-climber (PoseRig.stairClimb): a foot lands on a tread at every whole tread of travel (t = k·period)
    const st = e.characters[side].stair;
    const contacts = st ? Array.from({length: Math.ceil((b.to - b.from) / st.period) + 1}, (_, i) => (Math.ceil(b.from / st.period) + i) * st.period).filter((x) => x >= b.from && x < b.to) : motion.footContacts(e, b, side);
    for (const at of contacts) {
      add(step, at, g * (0.85 + 0.3 * Math.abs(rnd())));
      steps++;
    }
  }
}

// ── heartbeats in the x-ray beats, at the drawn heart's peaks (beatPulse: u = 0.04 and 0.2 of each beat)
const thump = (f0, n = Math.floor(0.25 * SR)) =>
  Float32Array.from({length: n}, (_, i) => {
    const tt = i / SR;
    return Math.sin(2 * Math.PI * (f0 + 40 * Math.exp(-tt / 0.02)) * tt) * Math.exp(-tt / 0.07);
  });
const lub = thump(55);
const dub = thump(47);
let beats = 0;
for (const b of e.beats) {
  if (!b.xray) continue;
  for (const side of motion.SIDES) {
    if (b.walkers[side].hidden) continue;
    const hz = e.heart.beatHz[side];
    const g = (b.cam.dist < 2.5 ? 0.5 : 0.3) * (side === 'b' ? 1 : 0.7) * MIX.heart;
    const start = b.from + b.xray.at;
    for (let n = Math.ceil(start * hz); n / hz < b.to; n++) {
      add(lub, (n + 0.04) / hz, g);
      add(dub, (n + 0.2) / hz, g * 0.6);
      beats++;
    }
  }
}

// write 16-bit WAV at the mixed level (no make-up gain, so the mix settings hold; limited to peak −3 dBFS)
const peak = out.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
const k = Math.min(1, 0.708 / (peak + 1e-9));
const buf = Buffer.alloc(44 + N * 2);
buf.write('RIFF', 0);
buf.writeUInt32LE(36 + N * 2, 4);
buf.write('WAVEfmt ', 8);
buf.writeUInt32LE(16, 16);
buf.writeUInt16LE(1, 20);
buf.writeUInt16LE(1, 22);
buf.writeUInt32LE(SR, 24);
buf.writeUInt32LE(SR * 2, 28);
buf.writeUInt16LE(2, 32);
buf.writeUInt16LE(16, 34);
buf.write('data', 36);
buf.writeUInt32LE(N * 2, 40);
for (let i = 0; i < N; i++) buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, out[i] * k)) * 32767), 44 + i * 2);
const file = path.join(root, 'public', e.foley?.file ?? `audio/gcf/${id}/foley.wav`);
fs.mkdirSync(path.dirname(file), {recursive: true});
fs.writeFileSync(file, buf);
console.log(`${path.relative(root, file)}: ${e.seconds}s, ${steps} footsteps, ${beats} heartbeats, gain ×${k.toFixed(2)}`);
