/**
 * Internal anatomy of the coach's working arm, computed from joint geometry every frame (no static art):
 *   bones   humerus, radius, ulna (olecranon at the elbow tip)
 *   muscles biceps brachii (coracoid/supraglenoid → radial tuberosity), brachialis (distal anterior humerus → ulnar
 *           tuberosity), triceps brachii (infraglenoid/posterior humerus → olecranon), muted forearm mass
 *   tendons are inextensible: as the elbow flexes the biceps BELLY shortens and, at ~constant volume, thickens on its
 *           anterior side; the triceps belly lengthens and thins. Cross-striations (sarcomere bands) keep their count,
 *           so they crowd together as the belly shortens.
 */
import React from 'react';
import {ArmGeom, FORE, P, UPPER, V, add, armGeom, len, lerpV, mul, norm, sub} from './rig';

const BONE = '#F4ECDA';
const BONE_LN = '#8F7F63';
const MUS = '#C9464D';
const MUS_LN = '#5E1A21';
const TEN = '#F1EBDD';
const TEN_LN = '#8A7E68';
export const HL = '#FFD84D'; // active-muscle highlight
export const FIB = '#FF9A9A';

const poly = (pts: V[]) => `M ${pts.map(P).join(' L ')} Z`;

type Muscle = {A: V; B: V; d: V; nrm: V; Lb: number; hA: number; hP: number};
const lensPath = (m: Muscle, grow = 0) => {
  const M = lerpV(m.A, m.B, 0.5);
  const ca = add(M, mul(m.nrm, 2 * (m.hA + grow)));
  const cp = add(M, mul(m.nrm, -2 * (m.hP + grow)));
  return `M ${P(m.A)} Q ${P(ca)} ${P(m.B)} Q ${P(cp)} ${P(m.A)} Z`;
};
/** point on the muscle at belly param u∈[0,1] and side s∈[-1,1] (+1 = bulge side) */
const onLens = (m: Muscle, u: number, s: number) => {
  const base = lerpV(m.A, m.B, u);
  const prof = 4 * u * (1 - u); // quadratic-bezier profile
  return add(base, mul(m.nrm, prof * (s >= 0 ? s * m.hA : s * m.hP)));
};

/** builds a muscle between origin O and insertion I with fixed tendon lengths; bulge toward `side` */
const muscle = (O: V, I: V, tP: number, tD: number, Lb0: number, h0: number, side: V, exp: number, boost = 1, postK = 0.55): Muscle => {
  const d = norm(sub(I, O));
  const L = len(sub(I, O));
  const A = add(O, mul(d, tP));
  const B = sub(I, mul(d, tD));
  const Lb = Math.max(20, L - tP - tD);
  let nrm = {x: -d.y, y: d.x};
  if (nrm.x * side.x + nrm.y * side.y < 0) nrm = mul(nrm, -1);
  const hA = h0 * Math.pow(Lb0 / Lb, exp) * boost;
  return {A, B, d, nrm, Lb, hA, hP: hA * postK};
};

// attachment points (local a/b coordinates; −b anterior)
const BIC_O = [6, -20] as const; // coracoid / supraglenoid
const BIC_I = [22, -14] as const; // radial tuberosity
const BRA_O = [UPPER * 0.42, -9] as const;
const BRA_I = [16, -6] as const; // ulnar tuberosity
const TRI_O = [4, 18] as const; // infraglenoid / posterior humerus
const TRI_I = [-14, 13] as const; // olecranon
const ATT = (g: ArmGeom, o: readonly [number, number], fore: boolean) => (fore ? g.F(o[0], o[1]) : g.U(o[0], o[1]));

// rest lengths (arm straight) — tendons sized from these
const REST = armGeom(-6, 0);
const L0 = {
  bic: len(sub(ATT(REST, BIC_I, true), ATT(REST, BIC_O, false))),
  bra: len(sub(ATT(REST, BRA_I, true), ATT(REST, BRA_O, false))),
  tri: len(sub(ATT(REST, TRI_I, true), ATT(REST, TRI_O, false))),
};
const TEND = {bicP: 0.2 * L0.bic, bicD: 0.14 * L0.bic, braP: 0.02 * L0.bra, braD: 0.2 * L0.bra, triP: 0.08 * L0.tri, triD: 0.22 * L0.tri};
const LB0 = {bic: L0.bic - TEND.bicP - TEND.bicD, bra: L0.bra - TEND.braP - TEND.braD, tri: L0.tri - TEND.triP - TEND.triD};

