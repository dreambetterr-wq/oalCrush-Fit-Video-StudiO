import React from 'react';
import {C} from '../../mannequin2d/Mannequin2D';

/**
 * Barbell press on a free bench, seen from the feet and a little from the side
 * and above. Everything is placed in cm in one 3D space and then projected:
 * x toward the head (hip = 0), y up (floor = 0), z toward the viewer's side
 * (middle of the body = 0). So bar, hands, plates, rack and bench always fit.
 * k: 0 flat, 1 backrest at 44 degrees. rep: 0 bar on the chest, 1 arms long.
 */
type V = [number, number, number];
type S = {x: number; y: number};
const LIME = '#8CF046';
const YAW = (40 * Math.PI) / 180;
const TILT = (15 * Math.PI) / 180;
const U = 4.2; // drawing units per cm, the scale of the side view mannequin
const [cy, sy, ct, st] = [Math.cos(YAW), Math.sin(YAW), Math.cos(TILT), Math.sin(TILT)];
export const project = ([x, y, z]: V): S => ({x: U * (x * cy + z * sy), y: U * (-y * ct + (z * cy - x * sy) * st)});
const add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a: V, b: V): V => add(a, b, -1);
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: V): V => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const mix = (a: V, b: V, k: number): V => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const VIEW: V = [-sy * ct, st, cy * ct]; // toward the viewer
const LIGHT = norm([-0.35, 1, 0.45]);
const path = (p: V[]) => `M${p.map((q) => { const s = project(q); return `${s.x.toFixed(1)} ${s.y.toFixed(1)}`; }).join('L')}Z`;
const DARK = '#0A0E0C';
const SKIN = '#E1E5EA';

// ── solids ──────────────────────────────────────────────────────────────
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
const ring = (o: V, r: number): V[] => Array.from({length: 56}, (_, i) => { const a = (i / 56) * 2 * Math.PI; return add(o, [r * Math.cos(a), r * Math.sin(a), 0]); });
/** round plate across the bar; `o` is the middle of the face toward the viewer */
const Plate: React.FC<{o: V; r: number; deep: number}> = ({o, r, deep}) => (
  <g>
    {[1, 0.75, 0.5, 0.25, 0].map((k) => <path key={k} d={path(ring(add(o, [0, 0, -deep * k]), r))} fill="#7B8781" stroke={DARK} strokeWidth={5} />)}
    {[1, 0.75, 0.5, 0.25].map((k) => <path key={k} d={path(ring(add(o, [0, 0, -deep * k]), r))} fill="#7B8781" />)}
    <path d={path(ring(o, r))} fill="url(#fbFace)" stroke="#F4F8F6" strokeWidth={3.5} />
    <path d={path(ring(o, r * 0.8))} fill="none" stroke="#6C7872" strokeWidth={5} />
    <path d={path(ring(o, r * 0.36))} fill="#A7B2AD" stroke="#5F6B65" strokeWidth={4} />
  </g>
);

// ── body: round slices along a line, all in one colour, lit together ─────
type Slice = {o: V; a: V; b: V}; // middle and two half axes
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

const UPPER = 30;
const FORE = 30;
const GRIP = 39;
const SHOULDER = 19;
const HIP: V = [0, 57, 0];
export const solveFree = (k: number, rep: number) => {
  const a = (44 * k * Math.PI) / 180;
  const T: V = [Math.cos(a), Math.sin(a), 0];
  const N: V = [-Math.sin(a), Math.cos(a), 0];
  const on = (u: number, n: number, z = 0): V => add(add(add(HIP, T, u), N, n), [0, 0, z]);
  const low = on(lerp(41, 48.5, k), 15); // on the chest
  const sh = (m: number) => on(49, 0, SHOULDER * m);
  const reach = 0.975 * (UPPER + FORE);
  const top = sh(1)[1] + Math.sqrt(reach ** 2 - (low[0] - sh(1)[0]) ** 2 - (GRIP - SHOULDER) ** 2);
  const bar: V = [low[0], lerp(low[1], top, rep), 0];
  // the elbow stays as close as it can to the point right under the hand
  const elbow = (m: number): V => {
    const s = sh(m);
    const h: V = [bar[0], bar[1], GRIP * m];
    const d = sub(h, s);
    const L = Math.hypot(...d);
    const u = norm(d);
    const c = (UPPER ** 2 + L ** 2 - FORE ** 2) / (2 * L);
    const pole = sub(add(h, [0, -FORE, 0]), s);
    const side = norm(add(pole, u, -dot(pole, u)));
    return add(add(s, u, c), side, Math.sqrt(Math.max(0, UPPER ** 2 - c ** 2)));
  };
  return {T, N, on, bar, low, sh, elbow};
};

