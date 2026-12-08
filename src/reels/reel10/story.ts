/**
 * Reel #10 — "HOW FAR TO RUN FOR 1 KG OF FAT?" (GoalCrush Fit, English, narrated explainer, ~88 s).
 * Every scene is cut on the real narration (vo.json: Edge TTS + word timings).
 *
 * Facts used (rounded, all widely cited):
 *  - 1 kg of body fat ≈ 7,700 kcal (≈ 3,500 kcal/lb; Wishnofsky 1958)
 *  - running costs ≈ 1 kcal per kg of body weight per km (Margaria et al. 1963) → 70 kg: 70 kcal/km
 *  - 7,700 / 70 = 110 km ≈ 2.6 marathons
 *  - large soda ≈ 200 kcal, croissant ≈ 250 kcal; 230 kcal × 30 days = 6,900 kcal ≈ 1 kg on paper
 *  - weight loss slows as you get lighter (Hall et al., Lancet 2011)
 *  - burning 1 kg of fat exhales ≈ 2.8 kg of CO₂ (Meerman & Brown, BMJ 2014)
 */
import {buildVoTimeline, type VoManifest} from '../voTimeline';
import vo from './vo.json';

export const T = buildVoTimeline(vo as VoManifest, {
  start: 0.15,
  gap: 0.3,
  pauseAfter: {1: 0.45, 2: 0.3, 4: 0.5, 5: 0.3, 6: 0.5, 9: 0.2, 10: 0.2, 11: 0.6, 13: 0.2, 15: 0.4, 16: 0.5, 18: 0.4, 19: 0.5, 21: 0.3, 22: 0.5, 23: 0.2, 24: 0.2, 25: 0.4},
});
export const END_HOLD = 2.4;
export const SECONDS = Math.ceil((T.speechEnd + END_HOLD) * 10) / 10;

export type SceneId = 'hook' | 'recap' | 'energy' | 'battery' | 'valve' | 'maths' | 'other' | 'outrun' | 'movement' | 'both' | 'catch' | 'small' | 'oneline' | 'end';
const firstLine: [SceneId, number][] = [
  ['hook', 1],
  ['recap', 2],
  ['energy', 3],
  ['battery', 5],
  ['valve', 6],
  ['maths', 7],
  ['other', 12],
  ['outrun', 16],
  ['movement', 17],
  ['both', 19],
  ['catch', 20],
  ['small', 22],
  ['oneline', 23],
  ['end', 26],
];
/** scene windows: each scene starts a beat before its first line */
export const SCENES = firstLine.map(([id, line], i) => {
  const start = i === 0 ? 0 : T.S(line) - 0.2;
  const next = firstLine[i + 1];
  return {id, start, end: next ? T.S(next[1]) - 0.2 : SECONDS};
});
export const scene = (id: SceneId) => SCENES.find((s) => s.id === id)!;

/** colours */
export const C = {
  bg: '#141517',
  bg2: '#1c1e21',
  white: '#FFFFFF',
  dim: 'rgba(255,255,255,0.55)',
  faint: 'rgba(255,255,255,0.16)',
  lime: '#B5FF3A',
  blue: '#7CC4FF',
  red: '#FF5A4E',
  font: '"Poppins", "Inter", sans-serif',
  body: '"Inter", sans-serif',
} as const;

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const lin = (t: number, a: number, b: number) => clamp01((t - a) / Math.max(1e-4, b - a));
export const easeOut = (k: number) => 1 - Math.pow(1 - k, 3);
export const easeInOut = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
export const backOut = (k: number, s = 1.7) => 1 + (s + 1) * Math.pow(k - 1, 3) + s * Math.pow(k - 1, 2);
export const smooth = (k: number) => k * k * (3 - 2 * k);
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
/** 0→1 from `a` over `d` seconds, eased out */
export const pop = (t: number, a: number, d = 0.35) => easeOut(lin(t, a, a + d));
