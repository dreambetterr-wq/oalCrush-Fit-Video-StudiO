/**
 * Reel #06 (rebuild) — "5 TYPES OF PEOPLE TRYING TO LOSE WEIGHT". 30 s, 1080×1920, 30 fps, loops.
 * Single source of truth for timing, scores, camera zooms, bubbles and faces.
 */
import {clamp01, ease} from '../../engine/timeline';
import {face, Face, mixFace} from '../../coach/face';
import type {Fat} from '../../coach/coachAsset';

export const SECONDS = 30;
export type CoachId = 'tomorrow' | 'bunny' | 'monday' | 'protein' | 'scale';
/** left → right on screen (and on the scoreboard): PROTEIN near the middle */
export const ORDER: CoachId[] = ['tomorrow', 'bunny', 'protein', 'monday', 'scale'];
export const ACCENT: Record<CoachId, string> = {tomorrow: '#A3A9B3', bunny: '#FFD23F', monday: '#FF3B3B', protein: '#3FA9FF', scale: '#B05CFF'};
export const LABEL: Record<CoachId, string> = {tomorrow: 'TOMORROW', bunny: 'BUNNY', monday: 'MONDAY', protein: 'PROTEIN', scale: 'SCALE'};
export const GOLD = '#FFC83D';

/** four pull-up bars (one per trier, posts between them); TOMORROW's chair stands in front, lower left */
export const PITCH = 0.72;
export const BARS: CoachId[] = ['bunny', 'protein', 'monday', 'scale'];
export const STATION_X: Record<CoachId, number> = {
  ...(Object.fromEntries(BARS.map((id, i) => [id, (i - 1.5) * PITCH])) as Record<CoachId, number>),
  tomorrow: -1.5 * PITCH - 0.5,
};
/** TOMORROW's chair: in front of the bars (toward the camera) */
export const TOMORROW_Z = -1.2;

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

// ── ACT 2: four try the wrong way ───────────────────────────────────────
/** BUNNY (only cardio, no food): lets go of the bar, jogs in place under it, collapses at 6 → BRUK! */
export const BUN_OFF = 3.8;
export const BUN_JOG = [4.15, 7.0] as const;
export const BUN_FALL = 7.0;
export const BUN_LAND = 7.3; // BRUK!
/** MONDAY (waiting): lets go of the bar at 9 and sits down */
export const MON_RELEASE = 12.55;
export const MON_LAND = 12.85;
/** SCALE (obsessed with the number): looks down at herself in panic, falls at 14 → KRAK! */
export const SCA_LOOK = [13.55, 15.95] as const;
export const SCA_RELEASE = 15.95;
export const SCA_LAND = 16.25; // KRAK!

// ── PROTEIN (the smart way, no line): three quick beats at his bar, then fit ──
export const PRO_OFF = [8.0, 12.45] as const; // off the bar: eats, walks a few steps, back up
export const BEAT_EAT = [8.3, 10.3] as const;
export const BEAT_WALK = [10.5, 12.05] as const;
/** reps get easier (chin reaches the bar) → cleaner from CLEAN_AT → ACT 3: fast clean reps 14 → 40 */
export const CLEAN_AT = 17.0;
export const FIT_AT = 22.0;
export const PRO_WIN = 26.0;
/**
 * PROTEIN's body, stage by stage (trunk = belly/waist/chest/face fat, limbs = arm/leg fat;
 * 0 = the athletic coach). The belly shrinks after each beat.
 */
