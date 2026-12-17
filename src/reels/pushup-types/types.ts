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
const BOT_H = 0.22; // chest near the floor
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
/** the face turned toward the camera (which stands on the coach's right), so the expression reads from the side */
const faceCam = (rig: PoseRig, k = 1) => rig.look(-0.75 * k, -0.15 * k);

/** WORM: the hips sag; coming up, the belly lifts first and the chest follows late */
const worm = (rig: PoseRig, t: number) => {
  const u = fract(t / 2.2);
  const down = ss(0, 0.35, u);
  const belly = ss(0.38, 0.55, u) * (1 - ss(0.62, 0.8, u));
  const chest = ss(0.55, 0.92, u);
  const h = u < 0.35 ? lerp(TOP_H, BOT_H, down) : lerp(BOT_H, TOP_H, chest);
  const hinge = lerp(-0.42, 0.55, belly) + (u > 0.8 ? 0 : 0);
  rig.hingePlank({h, hinge});
  faceCam(rig);
};
/** NODDER: the body stays at the top; only the head drops and comes back */
const nodder = (rig: PoseRig, t: number) => {
  rig.hingePlank({h: TOP_H - 0.01, hinge: 0});
  const k = rep(t, 1.0, 0.5);
  rig.look(-0.75 * (1 - k), -0.15 + 1.25 * k);
};
/** MOUNTAIN: butt very high (pike), the arms bend a little */
const mountain = (rig: PoseRig, t: number) => {
  rig.hingePlank({h: lerp(0.52, 0.43, rep(t, 1.6)), hinge: 1.15, reach: 0.08});
  faceCam(rig);
};
/** HALF REP: ~5 cm down and up, fast */
export const HALF_PERIOD = 0.42;
const half = (rig: PoseRig, t: number) => {
  rig.hingePlank({h: TOP_H - 0.05 * rep(t, HALF_PERIOD, 0.5)});
  faceCam(rig);
};

export const TYPES: Record<TypeId, {n: number; name: string; shirt: string | null; badge: string; face: Face; bubble: string; pose?: (rig: PoseRig, t: number) => void}> = {
  worm: {n: 1, name: 'THE WORM', shirt: '#F5C518', badge: '#F5C518', face: face({lid: 0.25, brow: 0.35, smile: 1, smirk: 0.35, mouth: 0.12, wide: 1.15}), bubble: 'Perfect form!', pose: worm},
  nodder: {n: 2, name: 'THE NODDER', shirt: '#E5322D', badge: '#E5322D', face: face({lid: 0.15, brow: -0.35, tilt: 0.45, smile: 0.1, mouth: 0.05}), bubble: 'Chest to floor!', pose: nodder},
  mountain: {n: 3, name: 'THE MOUNTAIN', shirt: '#8E44E0', badge: '#8E44E0', face: face({brow: 0.55, tilt: -0.7, smile: -0.25, smirk: -0.6, mouth: 0.15, lookX: 0.4, lookY: 0.3, open: 1.15}), bubble: 'Why is this easy?', pose: mountain},
  half: {n: 4, name: 'THE HALF REP', shirt: '#2F7DF6', badge: '#2F7DF6', face: face({lid: 0.5, lookX: 0.6, smile: 0.55, smirk: 0.6, mouth: 0.08, brow: 0.2}), bubble: '50 reps, bro.', pose: half},
  real: {n: 5, name: 'THE REAL ONE', shirt: null, badge: '#8CF24A', face: face({lid: 0.2, brow: -0.15, tilt: 0.25, smile: 0.45, wide: 0.95, lookY: 0.1}), bubble: ''},
};
