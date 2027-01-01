import {along, type P2} from '../../mannequin2d/Mannequin2D';
import {add, cross, dot, lerp, mix, norm, solidKit, sub, type V} from '../../mannequin2d/solid';
import {squat} from './Squat';

/**
 * Where the gluteus maximus and the adductors are for each knee angle:
 * u from the origin (0) to the insertion (1), v across the muscle (-1..1).
 * scripts/build-squat-muscles.sh paints the sheets from this.
 */
const rad = Math.PI / 180;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const ease = (x: number) => { const k = clamp01(x); return k * k * (3 - 2 * k); };
type Surface = (u: number, v: number) => P2;
const quad = (a: P2, b: P2, c: P2, k: number): P2 => ({x: (1 - k) ** 2 * a.x + 2 * k * (1 - k) * b.x + k * k * c.x, y: (1 - k) ** 2 * a.y + 2 * k * (1 - k) * b.y + k * k * c.y});

/** side view, measured from the middle of the sheet: gluteAt(s) */
export const gluteAt = (knee: number, hinge = 0): P2 => { const s = squat(knee, hinge); return along(s.hip, (s.thigh - 90 - 84 - s.lean) / 2, 18); };
export const gluteField = (knee: number): Surface => {
  const s = squat(knee);
  const femur = (x: number, y: number) => along(s.hip, s.thigh, y, x);
  const pelvis = (x: number, y: number): P2 => ({x: s.hip.x + Math.sin(s.lean * rad) * y + Math.cos(s.lean * rad) * x, y: s.hip.y - Math.cos(s.lean * rad) * y + Math.sin(s.lean * rad) * x});
  const R = 51;
  // lower border: coccyx, round the seat, then to the back of the femur
  const from = -84 - s.lean, seat = s.thigh - 90;
  const arc = Math.max(0.02, (seat - from) * rad * R);
  const rest = 74;
  const lower = (u: number): P2 => { const d = u * (arc + rest); return d < arc ? along(s.hip, from + d / R / rad, R) : quad(femur(-R, 0), femur(-50, 42), femur(-22, 70), (d - arc) / rest); };
  // upper border: back of the pelvis to the outer side of the hip
  const [p0, p1, p2] = [pelvis(-30, 50), pelvis(6, 36), femur(14, 30)];
  return (u, v) => {
    const k = (v + 1) / 2;
    const [a, b] = [quad(p0, p1, p2, u), lower(u)];
    const p = {x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k)};
    const bow = 8 * Math.sin(Math.PI * k) * (1 - ease(u / 0.5));
    const d = Math.hypot(p.x - s.hip.x, p.y - s.hip.y) || 1;
    return {x: p.x + ((p.x - s.hip.x) / d) * bow, y: p.y + ((p.y - s.hip.y) / d) * bow};
  };
};

