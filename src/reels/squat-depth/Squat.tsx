import React from 'react';
import {C, Mannequin2D, SHORTS_HEM, along, legTo, solve, type P2, type Pose2D} from '../../mannequin2d/Mannequin2D';
import {SKIN, add, lerp, mix, norm, solidKit, sub, type Slice, type V} from '../../mannequin2d/solid';
import {Fist} from '../curls/flat/Figures';
import {Disc, Quad} from '../rest-pause/LegPress';

/**
 * Barbell squat with the flat mannequin, side view. It faces +x, the origin
 * is the floor under the ankle. Everything follows from the knee angle: the
 * ankles never move, the shin leans forward with depth, the trunk leans just
 * enough to keep the bar over the middle of the foot.
 */
const rad = Math.PI / 180;
const MID_FOOT = 22;
const ANKLE: P2 = {x: 0, y: -30};
const THIGH = 186, SHIN = 180;
/** place of the bar on the upper back, trunk frame (front, up from the hip) */
const BAR = {x: -40, y: 222};
/** forward lean of the shin for a knee angle: 7 deg standing, 28 deg at 90, 36 deg at 140 */
const shinLean = (knee: number) => (knee < 90 ? lerp(7, 28, Math.sin(knee * rad)) : lerp(28, 36, (knee - 90) / 50));
const barAt = (hip: P2, lean: number): P2 => ({x: hip.x + Math.sin(lean * rad) * BAR.y + Math.cos(lean * rad) * BAR.x, y: hip.y - Math.cos(lean * rad) * BAR.y + Math.sin(lean * rad) * BAR.x});

export type SquatState = {pose: Pose2D; bar: P2; hip: P2; thigh: number; shin: number; lean: number};
export const squat = (knee: number): SquatState => {
  const s = shinLean(knee);
  const thigh = knee - s;
  const k: P2 = {x: ANKLE.x + Math.sin(s * rad) * SHIN, y: ANKLE.y - Math.cos(s * rad) * SHIN};
  const hip: P2 = {x: k.x - Math.sin(thigh * rad) * THIGH, y: k.y - Math.cos(thigh * rad) * THIGH};
  let [a, b] = [-10, 75];
  for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (barAt(hip, m).x < MID_FOOT) a = m; else b = m; }
  const lean = (a + b) / 2;
  const bar = barAt(hip, lean);
  // arm: elbow under the bar, hand on it
  const shoulder = along(hip, 180 - lean, 212);
  const [dx, dy] = [bar.x - shoulder.x, bar.y - shoulder.y];
  const d = Math.hypot(dx, dy);
  const [U, F] = [138, 140];
  const base = Math.atan2(dx, dy) / rad;
  const open = Math.acos((U * U + d * d - F * F) / (2 * U * d)) / rad;
  const upper = base + open;
  const elbow = along(shoulder, upper, U);
  const fore = Math.atan2(bar.x - elbow.x, bar.y - elbow.y) / rad;
  const arm = {upper: ((upper + 540) % 360) - 180, elbow: fore - (((upper + 540) % 360) - 180)};
  return {hip, bar, thigh, shin: -s, lean, pose: {lean, hip, nearLeg: legTo(hip, ANKLE), farLeg: legTo(hip, {x: ANKLE.x + 20, y: ANKLE.y}), nearArm: arm, farArm: arm, head: lean * 0.62}};
};

// ── gluteus maximus: from the back of the pelvis round the seat to the upper femur ──
const pt = (p: P2) => `${p.x.toFixed(2)} ${p.y.toFixed(2)}`;
const gluteAt = (s: SquatState, u: number, m: number): P2 => {
  const ease = (x: number) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };
  // outer edge: from the back of the pelvis round the seat, then straight down the back of the thigh
  const from = -136 - s.lean, seat = s.thigh - 90, to = seat + 47;
  const edge = (v: number) => {
    const deg = lerp(from, to, v);
    const past = Math.max(0, deg - seat);
    return along(s.hip, deg, (47 / Math.cos(past * rad)) * (1 - 0.13 * ease(past / 47)));
  };
  // inner edge: one soft curve that comes forward toward the hip joint
  const [a, b] = [edge(0), edge(1)];
  const c = along(s.hip, (from + to) / 2, 4);
  const [x, y] = (['x', 'y'] as const).map((k) => (1 - u) ** 2 * a[k] + 2 * u * (1 - u) * c[k] + u * u * b[k]);
  const o = edge(u);
  const k = (1 - m) / 2;
  return {x: lerp(o.x, x, k), y: lerp(o.y, y, k)};
};
const Glute: React.FC<{s: SquatState}> = ({s}) => {
  const line = (m: number, a = 0, z = 1) => Array.from({length: 49}, (_, i) => pt(gluteAt(s, lerp(a, z, i / 48), m)));
  return (
    <g>
      <path d={`M${line(1).join('L')}L${line(-1).reverse().join('L')}Z`} fill="#FF3B3B" stroke="#0A0C0F" strokeWidth={3} strokeLinejoin="round" paintOrder="stroke" />
      <g fill="none" stroke="#FFB0B0" strokeWidth={1.7} strokeLinecap="round" opacity={0.75}>{[-0.6, -0.2, 0.2, 0.6].map((m) => <path key={m} d={`M${line(m, 0.1, 0.9).join('L')}`} />)}</g>
    </g>
  );
};

