import {L, along, legTo, type P2, type Pose2D} from '../../mannequin2d/Mannequin2D';

const rad = Math.PI / 180;
const frac = (x: number) => ((x % 1) + 1) % 1;

/** Closed Catmull-Rom through keyed values: [phase, ...values]. */
const loop = (keys: number[][], phase: number): number[] => {
  const p = frac(phase);
  const n = keys.length;
  let i = n - 1;
  for (let k = 0; k < n; k++) if (p >= keys[k][0]) i = k;
  const at = (k: number) => {
    const w = Math.floor(k / n);
    const q = keys[((k % n) + n) % n];
    return {t: q[0] + w, v: q.slice(1)};
  };
  const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
  const h = c.t - b.t;
  const u = (p - b.t) / h;
  return b.v.map((v1, k) => {
    const m1 = ((c.v[k] - a.v[k]) / (c.t - a.t)) * h;
    const m2 = ((d.v[k] - v1) / (d.t - b.t)) * h;
    const u2 = u * u;
    const u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * v1 + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * c.v[k] + (u3 - u2) * m2;
  });
};

// ankle path of one running stride (x forward, y down from the belt) and toe angle
const STRIDE = [
  [0.0, 72, -30, -8],
  [0.1, 28, -30, 0],
  [0.2, -22, -30, 0],
  [0.32, -84, -42, 28],
  [0.45, -138, -112, 66],
  [0.6, -72, -176, 52],
  [0.76, 58, -142, 8],
  [0.9, 112, -66, -12],
];

/** Running in place on a belt; `slope` in degrees, positive = downhill. */
export const runPose = (phase: number, slope: number): Pose2D => {
  const hip = {x: 0, y: -372 - 9 * Math.cos(4 * Math.PI * (phase - 0.38))};
  const leg = (p: number) => {
    const [x, y, foot] = loop(STRIDE, p);
    const a = slope * rad;
    const ankle: P2 = {x: x * Math.cos(a) - y * Math.sin(a) * 0.4, y: y + x * Math.sin(a)};
    return {...legTo(hip, ankle), foot: foot + slope};
  };
  const swing = Math.cos(2 * Math.PI * (phase - 0.02));
  return {
    lean: 9 - slope * 0.9,
    hip,
    nearLeg: leg(phase),
    farLeg: leg(phase + 0.5),
    nearArm: {upper: -10 - 32 * swing, elbow: 98 - 12 * swing},
    farArm: {upper: -10 + 32 * swing, elbow: 98 + 12 * swing},
    head: 0,
  };
};

export const TREAD = {w: 128, h: 62};
/** handrail height above the tread line, in figure units */
export const RAIL = 388;

/** Arm angles that put the hand on `target`, elbow pointing back. */
const armTo = (shoulder: P2, target: P2) => {
  const dx = target.x - shoulder.x;
  const dy = target.y - shoulder.y;
  const low = L.fore + 22;
  const d = Math.min(Math.hypot(dx, dy), L.upper + low - 0.5);
  const base = Math.atan2(dx, dy) / rad;
  const a = Math.acos((L.upper ** 2 + d ** 2 - low ** 2) / (2 * L.upper * d)) / rad;
  const b = Math.acos((low ** 2 + d ** 2 - L.upper ** 2) / (2 * low * d)) / rad;
  return {upper: base - a, elbow: a + b};
};
const smooth = (x: number) => x * x * (3 - 2 * x);

/**
 * Walking down stairs on sore legs. `s` counts steps; the origin rides on
 * the line through the tread edges. Each landing is braced and stiff.
 */
export const stairsPose = (s: number): Pose2D => {
  const dip = 0.5 - 0.5 * Math.cos(2 * Math.PI * (s + 0.32));
  const hip = {x: -6, y: -350 + 9 * dip};
  const leg = (first: number) => {
    // this foot stands on treads first, first + 2, ...
    const n = first + 2 * Math.floor((s - first + 0.55) / 2);
    const u = s - n; // -0.55 .. 1.45: planted until 0.6, then swings two treads down
    const w = Math.max(0, Math.min(1, (u - 0.6) / 0.8));
    const k = smooth(w);
    const lift = Math.sin(Math.PI * w) * 44 * (1 - 0.45 * w);
    const x = (n + 2 * k - s) * TREAD.w - 14;
    const y = (n + 2 * k - s) * TREAD.h - 30 - lift - (w > 0 && w < 1 ? 26 * Math.sin(Math.PI * w) : 0);
    return {...legTo(hip, {x, y}), foot: w > 0 && w < 1 ? 16 * Math.sin(Math.PI * w) : 0};
  };
  const lean = 13 + 3 * dip;
  const sh = along(hip, 180 - lean, L.trunk);
  const grip = 112;
  const hand = {x: grip, y: (grip / TREAD.w - 0.08) * TREAD.h - RAIL - 8};
  const brace = Math.sin(2 * Math.PI * s);
  return {
    lean,
    hip,
    nearLeg: leg(0),
    farLeg: leg(1),
    nearArm: {upper: 16 + 3 * brace, elbow: 34 - 5 * brace},
    farArm: armTo({x: sh.x + 8, y: sh.y + 4}, hand),
    head: -9 - 3 * dip,
  };
};

export const PACE = 84;
/** Level walking on sore legs: short steps, bent knees, trunk held forward, arms out for balance. */
export const stiffWalkPose = (s: number): Pose2D => {
  const dip = 0.5 - 0.5 * Math.cos(2 * Math.PI * (s + 0.3));
  const hip = {x: -10, y: -366 + 8 * dip};
  const leg = (first: number) => {
    const n = first + 2 * Math.floor((s - first + 0.6) / 2);
    const u = s - n;
    const w = Math.max(0, Math.min(1, (u - 0.6) / 0.8));
    const k = smooth(w);
    const up = Math.sin(Math.PI * w);
    return {...legTo(hip, {x: (n + 2 * k - s) * PACE - 6, y: -30 - 26 * up}), foot: 10 * up};
  };
  const swing = Math.sin(Math.PI * s);
  return {
    lean: 12 + 2.5 * dip,
    hip,
    nearLeg: leg(0),
    farLeg: leg(1),
    nearArm: {upper: -50 - 5 * swing, elbow: 40},
    farArm: {upper: 30 + 6 * swing, elbow: 40},
    head: -8 - 3 * dip,
  };
};
