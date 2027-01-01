import React from 'react';
import {C} from './Mannequin2D';

/**
 * Solid mannequin and gym parts in one 3D space (cm), projected without
 * perspective: x toward the back of the athlete, y up, z toward the viewer's
 * side. Same drawing as the approved chest bench (reels/chest/FreeBench.tsx),
 * with a free camera: solidKit(yaw, tilt) returns the parts for one view.
 */
export type V = [number, number, number];
type S = {x: number; y: number};
export const U = 4.2; // drawing units per cm
export const SKIN = '#E1E5EA';
export const DARK = '#0A0E0C';
export const add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a: V, b: V): V => add(a, b, -1);
export const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = (a: V): V => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const mix = (a: V, b: V, k: number): V => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const LIGHT = norm([-0.35, 1, 0.45]);
export const table = (t: number[][], u: number) => {
  const i = Math.max(1, t.findIndex((q) => u <= q[0]));
  const k = (u - t[i - 1][0]) / (t[i][0] - t[i - 1][0]);
  const e = k * k * (3 - 2 * k);
  return t[i].map((v, n) => lerp(t[i - 1][n], v, e));
};
export const SHOE = 28;
/** half width and height of the shoe at u cm from the heel, round at both ends */
export const shoeAt = (u: number): [number, number] => {
  const ends = Math.sqrt(Math.max(0, Math.min(1, 1 - ((4.5 - u) / 4.5) ** 2 * (u < 4.5 ? 1 : 0)) * (1 - ((u - 19) / (SHOE - 19)) ** 2 * (u > 19 ? 1 : 0))));
  const [, w, h] = table([[0, 4.1, 12], [9, 4.2, 12], [20, 5, 6.4], [SHOE, 4.8, 5.4]], u);
  return [w * ends, u < 9 ? lerp(9, h, ends) : lerp(3, h, ends)];
};
const along = (n: number) => Array.from({length: n}, (_, i) => (SHOE / 2) * (1 - Math.cos((Math.PI * i) / (n - 1))));
export type Slice = {o: V; a: V; b: V}; // middle and two half axes