export type AnatomyGeo = {bic: Muscle; bicO: V; bicI: V; tri: Muscle; bra: Muscle};
export const anatomyGeo = (g: ArmGeom, act: number): AnatomyGeo => {
  const bicO = ATT(g, BIC_O, false);
  const bicI = ATT(g, BIC_I, true);
  const bic = muscle(bicO, bicI, TEND.bicP, TEND.bicD, LB0.bic, 20, g.ant, 1.3, 1 + 0.12 * act, 0.5);
  const bra = muscle(ATT(g, BRA_O, false), ATT(g, BRA_I, true), TEND.braP, TEND.braD, LB0.bra, 13, g.ant, 1.1, 1 + 0.08 * act, 0.25);
  const tri = muscle(ATT(g, TRI_O, false), ATT(g, TRI_I, true), TEND.triP, TEND.triD, LB0.tri, 18, g.un, 1.2, 1, 0.45);
  return {bic, bicO, bicI, tri, bra};
};

const Tendon: React.FC<{a: V; b: V; w: number; glow?: number}> = ({a, b, w, glow = 0}) => (
  <g>
    <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={TEN_LN} strokeWidth={w + 4} strokeLinecap="round" />
    <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={TEN} strokeWidth={w} strokeLinecap="round" />
    <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#fff" strokeOpacity={0.7} strokeWidth={Math.max(1.5, w * 0.25)} strokeLinecap="round" />
    {glow > 0 ? <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={HL} strokeOpacity={0.55 * glow} strokeWidth={w + 8} strokeLinecap="round" filter="url(#an-blur)" /> : null}
  </g>
);

const MuscleShape: React.FC<{m: Muscle; fill: string; fibers: number; bands: number; act?: number}> = ({m, fill, fibers, bands, act = 0}) => {
  const fib: string[] = [];
  for (let i = 0; i < fibers; i++) {
    const s = -0.85 + (1.7 * i) / (fibers - 1);
    const M = lerpV(m.A, m.B, 0.5);
    const c = add(M, mul(m.nrm, 2 * (s >= 0 ? s * m.hA : s * m.hP)));
    fib.push(`M ${P(m.A)} Q ${P(c)} ${P(m.B)}`);
  }
  // sarcomere bands: fixed count across the belly → spacing compresses as the belly shortens
  const ticks: string[] = [];
  for (let k = 1; k < bands; k++) {
    const u = k / bands;
    ticks.push(`M ${P(onLens(m, u, -0.92))} L ${P(onLens(m, u, 0.92))}`);
  }
  return (
    <g>
      <path d={lensPath(m)} fill={fill} stroke={MUS_LN} strokeWidth={3} strokeLinejoin="round" />
      {act > 0 ? <path d={lensPath(m)} fill="#FF8C7A" fillOpacity={0.28 * act} /> : null}
      <path d={ticks.join(' ')} stroke="#5E1A21" strokeOpacity={0.38} strokeWidth={2.2} fill="none" />
      <path d={fib.join(' ')} stroke={FIB} strokeOpacity={0.6} strokeWidth={2} fill="none" />
      {/* specular sheen on the bulge side */}
      <path d={`M ${P(onLens(m, 0.22, 0.55))} Q ${P(add(lerpV(m.A, m.B, 0.5), mul(m.nrm, 1.3 * m.hA)))} ${P(onLens(m, 0.78, 0.55))}`} stroke="#fff" strokeOpacity={0.35} strokeWidth={4} fill="none" strokeLinecap="round" />
    </g>
  );
};

