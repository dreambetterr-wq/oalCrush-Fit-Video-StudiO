/**
 * Reel #06 (rebuild) — "5 TYPES OF PEOPLE TRYING TO LOSE WEIGHT". 30 s, 1080×1920, 30 fps, loops.
 * Single source of truth for timing, scores, camera zooms, bubbles and faces.
 */
import {clamp01, ease} from '../../engine/timeline';
import {face, Face, mixFace} from '../../coach/face';

export const SECONDS = 30;
export type CoachId = 'tomorrow' | 'bunny' | 'monday' | 'protein' | 'scale';
export const ORDER: CoachId[] = ['tomorrow', 'bunny', 'monday', 'protein', 'scale'];
export const ACCENT: Record<CoachId, string> = {tomorrow: '#A3A9B3', bunny: '#FFD23F', monday: '#FF3B3B', protein: '#3FA9FF', scale: '#B05CFF'};
export const LABEL: Record<CoachId, string> = {tomorrow: 'TOMORROW', bunny: 'BUNNY', monday: 'MONDAY', protein: 'PROTEIN', scale: 'SCALE'};
export const GOLD = '#FFC83D';

/** stations along one long bar (m) */
export const PITCH = 0.9;
export const STATION_X: Record<CoachId, number> = Object.fromEntries(ORDER.map((id, i) => [id, (i - 2) * PITCH])) as Record<CoachId, number>;

export const pr = (t: number, a: number, b: number, e = 'power2.inOut') => ease(e)(clamp01((t - a) / Math.max(1e-4, b - a)));
export const win = (t: number, a: number, b: number, f = 0.2) => pr(t, a - f, a, 'power1.out') * (1 - pr(t, b, b + f, 'power1.in'));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** piecewise-linear rep phase (integer n = top of rep n, the counter ticks there) */
const curve = (pts: [number, number][]) => (t: number) => {
  if (t <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    const [t1, v1] = pts[i];
    const [t0, v0] = pts[i - 1];
    if (t <= t1) return v0 + ((v1 - v0) * (t - t0)) / (t1 - t0);
  }
  return pts[pts.length - 1][1];
};

// ── drops (release from the bar → landing) ──────────────────────────────
export const BUN_RELEASE = 6.95;
export const BUN_LAND = 7.25; // BRUK!
export const MON_RELEASE = 12.15;
export const MON_LAND = 12.45;
export const SCA_RELEASE = 19.9;
export const SCA_LAND = 20.2; // KRAK!

// ── PROTEIN: fat → the plan (three beats) → fit ─────────────────────────
export const PRO_OFF1 = [8.05, 10.55] as const; // down for beat A (plate on the kitchen scale)
export const PRO_OFF2 = [13.35, 17.65] as const; // down for beat B (eats) and C (walks)
export const BEAT_A = [8.35, 10.15] as const;
export const BEAT_B = [13.65, 15.45] as const;
export const BEAT_C = [15.65, 17.45] as const;
export const SLIM = [8.4, 17.4] as const; // the belly shrinks smoothly across the plan
export const PRO_WIN = 26.0;
/**
 * PROTEIN's body, stage by stage (trunk = belly/waist/chest/face fat, limbs = arm/leg fat;
 * 0 = the athletic coach). 1 start · 2 after the meal · 3 after the treadmill ·
 * 4 after the pull-ups (arms, shoulders, chest come through) · 5 final winner.
 */
export const PRO_STAGES = [
  {name: '1 START', trunk: 1, limbs: 1},
  {name: '2 MEAL', trunk: 0.86, limbs: 0.93},
  {name: '3 TREADMILL', trunk: 0.6, limbs: 0.78},
  {name: '4 PULL-UPS', trunk: 0.3, limbs: 0.35},
  {name: '5 WINNER', trunk: 0, limbs: 0},
] as const;
export const fatOf = (id: CoachId, t: number) => (id === 'protein' ? 1 - pr(t, SLIM[0], SLIM[1], 'sine.inOut') : 1);

