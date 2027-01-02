import {lerp} from '../../mannequin2d/solid';
import type {P2} from '../../mannequin2d/Mannequin2D';

/**
 * The two thigh muscles of the leg extension reel, in thigh coordinates:
 * origin hip, +y to the knee, front of the thigh +x. The thigh lies level on
 * the seat, so only the pelvis differs between the two athletes.
 * scripts/build-leg-extension-muscles.sh paints the sheets from this.
 */
const rad = Math.PI / 180;
/** trunk lean: 90 and 140 degrees between trunk and thigh */
export const LEANS = [0, -50];
export const FLEX = {from: 0, to: 110, n: 12};
export const RF = {n: 24, cols: 6, box: 264}; // 12 knee angles for each athlete
export const VL = {n: 1, cols: 1, box: 232};
export const rfAt: P2 = {x: 26, y: 96};
export const vlAt: P2 = {x: 0, y: 96};

/** a point of the pelvis (front, up from the hip joint) in thigh coordinates */
export const pelvisPoint = (i: number, f: number, u: number): P2 => {
  const a = LEANS[i] * rad;
  const s = {x: f * Math.cos(a) + u * Math.sin(a), y: f * Math.sin(a) - u * Math.cos(a)};
  return {x: -s.y, y: s.x};
};
/** front spine of the pelvis, where the rectus femoris starts */
export const SPINE = {f: 22, u: 33};
export const origin = (i: number) => pelvisPoint(i, SPINE.f, SPINE.u);
/** the kneecap slides round the end of the femur as the knee bends */
export const patella = (flex: number) => { const a = (-12 + 0.5 * flex) * rad; return {x: 1 + 25 * Math.cos(a), y: 186 + 25 * Math.sin(a), deg: -12 + 0.5 * flex}; };
const bez = (a: P2, b: P2, c: P2, k: number): P2 => ({x: (1 - k) ** 2 * a.x + 2 * k * (1 - k) * b.x + k * k * c.x, y: (1 - k) ** 2 * a.y + 2 * k * (1 - k) * b.y + k * k * c.y});

export const rfLine = (i: number, flex: number) => {
  const o = origin(i), p = patella(flex);
  const e = {x: p.x + 1, y: p.y - 9};
  const c = {x: (o.x + e.x) / 2 - 7, y: (o.y + e.y) / 2};
  return {o, e, len: Math.hypot(e.x - o.x, e.y - o.y), at: (u: number) => bez(o, c, e, u)};
};
export const rfField = (i: number, flex: number) => (u: number, v: number): P2 => {
  const l = rfLine(i, flex);
  const [a, b] = [l.at(Math.max(0, u - 0.01)), l.at(Math.min(1, u + 0.01))];
  const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  // same volume: longer means slimmer
  const w = 3.2 + 12.5 * Math.sqrt(160 / l.len) * Math.sin(Math.PI * u ** 0.86) ** 0.85;
  const q = l.at(u);
  return {x: q.x + ((b.y - a.y) / d) * w * v, y: q.y - ((b.x - a.x) / d) * w * v};
};
/** outer head: from the top of the femur to the outer side of the kneecap */
export const vlField = (u: number, v: number): P2 => {
  const k = (v + 1) / 2;
  const back = bez({x: -20, y: 14}, {x: -42, y: 96}, {x: 8, y: 170}, u), front = bez({x: 2, y: 14}, {x: 36, y: 100}, {x: 22, y: 174}, u);
  return {x: lerp(back.x, front.x, k), y: lerp(back.y, front.y, k)};
};