/** the leg of the shorts from the fold of the hip on: in a deep squat it lies over the waistband */
const FRONT_LEG = 'M-48 106 C-52 86 -54 66 -53 44 C-30 20 8 8 50 6 C53 34 52 70 47 104 C22 115 -18 116 -48 106 Z';

export type Muscle = 'quads' | 'glutes' | 'adductors';
export const SquatSide: React.FC<{knee: number; muscle?: Muscle}> = ({knee, muscle}) => {
  const s = squat(knee);
  const j = solve(s.pose);
  const fold = Math.min(1, Math.max(0, (knee - 62) / 30));
  return (
    <g>
      <g style={{filter: 'brightness(0.8)'}}><Disc p={{x: s.bar.x + 9, y: s.bar.y - 5}} r={60} /></g>
      <Mannequin2D
        pose={s.pose}
        activation={0}
        muscle={<g />}
        roundAnkles
        neck="M-25 -26 C-22 0 -21 16 -12 52 L22 52 C19 20 24 -4 34 -22 Z"
        hands={{near: <Fist p={j.near.wrist} deg={j.near.foreDeg} />, far: <g />}}
        quads={{near: <>{fold > 0 ? <g filter="url(#m2d-vol)" opacity={fold}><path d={FRONT_LEG} fill={C.shorts} /><path d={SHORTS_HEM} fill="none" stroke="#4A525D" strokeWidth={2} /></g> : null}{muscle === 'quads' ? <Quad work={1} /> : null}</>, far: null}}
        held={muscle === 'glutes' ? <Glute s={s} /> : undefined}
      />
      <Disc p={s.bar} r={60} />
    </g>
  );
};

