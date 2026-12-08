/**
 * Reel #10 v2 — "HOW FAR TO RUN TO BURN 1 KG OF FAT?" (GoalCrush Fit, EN, ≈43 s). Our own story: THE ROAD.
 * One mannequin runs toward the camera; every number is shown as road length. Cut on the real narration.
 *
 * The only numbers (brief §1): 7,700 kcal per kg of fat · 70 kcal/km (70 kg runner) · 110 km · one sweet
 * drink 200 kcal = 2.9 km · 200 × 30 days = 6,000 kcal ≈ 0.8 kg · walk 30 min +150 kcal + skip the drink
 * +200 kcal = 350 kcal/day. Every counter lands on its number BEFORE the voice says it.
 */
import {buildVoTimeline, type VoManifest} from '../voTimeline';
import vo from './vo.json';

export const T = buildVoTimeline(vo as VoManifest, {
  start: 0.15,
  gap: 0.15,
  pauseAfter: {1: 0.2, 3: 0.25, 4: 0.2, 5: 1.6, 6: 0.3, 8: 0.8, 9: 0.3, 10: 1.2, 11: 0.4, 12: 0.4, 14: 0.2, 15: 0.8, 16: 0.4, 17: 0.15},
});
export const END_HOLD = 1.4;
export const SECONDS = Math.round((T.speechEnd + END_HOLD) * 30) / 30;
export const w = (line: number, prefix: string, nth = 0) => T.word(line, prefix, nth);
export const S = T.S;
export const E = (line: number) => T.lines[line - 1].end;

export type SceneId = 'hook' | 'loop' | 'math' | 'drink' | 'grid' | 'answer' | 'end';
const starts: [SceneId, number][] = [
  ['hook', 0],
  ['loop', S(2) - 0.1],
  ['math', S(4) - 0.15],
  ['drink', S(7) - 0.1],
  ['grid', S(10) - 0.1],
  ['answer', S(13) - 0.1],
  ['end', S(17) - 0.1],
];
export const SCENES = starts.map(([id, a], i) => ({id, start: a, end: i + 1 < starts.length ? starts[i + 1][1] : SECONDS}));
export const scene = (id: SceneId) => SCENES.find((s) => s.id === id)!;
export const sceneAt = (t: number) => SCENES.find((s) => t >= s.start && t < s.end) ?? SCENES[SCENES.length - 1];

/** walking window (the answer): run → walk, walk → run again for the end (same shot as frame 0) */
export const WALK_IN = [S(13) - 0.3, S(13) + 0.9] as const;
export const WALK_OUT = [S(17) - 0.4, S(17) + 0.6] as const;

export const C = {
  bg: '#121315',
  bg2: '#1b1d20',
  white: '#FFFFFF',
  dim: 'rgba(255,255,255,0.6)',
  faint: 'rgba(255,255,255,0.18)',
  lime: '#B5FF3A',
  red: '#FF5A4E',
  font: '"Poppins", "Inter", sans-serif',
} as const;

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const lin = (t: number, a: number, b: number) => clamp01((t - a) / Math.max(1e-4, b - a));
export const easeOut = (k: number) => 1 - Math.pow(1 - k, 3);
export const easeInOut = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
export const backOut = (k: number, s = 1.7) => 1 + (s + 1) * Math.pow(k - 1, 3) + s * Math.pow(k - 1, 2);
export const smooth = (k: number) => k * k * (3 - 2 * k);
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
