/**
 * Reel #09 — "3 STAIRCASES" (GoalCrush Fit). 26 s, 1080×1920, 30 fps, no voice, no big text.
 * Three parallel 90-step staircases (one step = one day). Three fat mannequins start on Day 1:
 *  · CRASH DIET (back, red): sprints 3 steps at a time, weakens, slips and slides back down, ends sitting.
 *  · MOTIVATION (front, yellow): runs, sits with his phone, runs, sits… ends near the middle.
 *  · CONSISTENCY (middle, lime, black GoalCrush tee): one calm pace the whole way (2 steps per footfall),
 *    his belly shrinks in 4 stages, reaches DAY 90 fit, crown. Last frame: "WHICH ONE ARE YOU? 👇".
 * Story told only by how they climb. One-step-one-day + a constant pace means CONSISTENCY covers
 * ~4 steps/s, so the others' peaks sit higher than in the brief (crash ≈ 53, motivation ≈ 54).
 */
export const SECONDS = 26;

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const lin = (t: number, a: number, b: number) => clamp01((t - a) / Math.max(1e-4, b - a));
export const easeOut = (k: number) => 1 - Math.pow(1 - k, 3);
export const easeInOut = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
export const backOut = (k: number, s = 1.7) => 1 + (s + 1) * Math.pow(k - 1, 3) + s * Math.pow(k - 1, 2);
export const smooth = (k: number) => k * k * (3 - 2 * k);
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

export const LIME = '#8BD23F';
export const RED = '#FF3B3B';
export const YELLOW = '#FFD23F';
export const FONT = '"Poppins", "Inter", sans-serif';

// ── staircases (lane metres) ──
export const STEPS = 90;
export const RISE = 0.1;
export const RUN = 0.25;
export const STAIR_W = 1.25;
/** z of each staircase: crash at the back, consistency in the middle, motivation in front (nearest) */
export const LANES = {crash: -1.95, cons: 0, mot: 1.95} as const;
export const PLATFORM = 1.8;
/** x of the middle of step k (k = 1..90), top of step k */
export const stepX = (k: number) => (k - 0.5) * RUN;
export const stepTop = (k: number) => Math.max(0, Math.min(STEPS, k)) * RISE;

// ── progress (in steps) over time: monotone cubic through keyframes ──
type Key = [number, number];
const monotone = (keys: Key[]) => {
  const n = keys.length;
  const d = keys.slice(1).map((k, i) => (k[1] - keys[i][1]) / (k[0] - keys[i][0]));
  const m = keys.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2));
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) {
      m[i] = 0;
      m[i + 1] = 0;
      continue;
    }
    const a = m[i] / d[i];
    const b = m[i + 1] / d[i];
    const s = a * a + b * b;
    if (s > 9) {
      const tau = 3 / Math.sqrt(s);
      m[i] = tau * a * d[i];
      m[i + 1] = tau * b * d[i];
    }
  }
  return (t: number) => {
    if (t <= keys[0][0]) return keys[0][1];
    if (t >= keys[n - 1][0]) return keys[n - 1][1];
    let i = 0;
    while (t > keys[i + 1][0]) i++;
    const h = keys[i + 1][0] - keys[i][0];
    const s = (t - keys[i][0]) / h;
    const h00 = 2 * s ** 3 - 3 * s ** 2 + 1;
    const h10 = s ** 3 - 2 * s ** 2 + s;
    const h01 = -2 * s ** 3 + 3 * s ** 2;
    const h11 = s ** 3 - s ** 2;
    return h00 * keys[i][1] + h10 * h * m[i] + h01 * keys[i + 1][1] + h11 * h * m[i + 1];
  };
};

/** CONSISTENCY: one constant pace, Day 1 → Day 90 at 22.5 s */
export const CONS_TOP = 22.5;
export const consP = (t: number) => 1 + (STEPS - 1) * clamp01(t / CONS_TOP);
/** his body: 4 stages (fat → less fat → normal → fit), each change over ~2 steps */
export const consFat = (p: number) => {
  const st = [
    [23, 1, 0.66],
    [46, 0.66, 0.33],
    [69, 0.33, 0],
  ] as const;
  let f = 1;
  for (const [at, a, b] of st) if (p >= at - 1) f = lerp(a, b, smooth(lin(p, at - 1, at + 1)));
  return f;
};

/** CRASH DIET: sprints, slows, slips at the top of his run and slides back down */
export const CRASH_N = 3;
export const crashUp = monotone([
  [0, 3],
  [2, 19],
  [4, 33],
  [6, 43],
  [8, 50],
  [9.7, 53],
]);
export const SLIP = [9.8, 10.25] as const; // loses his footing, falls back onto his seat
export const SLIDE = [10.25, 11.8] as const; // slides down the stairs
export const CRASH_LOW = 34;
export const crashSlideP = (t: number) => lerp(53, CRASH_LOW, easeInOut(lin(t, SLIDE[0], SLIDE[1])));

/** MOTIVATION: bursts and rests (sits with his phone) */
export const MOT_N = 3;
export const MOT = {
  runs: [
    [0, 3.5, 2, 30],
    [5.0, 7.0, 30, 46],
    [14.6, 16.0, 46, 54],
  ],
  rests: [
    [3.5, 5.0, 30],
    [7.0, 14.6, 46],
    [16.0, 26, 54],
  ],
} as const;
export const motP = (t: number) => {
  for (const [a, b, p0, p1] of MOT.runs) if (t >= a && t < b) return lerp(p0, p1, smooth(lin(t, a, b)) * 0.15 + lin(t, a, b) * 0.85);
  for (const [a, b, p] of MOT.rests) if (t >= a && t < b) return p;
  return 2;
};
export const motResting = (t: number) => MOT.rests.some(([a, b]) => t >= a && t < b);

// ── text ──
export const TITLE = [0, 2.5] as const;
export const QUESTION_AT = 24.6;
export const CROWN_AT = 23.0;
