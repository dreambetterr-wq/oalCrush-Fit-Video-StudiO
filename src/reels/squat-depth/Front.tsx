import React from 'react';
import {C, solve, type P2} from '../../mannequin2d/Mannequin2D';
import {SHOE, add, cross, dot, lerp, mix, norm, shoeAt, solidKit, sub, type Slice, type V} from '../../mannequin2d/solid';
import {MuscleHead, ease, straight} from './Muscles';
import {squat} from './Squat';

/**
 * The same squat from the front: same knee angle, hip height and trunk lean.
 * cm, x toward the back, y up, z to the side; the floor is y = 0 for both.
 * Toes 20 deg out, the knees go the same way.
 */
const CM = 1 / 4.2;
const {Slices, Limb, Lit, Rod, project} = solidKit(90, 4);
const HIP_Z = 8.6, FOOT_Z = 15.5, OUT = (20 * Math.PI) / 180;
const A = 186 * CM, B = 180 * CM;
const SKIN = C.body;
const f1 = (p: P2) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
const THIGH_R = [[0, 9.6], [0.35, 9.2], [0.7, 7.3], [1, 5.7]];
const thighR = (u: number) => { const i = Math.max(1, THIGH_R.findIndex((q) => u <= q[0])); return lerp(THIGH_R[i - 1][1], THIGH_R[i][1], (u - THIGH_R[i - 1][0]) / (THIGH_R[i][0] - THIGH_R[i - 1][0])); };
/** height of the hips on the picture, in drawing units above the floor */
export const hipHeight = (knee: number) => -squat(knee).hip.y;

