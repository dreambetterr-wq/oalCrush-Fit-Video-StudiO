/**
 * Reel #12 "The Stanford Sigh": the ONE source of truth for the breathing timeline. Curve, dot, count,
 * lungs, labels, instruction text and sound all read from here.
 *
 * Cyclic sighing (Balban et al., Cell Reports Medicine 2023; timings are our guide, see the research
 * notes): inhale 1 through the nose (2 s) → a short top-up inhale (1 s) → a long exhale through the
 * mouth (6 s). One round = 9 s.
 *
 * Loop: 30 s is not a multiple of 9 s, so the reel opens on a 3 s rest (flat line, the hook) and then
 * runs 3 rounds (27 s). The whole timeline is periodic with 30 s, so the last frame flows into frame 0.
 */
export const FPS = 30;
export const SECONDS = 30;
export const REST = 3;
export const IN1 = 2;
export const IN2 = 1;
export const OUT = 6;
export const ROUND = IN1 + IN2 + OUT;
/** level reached at the end of inhale 1 */
export const TOP1 = 0.7;

export type Kind = 'rest' | 'in1' | 'in2' | 'out';
export type Phase = {kind: Kind; round: number; start: number; end: number; r: number};

const wrap = (t: number) => ((t % SECONDS) + SECONDS) % SECONDS;
/** smooth start + smooth end: breathing never jerks */
export const sine = (k: number) => 0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, Math.min(1, k)));

/** which phase we are in at time t (any t, wrapped to the 30 s loop); start/end are absolute */
export const phaseAt = (t: number): Phase => {
  const base = t - wrap(t);
  const u = wrap(t);
  if (u < REST) return {kind: 'rest', round: -1, start: base, end: base + REST, r: u};
  const round = Math.floor((u - REST) / ROUND);
  const s = base + REST + round * ROUND;
  const r = u - REST - round * ROUND;
  if (r < IN1) return {kind: 'in1', round, start: s, end: s + IN1, r};
  if (r < IN1 + IN2) return {kind: 'in2', round, start: s + IN1, end: s + IN1 + IN2, r};
  return {kind: 'out', round, start: s + IN1 + IN2, end: s + ROUND, r};
};

/** lung fill 0 (empty) … 1 (full) */
export const level = (t: number) => {
  const p = phaseAt(t);
  if (p.kind === 'rest') return 0;
  if (p.kind === 'in1') return TOP1 * sine(p.r / IN1);
  if (p.kind === 'in2') return TOP1 + (1 - TOP1) * sine((p.r - IN1) / IN2);
  return 1 - sine((p.r - IN1 - IN2) / OUT);
};

/** the count under the dot: 1-2, then 1, then 1…6 (null during the rest) */
export const countAt = (t: number) => {
  const p = phaseAt(t);
  if (p.kind === 'rest') return null;
  const n = Math.floor(t - p.start) + 1;
  return {n, at: p.start + n - 1, phase: p};
};

/** every phase segment that overlaps [a, b] (absolute times) */
export const segments = (a: number, b: number) => {
  const out: Phase[] = [];
  let t = a;
  for (let i = 0; i < 40 && t < b; i++) {
    const p = phaseAt(t);
    out.push(p);
    t = p.end + 1e-6;
  }
  return out;
};

/** round starts (bells) inside one loop */
export const ROUND_STARTS = [0, 1, 2].map((i) => REST + i * ROUND);

/**
 * Lungs fill level (0…1 of the lobes), the same easing as the dot: rest 15 %, inhale 1 → 70 %,
 * inhale 2 → 100 %, exhale → 15 %. Each phase maps the dot's level linearly, so the two always match.
 */
export const fillAt = (t: number) => {
  const p = phaseAt(t);
  const lv = level(t);
  if (p.kind === 'in1') return 0.15 + 0.55 * (lv / TOP1);
  if (p.kind === 'in2') return 0.7 + 0.3 * ((lv - TOP1) / (1 - TOP1));
  return 0.15 + 0.85 * lv; // rest (lv 0) and exhale
};