export const PRO_STAGES = [
  {name: '1 START', trunk: 1, limbs: 1},
  {name: '2 MEAL', trunk: 0.86, limbs: 0.93},
  {name: '3 MEDIUM', trunk: 0.6, limbs: 0.78},
  {name: '4 PULL-UPS', trunk: 0.3, limbs: 0.35},
  {name: '5 WINNER', trunk: 0, limbs: 0},
] as const;
/** [stage reached, from, to]: after the meal → 2 · after the walk → 3 · pull-ups → 4 → 5 (fit at 22 s) */
const STAGE_AT: [number, number, number][] = [
  [1, BEAT_EAT[1] - 0.5, BEAT_EAT[1] + 0.3],
  [2, BEAT_WALK[1] - 0.4, PRO_OFF[1] + 0.2],
  [3, PRO_OFF[1] + 0.2, 18.0],
  [4, 18.0, FIT_AT],
];
export const proteinFat = (t: number) => {
  let trunk: number = PRO_STAGES[0].trunk;
  let limbs: number = PRO_STAGES[0].limbs;
  for (const [i, a, b] of STAGE_AT) {
    const k = pr(t, a, b, 'sine.inOut');
    trunk = lerp(trunk, PRO_STAGES[i].trunk, k);
    limbs = lerp(limbs, PRO_STAGES[i].limbs, k);
  }
  return {trunk, limbs};
};
export const fatOf = (id: CoachId, t: number): Fat => (id === 'protein' ? proteinFat(t) : 1);
export const trunkOf = (id: CoachId, t: number) => (id === 'protein' ? proteinFat(t).trunk : 1);

/**
 * Rep phases: an integer n = the top of rep n (the counter ticks there), n + 0.5 = dead hang.
 * Fat bodies: slow (~1.5–2 s, about twice a fit rep) shaky half-reps. Frame 0: everyone mid-rep,
 * counters 1–3. BUNNY's last two points come from jogging in place.
 */
export const PHASE: Record<Exclude<CoachId, 'tomorrow'>, (t: number) => number> = {
  bunny: curve([[0, 2.3], [3.55, 4], [BUN_OFF, 4.5], [BUN_JOG[0], 4.5], [6.6, 6], [BUN_FALL, 6.3]]),
  monday: curve([[0, 1.4], [12.3, 9], [MON_RELEASE, 9.5]]),
  scale: curve([[0, 3.3], [15.7, 14], [SCA_RELEASE, 14.5]]),
  // fat half-reps (~2.1 s) · off the bar · easier full reps (~1.2 s) to 14 · fit (0.8 s) to the win
  protein: curve([[0, 2.35], [7.75, 6], [PRO_OFF[0], 6.5], [PRO_OFF[1], 6.5], [FIT_AT, 14], [PRO_WIN, 19], [30, 19]]),
};
/** how hard each rep is for this body: 1 = fat (half-reps, trembling, kicking), 0 = clean */
export const struggleOf = (id: CoachId, t: number) => {
  if (id !== 'protein') return 1;
  if (t < PRO_OFF[1]) return 1;
  return lerp(0.4, 0, pr(t, PRO_OFF[1], CLEAN_AT));
};
/** top of the rep range (0 = dead hang, 1 = chin over the bar): fat bodies barely bend the arms */
export const reachOf = (id: CoachId, t: number) => {
  if (id !== 'protein') return id === 'scale' ? 0.4 : 0.36;
  return t < PRO_OFF[1] ? 0.38 : 1;
};
export const FINAL: Record<CoachId, number> = {tomorrow: 0, bunny: 6, monday: 9, scale: 14, protein: 40};
export const quitAt: Partial<Record<CoachId, number>> = {bunny: BUN_FALL, monday: MON_RELEASE, scale: SCA_RELEASE};
/** PROTEIN: one point per rep up to 14, then the fast fit reps roll the counter 14 → 40 */
const proScore = (ph: number) => (ph <= FINAL_SPLIT ? Math.floor(ph) : 14 + Math.floor(((ph - FINAL_SPLIT) * 26) / 5));
const FINAL_SPLIT = 14;
export const countOf = (id: CoachId, t: number) => {
  if (id === 'tomorrow') return 0;
  const ph = Math.max(0, PHASE[id](t));
  return Math.min(FINAL[id], id === 'protein' ? proScore(ph) : Math.floor(ph));
};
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
/** wide (~20% closer than before): everyone inside x 8–950 (right 12% clear for the app UI), above y 1536,
 * below the scoreboard band, and below the title + hook pill during the opening */
