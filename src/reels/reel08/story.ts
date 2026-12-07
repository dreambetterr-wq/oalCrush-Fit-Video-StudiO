/**
 * Reel #08 — "WHERE DOES FAT GO?" (GoalCrush Fit, English). 26 s, 1080×1920, 30 fps.
 * Open loop: hook (10 kg of fat vanishes off a scale) → 4 wrong guesses, each stamped with a red X →
 * black "the answer: something you do 17,000 times a day" → reveal: you BREATHE it out (CO2) →
 * data card (84% CO2 / 16% water, Meerman & Brown, BMJ 2014) → twist + "Part 2" CTA → ends on the
 * empty scale, the same frame the hook starts on (clean loop).
 */
export const SECONDS = 26;

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const lin = (t: number, a: number, b: number) => clamp01((t - a) / Math.max(1e-4, b - a));
export const easeOut = (k: number) => 1 - Math.pow(1 - k, 3);
export const easeInOut = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
export const backOut = (k: number, s = 1.7) => 1 + (s + 1) * Math.pow(k - 1, 3) + s * Math.pow(k - 1, 2);
/** 0→1 in [a, a+fin], 1→0 in [b-fout, b] */
export const win = (t: number, a: number, b: number, fin = 0.2, fout = 0.2) => Math.min(easeOut(lin(t, a, a + fin)), 1 - lin(t, b - fout, b));

export const LIME = '#8BD23F';
export const RED = '#FF2D2D';
export const BLACK = '#050505';
export const FONT = '"Poppins", "Inter", sans-serif';
/** text safe zone: keep text between these y values */
export const SAFE = {top: 220, bottom: 1920 - 380};

// ── timeline (seconds) ──
export const HOOK = [0, 1.5] as const;
export const DROP_LAND = 0.38; // the fat block hits the scale
export const KG_COUNT = [0.4, 0.78] as const; // 0.0 → 10.0 kg
export const VANISH = [1.02, 1.32] as const; // the block disappears in a puff
export const QUESTION = [1.5, 3.0] as const;
export type GuessId = 'sweat' | 'poop' | 'muscle' | 'heat';
export const GUESSES: {id: GuessId; at: readonly [number, number]; text: string}[] = [
  {id: 'sweat', at: [3.0, 5.2], text: 'Sweated out?'},
  {id: 'poop', at: [5.2, 7.4], text: 'Pooped out?'},
  {id: 'muscle', at: [7.4, 9.6], text: 'Turned into muscle?'},
  {id: 'heat', at: [9.6, 12.0], text: 'Burned into heat?'},
];
/** the red X stamps this long before the end of each guess */
export const X_LEAD = 0.6;
export const OPEN_LOOP = [12.0, 14.5] as const;
export const REVEAL = [14.5, 18.6] as const;
/** the exhale footage hands over to the 3D CO2 molecules (match cut on the breath cloud) */
export const MATCH_CUT = 16.1;
export const DATA = [18.6, 22.0] as const;
export const TWIST = [22.0, 24.2] as const;
export const CTA = [24.2, SECONDS] as const;

export const TEXT = {
  hook: '10 kg of fat vanished.',
  question: 'Where did it actually go?',
  questionSub: 'Even many doctors get this wrong.',
  openLoop: ['The answer:', 'something you do', '17,000 times a day.'],
  reveal: ['You', 'BREATHE', 'it out.'],
  data: {
    title: '10 kg of fat leaves as…',
    co2: {kg: '8.4 kg', label: 'exhaled as CO₂', pct: 84},
    h2o: {kg: '1.6 kg', label: 'water (urine, sweat, breath)', pct: 16},
    equation: 'C₅₅H₁₀₄O₆ + 78 O₂ → 55 CO₂ + 52 H₂O + energy',
    note: 'Only when your body burns it for energy (calorie deficit).',
    source: 'Source: Meerman & Brown, BMJ 2014',
  },
  twist: ['So why can’t you', 'just breathe faster?'],
  cta: {part: 'Part 2 →', follow: 'Follow'},
} as const;