export const SquatFront: React.FC<{knee: number}> = ({knee}) => {
  const s = squat(knee);
  const hips: V = [-s.hip.x * CM, -s.hip.y * CM, 0];
  const a = (s.lean * Math.PI) / 180;
  const [Tu, Tf]: V[] = [[-Math.sin(a), Math.cos(a), 0], [-Math.cos(a), -Math.sin(a), 0]];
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
    const q = norm(add(foot(m), n, -dot(foot(m), n)));
    const kneeP = add(add(hip, n, on), q, out);
    const d = norm(sub(kneeP, hip));
    const inward: V = [0, 0, -m];
    const side = norm(add(inward, d, -dot(inward, d))); // inner side of the thigh
    const c = cross(d, side);
    const back: V = [c[0] * m, c[1] * m, c[2] * m];
    const faces = (phi: number) => side[0] * Math.cos(phi) + back[0] * Math.sin(phi) < 0;
    /** on the thigh: u along the femur, phi from the inner side, + toward the back */
    const skin = (u: number, phi: number, k = 1): V => { const r = thighR(u) * k; return add(add(mix(hip, kneeP, u), side, r * Math.cos(phi)), back, r * Math.sin(phi)); };
    return {m, hip, ankle, knee: kneeP, skin, faces};
  });
  type L = (typeof legs)[number];

  const shoe = (l: L) => {
    const f = foot(l.m);
    const g: V = [-f[2], 0, f[0]];
    const heel = add([l.ankle[0], 0, l.ankle[2]], f, -6.5);
    const list = Array.from({length: 120}, (_, i): Slice => { const u = (SHOE / 2) * (1 - Math.cos((Math.PI * i) / 119)); const [w, h] = shoeAt(u); return {o: add(heel, add([0, h / 2, 0], f, u)), a: [g[0] * w, 0, g[2] * w], b: [0, h / 2, 0]}; });
    return <Lit small><Slices list={list} fill={SKIN} /></Lit>;
  };
  const cap = (l: L) => { const p = project(add(l.knee, add(foot(l.m), [0, 0.3, 0]), 4)); return <ellipse cx={p.x} cy={p.y} rx={13} ry={14.5} fill="none" stroke={C.seam} strokeWidth={2} opacity={0.75} />; };

  // ── adductors: a fan from the pubic bone to the inner side of the femur ──
  const open = ease((knee - 40) / 90); // how much of the inner side looks to the front
  const bands = (l: L) => {
    const [h, k2] = [project(l.hip), project(l.knee)];
    const len = Math.hypot(k2.x - h.x, k2.y - h.y) || 1;
    const ax = {x: (k2.x - h.x) / len, y: (k2.y - h.y) / len};
    const sgn = Math.sign(h.x) || 1;
    const nrm = {x: -ax.y * sgn, y: ax.x * sgn}; // to the inner edge of the thigh as seen from the front
    const thigh = (u: number, side: number): P2 => { const r = (thighR(u) / CM) * side; return {x: lerp(h.x, k2.x, u) + nrm.x * r, y: lerp(h.y, k2.y, u) + nrm.y * r}; };
    // one fan, k = 0 pectineus at the top .. 1 magnus at the inner edge
    const fan = (u: number, k: number): P2 => {
      const o = project(body(lerp(1.5, -7.5, k), lerp(9.2, 6, k), lerp(lerp(4.6, 6.4, open), 1.5, ease(k / 0.6)) * l.m));
      const e = thigh(lerp(0.3, 0.93, k), lerp(lerp(-0.1, -0.55, open), 0.62, k));
      const c = thigh(lerp(0.12, 0.42, k), lerp(lerp(0.25, -0.25, open), 1, k));
      return {x: (1 - u) ** 2 * o.x + 2 * u * (1 - u) * c.x + u * u * e.x, y: (1 - u) ** 2 * o.y + 2 * u * (1 - u) * c.y + u * u * e.y};
    };
    const list = [[0.52, 1], [0.25, 0.49], [0, 0.22]]; // magnus behind, then longus, then pectineus and brevis
    const edge = (k: number, back = false) => Array.from({length: 21}, (_, i) => fan(back ? 1 - i / 20 : i / 20, k));
    const all = [...edge(0), ...Array.from({length: 21}, (_, i) => fan(1, i / 20)), ...edge(1, true), ...Array.from({length: 21}, (_, i) => fan(0, 1 - i / 20))];
    // dark bed: the gaps between the three bands
    return [<path key="bed" d={`M${all.map(f1).join('L')}Z`} fill="#3C070C" />, ...list.map(([a0, b0], n) => (
      <MuscleHead key={n} at={(u, v) => fan(u, lerp(a0, b0, (v + 1) / 2))} fibres={straight([20, 14, 12][n])} bundles={[[-0.45, 0.1, 0.55], [0], [0.05]][n].map((v) => (q: number): [number, number] => [lerp(0.06, 0.9, q), v])} tendon={[0.07, 0.1]} shine={-0.1} depth={1.1} />
    ))];
  };

  const j = solve(s.pose);
  const arm = (m: number) => {
    const p = (q: P2, z: number): V => [-q.x * CM, -q.y * CM, z * m];
    const elbow = p(j.near.elbow, 25);
    return <Lit key={m}><Limb p={[body(49, 0, 18 * m), elbow]} r={[[0, 6.4], [0.5, 5.6], [1, 4.4]]} fill={SKIN} /><Limb p={[elbow, p(s.bar, 27)]} r={[[0, 4.4], [0.3, 4.6], [1, 3]]} fill={SKIN} /></Lit>;
  };
  const line = (p: V[], w = 2, o = 0.7) => <path d={`M${p.map((q) => f1(project(q))).join('L')}`} fill="none" stroke={C.seam} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" opacity={o} />;
  const curve = (a0: V, b0: V, c0: V) => Array.from({length: 13}, (_, i) => { const t = i / 12; return mix(mix(a0, b0, t), mix(b0, c0, t), t); });
  /** only the part of the hem that looks to the front */
  const hem = (l: L, u: number) => { let on = false; return Array.from({length: 73}, (_, i) => { const phi = lerp(-270, 90, i / 72) * (Math.PI / 180); const see = l.faces(phi); const d = see ? `${on ? 'L' : 'M'}${f1(project(l.skin(u, phi, 1)))}` : ''; on = see; return d; }).join(''); };
  const trunk: [number, number, number][] = [[-9, 7.5, 8], [-4, 14.5, 9.5], [2, 16.6, 10], [10, 15.4, 9.6], [18, 14, 9], [28, 15.8, 9.6], [40, 18, 10.4], [49, 17, 9.6], [54, 11, 7.4]];
  const tube = Array.from({length: 130}, (_, i): Slice => {
    const u = lerp(-9, 54, i / 129);
    const n = Math.max(1, trunk.findIndex((q) => u <= q[0]));
    const k = ease((u - trunk[n - 1][0]) / (trunk[n][0] - trunk[n - 1][0]));
    return {o: body(u, 0, 0), a: [0, 0, lerp(trunk[n - 1][1], trunk[n][1], k)], b: [Tf[0] * lerp(trunk[n - 1][2], trunk[n][2], k), Tf[1] * lerp(trunk[n - 1][2], trunk[n][2], k), 0]};
  });
  const bar: V = [-s.bar.x * CM, -s.bar.y * CM, 0];
  return (
    <g>
      <Rod a={add(bar, [0, 0, 1], -60)} b={add(bar, [0, 0, 1], 60)} w={11} />
      {[-1, 1].map(arm)}
      {legs.map((l) => <React.Fragment key={l.m}>{shoe(l)}<Lit><Limb p={[l.knee, l.ankle]} r={[[0, 5.6], [0.16, 5.4], [0.36, 6], [0.7, 4.4], [0.92, 3.7], [1, 3.7]]} fill={SKIN} /></Lit></React.Fragment>)}
      {/* trunk, pelvis and thighs are one body: no line between the legs */}
      <Lit>
        <Slices list={tube} fill={SKIN} />
        {legs.map((l) => <Limb key={l.m} p={[l.hip, l.knee]} r={[[0, 9.6], [0.35, 9.2], [0.7, 7.3], [1, 5.7]]} fill={SKIN} />)}
      </Lit>
      {/* front of the body: navel, middle line, lower edge of the chest, groin */}
      {line([body(40, 10.6, 0), body(22, 9.6, 0)], 2, 0.45)}
      {line(curve(body(19, 9.4, -0.9), body(17.6, 9.4, 0), body(19, 9.4, 0.9)), 2.6, 0.9)}
      {[-1, 1].map((m) => <React.Fragment key={m}>{line(curve(body(38, 10.4, 1 * m), body(33.5, 10, 8 * m), body(40, 8, 15.5 * m)), 2.2, 0.65)}{line(curve(body(8, 8, 13.5 * m), body(2, 9.6, 8 * m), body(-2.5, 9.8, 2.6 * m)), 2, 0.55 * (1 - open))}</React.Fragment>)}
      {legs.map((l) => <React.Fragment key={l.m}>{bands(l)}{cap(l)}</React.Fragment>)}
      <g fill="none" stroke="#2B323A" strokeWidth={1.6} strokeOpacity={0.36}>
        {legs.map((l) => <path key={l.m} d={hem(l, 0.6)} opacity={1 - 0.7 * open} />)}
        <path opacity={1 - open} d={`M${Array.from({length: 21}, (_, i) => { const t = lerp(-90, 90, i / 20) * (Math.PI / 180); return f1(project(body(12, 9.6 * Math.cos(t), 15.3 * Math.sin(t)))); }).join('L')}`} />
      </g>
    </g>
  );
};