// ── the same squat from the front, hips to feet ─────────────────────────
const CM = 1 / 4.2;
const kit = solidKit(90, 9);
const {Slices, Limb, Lit, project} = kit;
const HIP_Z = 9.5, FOOT_Z = 20, OUT = 33 * rad;
const ellipse = (o: V, w: number, h: number): Slice => ({o, a: [0, 0, w], b: [h, 0, 0]});
/** middle of the picture for a knee angle, in drawing units */
export const frontCentre = (knee: number): P2 => { const s = squat(knee); return {x: 0, y: project([-20, (-s.hip.y * CM + 40) / 2 - 3, 0]).y}; };
export const SquatFront: React.FC<{knee: number; muscle?: Muscle}> = ({knee, muscle}) => {
  const s = squat(knee);
  const hipX = -s.hip.x * CM; // + is toward the back
  const hipY = -s.hip.y * CM;
  const leg = (m: number) => {
    const hip: V = [hipX, hipY, HIP_Z * m];
    const ankle: V = [0, 9, FOOT_Z * m];
    const [A, B] = [THIGH * CM, SHIN * CM];
    const line = sub(ankle, hip);
    const D = Math.min(Math.hypot(...line), A + B - 0.3);
    const n = norm(line);
    const along1 = (A * A + D * D - B * B) / (2 * D);
    const out = Math.sqrt(Math.max(0, A * A - along1 * along1));
    const hint: V = [-Math.cos(OUT), 0, Math.sin(OUT) * m];
    const q = norm(add(hint, n, -(hint[0] * n[0] + hint[1] * n[1] + hint[2] * n[2])));
    const kneeP = add(add(hip, n, along1), q, out);
    return {m, hip, ankle, knee: kneeP};
  };
  const legs = [leg(-1), leg(1)];
  const lower = (l: ReturnType<typeof leg>) => {
    const toe: V = add(l.ankle, [-Math.cos(OUT), 0, Math.sin(OUT) * l.m], 17);
    return (
      <React.Fragment key={l.m}>
        <Lit small><Limb p={[[l.ankle[0] + 3, 4.6, l.ankle[2]], [toe[0], 3.4, toe[2]]]} r={[[0, 4.4], [0.6, 4.7], [1, 3.6]]} fill={SKIN} /></Lit>
        <Lit><Limb p={[l.knee, l.ankle]} r={[[0, 5.7], [0.16, 5.4], [0.36, 6.2], [0.7, 4.5], [0.92, 3.8], [1, 3.8]]} fill={SKIN} /></Lit>
      </React.Fragment>
    );
  };
  const up = s.lean * rad;
  const trunk = (u: number): V => [hipX - Math.sin(up) * u, hipY + Math.cos(up) * u, 0];
  const at = (l: ReturnType<typeof leg>, u: number) => mix(l.hip, l.knee, u);
  const upper = (l: ReturnType<typeof leg>) => (
    <React.Fragment key={l.m}>
      <Lit><Limb p={[at(l, 0.5), l.knee]} r={[[0, 8.3], [0.5, 6.9], [1, 5.9]]} fill={SKIN} /></Lit>
      <Lit><Limb p={[at(l, 0), at(l, 0.62)]} r={[[0, 10.4], [0.5, 9.9], [1, 8.6]]} fill={C.shorts} /></Lit>
    </React.Fragment>
  );
  // adductors: pubic bone to the inner side of the femur
  const adductor = (l: ReturnType<typeof leg>) => {
    const d = norm(sub(l.knee, l.hip));
    const inward: V = [0, 0, -l.m];
    const side = norm(add(inward, d, -(inward[0] * d[0] + inward[1] * d[1] + inward[2] * d[2])));
    const p = (u: number, w: number): P2 => {
      const from: V = [hipX - 5, hipY - 4.5, 2.6 * l.m];
      const to = add(at(l, 0.8), side, 5.4);
      const bow = Math.sin(Math.PI * u);
      const o = add(add(mix(from, to, u), side, 1.6 * bow), [-1, 0, 0], 5 * bow);
      const [a, b] = [project(mix(from, to, Math.max(0, u - 0.02))), project(mix(from, to, Math.min(1, u + 0.02)))];
      const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const c = project(o);
      const h = 17 * bow ** 0.7 * w;
      return {x: c.x - ((b.y - a.y) / len) * h, y: c.y + ((b.x - a.x) / len) * h};
    };
    const line = (w: number, a = 0, z = 1) => Array.from({length: 41}, (_, i) => pt(p(lerp(a, z, i / 40), w)));
    return (
      <g key={l.m}>
        <path d={`M${line(1).join('L')}L${line(-1).reverse().join('L')}Z`} fill="#FF3B3B" stroke="#0A0C0F" strokeWidth={3} strokeLinejoin="round" paintOrder="stroke" />
        <g fill="none" stroke="#FFB0B0" strokeWidth={1.6} strokeLinecap="round" opacity={0.75}>{[-0.55, 0, 0.55].map((w) => <path key={w} d={`M${line(w, 0.1, 0.9).join('L')}`} />)}</g>
      </g>
    );
  };
  return (
    <g>
      {legs.map(lower)}
      <Lit><Slices list={Array.from({length: 100}, (_, i) => { const u = lerp(8, 74, i / 99); const k = Math.min(1, Math.max(0, (u - 16) / 34)); return ellipse(trunk(u), 15 + 4.5 * k * k * (3 - 2 * k), 10); })} fill={SKIN} /></Lit>
      <Lit><Slices list={Array.from({length: 50}, (_, i) => { const u = lerp(-8, 12, i / 49); return ellipse(trunk(u), u < 0 ? lerp(8, 17.5, (u + 8) / 8) : lerp(17.5, 15.8, u / 12), 10); })} fill={C.shorts} /></Lit>
      <Lit><Slices list={Array.from({length: 16}, (_, i) => ellipse(trunk(lerp(9.5, 13, i / 15)), lerp(16.1, 15.6, i / 15), 10.2))} fill="#3A414B" /></Lit>
      {legs.map(upper)}
      {muscle === 'adductors' ? legs.map(adductor) : null}
    </g>
  );
};
