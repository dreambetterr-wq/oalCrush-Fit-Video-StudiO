/**
 * Reel #07 V6 — "WAITING FOR THE PERFECT PLAN" vs "STARTS TODAY". 16 s, one locked front shot, no zoom.
 * Strict zones: LEFT (x 0–430 px) = the waiting mannequin on a blue chair, book + phone, chips on the
 * floor · MIDDLE (430–650 px) empty · RIGHT (650–1080 px) = 4 white stairs and the starter, who only
 * walks straight up the screen (x ≈ 850 px), one action per step:
 *   DAY 1 eat (big plate, 2 fork bites) · WEEK 4 measure food (phone, "34g protein — 405 kcal") ·
 *   WEEK 8 train (2 dumbbell curls) · WEEK 12 weigh (-12kg) → steps off, fist up, "I DID IT!", crown.
 */
import {face, mixFace, type Face} from '../../coach/face';
import {pr} from '../reel06/story';

export const SECONDS = 16;
export {pr};
export const win = (t: number, a: number, b: number, f = 0.2) => pr(t, a - f, a, 'power1.out') * (1 - pr(t, b, b + f, 'power1.in'));

// ── camera (locked) and screen anchors ──
/** zoomed 1.3× in (vs V6), camera a little lower: the characters fill ~70% of the frame height */
export const ZOOM = 1.3;
export const CAM = {x: 0.25, y: 0.8, z: 5.4, hz: 1415};
export const FOCAL = (1080 / 2) * (9.6 / 2.5) * ZOOM;
/** lane x that lands on screen column `px` at depth z */
export const xAt = (px: number, z: number) => CAM.x + ((px - 540) * (CAM.z - z)) / FOCAL;
export const RIGHT_PX = 838;
/** the stairs' right edge, on screen (every step ends there) */
export const STAIRS_RIGHT_PX = 1066;
export const STAIRS_LEFT_PX = 655;

// ── LEFT ──
export const LEFT_Z = 0.12;
export const LEFT_X = xAt(222, LEFT_Z);
/** the chips bag: on the floor, left of him (screen x ≈ 80) */
export const BAG_Z = 0.42;
export const BAG_X = xAt(72, BAG_Z);
export const BUBBLES = [
  {text: 'Monday...', at: [1.0, 3.4]},
  {text: 'Next Monday...', at: [5.0, 7.4]},
  {text: 'Next Monday...', at: [9.0, 11.4]},
] as const;

// ── stairs: 4 solid white blocks going straight back, each one step higher ──
export const STEP_H = 0.2;
export const STEP_W = 0.74;
export const STEP_D = 0.36;
export const STEP4_D = 0.68;
export const FRONT1 = 0.56;
export const stepTop = (k: number) => k * STEP_H; // k = 1..4
export const stepFront = (k: number) => FRONT1 - (k - 1) * STEP_D;
export const stepDepth = (k: number) => (k === 4 ? STEP4_D : STEP_D);
export const stepZ = (k: number) => stepFront(k) - stepDepth(k) / 2;
export const LABELS = ['DAY 1', 'WEEK 4', 'WEEK 8', 'WEEK 12'] as const;
/** where he stands on step k (feet centre); step 4: on the scale at the back, then off it, in front */
export const spotZ = (k: number) => (k === 4 ? stepFront(4) - 0.46 : stepFront(k) - STEP_D / 2 - 0.01);
export const SPOT4_OFF_Z = stepFront(4) - 0.17;

// ── RIGHT timeline ──
/** DAY 1: plate in both hands, two fork bites, the plate is done (pops away) */
export const BITES = [[0.7, 1.75], [1.85, 2.9]] as const;
export const PLATE_GONE = [3.2, 3.42] as const;
export const CLIMB1 = [3.45, 4.25] as const;
/** WEEK 4: phone up, reads, nods; the dumbbells wait on the step beside him */
export const PHONE_IN = [4.2, 4.6] as const;
export const NUTRI = [4.75, 7.3] as const;
export const NODS = [5.3, 6.1] as const;
export const PHONE_OUT = [7.15, 7.38] as const;
export const CLIMB2 = [7.45, 8.25] as const;
/** the dumbbells hop from step 2 into his hands at the start of the climb */
export const DB_FLY = [7.45, 7.85] as const;
/** WEEK 8: arms down, 2 slow curls, sets them down on step 3 */
export const CURLS = [[8.55, 9.55], [9.7, 10.7]] as const;
/** the dumbbells stay in his hands all of WEEK 8; they pop away as he starts the last climb */
export const DB_GONE = [11.35, 11.55] as const;
export const SWEAT = [8.7, 11.3] as const;
export const CLIMB3 = [11.35, 12.15] as const;
/** WEEK 12: on the scale, looks down (-12kg); steps off, right fist up, "I DID IT!", crown */
export const KG = [12.25, 14.05] as const;
export const STEP_OFF = [14.0, 14.45] as const;
/** the fist reaches the top on WIN_AT: crown + fist + "I DID IT!" are all fully there on that same frame */
export const WIN_AT = 14.3;
export const FIST = [WIN_AT - 0.3, WIN_AT] as const;
export const DID_IT = [WIN_AT, SECONDS + 1] as const;
export const CROWN = [WIN_AT, WIN_AT + 0.3] as const;
/** RIGHT's belly: BIG → medium → small → flat, changing only while he climbs */
export const rightFat = (t: number) =>
  1 - 0.38 * pr(t, CLIMB1[0], CLIMB1[1], 'sine.inOut') - 0.32 * pr(t, CLIMB2[0], CLIMB2[1], 'sine.inOut') - 0.3 * pr(t, CLIMB3[0], CLIMB3[1], 'sine.inOut');
