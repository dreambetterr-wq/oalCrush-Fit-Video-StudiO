import type {EpisodeScript} from '../types';

/**
 * GCF VS · Episode 1 — "SLOW vs BRISK WALK".
 * The whole episode is this file: texts, numbers, colours, timings, shots, gaits, voice lines, SFX.
 * Next episodes: copy this file, change it, run the builders (see src/gcf-vs/README.md).
 */
const RED = '#E5322D';
const GREEN = '#8CF24A';

const CUTS = [3.0, 9.0, 11.6, 13.8, 16.0, 24.0, 33.0, 37.0];
/** soft heartbeat thumps in the x-ray close-ups, at each heart's own rate */
const beats = (from: number, to: number, hz: number, v: number) => Array.from({length: Math.floor((to - from) * hz)}, (_, i) => ({at: from + 0.15 + i / hz, k: 'thump', v}));

export const SCRIPT: EpisodeScript = {
  id: 'vs-walk',
  title: 'SLOW vs BRISK WALK',
  fps: 30,
  seconds: 42,
  width: 1080,
  height: 1920,
  voice: {name: 'en-US-AndrewNeural', rate: '+6%'},
  palette: {
    sky: '#0a1230',
    fog: '#0e1a3c',
    road: '#151923',
    window: '#ffc861',
    lamp: '#ffd58a',
    text: '#ffffff',
    dimText: 'rgba(255,255,255,0.42)',
    glass: 'rgba(10,16,38,0.74)',
    glassLine: 'rgba(150,175,255,0.2)',
    accent: GREEN,
  },
  characters: {
    a: {
      label: 'SLOW',
      shirt: RED,
      color: RED,
      face: {lid: 0.62, open: 0.9, brow: -0.2, tilt: -0.15, smile: -0.12, mouth: 0, wide: 0.85, lookX: -0.25, lookY: -0.1},
      gait: {speed: 0.85, period: 1.4, duty: 0.66, armSwing: 0.1, armBias: -0.03, elbow: 0.16, elbowSwing: 0.05, lean: 0.0, lift: 0.045, pelvisYaw: 0.04},
      x: -0.45,
    },
    b: {
      label: 'BRISK',
      shirt: null,
      color: GREEN,
      face: {lid: 0.15, brow: -0.1, tilt: 0.35, smile: 0.4, smirk: 0.15, wide: 0.9},
      gait: {speed: 1.75, period: 1.0, duty: 0.6, armSwing: 0.46, armBias: 0.0, elbow: 1.1, elbowSwing: 0.18, lean: 0.09, lift: 0.08},
      x: 0.45,
    },
  },
  shots: [
    // 1 HOOK: side by side, low 3/4 front, the camera drifts back
    {id: 'hook', from: 0, to: CUTS[0], cam: {follow: 'mid', az: 0.36, dist: 6.4, height: 0.62, lookY: 1.3, fov: 36, to: {dist: 7.0, az: 0.28}}, walkers: {a: {z0: 0}, b: {z0: 0}}},
    // 2 WALK: the camera tracks BRISK, SLOW falls behind (smaller and smaller in the background)
    {id: 'walk', from: CUTS[0], to: CUTS[1], cam: {follow: 'mid', az: 0.16, dist: 6.2, height: 0.62, lookY: 1.5, fov: 36, lead: 0.8, to: {az: 0.1, dist: 7.4}}, walkers: {a: {z0: -1.2}, b: {z0: 0}}},
    // 3 X-RAY: side two-shot, the bodies turn translucent, then a close-up on each heart
    {id: 'xray', from: CUTS[1], to: CUTS[2], cam: {follow: 'mid', az: 1.42, dist: 6.6, height: 1.0, lookY: 1.1, fov: 34, to: {dist: 6.0}}, walkers: {a: {z0: 0.6}, b: {z0: 0}}, xray: {at: 0.3, dur: 0.9}},
    {id: 'xray-a', from: CUTS[2], to: CUTS[3], cam: {follow: 'a', az: 0.55, dist: 1.75, height: 1.32, lookY: 1.25, fov: 32, to: {az: 0.45}}, walkers: {a: {z0: 0}, b: {z0: 0, hidden: true}}, xray: {at: 0, dur: 0}},
    {id: 'xray-b', from: CUTS[3], to: CUTS[4], cam: {follow: 'b', az: -0.55, dist: 1.75, height: 1.32, lookY: 1.25, fov: 32, to: {az: -0.45}}, walkers: {a: {z0: 0, hidden: true}, b: {z0: 0}}, xray: {at: 0, dur: 0}},
    // 4 STUDY: wide, low, the street in the fog; the card sits over a dimmed shot
    {id: 'study', from: CUTS[4], to: CUTS[5], cam: {follow: 'b', az: 0.2, dist: 7.0, height: 0.4, lookY: 1.6, fov: 40, to: {dist: 5.8}}, walkers: {a: {z0: -1.0}, b: {z0: 0}}, dim: 0.42},
    // 5 RESULTS: crane down the road, both walkers small
    {id: 'results', from: CUTS[5], to: CUTS[6], cam: {follow: 'b', az: 0.12, dist: 9.0, height: 5.6, lookY: 0.4, fov: 40, to: {height: 4.6, dist: 8.2}}, walkers: {a: {z0: 0}, b: {z0: 0}}, dim: 0.5},
    // 6 TWIST: 3/4 front tracking both; he speeds up, his face turns determined
    {id: 'twist', from: CUTS[6], to: CUTS[7], cam: {follow: 'mid', az: 0.25, dist: 7.6, height: 0.8, lookY: 1.4, fov: 36, to: {az: 0.18, dist: 6.9}}, walkers: {a: {z0: -1.3, rampTo: 'b', rampAt: 0.6, rampDur: 1.3, faceTo: {lid: 0.08, open: 1.05, brow: -0.35, tilt: 0.85, smile: 0.05, mouth: 0.05, teeth: 0.35, wide: 1.0}, faceAt: 0.45}, b: {z0: 0}}},
    // 7 CTA: both brisk now, side by side
    {id: 'cta', from: CUTS[7], to: 42, cam: {follow: 'mid', az: 0.3, dist: 6.6, height: 0.62, lookY: 1.55, fov: 36, to: {dist: 7.2}}, walkers: {a: {z0: 0, gait: 'b', faceTo: {lid: 0.12, brow: -0.15, tilt: 0.45, smile: 0.35, wide: 0.95}, faceAt: 0}, b: {z0: 0}}, dim: 0.45},
  ],
  vo: [
    {at: 0.1, text: 'Two people. Same one-hour walk every day. Only the speed is different.', keys: ['same', 'speed']},
    {at: 4.1, text: 'He strolls. He walks briskly: fast enough to talk, but not to sing.', keys: ['strolls', 'briskly', 'talk', 'sing']},
    {at: 9.2, text: 'At a brisk pace, your heart and blood vessels get a real workout.', keys: ['brisk', 'heart', 'workout']},
    {at: 16.2, text: 'Researchers in China followed half a million adults for seven and a half years.', keys: ['half', 'million', 'years']},
    {at: 24.2, text: 'Every extra hour a day of activity like brisk walking was linked to 9% fewer heart attacks, 6% fewer strokes and 12% fewer heart-disease deaths.', keys: ['9%', '6%', '12%']},
    {at: 33.2, text: 'No gym. No equipment. Just walk faster.', keys: ['faster']},
  ],
  titles: [{text: 'Same 1-hour walk.', sub: 'Different speed.', from: 0.1, to: 3.0}],
  tags: [
    {from: 0.4, to: 11.6},
    {from: 33.0, to: 37.0},
  ],
  hud: {label: 'HEART RATE', from: 3.3, to: 9.0, level: {a: 0.26, b: 0.72}, wiggle: {a: 0.025, b: 0.07}},
  heart: {beatHz: {a: 1.15, b: 2.0}, flow: {a: 0.35, b: 1.1}, label: 'HEART'},
  study: {from: 16.3, to: 24.0, tag: 'STUDY', title: 'China Kadoorie Biobank', lines: ['~500,000 adults', 'followed 7.5 years', 'JAMA Cardiology']},
  results: {
    from: 24.3,
    to: 33.0,
    title: 'LOWER RISK',
    bars: [
      {label: 'Heart attack', value: 9, text: '−9%'},
      {label: 'Stroke', value: 6, text: '−6%'},
      {label: 'Heart-disease death', value: 12, text: '−12%'},
    ],
    note: 'per extra hour/day of activity like brisk walking · association, not proof',
    color: GREEN,
  },
  cta: {from: 37.2, text: ['Team SLOW or Team BRISK?', 'Comment below.']},
  music: {file: 'audio/gcf-vs/vs-walk/music.wav', gain: 0.14},
  sfx: [
    ...CUTS.map((at) => ({at: at - 0.2, k: 'whoosh', v: 0.25})),
    {at: 9.5, k: 'xray', v: 0.35},
    ...beats(CUTS[2], CUTS[3], 1.15, 0.55),
    ...beats(CUTS[3], CUTS[4], 2.0, 0.55),
    {at: 16.3, k: 'blip', v: 0.35},
    {at: 24.6, k: 'blip', v: 0.3},
    {at: 25.6, k: 'blip', v: 0.3},
    {at: 26.6, k: 'blip', v: 0.3},
    {at: 34.0, k: 'rise', v: 0.35},
    {at: 37.2, k: 'blip', v: 0.35},
  ],
};
export default SCRIPT;