/** overhand grip seen from the feet: fingers over the bar with the tips down, little finger outside, thumb from the inside across them. m: 1 near hand, -1 far hand */
const Fist: React.FC<{o: V; m: number}> = ({o, m}) => {
  const line = (p: V[]) => p.map(([x, y, z], i) => { const q = project(add(o, [x, y, -z * m])); return `${i ? 'L' : 'M'}${q.x.toFixed(1)} ${q.y.toFixed(1)}`; }).join('');
  const Finger: React.FC<{p: V[]; w: number}> = ({p, w}) => (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round"><path d={line(p)} stroke="#7F8A96" strokeWidth={U * (w + 0.55)} /><path d={line(p)} stroke={SKIN} strokeWidth={U * w} /></g>
  );
  // z here: + toward the middle of the body; [place, length, width]
  const fingers = [[-3.9, 0.82, 2.1], [-1.4, 0.95, 2.4], [1.2, 1, 2.5], [3.8, 0.95, 2.5]];
  return (
    <Lit small>
      <Limb p={[add(o, [1.4, -4.6, 2.2 * m]), add(o, [1.4, -4.4, -2.6 * m])]} r={[[0, 3], [1, 3.3]]} fill={SKIN} />
      {/* back of the hand, behind the bar */}
      <Limb p={[add(o, [1.3, 0.2, 3.7]), add(o, [1.3, 0.2, -3.7])]} r={[[0, 3.1], [1, 3.1]]} fill={SKIN} />
      <Limb p={[add(o, [1.3, 0.2, 0]), add(o, [1.4, -4.4, 0])]} r={[[0, 4.2], [1, 3.8]]} fill={SKIN} />
      {(m > 0 ? [...fingers].reverse() : fingers).map(([z, l, w]) => <Finger key={z} w={w} p={[[-0.2, 2.2, z], [-1.5, 2.2, z], [-3, 0.6, z], [-2.9, 0.8 - 2.9 * l, z]]} />)}
      <Finger w={2.5} p={m > 0 ? [[-0.6, -5, 4.4], [-2.8, -4.2, 3.4], [-3.6, -3.1, 0.6], [-3.4, -2.7, -1.8]] : [[0.2, -5, 4.4], [-2.6, -4, 4.6], [-4, -2.6, 2.6], [-4.2, -2, 0.6]]} />
    </Lit>
  );
};
const PRESS_R: [number, number][] = [[0, 6.4], [0.12, 6.7], [0.3, 5.7], [0.5, 4.5], [0.62, 4.9], [0.84, 3.5], [1, 3]];