const makeKit = (yaw: number, tilt: number) => {
const [cy, sy, ct, st] = [Math.cos((yaw * Math.PI) / 180), Math.sin((yaw * Math.PI) / 180), Math.cos((tilt * Math.PI) / 180), Math.sin((tilt * Math.PI) / 180)];
const project = ([x, y, z]: V): S => ({x: U * (x * cy + z * sy), y: U * (-y * ct + (z * cy - x * sy) * st)});
const VIEW: V = [-sy * ct, st, cy * ct];
const path = (p: V[]) => `M${p.map((q) => { const s = project(q); return `${s.x.toFixed(1)} ${s.y.toFixed(1)}`; }).join('L')}Z`;

const tone = (n: V, dark: number[], light: number[]) => {
  const k = Math.max(0, Math.min(1, 0.5 + 0.5 * dot(n, LIGHT)));
  return `rgb(${dark.map((d, i) => Math.round(lerp(d, light[i], k ** 1.6))).join(',')})`;
};
const STEEL = [[70, 80, 75], [236, 242, 239]];
const PAD = [[8, 10, 9], [72, 80, 76]];
/** beam from a to b; w along `side`, h across it */
const Box: React.FC<{a: V; b: V; side: V; w: number; h: number; pad?: boolean}> = ({a, b, side, w, h, pad}) => {
  const d = norm(sub(b, a));
  const s = norm(add(side, d, -dot(side, d)));
  const n = cross(d, s);
  const c = (e: V, i: number, j: number) => add(add(e, s, (i * w) / 2), n, (j * h) / 2);
  const faces: {n: V; p: V[]}[] = [];
  [1, -1].forEach((m) => {
    faces.push({n: [s[0] * m, s[1] * m, s[2] * m], p: [c(a, m, 1), c(b, m, 1), c(b, m, -1), c(a, m, -1)]});
    faces.push({n: [n[0] * m, n[1] * m, n[2] * m], p: [c(a, 1, m), c(b, 1, m), c(b, -1, m), c(a, -1, m)]});
    const e = m > 0 ? b : a;
    faces.push({n: [d[0] * m, d[1] * m, d[2] * m], p: [c(e, 1, 1), c(e, 1, -1), c(e, -1, -1), c(e, -1, 1)]});
  });
  const seen = faces.filter((f) => dot(f.n, VIEW) > 0.001);
  const [dark, light] = pad ? PAD : STEEL;
  return (
    <g strokeLinejoin="round">
      {seen.map((f, i) => <path key={i} d={path(f.p)} fill="none" stroke={DARK} strokeWidth={pad ? 11 : 6} />)}
      {seen.map((f, i) => { const t = tone(f.n, dark, light); return <path key={i} d={path(f.p)} fill={t} stroke={t} strokeWidth={pad ? 7 : 1} />; })}
    </g>
  );
};
const Rod: React.FC<{a: V; b: V; w: number}> = ({a, b, w}) => {
  const [p, q] = [project(a), project(b)];
  const d = (o: number) => `M${p.x} ${p.y + o} L${q.x} ${q.y + o}`;
  return (
    <g fill="none">
      <path d={d(0)} stroke={DARK} strokeWidth={w + 5} />
      <path d={d(0)} stroke="#8E9A94" strokeWidth={w} />
      <path d={d(-w * 0.2)} stroke="#FFFFFF" strokeWidth={w * 0.36} />
    </g>
  );
};
/** n: the way the disc faces (level with the floor or not) */
const ring = (o: V, r: number, n: V = [0, 0, 1]): V[] => { const a1 = norm(cross([0, 1, 0], n)); const a2 = cross(n, a1); return Array.from({length: 56}, (_, i) => { const a = (i / 56) * 2 * Math.PI; return add(add(o, a1, r * Math.cos(a)), a2, r * Math.sin(a)); }); };
/** round plate across the bar; `o` is the middle of the face toward the viewer */
const Plate: React.FC<{o: V; r: number; deep: number; n?: V; /** slices of the rim: more for a thick plate seen from the side */ steps?: number}> = ({o, r, deep, n = [0, 0, 1], steps = 4}) => (
  <g>
    {Array.from({length: steps + 1}, (_, i) => 1 - i / steps).map((k) => <path key={k} d={path(ring(add(o, n, -deep * k), r, n))} fill="#7B8781" stroke={DARK} strokeWidth={5} />)}
    {Array.from({length: steps}, (_, i) => 1 - i / steps).map((k) => <path key={k} d={path(ring(add(o, n, -deep * k), r, n))} fill="#7B8781" />)}
    <path d={path(ring(o, r, n))} fill="url(#fbFace)" stroke="#F4F8F6" strokeWidth={3.5} />
    <path d={path(ring(o, r * 0.8, n))} fill="none" stroke="#6C7872" strokeWidth={5} />
    <path d={path(ring(o, r * 0.36, n))} fill="#A7B2AD" stroke="#5F6B65" strokeWidth={4} />
  </g>
);

// ── body: round slices along a line, all in one colour, lit together ─────
const Slices: React.FC<{list: Slice[]; fill: string}> = ({list, fill}) => (
  <g fill={fill} stroke={fill} strokeWidth={1}>
    {list.map((s, i) => <path key={i} d={path(Array.from({length: 28}, (_, j) => { const t = (j / 28) * 2 * Math.PI; return add(add(s.o, s.a, Math.cos(t)), s.b, Math.sin(t)); }))} />)}
  </g>
);
/** smooth tube with a radius for each point of the line */
const Limb: React.FC<{p: V[]; r: [number, number][]; fill: string}> = ({p, r, fill}) => {
  const len = p.slice(1).map((q, i) => Math.hypot(...sub(q, p[i])));
  const all = len.reduce((x, y) => x + y, 0);
  const at = (u: number) => { let s = u * all; for (let i = 0; i < len.length; i++) { if (s <= len[i] || i === len.length - 1) return mix(p[i], p[i + 1], s / len[i]); s -= len[i]; } return p[0]; };
  const rad = (u: number) => { for (let i = 1; i < r.length; i++) if (u <= r[i][0]) { const t = (u - r[i - 1][0]) / (r[i][0] - r[i - 1][0]); return lerp(r[i - 1][1], r[i][1], t * t * (3 - 2 * t)); } return r[r.length - 1][1]; };
  return <g fill={fill}>{Array.from({length: 61}, (_, i) => { const s = project(at(i / 60)); return <circle key={i} cx={s.x} cy={s.y} r={U * rad(i / 60)} />; })}</g>;
};
const Lit: React.FC<{children: React.ReactNode; small?: boolean}> = ({children, small}) => <g filter="url(#armShadow)"><g filter={`url(#${small ? 'm2d-fist' : 'm2d-vol-s'})`}>{children}</g></g>;

/** seated leg; hipY: height of the hip, wide: knees and feet from the middle */
const Leg: React.FC<{m: number; hipY?: number; wide?: number}> = ({m, hipY = 57, wide = 14}) => {
  const hip: V = [0, hipY, 9 * m];
  const knee: V = [-42, hipY - 1.5, wide * m];
  const ankle: V = [-42, 9, wide * m];
  // the thigh turns into the shin in a small arc
  const bend = Array.from({length: 9}, (_, i) => { const t = i / 8; const a = mix(hip, knee, 0.86); const b = mix(knee, ankle, 0.13); return mix(mix(a, knee, t), mix(knee, b, t), t); });
  // shorts leg: from the hip to a clean hem above the knee
  const d = norm(sub(knee, hip));
  const side = norm(cross(d, [0, 1, 0]));
  const up = cross(side, d);
  const cut = (u: number, t = [[0, 10.6, 10.2], [0.35, 10.2, 9.8], [0.7, 9.1, 8.7]]): Slice => { const [, w, h] = table(t, u); return {o: mix(hip, knee, u), a: [side[0] * w, side[1] * w, side[2] * w], b: [up[0] * h, up[1] * h, up[2] * h]}; };
  // foot: flat on the floor, toes a little outward
  const f = norm([-1, 0, 0.12 * m]);
  const g: V = [-f[2], 0, f[0]];
  const heel = add([ankle[0], 0, ankle[2]], f, -6.5);
  const shoe = along(150).map((u): Slice => { const [w, h] = shoeAt(u); return {o: add(add(heel, f, u), [0, 1.5 + (h - 1.5) / 2, 0]), a: [g[0] * w, 0, g[2] * w], b: [0, (h - 1.5) / 2, 0]}; });
  const sole = (y: number) => [1, -1].flatMap((q) => { const us = along(70); return (q > 0 ? us : us.reverse()).map((u) => add(add(add(heel, f, u), g, shoeAt(u)[0] * 1.09 * q), [0, y, 0])); });
  return (
    <g>
      <path d={path(sole(0))} fill="#000" opacity={0.5} stroke="#000" strokeWidth={10} filter="url(#fbSoft)" />
      <g strokeLinejoin="round">{[0, 0.3, 0.6, 0.9, 1.2, 1.5, 1.8, 2.1, 2.4].map((y) => <path key={y} d={path(sole(y))} fill={y > 2.3 ? '#C9D0D7' : '#8D96A0'} stroke={y > 2.3 ? '#C9D0D7' : '#8D96A0'} strokeWidth={2} />)}</g>
      <Lit><Slices list={Array.from({length: 60}, (_, i) => cut((0.7 * i) / 59))} fill={C.shorts} /></Lit>
      <path d={path(Array.from({length: 40}, (_, i) => { const c = cut(0.7); const t = (i / 40) * 2 * Math.PI; return add(add(c.o, c.a, Math.cos(t)), c.b, Math.sin(t)); }))} fill="#14171B" stroke={C.shortsLine} strokeWidth={2} />
      <Lit>
        <Slices list={Array.from({length: 40}, (_, i) => cut(lerp(0.7, 0.88, i / 39), [[0.7, 8.4, 8.1], [1, 5.9, 5.8]]))} fill={SKIN} />
        <Limb p={[...bend, [knee[0] + 1.3, 38, knee[2]], ankle]} r={[[0, 7], [0.13, 6.4], [0.25, 5.8], [0.45, 6.1], [0.7, 4.8], [0.92, 3.9], [1, 3.9]]} fill={SKIN} />
      </Lit>
      <Lit small><Slices list={shoe} fill={SKIN} /></Lit>
    </g>
  );
};

const Fade: React.FC<{id: string; a: V; b: V; from: number; to: number; children: React.ReactNode}> = ({id, a, b, from, to, children}) => {
  const [p, q] = [project(a), project(b)];
  return (
    <g>
      <linearGradient id={`${id}g`} gradientUnits="userSpaceOnUse" x1={p.x} y1={p.y} x2={q.x} y2={q.y}><stop offset={from} stopColor="#000" /><stop offset={to} stopColor="#fff" /></linearGradient>
      <mask id={id} maskUnits="userSpaceOnUse" x={-1000} y={-1500} width={2500} height={2000}><rect x={-1000} y={-1500} width={2500} height={2000} fill={`url(#${id}g)`} /></mask>
      <g mask={`url(#${id})`}>{children}</g>
    </g>
  );
};


return {project, VIEW, path, Box, Rod, ring, Plate, Slices, Limb, Lit, Leg, Fade};
};
const kits: Record<string, ReturnType<typeof makeKit>> = {};
/** the same view always returns the same components */
export const solidKit = (yaw: number, tilt = 15) => (kits[`${yaw} ${tilt}`] ??= makeKit(yaw, tilt));
