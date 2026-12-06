/**
 * Reel #07 — "WAITING FOR THE PERFECT PLAN" vs "STARTS TODAY". 16 s, perfect loop.
 * Two fat mannequins, one locked front shot, DAY plate. LEFT reads a diet book forever.
 * RIGHT places tiles that become a staircase, gets fitter with every step, reaches the top,
 * walks off; a new fat RIGHT walks in to the start spot so frame 480 = frame 0.
 */
import {pr} from '../reel06/story';

export const SECONDS = 16;
export {pr};
export const win = (t: number, a: number, b: number, f = 0.2) => pr(t, a - f, a, 'power1.out') * (1 - pr(t, b, b + f, 'power1.in'));

// ── layout (lane space, metres; the camera looks down -z) ──
export const LEFT_X = -0.5;
export const LEFT_Z = 0.45;
/** RIGHT's start spot (feet) */
export const R0 = {x: 0.78, z: 0.05};
/** the staircase rises to the LEFT (toward the middle): step k (1..N) top at k·STEP_H */
export const N_STEPS = 6;
export const STEP_W = 0.2;
export const STEP_H = 0.17;
/** the stairs also go back a little with every step (a diagonal staircase, behind LEFT) */
export const STEP_Z = -0.15;
export const stepZ = (k: number) => STEP_Z * k;
export const STEP_D = 0.42;
export const stepX = (k: number) => R0.x - k * STEP_W;
/** RIGHT's small tile stack (in front of his feet) and LEFT's */
export const R_STACK = {x: R0.x + 0.02, z: R0.z + 0.32};
export const L_STACK = {x: LEFT_X + 0.36, z: LEFT_Z + 0.3};
export const TILE = {w: 0.3, h: 0.032, d: 0.24};

// ── RIGHT: one cycle per step: place the tile (0.42 s) → action (0.55 s) → climb (0.3 s) ──
export const CYCLE = 1.27;
export const C0 = 0.2;
export const PLACE = 0.42;
export const ACT = 0.55;
export const CLIMB = 0.3;
export const placeAt = (k: number) => C0 + (k - 1) * CYCLE; // start of placing tile k
export const actAt = (k: number) => placeAt(k) + PLACE;
export const climbAt = (k: number) => actAt(k) + ACT;
export const TOP_AT = climbAt(N_STEPS) + CLIMB; // ≈ 7.82
/** odd steps: eats one plate · even steps: walks 3 steps in place */
export const actionOf = (k: number) => (k % 2 === 1 ? 'eat' : 'walk');
/** looks down at LEFT with a small smile */
export const LOOK_DOWN = [9.0, 12.6] as const;
/** walks down the stairs to the right and out of frame */
export const EXIT = [13.0, 14.75] as const;
export const STAIRS_FADE = [14.0, 14.7] as const;
export const STACK_BACK = [14.6, 15.1] as const;
/** the next fat RIGHT walks in from the right to the start spot */
export const ENTER = [14.85, 15.8] as const;

/** steps climbed (continuous): 0 on the ground, k on step k */
export const level = (t: number) => {
  let l = 0;
  for (let k = 1; k <= N_STEPS; k++) l += pr(t, climbAt(k), climbAt(k) + CLIMB, 'sine.inOut');
  return l;
};
/** RIGHT's fat (1 → 0), a little less after every climbed step */
export const rightFat = (t: number) => {
  let f = 1;
  for (let k = 1; k <= N_STEPS; k++) f -= pr(t, climbAt(k) - 0.05, climbAt(k) + 0.55, 'sine.inOut') / N_STEPS;
  return Math.max(0, f);
};
/** tiles still in RIGHT's stack (the top one leaves at the start of each placing) */
export const stackLeft = (t: number) => {
  let n = N_STEPS;
  for (let k = 1; k <= N_STEPS; k++) if (t >= placeAt(k) + 0.08) n--;
  return n;
};

// ── LEFT: reads, puts the first tile down, picks it up again, sits; stands up again before the loop ──
export const FLIP_EVERY = 16 / 15; // 15 flips per loop → seamless
export const FLIP_DUR = 0.42;
export const L_TILE = [0.95, 2.45] as const; // crouch → tile down (1.35) → picks it up (1.85) → back on the stack
export const L_SIT = [2.6, 3.3] as const;
export const L_STAND = [14.45, 15.35] as const;
