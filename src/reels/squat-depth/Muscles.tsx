import React from 'react';
import {along, type P2} from '../../mannequin2d/Mannequin2D';
import {lerp} from '../../mannequin2d/solid';
import type {SquatState} from './Squat';

/**
 * Muscles as surfaces between bones. S(u, v): u from the origin (0) to the
 * insertion (1), v across the muscle (-1..1). All corner points are fixed to
 * the pelvis, the femur or the kneecap, so the muscle stretches, bends and
 * shortens with them and nothing slides.
 */
const rad = Math.PI / 180;
export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const ease = (x: number) => { const k = clamp01(x); return k * k * (3 - 2 * k); };
export type Surface = (u: number, v: number) => P2;
type Line = (s: number) => [number, number]; // path of a fibre in (u, v)

const DEEP = [112, 14, 22], RED = [206, 50, 46], LIGHT = [240, 116, 100], TENDON = [236, 226, 206];
const blend = (a: number[], b: number[], k: number) => a.map((x, i) => x + (b[i] - x) * k);
const css = (c: number[]) => `rgb(${c.map((x) => Math.round(x)).join(',')})`;
const f1 = (p: P2) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
const NU = 44, NV = 16;

export const MuscleHead: React.FC<{
  at: Surface;
  fibres: Line[];
  /** darker lines between the bundles */
  bundles?: Line[];
  /** length of the pale tendon at the origin and at the insertion, 0..1 */
  tendon?: [number, number];
  /** place of the soft highlight across the muscle */
  shine?: number;
  /** darker on the two edges: 1 = normal */
  depth?: number;
}> = ({at, fibres, bundles = [], tendon = [0.06, 0.1], shine = -0.2, depth = 1}) => {
  const cells: React.ReactNode[] = [];
  for (let i = 0; i < NU; i++) {
    for (let k = 0; k < NV; k++) {
      const [u0, u1] = [i / NU, (i + 1) / NU];
      const [v0, v1] = [-1 + (2 * k) / NV, -1 + (2 * (k + 1)) / NV];
      const [u, v] = [(u0 + u1) / 2, (v0 + v1) / 2];
      const round = Math.sqrt(Math.max(0, 1 - Math.abs(v) ** 2.6)); // 0 at the edges
      let c = blend(DEEP, RED, lerp(1 - depth * 0.75, 1, round));
      c = blend(c, LIGHT, 0.72 * Math.exp(-(((v - shine) / 0.34) ** 2)) * Math.sin(Math.PI * clamp01(u)) ** 0.8);
      const t = Math.max(1 - ease(u / (tendon[0] * 1.9)), ease((u - 1 + tendon[1] * 1.9) / (tendon[1] * 1.9)));
      c = blend(c, blend([186, 160, 140], TENDON, round), t);
      const col = css(c);
      cells.push(<path key={`${i} ${k}`} d={`M${f1(at(u0, v0))}L${f1(at(u1, v0))}L${f1(at(u1, v1))}L${f1(at(u0, v1))}Z`} fill={col} stroke={col} strokeWidth={0.9} />);
    }
  }
  const trace = (l: Line, n = 22) => `M${Array.from({length: n + 1}, (_, i) => f1(at(...l(i / n)))).join('L')}`;
  const ring = [...Array.from({length: 41}, (_, i) => at(i / 40, 1)), ...Array.from({length: 41}, (_, i) => at(1 - i / 40, -1))];
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <path d={`M${ring.map(f1).join('L')}Z`} fill="#3C070C" stroke="#3C070C" strokeWidth={1.7} strokeOpacity={0.8} />
      {cells}
      <g fill="none">
        {fibres.map((l, i) => <path key={i} d={trace(l)} stroke={i % 2 ? '#6E0D14' : '#FFC2B2'} strokeOpacity={i % 2 ? 0.34 : 0.3} strokeWidth={0.8} />)}
        {bundles.map((l, i) => <path key={i} d={trace(l)} stroke="#4A080E" strokeOpacity={0.55} strokeWidth={1.1} />)}
      </g>
    </g>
  );
};
/** fibres that run along the muscle */
export const straight = (n: number, a = 0.03, b = 0.97): Line[] => Array.from({length: n}, (_, i) => { const v = lerp(-0.94, 0.94, i / (n - 1)); return (s) => [lerp(a, b, s), v]; });