/** rep phases (frame 0: everyone mid-rep, counters 2–6) */
export const PHASE: Record<Exclude<CoachId, 'tomorrow'>, (t: number) => number> = {
  bunny: curve([[0, 5.35], [6.75, 18], [6.95, 18.5]]),
  monday: curve([[0, 4.3], [11.9, 25], [12.15, 25.5]]),
  scale: curve([[0, 2.6], [19.6, 39], [19.9, 39.5]]),
  // fat: slow · back on the bar between the beats · fit: fast, short reps to 70
  protein: curve([[0, 6.4], [7.8, 18], [8.05, 18.5], [10.8, 18.5], [13.1, 25], [13.35, 25.5], [17.9, 25.5], [PRO_WIN, 70], [30, 70]]),
};
export const FINAL: Record<CoachId, number> = {tomorrow: 0, bunny: 18, monday: 25, scale: 39, protein: 70};
export const quitAt: Partial<Record<CoachId, number>> = {bunny: BUN_RELEASE, monday: MON_RELEASE, scale: SCA_RELEASE};
export const countOf = (id: CoachId, t: number) => (id === 'tomorrow' ? 0 : Math.min(FINAL[id], Math.max(0, Math.floor(PHASE[id](t)))));
/** time of the last counter change (for the pop) */
export const countChangedAt = (id: CoachId, t: number) => {
  const c = countOf(id, t);
  let lo = t - 1.0;
  if (countOf(id, lo) === c) return -9;
  let hi = t;
  for (let i = 0; i < 14; i++) {
    const m = (lo + hi) / 2;
    if (countOf(id, m) === c) hi = m;
    else lo = m;
  }
  return hi;
};

// ── camera: one locked wide front shot + straight zoom-ins ──────────────
export type Cam = {x: number; y: number; z: number; /** screen row of the camera's eye level */ hz: number};
/** wide: everything inside x 15–945 (right 12% kept clear for the app UI) and above y 1540 */
export const WIDE: Cam = {x: 0.29, y: 1.6, z: 10.2, hz: 1205};
export type Zoom = {id: string; t0: number; t1: number; to: Cam};
const IN = 0.3;
const OUT = 0.3;
/** key moments: in ~0.3 s, hold, out ~0.3 s (straight, no rotation) */
/**
 * Close-ups (straight dolly, no rotation). x/z solved against the real posed meshes
 * (QC dump: every coach fully in or fully out of frame, the focus left of x 945);
 * y/hz: everyone in frame top to bottom, the focus face below the scoreboard.
 */
export const ZOOMS: Zoom[] = [
  {id: 'bunny', t0: 6.55, t1: 8.15, to: {x: -0.55, y: 1.0, z: 3.65, hz: 1116}},
  {id: 'beatA', t0: 8.3, t1: 10.15, to: {x: 1.31, y: 0.95, z: 3.5, hz: 1110}},
  {id: 'monday', t0: 11.85, t1: 13.4, to: {x: 0.33, y: 1.0, z: 3.75, hz: 1139}},
  {id: 'beatB', t0: 13.6, t1: 15.45, to: {x: 1.29, y: 1.2, z: 3.55, hz: 939}},
  {id: 'beatC', t0: 15.6, t1: 17.45, to: {x: 1.24, y: 1.2, z: 3.9, hz: 910}},
  {id: 'scale', t0: 19.65, t1: 21.4, to: {x: 1.53, y: 1.0, z: 3.95, hz: 1069}},
  {id: 'win', t0: 25.7, t1: 27.3, to: {x: 1.46, y: 1.4, z: 4.75, hz: 1147}},
];
export const camAt = (t: number): Cam & {zoom: number; focus: string | null} => {
  for (const z of ZOOMS) {
    if (t < z.t0 || t > z.t1) continue;
    const k = Math.min(pr(t, z.t0, z.t0 + IN, 'power2.inOut'), 1 - pr(t, z.t1 - OUT, z.t1, 'power2.inOut'));
    // dolly in on a straight line (z eased so the apparent size grows evenly)
    const zz = 1 / lerp(1 / WIDE.z, 1 / z.to.z, k);
    const kk = (WIDE.z - zz) / (WIDE.z - z.to.z);
    return {x: lerp(WIDE.x, z.to.x, kk), y: lerp(WIDE.y, z.to.y, kk), z: zz, hz: lerp(WIDE.hz, z.to.hz, kk), zoom: k, focus: z.id};
  }
  return {...WIDE, zoom: 0, focus: null};
};
/** camera shake on the two impacts */
export const IMPACTS: [number, number][] = [
  [BUN_LAND, 0.03],
  [SCA_LAND, 0.035],
];

// ── speech bubbles (≤ 4 words, ≥ 1.5 s, only in the wide shot) ─────────
export type Line = {id: CoachId; text: string; t0: number; t1: number};
export const LINES: Line[] = [
  {id: 'bunny', text: 'Cardio is everything!', t0: 2.7, t1: 4.35},
  {id: 'monday', text: 'I start Monday…', t0: 4.6, t1: 6.3},
  {id: 'tomorrow', text: 'Later… Tomorrow!', t0: 10.2, t1: 11.75},
  {id: 'scale', text: 'Why +200g?!', t0: 17.6, t1: 19.5},
];
export const NUTRITION = '34g protein · 405 kcal';
export const NUTRI_AT = [8.75, 10.3] as const;