export const WIDE: Cam = {x: -0.04, y: 0.9, z: 8.55, hz: 1258};
export type Zoom = {id: string; t0: number; t1: number; to: Cam};
const IN = 0.3;
const OUT = 0.3;
/** key moments: in ~0.3 s, hold, out ~0.3 s (straight, no rotation) */
/**
 * Close-ups (straight dolly, no rotation). x/z solved against the real posed meshes
 * (QC dump: every coach fully in or fully out of frame, the focus left of x 945, every visible
 * face below the scoreboard, the winner's crown clear of it);
 * y/hz: everyone in frame top to bottom, the focus face below the scoreboard.
 */
export const ZOOMS: Zoom[] = [
  {id: 'bunny', t0: 6.55, t1: 8.1, to: {x: -1.18, y: 0.9, z: 4.65, hz: 1175}},
  {id: 'eat', t0: 8.3, t1: 10.3, to: {x: 0.3, y: 0.9, z: 4.65, hz: 1203}},
  {id: 'monday', t0: 12.2, t1: 13.75, to: {x: 0.52, y: 0.9, z: 4.95, hz: 1221}},
  {id: 'scale', t0: 15.6, t1: 17.25, to: {x: 0.62, y: 0.9, z: 5.25, hz: 1200}},
  {id: 'win', t0: 25.7, t1: 27.45, to: {x: 0.48, y: 0.9, z: 4.7, hz: 1406}},
];
/** end card: PROTEIN centred with the crown, everyone else sitting around him */
export const END_CAM: Cam = {x: -0.04, y: 0.9, z: 8.55, hz: 1300};
const zoomCam = (t: number): Cam & {zoom: number; focus: string | null} => {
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
export const camAt = (t: number): Cam & {zoom: number; focus: string | null} => {
  if (t < END_AT) return zoomCam(t);
  const a = zoomCam(END_AT);
  const k = pr(t, END_AT, END_AT + 0.45, 'power2.inOut');
  const zz = 1 / lerp(1 / a.z, 1 / END_CAM.z, k);
  return {x: lerp(a.x, END_CAM.x, k), y: lerp(a.y, END_CAM.y, k), z: zz, hz: lerp(a.hz, END_CAM.hz, k), zoom: a.zoom * (1 - k), focus: k < 0.5 ? a.focus : 'end'};
};
/** camera shake on the two impacts */
export const IMPACTS: [number, number][] = [
  [BUN_LAND, 0.03],
  [SCA_LAND, 0.035],
];

// ── speech bubbles (≤ 4 words, ≥ 1.5 s, only in the wide shot) ─────────
export type Line = {id: CoachId; text: string; t0: number; t1: number};
export const LINES: Line[] = [
  {id: 'bunny', text: 'Cardio is everything!', t0: 4.4, t1: 6.1},
  {id: 'monday', text: 'I start Monday…', t0: 10.6, t1: 12.25},
  {id: 'scale', text: 'Why +200g?!', t0: 13.7, t1: 15.5},
  {id: 'tomorrow', text: 'Later… Tomorrow!', t0: 19.4, t1: 21.2},
];
/** narrator (one calm voice, public/reel06/vo/vo-0N.wav) */
export const NARRATION: [number, string][] = [
  [0.45, 'reel06/vo/vo-01.wav'],
  [17.5, 'reel06/vo/vo-02.wav'],
  [26.15, 'reel06/vo/vo-03.wav'],
];
export const NUTRI_AT = [8.75, 10.2] as const;

// ── title, end, loop flash ──────────────────────────────────────────────
export const TITLE_END = 3.8;
export const END_AT = 27.0;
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

/** a fat body fighting the bar: red face, sweat, clenched teeth (breathes with the rep) */
const struggling = (t: number, ph: number, base: Face = STRAIN) => {
  const effort = 0.5 + 0.5 * Math.sin((ph + 0.1) * Math.PI * 2);
  return face({...base, flush: 0.75 + 0.25 * effort, sweat: 1, teeth: 0.55 + 0.35 * effort, mouth: 0.18 + 0.12 * effort, open: 0.8 - 0.25 * effort, lid: 0.25 + 0.15 * effort});
};
const RESTED = face({chub: 1, lid: 0.25, brow: 0.3, tilt: -0.2, smile: 0.1, sweat: 0.6, flush: 0.3});

export const faceOf = (id: CoachId, t: number): Face => {
  const talk = (a: number, b: number) => win(t, a, b, 0.15) * (0.55 + 0.45 * Math.abs(Math.sin(t * 17)));
  const L = LINES.find((l) => l.id === id);
  const said = L ? win(t, L.t0, L.t1, 0.2) : 0;
  const mouth = (base: number, amp: number) => base + amp * (L ? talk(L.t0, L.t1) : 0);
  switch (id) {
    case 'tomorrow':
      return mixFace(LAZY, {...LAZY_TALK, mouth: mouth(0.15, 0.4)}, said);
    case 'bunny': {
      // on the bar: struggling · jogging in place: exhausted, red, sweating, still hyped when she talks
      let f = struggling(t, PHASE.bunny(t));
      f = mixFace(f, face({...TIRED, flush: 0.85, sweat: 1, mouth: 0.35 + 0.1 * Math.sin(t * 9)}), pr(t, BUN_OFF, BUN_JOG[0]));
      f = mixFace(f, {...HYPED, flush: 0.7, sweat: 1, mouth: mouth(0.2, 0.6)}, said);
      return mixFace(f, {...WRECKED, flush: 0.6}, pr(t, BUN_FALL - 0.3, BUN_FALL));
    }
    case 'monday': {
      const f = mixFace(struggling(t, PHASE.monday(t), TIRED), {...SHEEPISH, flush: 0.5, mouth: mouth(0.1, 0.45)}, said);
      return mixFace(f, {...SHEEPISH, flush: 0.5, sweat: 1}, pr(t, MON_LAND, MON_LAND + 0.4));
    }
    case 'scale': {
      // looks down at herself in panic, then falls
      let f = struggling(t, PHASE.scale(t));
      f = mixFace(f, {...PANIC, flush: 0.7, lookY: -0.7, mouth: mouth(0.4, 0.5)}, win(t, SCA_LOOK[0], SCA_LOOK[1], 0.25));
      return mixFace(f, {...WRECKED, flush: 0.6}, pr(t, SCA_RELEASE - 0.1, SCA_LAND));
    }
    case 'protein': {
      const chub = proteinFat(t).trunk;
      let f = struggling(t, PHASE.protein(t));
      f = mixFace(f, HAPPY_EAT, win(t, BEAT_EAT[0] + 0.2, BEAT_EAT[1], 0.25));
      f = mixFace(f, face({...FOCUS, flush: 0.3, sweat: 0.5, smile: 0.4}), win(t, BEAT_WALK[0], BEAT_WALK[1] + 0.3, 0.25));
      // back on the bar: easier (still a bit red) → clean and focused
      const medium = face({...FOCUS, flush: 0.35, sweat: 0.6, teeth: 0.3});
      f = mixFace(f, mixFace(medium, FOCUS, pr(t, CLEAN_AT - 0.5, CLEAN_AT + 1.5)), pr(t, PRO_OFF[1] - 0.2, PRO_OFF[1] + 0.3));
      f = mixFace(f, PROUD, pr(t, PRO_WIN - 0.05, PRO_WIN + 0.35));
      return {...f, chub};
    }
  }
};