/** smooth value at u from a table [place, values...] */
const table = (t: number[][], u: number) => {
  const i = Math.max(1, t.findIndex((q) => u <= q[0]));
  const k = (u - t[i - 1][0]) / (t[i][0] - t[i - 1][0]);
  const e = k * k * (3 - 2 * k);
  return t[i].map((v, n) => lerp(t[i - 1][n], v, e));
};
const SHOE = 28;
/** half width and height of the shoe at u cm from the heel, round at both ends */
const shoeAt = (u: number): [number, number] => {
  const ends = Math.sqrt(Math.max(0, Math.min(1, 1 - ((4.5 - u) / 4.5) ** 2 * (u < 4.5 ? 1 : 0)) * (1 - ((u - 19) / (SHOE - 19)) ** 2 * (u > 19 ? 1 : 0))));
  const [, w, h] = table([[0, 4.1, 12], [9, 4.2, 12], [20, 5, 6.4], [SHOE, 4.8, 5.4]], u);
  return [w * ends, u < 9 ? lerp(9, h, ends) : lerp(3, h, ends)];
};
const along = (n: number) => Array.from({length: n}, (_, i) => (SHOE / 2) * (1 - Math.cos((Math.PI * i) / (n - 1))));
const Leg: React.FC<{m: number}> = ({m}) => {
  const hip: V = [0, HIP[1], 9 * m];
  const knee: V = [-42, HIP[1] - 1.5, 14 * m];
  const ankle: V = [-42, 9, 14 * m];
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

export const FreeBenchDefs: React.FC = () => (
  <>
    <radialGradient id="fbFace" cx="0.35" cy="0.25" r="0.95"><stop offset="0" stopColor="#EEF3F0" /><stop offset="0.5" stopColor="#BAC5BF" /><stop offset="1" stopColor="#7E8A84" /></radialGradient>
    <filter id="fbSoft" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation={5} /></filter>
    <filter id="fbPec" x="-20%" y="-20%" width="140%" height="140%" colorInterpolationFilters="sRGB">
      <feGaussianBlur in="SourceAlpha" stdDeviation={6} result="h" />
      <feDiffuseLighting in="h" surfaceScale={7} diffuseConstant={1.2} lightingColor="#FFFFFF" result="lit"><feDistantLight azimuth={-62} elevation={54} /></feDiffuseLighting>
      <feComposite in="SourceGraphic" in2="lit" operator="arithmetic" k1={0.9} k2={0.12} k3={0} k4={0} result="c" />
      <feComposite in="c" in2="SourceAlpha" operator="in" />
    </filter>
  </>
);

/** x, floor: screen position of the hip's place on the floor; z: px per drawing unit */
export const FreeBench: React.FC<{k: number; rep: number; x: number; floor: number; z: number}> = ({k, rep, x, floor, z}) => {
  const id = `fb${React.useId().replace(/\W/g, '')}`;
  const {on, bar, sh, elbow, T, N} = solveFree(k, rep);
  const RX = 76; // rack
  const RZ = 51;
  const Z: V = [0, 0, 1];
  const X: V = [1, 0, 0];
  const post = (m: number) => (
    <g>
      <Box a={[RX - 15, 3, RZ * m]} b={[RX + 14, 3, RZ * m]} side={Z} w={7} h={6} />
      <Box a={[RX, 6, RZ * m]} b={[RX, 140, RZ * m]} side={Z} w={7} h={7} />
      {[97, 128].map((h) => <g key={h}><Box a={[RX - 3.5, h, RZ * m]} b={[RX - 13, h, RZ * m]} side={Z} w={5} h={4} /><Box a={[RX - 11.5, h + 1, RZ * m]} b={[RX - 11.5, h + 8, RZ * m]} side={Z} w={5} h={3} /></g>)}
    </g>
  );
  const pad = (u: number, v: number, n: number, seat = false): [V, V] => (seat ? [[u, HIP[1] + n, 0], [v, HIP[1] + n, 0]] : [on(u, n), on(v, n)]);
  const [pa, pb] = pad(7, 84, -14.6);
  const [ra, rb] = pad(9, 74, -20.4);
  const [qa, qb] = pad(-15, 4, -14.6, true);
  const under = on(52, -20);
  const leg = (m: number) => <Leg m={m} />;
  const hand = (m: number): V => [bar[0] + 0.6, bar[1] - 4, GRIP * m];
  const arm = (m: number) => <Limb p={[sh(m), elbow(m), hand(m)]} r={PRESS_R} fill={SKIN} />;
  // trunk: [place along the back, half width, half depth, lift]
  const SHAPE: [number, number, number, number][] = [[-3, 14.5, 9.5, 0], [10, 14, 9.5, 0], [19, 13.6, 9.2, 0], [31, 16.5, 11.4, 0.8], [41, 19, 12.6, 1], [48, 18.6, 10.8, 0.2], [54, 12, 7.6, -1], [58, 6.6, 6.2, -2], [65, 5.8, 5.8, -2]];
  const shape = (u: number) => {
    const i = Math.max(1, SHAPE.findIndex((s) => u <= s[0]));
    const t = (u - SHAPE[i - 1][0]) / (SHAPE[i][0] - SHAPE[i - 1][0]);
    const e = t * t * (3 - 2 * t);
    return SHAPE[i].map((v, j) => lerp(SHAPE[i - 1][j], v, e));
  };
  const trunk = (a: number, b: number, grow = 0): Slice[] => Array.from({length: 261}, (_, i) => { const u = lerp(a, b, i / 260); const [, w, d, l] = shape(u); return {o: on(u, l), a: [0, 0, w + grow], b: [N[0] * (d + grow), N[1] * (d + grow), 0]}; });
  const skin = (u: number, deg: number, out = 0): V => { const [, w, d, l] = shape(u); const r = (deg * Math.PI) / 180; return on(u, l + (d + out) * Math.cos(r), (w + out) * Math.sin(r)); };
  const line = (p: V[]) => p.map((q, i) => { const s = project(q); return `${i ? 'L' : 'M'}${s.x.toFixed(1)} ${s.y.toFixed(1)}`; }).join('');
  // pecs as [degrees from the breastbone, place along the back], wrapped on the trunk and cut where it turns away
  const wrap = (p: number[][], m: number) => {
    const loop = p.flatMap((q, i) => { const c = (n: number) => p[(i + n + p.length) % p.length]; return Array.from({length: 10}, (_, j) => { const t = j / 10; return [0, 1].map((e) => 0.5 * (2 * q[e] + (c(1)[e] - c(-1)[e]) * t + (2 * c(-1)[e] - 5 * q[e] + 4 * c(1)[e] - c(2)[e]) * t * t + (3 * q[e] - c(-1)[e] - 3 * c(1)[e] + c(2)[e]) * t ** 3)); }); });
    return path(loop.map(([deg, u]) => { const [, w, d] = shape(u); const edge = (Math.atan((dot(VIEW, N) / d) / (VIEW[2] / w)) * 180) / Math.PI; return skin(u, Math.max(-edge, deg * m), 0.2); }));
  };
  const LOWER = [[4, 43.6], [4, 38], [6, 32.6], [16, 30.2], [32, 30.4], [48, 33], [60, 37.6], [68, 43.4], [60, 43.8], [32, 43.2]];
  const UPPERS = [[4, 44.2], [32, 43.8], [60, 44.4], [68, 44.6], [66, 47.4], [52, 50], [30, 50.4], [10, 49.4], [4, 47.6]];
  const head = on(73, -1.2);
  const face = Array.from({length: 71}, (_, i): Slice => { const c = -Math.cos((Math.PI * (i + 0.5)) / 71); const w = Math.sqrt(1 - c * c); return {o: add(head, T, 11.6 * c), a: [0, 0, 8.6 * w], b: [N[0] * 10 * w, N[1] * 10 * w, 0]}; });
  const plates = (m: number) => (m > 0
    ? <><Plate o={add(bar, [0, 0, 84])} r={22.5} deep={5} /><Plate o={add(bar, [0, 0, 89])} r={17.5} deep={4.5} /></>
    : <><Plate o={add(bar, [0, 0, -84])} r={17.5} deep={4.5} /><Plate o={add(bar, [0, 0, -79])} r={22.5} deep={5} /></>);
  return (
    <g transform={`translate(${x} ${floor}) scale(${z})`}>
      <ellipse cx={90} cy={6} rx={330} ry={52} fill="#000" opacity={0.55} filter="url(#soft)" />
      {/* far side */}
      {post(-1)}
      <Rod a={add(bar, [0, 0, -105])} b={add(bar, [0, 0, -83])} w={17} />
      {plates(-1)}
      <Rod a={add(bar, [0, 0, -79])} b={add(bar, [0, 0, -GRIP + 2])} w={11} />
      {/* frame of the bench: joined to both posts */}
      <Box a={[RX, 24, -RZ + 3]} b={[RX, 24, RZ - 3]} side={X} w={6} h={7} />
      <Box a={[-6, 24, 0]} b={[RX - 3, 24, 0]} side={Z} w={8} h={7} />
      <Box a={[lerp(56, 34, k), 26, 0]} b={under} side={Z} w={7} h={6} />
      <Box a={ra} b={rb} side={Z} w={12} h={4} />
      <Box a={[-9, 3, -20]} b={[-9, 3, 20]} side={X} w={7} h={6} />
      <Box a={[-9, 6, 0]} b={[-9, HIP[1] - 18, 0]} side={Z} w={9} h={7} />
      <Box a={pa} b={pb} side={Z} w={29} h={7} pad />
      <Box a={qa} b={qb} side={Z} w={29} h={7} pad />
      {/* athlete */}
      {/* trunk and arms are one body, so the shoulders have no edge */}
      <Lit>{arm(-1)}<Slices list={trunk(0, 65)} fill={SKIN} />{arm(1)}</Lit>
      {/* on the flat bench the head lies right behind the near arm: a little darker there */}
      <Lit><Slices list={face} fill={`rgb(${[[190, 225], [197, 229], [206, 234]].map(([x, y]) => Math.round(lerp(x, y, k))).join(',')})`} /></Lit>
      {[-1, 1].map((m) => (
        <g key={m} filter="url(#fbPec)" strokeLinejoin="round">
          <path d={wrap(LOWER, m)} fill="#EE3A36" stroke="#EE3A36" strokeWidth={2} />
          <path d={wrap(UPPERS, m)} fill={`rgb(${[[62, 140], [104, 240], [34, 70]].map(([x, y]) => Math.round(lerp(x, y, k))).join(',')})`} />
        </g>
      ))}
      <g fill="none" stroke={C.seam} strokeWidth={2.6} strokeLinecap="round" opacity={0.65}>
        <path d={line([skin(13, 0), skin(28.5, 0)])} />
        {[17, 23].map((u) => [-1, 1].map((m) => <path key={`${u}${m}`} d={line([9, 18, 27].map((a) => skin(u, a * m)))} />))}
      </g>
      <Lit><Slices list={trunk(-3, 10.5, 0.7)} fill={C.shorts} /></Lit>
      {leg(-1)}
      {leg(1)}
      {/* the near arm again, in front of head and chest: it fades in after the shoulder, and the forearm after the elbow */}
      <Fade id={`${id}a`} a={sh(1)} b={elbow(1)} from={0.25} to={0.75}><Lit>{arm(1)}</Lit></Fade>
      <Fade id={`${id}f`} a={elbow(1)} b={hand(1)} from={0} to={0.3}><Lit><Limb p={[elbow(1), hand(1)]} r={PRESS_R.filter(([u]) => u >= 0.5).map(([u, w]): [number, number] => [2 * u - 1, w])} fill={SKIN} /></Lit></Fade>
      {/* bar in both hands, then the near side */}
      <Rod a={add(bar, [0, 0, -GRIP - 4])} b={add(bar, [0, 0, 81])} w={11} />
      <Fist o={add(bar, [0, 0, -GRIP])} m={-1} />
      <Fist o={add(bar, [0, 0, GRIP])} m={1} />
      {post(1)}
      {plates(1)}
      <Rod a={add(bar, [0, 0, 89])} b={add(bar, [0, 0, 105])} w={17} />
      <path d={path(ring(add(bar, [0, 0, 105]), 2.3))} fill="#F4F8F6" stroke={DARK} strokeWidth={2.5} />
    </g>
  );
};
