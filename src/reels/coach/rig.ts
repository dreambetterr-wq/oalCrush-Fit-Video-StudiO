/** Shared rig constants + arm geometry for the GoalCrush coach (canvas 1080×1920). */
export const K = {
  line: '#1E2A33',
  skin: '#F3C7A1',
  skinShade: '#E2AE87',
  hair: '#5B3A22',
  hairShade: '#4A2F1B',
  tank: '#3FAE4F',
  tankShade: '#2F9140',
  shorts: '#1C1E21',
  shoe: '#FFFFFF',
  sole: '#D9DEE3',
  bell: '#2B3440',
  bellHi: '#46525F',
  beard: 'rgba(120,84,58,0.35)',
};
export const LW = 6;
export const NECK = {x: 540, y: 610};
export const SH_R = {x: 682, y: 690}; // working shoulder (viewer's right)
export const SH_L = {x: 398, y: 690};
export const UPPER = 215; // shoulder → elbow
export const FORE = 185; // elbow → wrist

export type V = {x: number; y: number};
export const add = (a: V, b: V): V => ({x: a.x + b.x, y: a.y + b.y});
export const sub = (a: V, b: V): V => ({x: a.x - b.x, y: a.y - b.y});
export const mul = (a: V, k: number): V => ({x: a.x * k, y: a.y * k});
export const len = (a: V) => Math.hypot(a.x, a.y);
export const norm = (a: V): V => mul(a, 1 / (len(a) || 1));
export const lerpV = (a: V, b: V, k: number): V => ({x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k});
export const P = (v: V) => `${v.x.toFixed(2)} ${v.y.toFixed(2)}`;

/** SVG rotate(θ) applied to (0,1) and (1,0) */
const dirs = (deg: number) => {
  const r = (deg * Math.PI) / 180;
  return {d: {x: -Math.sin(r), y: Math.cos(r)}, n: {x: Math.cos(r), y: Math.sin(r)}};
};

/**
 * Working-arm geometry. Local frames: `a` = distance along the bone (from shoulder / elbow),
 * `b` = sideways offset; −b is ANTERIOR (flexor side, the side the forearm folds toward), +b is POSTERIOR.
 */
export const armGeom = (upperRot: number, foreRot: number) => {
  const u = dirs(upperRot);
  const f = dirs(upperRot + foreRot);
  const S = SH_R;
  const E = add(S, mul(u.d, UPPER));
  const W = add(E, mul(f.d, FORE));
  const U = (a: number, b: number) => add(add(S, mul(u.d, a)), mul(u.n, b));
  const F = (a: number, b: number) => add(add(E, mul(f.d, a)), mul(f.n, b));
  return {S, E, W, U, F, ud: u.d, un: u.n, fd: f.d, fn: f.n, ant: mul(u.n, -1)};
};
export type ArmGeom = ReturnType<typeof armGeom>;