/** LEFT stays big */
export const leftFat = (_t: number) => 1;

/** captions (centre top) */
export const CAPTIONS = [
  {key: 'hook', at: [0, 1.95]},
  {key: 'lead', at: [2.0, 3.95]},
  /* only while he stands on WEEK 4 / on WEEK 8 */
  {key: 'loop1', at: [4.25, 7.45]},
  {key: 'loop2', at: [8.25, 11.35]},
  {key: 'cta', at: [14.0, SECONDS + 1]},
] as const;
export const FOLLOW_AT = 14.25;
export const MOCKUP_AT = 14.1;

// ── faces (cartoon decals): LEFT bored/lazy all along · RIGHT reacts to each step ──
const LEFT_BORED = face({chub: 1, lid: 0.55, brow: -0.1, tilt: -0.3, smile: -0.35, smirk: 0.25, lookX: -0.55, lookY: 0.35});
const LEFT_TALK = face({chub: 1, lid: 0.45, brow: 0.25, tilt: -0.4, smile: 0.1, smirk: 0.45, lookX: -0.3, lookY: 0.2, mouth: 0.3});
/** LEFT: bored grimace at his phone; mumbles "Monday..." with each bubble */
export const leftFace = (t: number): Face => {
  let f = LEFT_BORED;
  for (const b of BUBBLES) {
    const k = win(t, b.at[0], b.at[0] + 1.1, 0.15);
    f = mixFace(f, {...LEFT_TALK, mouth: 0.12 + 0.3 * Math.abs(Math.sin(t * 15))}, k);
  }
  return f;
};
const R_EAT = face({happy: 0.7, smile: 0.7, blush: 0.3});
const R_FOCUS = face({lid: 0.15, brow: -0.2, tilt: 0.35, smile: 0.3, mouth: 0.05, lookY: -0.3});
const R_STRAIN = face({lid: 0.25, brow: -0.35, tilt: 0.8, smile: -0.4, teeth: 0.85, mouth: 0.28, wide: 1.2, open: 0.6});
const R_WOW = face({open: 1.45, brow: 0.9, tilt: -0.3, smile: 0.7, mouth: 0.55, wide: 1.0, lookY: -0.8});
const R_WIN = face({happy: 1, brow: 0.6, smile: 1, mouth: 0.7, wide: 1.3, blush: 0.35});
/** RIGHT: chews with joy · reads focused · grimaces through the curls · amazed at the scale · shouts "I DID IT!" */
export const rightFace = (t: number): Face => {
  const chew = BITES.reduce((s, [a, b]) => s + win(t, a + 0.35, b, 0.1) * Math.abs(Math.sin((t - a) * 14)), 0);
  let f = face({...R_EAT, mouth: 0.05 + 0.3 * chew});
  f = mixFace(f, R_FOCUS, pr(t, PLATE_GONE[0], CLIMB1[0]));
  f = mixFace(f, {...R_FOCUS, smile: 0.55, lookY: 0.1}, win(t, NODS[0], NODS[1], 0.2));
  // curls: the grimace peaks at the top of each rep
  const rep = CURLS.reduce((s, [a, b]) => s + win(t, a, b, 0.15) * (0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, Math.max(0, (t - a) / (b - a))))), 0);
  f = mixFace(f, {...R_STRAIN, flush: 0.5 + 0.5 * rep, sweat: 1}, pr(t, CLIMB2[1] - 0.1, CURLS[0][0]) * (1 - pr(t, CURLS[1][1], CURLS[1][1] + 0.3)));
  f = mixFace(f, R_WOW, win(t, KG[0] + 0.2, STEP_OFF[0] + 0.1, 0.2));
  f = mixFace(f, R_WIN, pr(t, WIN_AT - 0.15, WIN_AT));
  return {...f, chub: Math.max(0, Math.min(1, rightFat(t))), sweat: Math.max(f.sweat, win(t, SWEAT[0], SWEAT[1], 0.3))};
};
