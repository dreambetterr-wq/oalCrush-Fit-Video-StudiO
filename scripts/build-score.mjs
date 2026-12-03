#!/usr/bin/env node
/**
 * GOALCRUSH FIT — procedural cinematic score.
 * Synthesises an original soundtrack (no samples, no licensing) timed to the
 * episode's scene boundaries: evolving minor-key pad, sub-bass "impacts" on
 * every cut, noise risers into transitions, a heartbeat pulse under the
 * exercise chapter, and shimmering plucks.
 *
 * Usage: node scripts/build-score.mjs [episodeFile] [outFile]
 */
import fs from 'node:fs';
import path from 'node:path';

const epFile = process.argv[2] ?? 'src/videos/fat-loss/episode.ts';
const outFile = process.argv[3] ?? 'public/audio/fat-loss-score.wav';
const src = fs.readFileSync(epFile, 'utf8');
const FPS = 30;
const T = Number(/transitionFrames:\s*(\d+)/.exec(src)[1]);
const scenes = [...src.matchAll(/kind:\s*'(\w+)'[\s\S]*?durationInFrames:\s*(\d+)/g)].map((m) => ({kind: m[1], dur: Number(m[2])}));
let cur = 0;
const starts = scenes.map((s, i) => {
  const st = cur;
  cur += s.dur - (i < scenes.length - 1 ? T : 0);
  return {...s, start: st / FPS, end: cur / FPS};
});
const DUR = cur / FPS + 0.5;
const SR = 48000;
const N = Math.ceil(DUR * SR);
const L = new Float32Array(N);
const R = new Float32Array(N);

// deterministic noise
let seed = 12345;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;
const mtof = (m) => 440 * 2 ** ((m - 69) / 12);

// 1) Pad: chord progression per scene (A minor family), detuned saws softened by one-pole lowpass
const chords = [
  [45, 52, 57, 60, 64], // Am
  [41, 48, 53, 57, 64], // F
  [43, 50, 55, 59, 62], // G
  [45, 52, 57, 60, 67], // Am(add)
  [40, 47, 52, 55, 59], // Em
  [41, 48, 53, 60, 65], // F
  [45, 52, 57, 64, 69], // A (resolve)
];
for (let si = 0; si < starts.length; si++) {
  const sc = starts[si];
  const ch = chords[si % chords.length];
  const a = Math.max(0, sc.start - 0.6), b = Math.min(DUR, sc.end + 1.2);
  const i0 = Math.floor(a * SR), i1 = Math.floor(b * SR);
  ch.forEach((note, ni) => {
    for (const det of [-0.06, 0.07]) {
      const f = mtof(note + det);
      let ph = rnd() * Math.PI, lp = 0;
      const pan = 0.5 + (ni - 2) * 0.12 + det;
      for (let i = i0; i < i1; i++) {
        const t = i / SR;
        ph += (2 * Math.PI * f) / SR;
        const saw = ((ph / Math.PI) % 2) - 1;
        const cutoff = 0.02 + 0.015 * Math.sin(t * 0.3 + ni);
        lp += (saw - lp) * cutoff;
        const env = Math.min(1, (t - a) / 1.2) * Math.min(1, (b - t) / 1.2);
        const v = lp * env * 0.035 * (ni === 0 ? 1.6 : 1);
        L[i] += v * (1 - pan);
        R[i] += v * pan;
      }
    }
  });
}

// 2) Impacts on each cut (sub sine sweep + noise thump)
const impact = (t0, gain = 1) => {
  const i0 = Math.floor(t0 * SR);
  let ph = 0;
  for (let k = 0; k < SR * 2.5 && i0 + k < N; k++) {
    const t = k / SR;
    const f = 34 + 70 * Math.exp(-t * 6);
    ph += (2 * Math.PI * f) / SR;
    const v = (Math.sin(ph) * Math.exp(-t * 1.6) * 0.5 + rnd() * Math.exp(-t * 30) * 0.12) * gain;
    L[i0 + k] += v;
    R[i0 + k] += v;
  }
};
// 3) Risers into transitions (filtered noise swell)
const riser = (tEnd, len = 1.6, gain = 0.12) => {
  const i0 = Math.floor((tEnd - len) * SR);
  let lp = 0;
  for (let k = 0; k < len * SR; k++) {
    const x = k / (len * SR);
    lp += (rnd() - lp) * (0.02 + 0.5 * x * x);
    const v = lp * x * x * gain;
    if (i0 + k >= 0 && i0 + k < N) {
      L[i0 + k] += v * (0.7 + 0.3 * Math.sin(k / 3000));
      R[i0 + k] += v * (0.7 - 0.3 * Math.sin(k / 3000));
    }
  }
};
impact(0.05, 1.1);
starts.slice(1).forEach((s) => {
  riser(s.start + T / FPS / 2);
  impact(s.start + T / FPS / 2, s.kind === 'brandOutro' ? 1.4 : 0.9);
});