// ── front view (cm): x toward the back, y up, z to the side, floor y = 0 ─
export const CM = 1 / 4.2;
export const FRONT = solidKit(90, 4);
const HIP_Z = 8.8, FOOT_Z = 22, OUT = 24 * rad; // feet a bit wider than the shoulders, toes slightly out
const A = 186 * CM, B = 180 * CM;
const THIGH_R = [[0, 9.6], [0.35, 9.2], [0.7, 7.3], [1, 5.7]];
export const thighR = (u: number) => { const i = Math.max(1, THIGH_R.findIndex((q) => u <= q[0])); return lerp(THIGH_R[i - 1][1], THIGH_R[i][1], (u - THIGH_R[i - 1][0]) / (THIGH_R[i][0] - THIGH_R[i - 1][0])); };
export const frontState = (knee: number) => {
  const s = squat(knee);
  const hips: V = [-s.hip.x * CM, -s.hip.y * CM, 0];
  const a = s.lean * rad;
  const Tu: V = [-Math.sin(a), Math.cos(a), 0];
  const Tf: V = [-Math.cos(a), -Math.sin(a), 0];
  /** point of the trunk: up, front, side */
  const body = (u: number, f: number, z: number): V => add(add(add(hips, Tu, u), Tf, f), [0, 0, 1], z);
  const foot = (m: number): V => [-Math.cos(OUT), 0, Math.sin(OUT) * m];
  const legs = [-1, 1].map((m) => {
    const hip: V = add(hips, [0, 0, 1], HIP_Z * m);
    const ankle: V = [0, 30 * CM, FOOT_Z * m];
    const line = sub(ankle, hip);
    const D = Math.min(Math.hypot(...line), A + B - 0.3);
    const n = norm(line);
    const on = (A * A + D * D - B * B) / (2 * D);
    const out = Math.sqrt(Math.max(0, A * A - on * on));
    // the knee goes where the toes point
    const q = norm(add(foot(m), n, -dot(foot(m), n)));
    const kneeP = add(add(hip, n, on), q, out);
    const d = norm(sub(kneeP, hip));
    const inward: V = [0, 0, -m];
    const side = norm(add(inward, d, -dot(inward, d)));
    const c = cross(d, side);
    const back: V = [c[0] * m, c[1] * m, c[2] * m];
    return {m, hip, ankle, knee: kneeP, side, back, foot: foot(m)};
  });
  return {s, hips, Tu, Tf, body, legs, open: ease((knee - 40) / 90)};
};
export type FrontState = ReturnType<typeof frontState>;
/** middle of the sheet for the leg on the right side of the picture */
export const adductorAt = (f: FrontState): P2 => { const l = f.legs[1]; return FRONT.project(mix(l.hip, l.knee, 0.45)); };
export const adductorField = (knee: number): Surface => {
  const {body, legs, open} = frontState(knee);
  const l = legs[1];
  const [h, k2] = [FRONT.project(l.hip), FRONT.project(l.knee)];
  const len = Math.hypot(k2.x - h.x, k2.y - h.y) || 1;
  const ax = {x: (k2.x - h.x) / len, y: (k2.y - h.y) / len};
  const nrm = {x: -ax.y, y: ax.x}; // to the inner edge of the thigh as seen from the front
  const thigh = (u: number, side: number): P2 => { const r = (thighR(u) / CM) * side; return {x: lerp(h.x, k2.x, u) + nrm.x * r, y: lerp(h.y, k2.y, u) + nrm.y * r}; };
  return (u, v) => {
    const k = (v + 1) / 2;
    const o = FRONT.project(body(lerp(0.5, -7, k), lerp(9.2, 6, k), lerp(lerp(4.2, 5.6, open), 1.6, ease(k / 0.6))));
    const e = thigh(lerp(0.36, 0.95, k), lerp(lerp(-0.25, -0.45, open), 0.78, k));
    const c = thigh(lerp(0.2, 0.45, k), lerp(lerp(0.1, -0.2, open), 1.15, k));
    return quad(o, c, e, u);
  };
};

/** standing: groin to just above the knee, on the inner side of the thigh */
export const adductorStandAt = (f: FrontState): P2 => { const l = f.legs[1]; return FRONT.project(mix(l.hip, l.knee, 0.5)); };
export const adductorStandField = (knee: number): Surface => {
  const {body, legs} = frontState(knee);
  const l = legs[1];
  const [h, k2] = [FRONT.project(l.hip), FRONT.project(l.knee)];
  const len = Math.hypot(k2.x - h.x, k2.y - h.y) || 1;
  const ax = {x: (k2.x - h.x) / len, y: (k2.y - h.y) / len};
  const thigh = (u: number, side: number): P2 => { const r = (thighR(u) / CM) * side; return {x: lerp(h.x, k2.x, u) - ax.y * r, y: lerp(h.y, k2.y, u) + ax.x * r}; };
  return (u, v) => {
    const k = (v + 1) / 2;
    const o = FRONT.project(body(lerp(1.5, -6.5, k), lerp(9.2, 7, k), lerp(4.6, 2, k)));
    return quad(o, thigh(lerp(0.3, 0.5, k), lerp(-0.28, 1.04, k)), thigh(lerp(0.74, 0.97, k), lerp(-0.2, 0.9, k)), u);
  };
};