/** smooth curve through the points */
const spline = (p: P2[], t: number): P2 => {
  const n = p.length - 1;
  const i = Math.min(n - 1, Math.floor(t * n));
  const k = t * n - i;
  const q = [p[Math.max(0, i - 1)], p[i], p[i + 1], p[Math.min(n, i + 2)]];
  const f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (c - a) * k + (2 * a - 5 * b + 4 * c - d) * k * k + (3 * b - a - 3 * c + d) * k ** 3);
  return {x: f(q[0].x, q[1].x, q[2].x, q[3].x), y: f(q[0].y, q[1].y, q[2].y, q[3].y)};
};
/** value of a smooth table */
const tab = (t: [number, number][], x: number) => {
  const i = Math.max(1, t.findIndex((q) => x <= q[0]) < 0 ? t.length - 1 : t.findIndex((q) => x <= q[0]));
  return lerp(t[i - 1][1], t[i][1], ease((x - t[i - 1][0]) / (t[i][0] - t[i - 1][0])));
};
const frames = (s: SquatState) => ({
  /** femur: front, distance from the hip */
  femur: (x: number, y: number) => along(s.hip, s.thigh, y, x),
  /** pelvis: front, up */
  pelvis: (x: number, y: number): P2 => ({x: s.hip.x + Math.sin(s.lean * rad) * y + Math.cos(s.lean * rad) * x, y: s.hip.y - Math.cos(s.lean * rad) * y + Math.sin(s.lean * rad) * x}),
});

// ── quadriceps, side view ───────────────────────────────────────────────
/** front line of the thigh, a little under the skin */
const front = (y: number) => tab([[-10, 41], [60, 44], [110, 39.5], [150, 30], [186, 22]], y);
export const Quadriceps: React.FC<{s: SquatState}> = ({s}) => {
  const {femur, pelvis} = frames(s);
  const kneeP = femur(0, 186);
  const face = (s.thigh + s.shin) / 2 + 90; // the kneecap looks half way between thigh and shin
  const cap = along(kneeP, face, 14);
  const capTop = along(cap, face + 90, 12);
  // rectus femoris: front of the pelvis (below the iliac spine) to the kneecap
  const o = pelvis(24, 54);
  const rel = {x: o.x - s.hip.x, y: o.y - s.hip.y};
  const oy = rel.x * Math.sin(s.thigh * rad) + rel.y * Math.cos(s.thigh * rad); // distance along the femur
  const y0 = Math.max(4, oy + 14);
  const mid = (k: number) => { const y = lerp(y0, 150, k); return femur(front(y) - 11.5, y); };
  const line = [o, mid(0.1), mid(0.35), mid(0.6), mid(0.85), capTop];
  const rfW = (u: number) => tab([[0, 3], [0.16, 9], [0.45, 11.5], [0.7, 9.5], [0.88, 5], [1, 5.5]], u);
  const rf: Surface = (u, v) => {
    const [p, a, b] = [spline(line, u), spline(line, Math.max(0, u - 0.01)), spline(line, Math.min(1, u + 0.01))];
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const w = rfW(u) * v;
    return {x: p.x - ((b.y - a.y) / l) * w, y: p.y + ((b.x - a.x) / l) * w};
  };
  // vastus lateralis: greater trochanter and the line behind the femur to the outer side of the kneecap
  const end = along(cap, face + 128, 11);
  const vl: Surface = (u, v) => {
    const y = lerp(2, 160, u);
    // the front edge follows the back edge of the rectus: only a thin gap between the two heads
    const f = front(y) - 12.6 - rfW(0.14 + 0.76 * clamp01((y - y0) / (150 - y0))) - 14 * (1 - ease(u / 0.22));
    const b = tab([[0, -14], [0.16, -32], [0.45, -37], [0.7, -31], [0.88, -14], [1, -3]], u);
    const k = (1 - v) / 2; // v = 1 front, -1 back
    const bow = 5 * Math.sin(Math.PI * k) * (ease(u / 0.2) - 1); // round upper end
    const p = femur(lerp(f, b, k), y - bow * -1);
    const t = ease((u - 0.8) / 0.2);
    const q = along(end, face + 90, 0, 0);
    return {x: lerp(p.x, q.x + (p.x - femur(0, y).x) * 0.12, t), y: lerp(p.y, q.y + (p.y - femur(0, y).y) * 0.12, t)};
  };
  const slant: Line[] = Array.from({length: 34}, (_, i) => { const c = lerp(-0.22, 0.86, i / 33); return (q) => [clamp01(c + 0.3 * q), lerp(-0.96, 0.96, q)]; });
  const feather: Line[] = Array.from({length: 30}, (_, i) => { const c = lerp(0.05, 0.84, Math.floor(i / 2) / 14); const side = i % 2 ? 1 : -1; return (q) => [c + 0.11 * q, side * lerp(0.95, 0.06, q)]; });
  const low = along(cap, face - 90, 26);
  return (
    <g>
      <MuscleHead at={vl} fibres={slant} bundles={[0.02, 0.2, 0.38, 0.56].map((c): Line => (q) => [clamp01(c + 0.3 * q), lerp(-0.96, 0.96, q)])} tendon={[0.04, 0.13]} shine={0.1} />
      <MuscleHead at={rf} fibres={feather} bundles={[(q) => [lerp(0.12, 0.8, q), 0]]} tendon={[0.08, 0.16]} shine={0.25} />
      {/* kneecap and the tendon below it */}
      <path d={`M${f1(along(cap, face + 90, 2, 0))}L${f1(low)}`} stroke="#D9CDB6" strokeWidth={9} strokeLinecap="round" />
      <g transform={`translate(${cap.x} ${cap.y}) rotate(${-face})`}><ellipse rx={13.5} ry={8} fill="#EFE8DA" stroke="#A39783" strokeWidth={1.1} /><path d="M-8 2.6 C-3 5.4 4 5.4 8 2.4" fill="none" stroke="#FFFFFF" strokeWidth={1.6} strokeLinecap="round" opacity={0.9} /></g>
    </g>
  );
};