const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mixC = (a: string, b: string, k: number) => {
  const A = hex(a);
  const B = hex(b);
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * Math.max(0, Math.min(1, k)))).join(',')})`;
};
export const HEAT = '#FF5A36';
export const COOL = '#5FE0FF';

/**
 * heat 0…1  = training stress (highlight turns from yellow to hot orange-red)
 * cool 0…1  = recovery wave: a cool band travels insertion → origin and leaves the muscle calm (cyan)
 */
export const AnatomyArm: React.FC<{g: ArmGeom; act: number; time: number; heat?: number; cool?: number; uid?: string}> = ({g, act, time, heat = 0, cool = 0, uid = 'c'}) => {
  const hl = mixC(mixC(HL, HEAT, heat), COOL, cool);
  const {U, F} = g;
  const geo = anatomyGeo(g, act);
  const {bic, tri, bra, bicO, bicI} = geo;
  const humerus = poly([U(16, -9), U(UPPER - 46, -8), U(UPPER - 14, -21), U(UPPER + 3, -15), U(UPPER + 9, 0), U(UPPER + 3, 15), U(UPPER - 14, 21), U(UPPER - 46, 8), U(16, 9)]);
  const ulna = poly([F(-20, 9), F(-15, 19), F(4, 16), F(FORE - 6, 11), F(FORE + 4, 7), F(FORE + 2, 1), F(FORE - 10, 2), F(14, 2), F(6, -2), F(-6, 3)]);
  const radius = poly([F(-2, -16), F(6, -3), F(16, -5), F(FORE - 24, -4), F(FORE + 4, -1), F(FORE + 6, -17), F(FORE - 12, -19), F(16, -15), F(6, -18)]);
  const foreMass = muscle(F(6, 0), F(FORE - 8, 0), 0, 26, FORE, 22, g.fn, 1, 1, 1);
  const brachiorad = muscle(U(UPPER * 0.68, -22), F(FORE - 10, -14), 0, 40, 1, 8, g.ant, 0, 1, 0.4);
  // force pulses along the biceps tendons (belly → bone) while the muscle is working
  const pulses: React.ReactNode[] = [];
  if (act > 0.05) {
    for (let k = 0; k < 3; k++) {
      const u = (time * 1.6 + k / 3) % 1;
      const o = act * Math.sin(Math.PI * u);
      const pd = lerpV(bic.B, bicI, u);
      const pp = lerpV(bic.A, bicO, u);
      pulses.push(<circle key={`d${k}`} cx={pd.x} cy={pd.y} r={5.5} fill="#FFF8C4" opacity={o} />, <circle key={`p${k}`} cx={pp.x} cy={pp.y} r={4.5} fill="#FFF8C4" opacity={o} />);
    }
  }
  // pull arrow at the insertion (toward the origin)
  const pd = norm(sub(bicO, bicI));
  const tip = add(bicI, mul(pd, 2));
  const back = add(bicI, mul(pd, -26));
  const side = {x: -pd.y, y: pd.x};
  return (
    <g>
      <defs>
        <filter id="an-blur" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation={6} />
        </filter>
      </defs>
      {/* deep tissue */}
      <path d={lensPath(foreMass)} fill="#A9585E" fillOpacity={0.55} stroke={MUS_LN} strokeOpacity={0.4} strokeWidth={2} />
      {/* bones */}
      <g fill={BONE} stroke={BONE_LN} strokeWidth={3} strokeLinejoin="round">
        <path d={humerus} />
        <circle cx={U(4, 3).x} cy={U(4, 3).y} r={22} />
        <path d={ulna} />
        <path d={radius} />
      </g>
      <path d={`M ${P(U(30, 0))} L ${P(U(UPPER - 50, 0))}`} stroke={BONE_LN} strokeOpacity={0.35} strokeWidth={3} />
      {/* forearm superficial (muted) */}
      <path d={lensPath(brachiorad)} fill="#A9585E" fillOpacity={0.7} stroke={MUS_LN} strokeOpacity={0.5} strokeWidth={2} />
      {/* brachialis (deep flexor) */}
      <MuscleShape m={bra} fill="#A63C44" fibers={5} bands={7} act={act * 0.5} />
      <Tendon a={bra.B} b={ATT(g, BRA_I, true)} w={9} />
      {/* triceps (antagonist) */}
      <MuscleShape m={tri} fill="#9A4A5C" fibers={6} bands={11} />
      <Tendon a={tri.B} b={ATT(g, TRI_I, true)} w={14} />
      <Tendon a={ATT(g, TRI_O, false)} b={tri.A} w={8} />
      {/* biceps brachii (prime mover) */}
      {act + heat + cool > 0 ? <path d={lensPath(bic, 3)} fill="none" stroke={hl} strokeWidth={12 + 12 * heat} strokeOpacity={0.75 * Math.max(act, heat, cool * 0.8)} filter="url(#an-blur)" /> : null}
      <Tendon a={bicO} b={bic.A} w={7} glow={act} />
      <Tendon a={bic.B} b={bicI} w={10} glow={act} />
      <MuscleShape m={bic} fill={MUS} fibers={7} bands={12} act={act} />
      {heat > 0 ? <path d={lensPath(bic)} fill={HEAT} fillOpacity={0.4 * heat} /> : null}
      {cool > 0 ? (
        <g>
          <defs>
            <clipPath id={`${uid}-bic`}>
              <path d={lensPath(bic)} />
            </clipPath>
          </defs>
          <g clipPath={`url(#${uid}-bic)`}>
            <path d={lensPath(bic)} fill={COOL} fillOpacity={0.22 * cool} />
            {(() => {
              const c = lerpV(bic.B, bic.A, Math.min(1, cool * 1.15));
              return <circle cx={c.x} cy={c.y} r={bic.hA * 2.2} fill={COOL} opacity={0.45 * Math.sin(Math.PI * Math.min(1, cool * 1.15))} filter="url(#an-blur)" />;
            })()}
          </g>
        </g>
      ) : null}
      {act + heat + cool > 0 ? <path d={lensPath(bic)} fill="none" stroke={hl} strokeOpacity={0.9 * Math.max(act, heat, cool)} strokeWidth={3} /> : null}
      {pulses}
      {act > 0.05 ? (
        <path d={`M ${P(tip)} L ${P(add(back, mul(side, 10)))} L ${P(add(back, mul(side, -10)))} Z`} fill={HL} opacity={act} stroke={MUS_LN} strokeWidth={1.5} />
      ) : null}
    </g>
  );
};