// 4) Heartbeat under the exercise chapter (accelerating)
const ex = starts.find((s) => s.kind === 'exercise');
if (ex) {
  let t = ex.start + 0.3;
  while (t < ex.end - 0.3) {
    const p = (t - ex.start) / (ex.end - ex.start);
    const bpm = 68 + (146 - 68) * Math.min(1, p * 2.2);
    for (const [off, g] of [[0, 0.5], [0.16, 0.3]]) {
      const i0 = Math.floor((t + off) * SR);
      let ph = 0;
      for (let k = 0; k < SR * 0.25 && i0 + k < N; k++) {
        const tt = k / SR;
        ph += (2 * Math.PI * (55 + 40 * Math.exp(-tt * 30))) / SR;
        const v = Math.sin(ph) * Math.exp(-tt * 18) * g;
        L[i0 + k] += v;
        R[i0 + k] += v;
      }
    }
    t += 60 / bpm;
  }
}

// 5) Shimmer plucks (pentatonic) sprinkled through the science chapters
const penta = [69, 72, 74, 76, 79, 81, 84];
starts.forEach((s, si) => {
  if (s.kind === 'brandOutro' || s.kind === 'bodyIntro') return;
  for (let t = s.start + 0.8; t < s.end - 0.5; t += 0.75 + ((si * 7 + Math.floor(t * 3)) % 3) * 0.25) {
    const note = penta[Math.floor(Math.abs(rnd()) * penta.length)];
    const f = mtof(note);
    const i0 = Math.floor(t * SR);
    const pan = 0.5 + rnd() * 0.4;
    for (let k = 0; k < SR * 1.5 && i0 + k < N; k++) {
      const tt = k / SR;
      const v = (Math.sin((2 * Math.PI * f * k) / SR) + 0.3 * Math.sin((4 * Math.PI * f * k) / SR)) * Math.exp(-tt * 3.2) * 0.022;
      L[i0 + k] += v * (1 - pan);
      R[i0 + k] += v * pan;
    }
  }
});

// 6) Simple stereo delay/reverb tail, master fade, soft limiter
const D1 = Math.floor(0.31 * SR), D2 = Math.floor(0.47 * SR);
for (let i = D2; i < N; i++) {
  L[i] += R[i - D1] * 0.22 + L[i - D2] * 0.12;
  R[i] += L[i - D1] * 0.22 + R[i - D2] * 0.12;
}
const buf = Buffer.alloc(44 + N * 4);
const w = (o, s) => buf.write(s, o);
w(0, 'RIFF'); buf.writeUInt32LE(36 + N * 4, 4); w(8, 'WAVE'); w(12, 'fmt ');
buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24);
buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); w(36, 'data'); buf.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) {
  const t = i / SR;
  const fade = Math.min(1, t / 0.8) * Math.min(1, (DUR - t) / 2.5);
  const l = Math.tanh(L[i] * 1.4) * 0.85 * fade;
  const r = Math.tanh(R[i] * 1.4) * 0.85 * fade;
  buf.writeInt16LE(Math.round(l * 32767), 44 + i * 4);
  buf.writeInt16LE(Math.round(r * 32767), 46 + i * 4);
}
fs.mkdirSync(path.dirname(outFile), {recursive: true});
fs.writeFileSync(outFile, buf);
console.log(`Score: ${DUR.toFixed(1)}s, ${starts.length} cues → ${outFile}`);
