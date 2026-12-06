/**
 * Reel #07 — "WAITING FOR THE PERFECT PLAN" vs "STARTS TODAY". 16 s, one locked front shot, DAY plate.
 * FOOD + TRAINING: LEFT sits at the bottom of the stairs the whole reel (diet book "PERFECT DIET",
 * phone scrolling diet plans, a bag of chips; "Monday..." / "Next Monday...") and slowly gets heavier.
 * RIGHT (black G tee) climbs 3 labeled steps and slims down gradually:
 *   DAY 1 — weighs chicken + rice on a kitchen scale (150 g) · WEEK 4 — dumbbell curls ·
 *   WEEK 12 — fit at the top, shows the GoalCrush Fit plan on his phone. CTA at the end. No loop.
 */
import {pr} from '../reel06/story';

export const SECONDS = 17.5;
export {pr};
export const win = (t: number, a: number, b: number, f = 0.2) => pr(t, a - f, a, 'power1.out') * (1 - pr(t, b, b + f, 'power1.in'));

// ── layout (lane space, metres; the camera looks down -z) ──
export const LEFT_X = -0.4;
export const LEFT_Z = 0.5;
/** the 3 steps: solid blocks from the ground, rising to the right and going back */
export const STEP_H = 0.28;
export const STEP_W = 0.72;
export const STEP_D = 0.7;
export const STEPS = [
  {x: 0.36, z: 0.2, label: 'DAY 1'},
  {x: 0.62, z: -0.15, label: 'WEEK 4'},
  {x: 0.92, z: -0.5, label: 'WEEK 12'},
] as const;
export const stepTop = (k: number) => k * STEP_H; // k = 1..3
/** where RIGHT stands on step k (feet) */
export const SPOTS = [
  {x: 0.3, z: 0.42},
  {x: 0.7, z: 0.05},
  {x: 1.0, z: -0.36},
];

// ── RIGHT ──
/** DAY 1: chicken onto the plate on the scale, the reading climbs to 150 g */
export const CHICKEN = [0.7, 1.4] as const;
export const COUNT = [1.3, 1.9] as const;
export const GRAMS = [85, 150] as const;
/** puts the scale down on the step */
export const SCALE_DOWN = [3.55, 4.45] as const;
/** the meal (scale + plate) ends up on step 2, behind-left of him */
export const SCALE_SPOT = {x: 0.42, z: 0.08};
/** the dumbbells wait on step 3 (behind him while he is on step 2) */
export const DB_SPOTS = [{x: 0.62, z: -0.26}, {x: 0.8, z: -0.26}];
export const CLIMB1 = [4.5, 5.25] as const;
/** WEEK 4: picks up the dumbbells, 4 curls, puts them down */
export const DB_UP = [5.35, 6.25] as const;
export const CURLS = [6.25, 8.45] as const;
export const N_CURLS = 4;
export const DB_DOWN = [8.45, 9.25] as const;
export const CLIMB2 = [9.3, 10.05] as const;
/** WEEK 12: looks down at LEFT with a small smile, then shows his plan */
export const LOOK_DOWN = [10.4, 12.5] as const;
export const PHONE_UP = [12.4, 13.1] as const;
export const CALLOUT = 13.05;
export const CTA_AT = 13.45;
/** RIGHT's body: overweight on DAY 1, a bit leaner in WEEK 4, fit in WEEK 12 — never a jump */
export const rightFat = (t: number) => 1 - 0.45 * pr(t, 3.2, 7.4, 'sine.inOut') - 0.55 * pr(t, 7.4, 11.0, 'sine.inOut');

// ── LEFT ──
/** "average" at the start, a bit heavier with every second (never slimmer) */
export const leftFat = (t: number) => 0.35 + 0.55 * pr(t, 0, SECONDS, 'sine.in');
export const FLIP_EVERY = 1.25;
export const FLIP_DUR = 0.42;
/** the book lies open on his knees; the chips bag stands on the corner of step 1, next to him */
export const BAG_SPOT = {x: 0.07, z: 0.4};
/** one chip at a time: bag → mouth → back to the book */
export const BITES = [1.7, 4.3, 6.9, 8.6, 12.3, 15.0];
export const BITE_DUR = 1.25;
/** the bubble over his head */
export const BUBBLES = [
  {text: 'Monday...', at: [1.0, 3.2]},
  {text: 'Next Monday...', at: [4.6, 6.8]},
  {text: 'Monday...', at: [8.3, 9.95]},
  {text: 'Next Monday...', at: [11.65, 13.0]},
] as const;
/** BODY 3 surprise: LEFT finally looks up at WEEK 12 — jaw drop (close-up on him) */
export const REACT = [10.15, 11.55] as const;
/** the camera: a quick punch-out on the hook, a punch-in on LEFT for the reaction */
export const HOOK_ZOOM = [0, 0.55] as const;
export const REACT_ZOOM = [10.3, 10.55, 11.3, 11.55] as const;
/** captions: hook, lead, two open loops, CTA (+ follow line) */
export const CAPTIONS = [
  {key: 'hook', at: [0, 1.9]},
  {key: 'lead', at: [2.0, 3.6]},
  {key: 'loop1', at: [4.0, 5.6]},
  {key: 'loop2', at: [8.0, 9.6]},
  {key: 'cta', at: [13.3, SECONDS + 1]},
] as const;
export const FOLLOW_AT = 14.6;
