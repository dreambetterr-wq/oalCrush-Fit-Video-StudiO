import React from 'react';
import {C, solve, type P2} from '../../mannequin2d/Mannequin2D';
import {GlowSheet} from '../../mannequin2d/GlowMuscle';
import {SHOE, add, lerp, mix, shoeAt, type Slice, type V} from '../../mannequin2d/solid';
import {CM, FRONT, adductorAt, adductorStandAt, ease, frontState, thighR, type FrontState} from './fields';

/** The same squat from the front: same knee angle, hip height and trunk lean, same bar on the back. */
const {Slices, Limb, Lit, Rod, project} = FRONT;
const SKIN = C.body;
const HEM = 0.76;
const f1 = (p: P2) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
type L = FrontState['legs'][number];
const ring = (l: L, u: number, k: number): Slice => { const r = thighR(u) * k; return {o: mix(l.hip, l.knee, u), a: [l.side[0] * r, l.side[1] * r, l.side[2] * r], b: [l.back[0] * r, l.back[1] * r, l.back[2] * r]}; };
/** rows of a body: [u, half width, half depth, forward] */
const at = (t: number[][], u: number) => { const n = Math.max(1, t.findIndex((q) => u <= q[0])); const k = ease((u - t[n - 1][0]) / (t[n][0] - t[n - 1][0])); return t[n].map((v, i) => lerp(t[n - 1][i], v, k)); };
const TRUNK = [[-9, 7.5, 8, 0], [-4, 14.5, 9.5, 0], [2, 16.6, 10, 0], [10, 15, 9.6, 0], [18, 14, 9, 0], [28, 16, 9.6, 0], [40, 18.5, 10.4, 0], [47, 18, 9.4, 0], [51, 12, 7.4, 0], [55, 6.4, 6, 0.5], [64, 5.6, 5.6, 2]];
const HEAD = [[0, 2.4, 3, 2.6], [1.5, 4.6, 5.6, 1.6], [5, 6.2, 7.6, 0.6], [10, 7.5, 9, 0], [15, 7.9, 9.6, 0], [17.5, 7.5, 9, 0], [23.4, 0, 1, 0]];

