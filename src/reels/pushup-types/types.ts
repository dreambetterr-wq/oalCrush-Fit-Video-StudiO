import {PoseRig} from '../../coach/poses';
import {face, Face} from '../../coach/face';

/**
 * The five push-up types: shirt, badge colour, face, bubble and the procedural pose (PoseRig.plank, lane space:
 * floor y = 0, head toward +z, the coach's right at −x). `t` = seconds since the type's shot started.
 */
export type TypeId = 'worm' | 'nodder' | 'mountain' | 'half' | 'real';

const fract = (x: number) => x - Math.floor(x);
const ss = (a: number, b: number, x: number) => {
  const k = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
/** a smooth down-up rep: 0 at the top, 1 at the bottom, period p (s), `down` = share of the period going down */
const rep = (t: number, p: number, down = 0.45) => {
  const u = fract(t / p);
  return u < down ? ss(0, down, u) : 1 - ss(down, 1, u);
};

const TOP_H = 0.56; // shoulder height, arms straight (m)
const BOT_H = 0.24; // chest near the floor
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
/** chin up and the face turned a little toward the camera (front-right), so the expression reads */
const faceCam = (rig: PoseRig, pitch = -0.35, yaw = -0.55) => rig.look(yaw, pitch);

/** WORM: real reps, but the hips sag and drop first; the chest stays up (a believable sag, not a cobra) */
const worm = (rig: PoseRig, t: number) => {
  // full reps, the hips sag and hit the bottom first; the chest stays high
  const k = rep(t, 1.5, 0.5);
  rig.hingePlank({h: lerp(TOP_H, 0.33, k), hinge: -lerp(0.45, 1.0, k)});
  faceCam(rig, -0.3);
};
/** NODDER: a solid plank, arms straight; only the head dips down and comes back */
const nodder = (rig: PoseRig, t: number) => {
  const k = rep(t, 1.1, 0.5);
  // the body barely moves (3 cm), the head does the whole 'push-up'
  rig.hingePlank({h: TOP_H - 0.03 * k, hinge: 0});
  rig.look(-0.55, lerp(-0.35, 0.75, k));
};
/** MOUNTAIN: hips piked up high (an inverted V), the arms bend a little */
const mountain = (rig: PoseRig, t: number) => {
  // pike reps: the head goes toward the floor, the hips stay in the sky
  rig.hingePlank({h: lerp(0.54, 0.32, rep(t, 1.6)), hinge: 1.0, reach: 0.06});
  faceCam(rig, -0.45);
};
/** HALF REP: the elbows barely bend (~4 cm), fast */
export const HALF_PERIOD = 0.45;
const half = (rig: PoseRig, t: number) => {
  rig.hingePlank({h: TOP_H - 0.09 * rep(t, HALF_PERIOD, 0.5)});
  faceCam(rig);
};
/** REAL ONE: straight body, slow and controlled, chest close to the floor at the bottom */
export const REAL_PERIOD = 2.6;
const real = (rig: PoseRig, t: number) => {
  rig.hingePlank({h: lerp(TOP_H, BOT_H, rep(t, REAL_PERIOD, 0.55))});
  faceCam(rig);
};

export const TYPES: Record<TypeId, {n: number; name: string; shirt: string | null; badge: string; face: Face; bubble: string; pose: (rig: PoseRig, t: number) => void}> = {
  worm: {n: 1, name: 'THE WORM', shirt: '#F5C518', badge: '#F5C518', face: face({lid: 0.25, brow: 0.35, smile: 1, smirk: 0.35, mouth: 0.12, wide: 1.15}), bubble: 'Perfect form!', pose: worm},
  nodder: {n: 2, name: 'THE NODDER', shirt: '#E5322D', badge: '#E5322D', face: face({lid: 0.15, brow: -0.35, tilt: 0.45, smile: 0.1, mouth: 0.05}), bubble: 'Chest to floor!', pose: nodder},
  mountain: {n: 3, name: 'THE MOUNTAIN', shirt: '#8E44E0', badge: '#8E44E0', face: face({brow: 0.55, tilt: -0.7, smile: -0.25, smirk: -0.6, mouth: 0.15, lookX: 0.4, lookY: 0.3, open: 1.15}), bubble: 'Why is this easy?', pose: mountain},
  half: {n: 4, name: 'THE HALF REP', shirt: '#2F7DF6', badge: '#2F7DF6', face: face({lid: 0.5, lookX: 0.6, smile: 0.55, smirk: 0.6, mouth: 0.08, brow: 0.2}), bubble: '50 reps, bro.', pose: half},
  real: {n: 5, name: 'THE REAL ONE', shirt: null, badge: '#8CF24A', face: face({lid: 0.2, brow: -0.15, tilt: 0.25, smile: 0.45, wide: 0.95, lookY: 0.1}), bubble: '', pose: real},
};
