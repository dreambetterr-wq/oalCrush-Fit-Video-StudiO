import React from 'react';
import {C} from '../../mannequin2d/Mannequin2D';
import {DARK, SKIN, U, add, cross, lerp, solidKit, type Slice, type V} from '../../mannequin2d/solid';

/**
 * Incline curl and preacher curl with the solid mannequin of the chest reel.
 * All places in cm: x toward the back of the athlete (hip = 0), y up (floor =
 * 0), z toward the viewer's side. rep: 0 arms long, 1 top of the curl.
 */
const RED = '#EE3A36';
const HIP = 57;
const UPPER = 29;
const FORE = 29; // elbow to the middle of the hand
const Z: V = [0, 0, 1];
const X: V = [1, 0, 0];
const rad = (d: number) => (d * Math.PI) / 180;
type P = {rep: number; x: number; floor: number; z: number; /** 0..1 light in the working muscle */ glow?: number; /** 0..1 */ breath?: number};

const make = (yaw: number, tilt: number) => {
const {project, VIEW, path, Box, Rod, ring, Plate, Slices, Limb, Lit, Leg, Fade} = solidKit(yaw, tilt);
const facing = (n: V) => n[0] * VIEW[0] + n[1] * VIEW[1] + n[2] * VIEW[2] > 0;
const ARM_R: [number, number][] = [[0, 6.6], [0.12, 6.7], [0.3, 5.9], [0.5, 4.6], [0.6, 5], [0.84, 3.4], [1, 3]];
const part = (from: number, to: number) => ARM_R.filter(([u]) => u >= from && u <= to).map(([u, r]): [number, number] => [(u - from) / (to - from), r]);

/** one arm in a plane beside the body: shoulder, elbow, middle of the hand, palm side of the hand */
type Arm = {s: V; e: V; o: V; d: V; p: V; /** along the bar, thumb side */ q: V; wrist: V; bi: V; m: number};
const armAt = (s: V, m: number, upper: number, fore: number, zs: [number, number], turn = 0): Arm => {
  // angles in degrees: 0 = toward the front, -90 = down, 90 = up
  const dir = (a: number): V => [-Math.cos(rad(a)), Math.sin(rad(a)), 0];
  const [du, d] = [dir(upper), dir(fore)];
  const e: V = [s[0] + du[0] * UPPER, s[1] + du[1] * UPPER, zs[0] * m];
  const o: V = [e[0] + d[0] * FORE, e[1] + d[1] * FORE, zs[1] * m];
  const palm = (v: V): V => [v[1], -v[0], 0];
  const [c0, s0] = [Math.cos(rad(turn)), Math.sin(rad(turn))];
  const p0 = palm(d);
  const p = add([p0[0] * c0, p0[1] * c0, 0], [0, 0, m], s0);
  const q = add([0, 0, m * c0], p0, -s0);
  return {s, e, o, d, p, q, m, bi: palm(du), wrist: add(add(o, d, -6.4), p, -1.7)};
};
const Skin: React.FC<{a: Arm; from?: number}> = ({a, from = 0}) => (from ? <Limb p={[a.e, a.wrist]} r={part(0.5, 1)} fill={SKIN} /> : <Limb p={[a.s, a.e, a.wrist]} r={ARM_R} fill={SKIN} />);
/** the working muscle on the front of the upper arm; it gets shorter and rounder */
const Biceps: React.FC<{a: Arm; rep: number; glow?: number}> = ({a, rep, glow = 0}) => {
  const at = (u: number, out: number): V => add([lerp(a.s[0], a.e[0], u), lerp(a.s[1], a.e[1], u), lerp(a.s[2], a.e[2], u)], a.bi, out);
  const top = lerp(0.28, 0.34, rep);
  return (
    <g style={glow > 0.01 ? {filter: `brightness(${1 + 0.18 * glow}) drop-shadow(0 0 ${(9 * glow).toFixed(1)}px rgba(255,70,60,${(0.9 * glow).toFixed(2)}))`} : undefined}><g filter="url(#fbPec)">
      <Limb p={[at(top, 2.2), at((top + 0.92) / 2, 2.4 + 0.9 * rep), at(0.92, 1.6)]} r={[[0, 1.5], [0.14, 2.6], [0.34, 3.7 + 0.4 * rep], [0.55, 4 + 0.6 * rep], [0.78, 3.1 + 0.3 * rep], [1, 1.5]]} fill={RED} />
    </g></g>
  );
};
const Tube: React.FC<{p: V[]; w: number}> = ({p, w}) => {
  const d = p.map((q, i) => { const s = project(q); return `${i ? 'L' : 'M'}${s.x.toFixed(1)} ${s.y.toFixed(1)}`; }).join('');
  return <g fill="none" strokeLinecap="round" strokeLinejoin="round"><path d={d} stroke="#7F8A96" strokeWidth={U * (w + 0.55)} /><path d={d} stroke={SKIN} strokeWidth={U * w} /></g>;
};
/** closed hand from the back of the hand to the fingertips; `children` is the bar that runs through it */
const Hands: React.FC<{arms: Arm[]; children: React.ReactNode}> = ({arms, children}) => {
  const front = facing(arms[0].p); // palm side toward the viewer
  const at = (a: Arm, along: number, out: number, side: number): V => add(add(add(a.o, a.d, along), a.p, out), a.q, side);
  const palm = (a: Arm) => (
    <Lit key={`p${a.m}`} small>
      <Limb p={[a.wrist, at(a, -3.4, -2, 0)]} r={[[0, 3.1], [1, 3.7]]} fill={SKIN} />
      <Limb p={[at(a, -2.6, -2, 2.1), at(a, -2.6, -2, -2.1)]} r={[[0, 2.9], [1, 2.9]]} fill={SKIN} />
      <Limb p={[at(a, 1.6, -2.1, 3), at(a, 1.4, -2.1, -3)]} r={[[0, 2.5], [1, 2.3]]} fill={SKIN} />
    </Lit>
  );
  const fingers = (a: Arm) => {
    // little finger on the inside, thumb on the outside: palms up
    const list = [[-3.7, 0.84, 2], [-1.25, 0.96, 2.3], [1.2, 1, 2.4], [3.7, 0.95, 2.4]];
    return (
      <Lit key={`f${a.m}`} small>
        {(a.m > 0 ? list : [...list].reverse()).map(([side, l, w]) => <Tube key={side} w={w} p={[at(a, 2.2, -2.3, side), at(a, 3.5 * l, -0.6, side), at(a, 3.2 * l, 1.8, side), at(a, 1.1, 3.1, side), at(a, -1.5 * l, 2.7, side)]} />)}
        <Tube w={2.5} p={[at(a, -5, -0.6, 3.4), at(a, -3.9, 1.6, 4.4), at(a, -2.6, 3.2, 3.2), at(a, -1.6, 3.9, 0.9)]} />
      </Lit>
    );
  };
  return front ? <>{arms.map(palm)}{children}{arms.map(fingers)}</> : <>{arms.map(fingers)}{children}{arms.map(palm)}</>;
};

// ── trunk, the same measures as on the chest bench ──────────────────────
const SHAPE: [number, number, number, number][] = [[-3, 14.5, 9.5, 0], [10, 14, 9.5, 0], [19, 13.6, 9.2, 0], [31, 16.5, 11.4, 0.8], [41, 19, 12.6, 1], [48, 18.6, 10.8, 0.2], [54, 12, 7.6, -1], [58, 6.6, 6.2, -2], [65, 5.8, 5.8, -2]];
const shape = (u: number) => {
  const i = Math.max(1, SHAPE.findIndex((s) => u <= s[0]));
  const t = (u - SHAPE[i - 1][0]) / (SHAPE[i][0] - SHAPE[i - 1][0]);
  return SHAPE[i].map((v, j) => lerp(SHAPE[i - 1][j], v, t * t * (3 - 2 * t)));
};
const body = (deg: number, breath = 0) => {
  const T: V = [Math.cos(rad(deg)), Math.sin(rad(deg)), 0];
  const N = cross([0, 0, 1], T);
  const on = (u: number, n = 0, z = 0): V => [T[0] * u + N[0] * n, HIP + T[1] * u + N[1] * n, z];
  const trunk = (a: number, b: number, grow = 0): Slice[] => Array.from({length: 261}, (_, i) => { const u = lerp(a, b, i / 260); const [, w, d0, l] = shape(u); const d = d0 + 0.7 * breath * Math.max(0, 1 - ((u - 36) / 14) ** 2); return {o: on(u, l), a: [0, 0, w + grow], b: [N[0] * (d + grow), N[1] * (d + grow), 0]}; });
  const skin = (u: number, a: number): V => { const [, w, d, l] = shape(u); return on(u, l + d * Math.cos(rad(a)), w * Math.sin(rad(a))); };
  const head = (u: number, n: number): Slice[] => { const c0 = on(u, n); return Array.from({length: 71}, (_, i) => { const c = -Math.cos((Math.PI * (i + 0.5)) / 71); const w = Math.sqrt(1 - c * c); return {o: add(c0, T, 11.6 * c), a: [0, 0, 8.6 * w], b: [N[0] * 10 * w, N[1] * 10 * w, 0]}; }); };
  const line = (p: V[]) => p.map((q, i) => { const s = project(q); return `${i ? 'L' : 'M'}${s.x.toFixed(1)} ${s.y.toFixed(1)}`; }).join('');
  const seams = (
    <g fill="none" stroke={C.seam} strokeWidth={2.6} strokeLinecap="round" opacity={0.65}>
      <path d={line([skin(13, 0), skin(29, 0)])} />
      {[17, 23].map((u) => [-1, 1].map((m) => <path key={`${u}${m}`} d={line([9, 18, 27].map((a) => skin(u, a * m)))} />))}
      {[-1, 1].map((m) => <path key={m} d={line(Array.from({length: 25}, (_, i) => { const k = i / 24; return skin(32 - 1.6 * Math.sin(Math.PI * Math.min(1, k * 1.3)) + 5 * k ** 3, (4 + 48 * k) * m); }))} />)}
    </g>
  );
  return {on, trunk, head, seams};
};
const Stage: React.FC<Omit<P, 'rep'> & {mid: number; wide: number; children: React.ReactNode}> = ({x, floor, z, mid, wide, children}) => (
  <g transform={`translate(${x} ${floor}) scale(${z})`}>
    <ellipse cx={mid} cy={4} rx={wide} ry={52} fill="#000" opacity={0.55} filter="url(#soft)" />
    {children}
  </g>
);

/** near or far end; n points along the handle toward the viewer */
/** head of a dumbbell: radius and depth in cm */
type Head = {r: number; deep: number};
const HEAD: Head = {r: 6.3, deep: 4};
const Dumbbell: React.FC<{o: V; n: V; side: 1 | -1; head?: Head}> = ({o, n, side, head}) => {
  const {r, deep} = head ?? HEAD;
  const steps = head ? 22 : 4;
  return side > 0
  ? <><Plate steps={steps} n={n} o={add(o, n, 6.4 + deep)} r={r} deep={deep} /><Plate steps={steps} n={n} o={add(o, n, 8.6 + deep)} r={r * 0.762} deep={2.2} /></>
  : <><Plate steps={steps} n={n} o={add(o, n, -6.4 - deep)} r={r * 0.762} deep={2.2} /><Plate steps={steps} n={n} o={add(o, n, -6.4)} r={r} deep={deep} /></>;
};

const SLOPE = -43;
const inclineArm = (m: number, rep: number) => armAt(body(45).on(47, -1, 18.5 * m), m, -91, lerp(-87, 42, rep), [23, 29], m > 0 ? 26 : 0);
const preacherArm = (m: number, rep: number) => armAt(body(99).on(46, 1.5, 17.5 * m), m, SLOPE, lerp(-29, 78, rep), [17, 18.5]);
/** back on a 45 degree bench, arms hang behind the body */
const InclineCurl: React.FC<P> = ({rep, glow = 0, breath = 0, ...place}) => {
  const id = `ic${React.useId().replace(/\W/g, '')}`;
  const {on, trunk, head, seams} = body(45, breath);
  const [far, near] = [inclineArm(-1, rep), inclineArm(1, rep)];
  const hand = (a: Arm) => (
    <>
      <Dumbbell o={a.o} n={add([0, 0, 0], a.q, a.m)} side={-1} />
      <Hands arms={[a]}><Rod a={add(a.o, a.q, -6.4 * a.m)} b={add(a.o, a.q, 6.4 * a.m)} w={11} /></Hands>
      <Dumbbell o={a.o} n={add([0, 0, 0], a.q, a.m)} side={1} />
    </>
  );
  const up = facing(near.p) ? 0 : 1; // the far hand passes in front of the trunk only at the top
  return (
    <Stage {...place} mid={-5} wide={270}>
      {/* bench */}
      <Box a={[46, 3, -24]} b={[46, 3, 24]} side={X} w={7} h={6} />
      <Box a={[-10, 5, 0]} b={[46, 5, 0]} side={Z} w={8} h={7} />
      <Box a={[44, 8, 0]} b={on(56, -20)} side={Z} w={8} h={6} />
      <Box a={on(10, -20)} b={on(76, -20)} side={Z} w={12} h={4} />
      {up ? null : <><Lit><Skin a={far} /></Lit><Biceps a={far} rep={rep} glow={glow} />{hand(far)}</>}
      <Box a={[-10, 3, -20]} b={[-10, 3, 20]} side={X} w={7} h={6} />
      <Box a={[-9, 8, 0]} b={[-9, HIP - 18, 0]} side={Z} w={9} h={7} />
      <Box a={on(7, -15)} b={on(86, -15)} side={Z} w={29} h={8} pad />
      <Box a={[-15, HIP - 15, 0]} b={[5, HIP - 15, 0]} side={Z} w={29} h={8} pad />
      {/* athlete */}
      {up ? <><Lit><Skin a={far} /></Lit><Biceps a={far} rep={rep} glow={glow} />{hand(far)}</> : null}
      <Lit><Limb p={[far.s, far.e]} r={part(0, 0.5)} fill={SKIN} /><Slices list={trunk(0, 65)} fill={SKIN} /><Limb p={[near.s, near.e]} r={part(0, 0.5)} fill={SKIN} /></Lit>
      <Lit><Slices list={head(73, -1.2)} fill={SKIN} /></Lit>
      {seams}
      <Lit><Slices list={trunk(-3, 10.5, 0.7)} fill={C.shorts} /></Lit>
      <Leg m={-1} />
      <Leg m={1} />
      <Fade id={`${id}a`} a={near.s} b={near.e} from={0.15} to={0.5}><Lit><Skin a={near} /></Lit></Fade>
      <Biceps a={near} rep={rep} glow={glow} />
      {rep > 0.3 ? <Fade id={`${id}f`} a={near.e} b={near.o} from={0} to={0.12}><Lit><Skin a={near} from={0.5} /></Lit></Fade> : null}
      {hand(near)}
    </Stage>
  );
};

/** zigzag bar: offsets along the forearm for each place across */
const EZ: [number, number][] = [[-60, 0], [-29, 0], [-24.5, 2], [-13, -2], [-6, 1.6], [6, 1.6], [13, -2], [24.5, 2], [29, 0], [60, 0]];
/** chest on the pad, both upper arms flat on the slope */
const PreacherCurl: React.FC<P> = ({rep, glow = 0, breath = 0, ...place}) => {
  const id = `pc${React.useId().replace(/\W/g, '')}`;
  const {on, trunk, head, seams} = body(99, breath);
  const [far, near] = [preacherArm(-1, rep), preacherArm(1, rep)];
  const c = near.d;
  const o: V = [near.o[0], near.o[1], 0];
  const bar = (z: number): V => { const i = Math.max(1, EZ.findIndex((q) => z <= q[0])); const [p, q] = [EZ[i - 1], EZ[i]]; return add([o[0], o[1], z], c, lerp(p[1], q[1], (z - p[0]) / (q[0] - p[0]))); };
  const poly = (a: number, b: number) => [a, ...EZ.map(([z]) => z).filter((z) => z > a && z < b), b].map((z, i) => { const s = project(bar(z)); return `${i ? 'L' : 'M'}${s.x.toFixed(1)} ${s.y.toFixed(1)}`; }).join('');
  const Bar: React.FC<{a: number; b: number}> = ({a, b}) => (
    <g fill="none" strokeLinejoin="round">
      <path d={poly(a, b)} stroke={DARK} strokeWidth={16} /><path d={poly(a, b)} stroke="#8E9A94" strokeWidth={11} /><path d={poly(a, b)} stroke="#FFFFFF" strokeWidth={4} transform="translate(0 -2.2)" />
    </g>
  );
  // pad: under the upper arms, from the chest to just past the elbow
  const u = [Math.cos(rad(SLOPE)) * -1, Math.sin(rad(SLOPE))];
  const n = [u[1], -u[0]];
  const pad = (s: number, off: number): V => [near.s[0] + u[0] * s + n[0] * off, near.s[1] + u[1] * s + n[1] * off, 0];
  return (
    <Stage {...place} mid={-60} wide={215}>
      {/* bench: seat behind, column under the pad */}
      <Box a={[16, 3, -22]} b={[16, 3, 22]} side={X} w={7} h={6} />
      <Box a={[-26, 5, 0]} b={[16, 5, 0]} side={Z} w={8} h={7} />
      <Box a={[6, 8, 0]} b={[6, HIP - 18, 0]} side={Z} w={9} h={8} />
      <Box a={[-11, HIP - 15, 0]} b={[16, HIP - 15, 0]} side={Z} w={31} h={8} pad />
      {/* athlete */}
      <Lit><Limb p={[far.s, far.e]} r={part(0, 0.5)} fill={SKIN} /><Slices list={trunk(0, 65)} fill={SKIN} /><Limb p={[near.s, near.e]} r={part(0, 0.5)} fill={SKIN} /></Lit>
      <Lit><Slices list={head(73, 0.6)} fill={SKIN} /></Lit>
      {seams}
      <Lit><Slices list={trunk(-3, 10.5, 0.7)} fill={C.shorts} /></Lit>
      <Leg m={-1} />
      <Box a={[-25, 3, -19]} b={[-25, 3, 19]} side={X} w={7} h={6} />
      <Box a={[-25, 6, 0]} b={pad(25, -15)} side={Z} w={8} h={8} />
      <Leg m={1} />
      <Box a={pad(18, -15)} b={pad(36, -15)} side={Z} w={36} h={4} />
      <Box a={pad(12, -9.3)} b={pad(41, -9.3)} side={Z} w={62} h={9} pad />
      <Bar a={-60} b={-22} />
      <Plate o={bar(-45)} r={8} deep={4} />
      <Fade id={`${id}b`} a={far.s} b={far.e} from={0.1} to={0.45}><Lit><Skin a={far} /></Lit></Fade>
      <Biceps a={far} rep={rep} glow={glow} />
      {rep > 0.3 ? <Fade id={`${id}g`} a={far.e} b={far.o} from={0} to={0.12}><Lit><Skin a={far} from={0.5} /></Lit></Fade> : null}
      <Fade id={`${id}a`} a={near.s} b={near.e} from={0.1} to={0.45}><Lit><Skin a={near} /></Lit></Fade>
      <Biceps a={near} rep={rep} glow={glow} />
      {rep > 0.3 ? <Fade id={`${id}f`} a={near.e} b={near.o} from={0} to={0.12}><Lit><Skin a={near} from={0.5} /></Lit></Fade> : null}
      <Hands arms={[far, near]}><Bar a={-26} b={46} /></Hands>
      <Plate o={bar(49)} r={8} deep={4} />
      <Bar a={49} b={58} />
      <path d={path(ring(bar(58), 1.4))} fill="#F4F8F6" stroke={DARK} strokeWidth={2.5} />
    </Stage>
  );
};
/** places on the near arm, in drawing units from the hip's place on the floor */
const spots = (ex: number, rep: number) => {
  const a = ex === 0 ? inclineArm(1, rep) : preacherArm(1, rep);
  const mid = add([lerp(a.s[0], a.e[0], 0.6), lerp(a.s[1], a.e[1], 0.6), lerp(a.s[2], a.e[2], 0.6)], a.bi, 2.5);
  return {shoulder: project(a.s), elbow: project(a.e), hand: project(a.o), biceps: project(mid), hip: project([0, HIP, 0])};
};
/**
 * Hand and weight alone, for the flat mannequin (reels/curls/flat). Origin:
 * middle of the near hand. screen: direction of the forearm in the drawing.
 */
const foreFor = (deg: number) => {
  // the 3D angle whose projection has that direction
  let [best, err] = [0, 9];
  for (let a = -110; a <= 110; a += 0.25) {
    const s = project([-Math.cos(rad(a)), Math.sin(rad(a)), 0]);
    const e = 1 - Math.cos(Math.atan2(s.y, s.x) - rad(deg));
    if (e < err) [best, err] = [a, e];
  }
  return best;
};
const gripArm = (m: number, screen: number, turn: number, z: number): Arm => {
  const a = armAt([0, 0, 0], m, -90, foreFor(screen), [0, 0], turn);
  const move = (v: V): V => [v[0] - a.o[0], v[1] - a.o[1], v[2] - a.o[2] + z];
  return {...a, s: move(a.s), e: move(a.e), o: move(a.o), wrist: move(a.wrist)};
};
const DumbbellGrip: React.FC<{screen: number; m?: 1 | -1; turn?: number; head?: Head}> = ({screen, m = 1, turn = 0, head}) => {
  const a = gripArm(m, screen, turn, 0);
  const n = add([0, 0, 0], a.q, a.m);
  return <><Dumbbell o={a.o} n={n} side={-1} head={head} /><Hands arms={[a]}><Rod a={add(a.o, n, -6.4)} b={add(a.o, n, 6.4)} w={11} /></Hands><Dumbbell o={a.o} n={n} side={1} head={head} /></>;
};
/** near: the near hand with its half of the bar, else the far half. gap: cm between the hands */
const BarGrip: React.FC<{screen: number; near: boolean; gap: number}> = ({screen, near, gap}) => {
  const a = gripArm(near ? 1 : -1, screen, 0, near ? 0 : -gap);
  const plate = 21;
  const k = gap / 37;
  const line = EZ.map(([z, o]): [number, number] => [Math.abs(z) > 50 ? Math.sign(z) * (gap / 2 + plate + 9) : z * k, o]);
  const bar = (z: number): V => { const i = Math.max(1, line.findIndex((q) => z <= q[0])); const [p, q] = [line[i - 1], line[i]]; return add([0, 0, z - gap / 2], a.d, lerp(p[1], q[1], (z - p[0]) / (q[0] - p[0]))); };
  const Part: React.FC<{a: number; b: number}> = ({a: z0, b: z1}) => {
    const d = [z0, ...line.map(([z]) => z).filter((z) => z > z0 && z < z1), z1].map((z, i) => { const s = project(bar(z)); return `${i ? 'L' : 'M'}${s.x.toFixed(1)} ${s.y.toFixed(1)}`; }).join('');
    return <g fill="none" strokeLinejoin="round"><path d={d} stroke={DARK} strokeWidth={16} /><path d={d} stroke="#8E9A94" strokeWidth={11} /><path d={d} stroke="#FFFFFF" strokeWidth={4} transform="translate(0 -2.2)" /></g>;
  };
  const end = gap / 2 + plate;
  return near
    ? <><Hands arms={[a]}><Part a={0} b={end - 3} /></Hands><Plate o={bar(end)} r={8} deep={4} /><Part a={end} b={end + 8} /><path d={path(ring(bar(end + 8), 1.4))} fill="#F4F8F6" stroke={DARK} strokeWidth={2.5} /></>
    : <><Part a={-end - 8} b={-end} /><Plate o={bar(-end)} r={8} deep={4} /><Hands arms={[a]}><Part a={-end} b={3} /></Hands></>;
};
return {InclineCurl, PreacherCurl, spots, DumbbellGrip, BarGrip, project};
};
const views: Record<string, ReturnType<typeof make>> = {};
/** the two exercises from any side: yaw 10 (nearly side view) to 45 (nearly front) */
export const benchesAt = (yaw: number, tilt = 15) => { const [y, t] = [Math.round(yaw * 4) / 4, Math.round(tilt * 4) / 4]; return (views[`${y} ${t}`] ??= make(y, t)); };
export const {InclineCurl, PreacherCurl} = benchesAt(30, 15);