// ── title, end, loop flash ──────────────────────────────────────────────
export const TITLE_END = 2.5;
export const END_AT = 27.15;
export const FLASH_FRAMES = 4;

// ── day → sunset → night (in the wide shot) ─────────────────────────────
export const dayPhase = (t: number) => pr(t, 8.5, 11.5, 'sine.inOut') + pr(t, 16.8, 19.6, 'sine.inOut');

// ── faces ───────────────────────────────────────────────────────────────
const TIRED = face({chub: 1, lid: 0.45, brow: 0.1, tilt: -0.55, smile: -0.45, mouth: 0.08, open: 0.95, sweat: 0.5});
const STRAIN = face({chub: 1, lid: 0.2, brow: -0.3, tilt: 0.6, smile: -0.3, teeth: 0.7, mouth: 0.25, wide: 1.15, sweat: 0.9});
const HYPED = face({chub: 1, happy: 0, open: 1.15, brow: 0.6, smile: 0.9, mouth: 0.6, wide: 1.2, sweat: 0.4});
const WRECKED = face({chub: 1, open: 0.15, lid: 0.7, brow: -0.2, tilt: -0.9, smile: -0.7, mouth: 0.35, wide: 0.8, sweat: 1});
const SHEEPISH = face({chub: 1, lid: 0.3, brow: 0.5, tilt: -0.5, smile: 0.35, smirk: 0.5, lookX: 0.5, blush: 0.6});
const PANIC = face({chub: 1, open: 1.5, brow: 0.9, tilt: -0.9, smile: -0.6, mouth: 0.75, wide: 0.9, sweat: 1});
const LAZY = face({chub: 1, lid: 0.55, lookY: -0.6, smile: 0.15, smirk: 0.3});
const LAZY_TALK = face({chub: 1, lid: 0.5, lookX: 0.6, smile: 0.4, mouth: 0.4, smirk: 0.4});
const HAPPY_EAT = face({chub: 0.6, happy: 1, smile: 0.9, mouth: 0.3, blush: 0.5});
const FOCUS = face({lid: 0.15, brow: -0.2, tilt: 0.35, smile: 0.3, mouth: 0.05});
const PROUD = face({lid: 0.25, brow: 0.35, smile: 1, smirk: 0.35, mouth: 0.12, wide: 1.15});

export const faceOf = (id: CoachId, t: number): Face => {
  const talk = (a: number, b: number) => win(t, a, b, 0.15) * (0.55 + 0.45 * Math.abs(Math.sin(t * 17)));
  switch (id) {
    case 'tomorrow': {
      const l = LINES[2];
      return mixFace(LAZY, {...LAZY_TALK, mouth: 0.15 + 0.4 * talk(l.t0, l.t1)}, win(t, l.t0, l.t1, 0.2));
    }
    case 'bunny': {
      let f = mixFace(STRAIN, {...HYPED, mouth: 0.2 + 0.6 * talk(LINES[0].t0, LINES[0].t1)}, win(t, LINES[0].t0, LINES[0].t1, 0.2));
      return mixFace(f, WRECKED, pr(t, BUN_RELEASE - 0.3, BUN_RELEASE));
    }
    case 'monday': {
      let f = mixFace(TIRED, {...SHEEPISH, mouth: 0.1 + 0.45 * talk(LINES[1].t0, LINES[1].t1)}, win(t, LINES[1].t0, LINES[1].t1, 0.2));
      f = mixFace(f, STRAIN, pr(t, 10.5, 11.6) * (1 - pr(t, MON_RELEASE, MON_RELEASE + 0.2)));
      return mixFace(f, SHEEPISH, pr(t, MON_LAND, MON_LAND + 0.4));
    }
    case 'scale': {
      let f = mixFace(STRAIN, {...PANIC, mouth: 0.4 + 0.5 * talk(LINES[3].t0, LINES[3].t1)}, win(t, LINES[3].t0, LINES[3].t1, 0.2));
      return mixFace(f, WRECKED, pr(t, SCA_RELEASE - 0.1, SCA_LAND));
    }
    case 'protein': {
      let f = TIRED;
      f = mixFace(f, face({...TIRED, smile: 0.1, brow: 0.3, tilt: -0.2, lid: 0.25}), pr(t, BEAT_A[0], BEAT_A[0] + 0.6));
      f = mixFace(f, HAPPY_EAT, win(t, BEAT_B[0] + 0.3, BEAT_B[1], 0.25));
      f = mixFace(f, {...FOCUS, chub: 1 - pr(t, SLIM[0], SLIM[1])}, pr(t, BEAT_C[0], BEAT_C[0] + 0.5));
      return mixFace(f, PROUD, pr(t, PRO_WIN - 0.05, PRO_WIN + 0.35));
    }
  }
};