// ── gluteus maximus, side view ──────────────────────────────────────────
export const GluteusMaximus: React.FC<{s: SquatState}> = ({s}) => {
  const {femur, pelvis} = frames(s);
  const R = 46.5;
  // lower border: coccyx, round the seat, then to the back of the femur
  const from = -84 - s.lean, seat = s.thigh - 90;
  const arc = Math.max(0.02, (seat - from) * rad * R);
  const rest = 78;
  const quad = (a: P2, b: P2, c: P2, k: number): P2 => ({x: (1 - k) ** 2 * a.x + 2 * k * (1 - k) * b.x + k * k * c.x, y: (1 - k) ** 2 * a.y + 2 * k * (1 - k) * b.y + k * k * c.y});
  const lower = (u: number): P2 => {
    const d = u * (arc + rest);
    return d < arc ? along(s.hip, from + d / R / rad, R) : quad(femur(-R, 0), femur(-49, 44), femur(-11, 74), (d - arc) / rest);
  };
  // upper border: iliac crest to the outer side of the hip
  const [p0, p1, p2] = [pelvis(-25, 64), pelvis(4, 46), femur(8, 22)];
  const at: Surface = (u, v) => {
    const k = (v + 1) / 2;
    const [a, b] = [quad(p0, p1, p2, u), lower(u)];
    const p = {x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k)};
    // the origin follows the round back of the sacrum
    const bow = 9 * Math.sin(Math.PI * k) * (1 - ease(u / 0.5));
    const d = Math.hypot(p.x - s.hip.x, p.y - s.hip.y) || 1;
    return {x: p.x + ((p.x - s.hip.x) / d) * bow, y: p.y + ((p.y - s.hip.y) / d) * bow};
  };
  return <MuscleHead at={at} fibres={straight(36)} bundles={[-0.72, -0.44, -0.16, 0.12, 0.4, 0.68].map((v): Line => (q) => [lerp(0.04, 0.9, q), v])} tendon={[0.07, 0.11]} shine={-0.05} />;
};

/** the shorts as a thin see-through line */
export const ShortsLine: React.FC<{s: SquatState}> = ({s}) => (
  <g fill="none" stroke="#2B323A" strokeOpacity={0.38} strokeWidth={1.6} strokeLinecap="round">
    <g transform={`translate(${s.hip.x} ${s.hip.y}) rotate(${-s.thigh})`}><path d="M-47 97 C-18 107 22 106 44 95" /><path d="M-47 93 C-18 103 22 102 44 91" strokeOpacity={0.2} /></g>
    <g transform={`translate(${s.hip.x} ${s.hip.y}) rotate(${s.lean}) scale(1 -1)`}><path d="M-42 59 C-18 52 20 52 44 59" /><path d="M-46 43 C-20 35 22 35 47 43" strokeOpacity={0.2} /></g>
  </g>
);