export const SquatFront: React.FC<{knee: number; pulse: number; on?: number; legsOnly?: boolean}> = ({knee, pulse, on = 1, legsOnly}) => {
  const state = frontState(knee);
  const {s, body, legs, Tf} = state;
  const tube = (t: number[][], from: number, to: number, k: number, n: number) => Array.from({length: n}, (_, i): Slice => { const u = lerp(from, to, i / (n - 1)); const [, w, d, fw] = at(t, u); return {o: body(u, fw, 0), a: [0, 0, w * k], b: [Tf[0] * d * k, Tf[1] * d * k, 0]}; });
  const shoe = (l: L) => {
    const g: V = [-l.foot[2], 0, l.foot[0]];
    const heel = add([l.ankle[0], 0, l.ankle[2]], l.foot, -6.5);
    const list = Array.from({length: 120}, (_, i): Slice => { const u = (SHOE / 2) * (1 - Math.cos((Math.PI * i) / 119)); const [w, h] = shoeAt(u); return {o: add(heel, add([0, h / 2, 0], l.foot, u)), a: [g[0] * w, 0, g[2] * w], b: [0, h / 2, 0]}; });
    return <Lit small><Slices list={list} fill={SKIN} /></Lit>;
  };
  const line = (p: V[], w = 2, o = 0.7, c: string = C.seam) => <path d={`M${p.map((q) => f1(project(q))).join('L')}`} fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" opacity={o} />;
  const curve = (a: V, b: V, c: V) => Array.from({length: 13}, (_, i) => { const t = i / 12; return mix(mix(a, b, t), mix(b, c, t), t); });
  /** the half of a ring that looks to the front */
  const half = (o: V, a: V, b: V) => {
    const p = Array.from({length: 72}, (_, i) => { const t = (i / 72) * 2 * Math.PI; const n = add([a[0] * Math.cos(t), a[1] * Math.cos(t), a[2] * Math.cos(t)], b, Math.sin(t)); return {q: add(o, n), see: n[0] < 0}; });
    const first = p.findIndex((x, i) => x.see && !p[(i + 71) % 72].see);
    return first < 0 ? [] : Array.from({length: 72}, (_, i) => p[(first + i) % 72]).filter((x, i, l) => l.slice(0, i + 1).every((y) => y.see)).map((x) => x.q);
  };
  const cap = (l: L) => { const p = project(add(l.knee, add(l.foot, [0, 0.3, 0]), 4)); return <ellipse cx={p.x} cy={p.y} rx={12} ry={13.5} fill="none" stroke={C.seam} strokeWidth={2} opacity={0.7} />; };

  const j = solve(s.pose);
  const side = (q: P2, z: number): V => [-q.x * CM, -q.y * CM, z];
  const bar: V = side(s.bar, 0);
  const HAND = 31;
  const arm = (m: number) => {
    const shoulder = body(46, 0.5, 18.5 * m);
    const elbow = side(j.near.elbow, 28 * m);
    const hand = add(bar, [0, 0, 1], HAND * m);
    return {shoulder, elbow, hand, m};
  };
  const arms = [-1, 1].map(arm);
  const grip = (a: ReturnType<typeof arm>) => {
    const p = project(a.hand);
    return <g key={a.m} transform={`translate(${p.x} ${p.y}) scale(${a.m} 1)`}><g filter="url(#armShadow)"><g filter="url(#m2d-fist)"><rect x={-17} y={-15} width={34} height={29} rx={12} fill={SKIN} /></g></g><path d="M-8 -13 V5 M0 -14 V6 M8 -13 V5" fill="none" stroke={C.seam} strokeWidth={2} strokeLinecap="round" opacity={0.75} /></g>;
  };
  const seat = legsOnly ? adductorStandAt(state) : adductorAt(state);
  const [hipP, kneeP] = [project(legs[1].hip), project(legs[1].knee)];
  const tilt = (Math.atan2(hipP.x - kneeP.x, kneeP.y - hipP.y) * 180) / Math.PI;
  const neckTop = body(57, 1.5, 0);
  const headAt = (u: number, f: number, z: number): V => { const a = (s.lean * 0.38 * Math.PI) / 180; return add(add(add(neckTop, [-Math.sin(a), Math.cos(a), 0], u), [-Math.cos(a), -Math.sin(a), 0], f + 1), [0, 0, 1], z); };
  const rim = Array.from({length: 80}, (_, i) => { const u = 11.7 * (1 - Math.cos((Math.PI * i) / 79)); const [, w0, , fw] = at(HEAD, u); const w = u > 15 ? 7.9 * Math.sqrt(Math.max(0, 1 - ((u - 15) / 8.4) ** 2)) : w0; return {u, w, fw}; });
  const head = `M${[...rim.map((q) => headAt(q.u, q.fw, q.w)), ...[...rim].reverse().map((q) => headAt(q.u, q.fw, -q.w))].map((q) => f1(project(q))).join('L')}Z`;
  /** waistband where the belly meets the thighs: straight, a little lower at the sides */
  const belt = Array.from({length: 25}, (_, i): V => { const z = lerp(-14.5, 14.5, i / 24); const o = Math.max(0, Math.abs(z) - 8.8); return add(legs[0].hip, [0, Math.sqrt(Math.max(0, 8.7 * 8.7 - o * o)), z - legs[0].hip[2]]); });
  const fold = ease((knee - 78) / 3);
  const pelvis = <Slices list={tube(TRUNK, -9, 12, 1.035, 90)} fill={C.shorts} />;
  const shortsLegs = legs.map((l) => <g key={l.m}><Limb p={[l.hip, mix(l.hip, l.knee, 0.05)]} r={[[0, 10], [1, 10]]} fill={C.shorts} /><Slices list={Array.from({length: 160}, (_, i) => ring(l, (HEM * i) / 159, 1.08))} fill={C.shorts} /></g>);
  const waist = at(TRUNK, 11.5);
  return (
    <g>
      <linearGradient id="sqRim"><stop offset="0" stopColor="#6C7872" /><stop offset="0.35" stopColor="#C6D0CB" /><stop offset="1" stopColor="#6C7872" /></linearGradient>
      {/* bar and plates on the upper back */}
      {legsOnly ? null : <>
      <Rod a={add(bar, [0, 0, 1], -50)} b={add(bar, [0, 0, 1], 50)} w={11} />
      {[-1, 1].map((m) => { const p = project(add(bar, [0, 0, 1], 45 * m)); return <g key={m} transform={`translate(${p.x} ${p.y})`}><rect x={-10} y={-60} width={20} height={120} rx={6} fill="url(#sqRim)" stroke="#0A0E0C" strokeWidth={4} /><path d="M-4.5 -54 V54" stroke="#F4F8F6" strokeWidth={2.5} strokeLinecap="round" opacity={0.8} /></g>; })}
      {arms.map((a) => <Lit key={a.m}><Limb p={[a.elbow, a.hand]} r={[[0, 4.6], [0.3, 4.8], [1, 3.1]]} fill={SKIN} /></Lit>)}
      </>}
      {legs.map((l) => <React.Fragment key={l.m}>{shoe(l)}<Lit><Limb p={[l.knee, l.ankle]} r={[[0, 5.6], [0.16, 5.4], [0.36, 6], [0.7, 4.4], [0.92, 3.7], [1, 3.7]]} fill={SKIN} /></Lit></React.Fragment>)}
      <Lit>{pelvis}{shortsLegs}</Lit>
      <Lit><Slices list={tube(TRUNK, 12, legsOnly ? 32 : 64, 1, legsOnly ? 60 : 130)} fill={SKIN} /></Lit>
      {[11.9, 11.2, 10.5, 9.8, 9.1].map((u) => <React.Fragment key={u}>{line(half(body(u, 0, 0), [0, 0, waist[1] * 1.03], [Tf[0] * waist[2] * 1.03, Tf[1] * waist[2] * 1.03, 0]), 4, 1, '#3A414B')}</React.Fragment>)}
      {legsOnly ? null : <>
      {line([body(40, 10.6, 0), body(22, 9.6, 0)], 2, 0.45)}
      {line(curve(body(19, 9.4, -0.9), body(17.6, 9.4, 0), body(19, 9.4, 0.9)), 2.6, 0.9)}
      {[-1, 1].map((m) => <React.Fragment key={m}>{line(curve(body(38, 10.4, 1 * m), body(33.5, 10, 8 * m), body(40, 8, 15.5 * m)), 2.2, 0.65)}</React.Fragment>)}
      <Lit><path d={head} fill={SKIN} stroke={SKIN} strokeWidth={3} strokeLinejoin="round" /></Lit>
      {line(Array.from({length: 12}, (_, i) => { const u = lerp(3, 21, i / 11); const [, , d, fw] = at(HEAD, u); return headAt(u, d + fw, 0); }), 1.8, 0.5)}
      {grip(arms[0])}{grip(arms[1])}
      {arms.map((a) => <React.Fragment key={a.m}><Lit><Limb p={[a.shoulder, a.elbow]} r={[[0, 6.8], [0.25, 6.6], [0.55, 5.6], [1, 4.5]]} fill={SKIN} /></Lit></React.Fragment>)}
      </>}
      {/* in a deep squat the legs of the shorts lie over the belly; then the thigh that comes out of them */}
      {fold > 0 ? <g opacity={fold}><Lit><Limb p={[legs[0].hip, legs[1].hip]} r={[[0, 10], [1, 10]]} fill={C.shorts} />{shortsLegs}</Lit>{line(belt, 11, 1, '#3A414B')}</g> : null}
      {legs.map((l) => { const r = ring(l, HEM, 1.06); return <React.Fragment key={l.m}>{line(Array.from({length: 49}, (_, i) => { const t = (i / 48) * 2 * Math.PI; return add(add(r.o, r.a, Math.cos(t)), r.b, Math.sin(t)); }), 2.5, 1, '#4A525D')}</React.Fragment>; })}
      <Lit>{legs.map((l) => <g key={l.m}><Slices list={Array.from({length: 70}, (_, i) => ring(l, lerp(HEM, 0.97, i / 69), 1))} fill={SKIN} /><Limb p={[mix(l.hip, l.knee, 0.96), l.knee]} r={[[0, 5.7], [1, 5.7]]} fill={SKIN} /></g>)}</Lit>
      {legs.map((l) => <React.Fragment key={l.m}>{cap(l)}</React.Fragment>)}
      {[-1, 1].map((m) => (
        <g key={m} transform={`scale(${m} 1) translate(${seat.x} ${seat.y})`} opacity={on}>
          {legsOnly ? <ellipse cx={-10} cy={-4} rx={26} ry={84} transform={`rotate(${tilt})`} fill="#FF3B3B" opacity={0.12 + 0.3 * pulse} filter="url(#glow)" /> : null}
          <GlowSheet name={legsOnly ? 'adductor-stand' : 'adductor'} knee={knee} pulse={pulse} />
        </g>
      ))}
    </g>
  );
};

/** standing, from just below the navel to the floor: nothing else of the body is drawn */
export const LegsFront: React.FC<{knee: number; pulse: number; on?: number}> = (p) => <SquatFront {...p} legsOnly />;
