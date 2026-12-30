import React from 'react';
import {along, legTo, Mannequin2D, solve, type P2, type Pose2D} from '../../../mannequin2d/Mannequin2D';
import {LIME} from '../../macro-test/MacroTest';
import {benchesAt} from '../Benches';

/**
 * Side-view curls with the flat mannequin of triceps-swap. Same units and the
 * same rule: the figure faces +x, the parent group mirrors it.
 */
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const RED = '#FF3B3B';
const f1 = (n: number) => n.toFixed(2);

export const FlatDefs: React.FC = () => (
  <>
    {/* shading of the hands. Not a light filter: on shapes this small, mirrored and moving, Chromium at times paints those black */}
    <filter id="m2d-fist" x="-30%" y="-30%" width="160%" height="160%" colorInterpolationFilters="sRGB">
      <feGaussianBlur in="SourceAlpha" stdDeviation={3.6} result="h" />
      <feOffset in="h" dx={1.5} dy={-4.5} result="o" />
      <feColorMatrix in="o" values="0 0 0 0.72 0.36  0 0 0 0.68 0.41  0 0 0 0.63 0.47  0 0 0 0 1" result="k" />
      <feComposite in="SourceGraphic" in2="k" operator="arithmetic" k1={1.06} k2={0} k3={0} k4={0} result="c" />
      <feComposite in="c" in2="SourceAlpha" operator="in" />
    </filter>
    <filter id="armShadow" x="-30%" y="-30%" width="160%" height="160%" colorInterpolationFilters="sRGB"><feDropShadow dx={1.5} dy={3} stdDeviation={4} floodColor="#101A22" floodOpacity={0.5} /></filter>
    <linearGradient id="fbPad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#525E57" /><stop offset="0.3" stopColor="#38423C" /><stop offset="1" stopColor="#1B221E" /></linearGradient>
    <linearGradient id="fbSteel"><stop offset="0" stopColor="#59655E" /><stop offset="0.3" stopColor="#97A39C" /><stop offset="1" stopColor="#3A443E" /></linearGradient>
  </>
);

// ── biceps, in the frame of the upper arm (origin shoulder, +y to the elbow, front +x) ──
/** end heights, half width and forward shift of the belly; k = how far the elbow is bent */
const belly = (k: number) => ({y0: 27, y1: lerp(133, 122, k), half: lerp(17, 23, k), x: lerp(15, 19, k)});
/** middle and half width of the muscle at u = 0 (top) .. 1 (bottom) */
export const bicepsAt = (u: number, k = 0) => {
  const b = belly(k);
  const s = Math.sin(Math.PI * Math.min(1, Math.max(0, u)) ** 0.96);
  return {x: b.x + 4 * s - 5 * u, y: lerp(b.y0, b.y1, u), half: b.half * s ** 0.85};
};
/** borders of the three regions along the muscle */
export const REGIONS = [0, 0.335, 0.665, 1];
export const SPOTS = [0.2, 0.5, 0.8];
const edge = (k: number, m: number, a = 0, z = 1) => Array.from({length: 41}, (_, i) => {
  const p = bicepsAt(lerp(a, z, i / 40), k);
  return `${f1(p.x + m * p.half)} ${f1(p.y)}`;
});
const outline = (k: number) => `M${edge(k, 1).join('L')}L${edge(k, -1).reverse().join('L')}Z`;
/**
 * lit: how much of each region is green, power: brightness of that green.
 * tendons: the thin ends up to the shoulder and to just below the elbow.
 */
export const Biceps: React.FC<{id: string; k?: number; lit?: number[]; power?: number[]; tendons?: boolean; dim?: number; line?: number; /** shaded like the body parts, for the large views */ round?: boolean}> = ({id, k = 0, lit = [0, 0, 0], power = [1, 1, 1], tendons, dim = 0, line = 1.5, round}) => {
  const d = outline(k);
  const b = belly(k);
  const fibres = (color: string, o: number) => (
    <g fill="none" stroke={color} strokeWidth={line} strokeLinecap="round" opacity={o}>
      {[-0.66, -0.33, 0, 0.33, 0.66].map((m) => <path key={m} d={`M${edge(k, m, 0.09, 0.91).join('L')}`} />)}
    </g>
  );
  // the outer filter keeps this an isolated layer, see Mannequin2D
  return (
    <g style={round ? {filter: 'brightness(0.999)'} : undefined}>
      {tendons ? <path d={`M7 -2 C9 8 12 18 ${f1(b.x)} ${b.y0 + 5} M${f1(b.x - 5)} ${f1(b.y1 - 6)} C10 140 11 150 14 163`} stroke="#E9E4D6" strokeWidth={5} strokeLinecap="round" fill="none" /> : null}
      <g filter={round ? 'url(#m2d-vol-s)' : undefined}>
      <path d={d} fill={RED} />
      {fibres('#FFB0B0', 0.65)}
      {dim > 0 ? <path d={d} fill="#2A0508" opacity={0.55 * dim} /> : null}
      {lit.map((v, i) => {
        if (v <= 0.001) return null;
        const y = (u: number) => lerp(b.y0, b.y1, u);
        const [a, z] = [y(REGIONS[i]) - (i ? 0 : 2), y(REGIONS[i + 1]) + (i < 2 ? 0 : 2)];
        return (
          <g key={i}>
            <clipPath id={`${id}z${i}`}><rect x={-40} width={120} y={a} height={(z - a) * v} /></clipPath>
            <g clipPath={`url(#${id}z${i})`} >
              <path d={d} fill={LIME} />
              {fibres('#E2FFCB', 0.7)}
              {power[i] < 1 ? <path d={d} fill="#0A1C0C" opacity={1 - power[i]} /> : null}
            </g>
          </g>
        );
      })}
      </g>
    </g>
  );
};

// ── hands and weights: the solid ones of the first curls reel ───────────
const kitI = benchesAt(30, 12);
const kitP = benchesAt(28, 12);
const GAP = 24; // cm between the hands on the bar
const apart = kitP.project([0, 0, -GAP]);
/** the kit looks left like the finished picture, the figure is drawn looking right */
const At: React.FC<{p: P2; far?: boolean; children: React.ReactNode}> = ({p, far, children}) => <g transform={`translate(${p.x} ${p.y}) scale(-1 1)`} style={{filter: `brightness(${far ? 0.96 : 0.999})`}}>{children}</g>;
/** limb angle (0 = down, 90 = front) to the direction on the screen, y down, front = left */
const toScreen = (deg: number) => 90 + deg;

// ── poses ───────────────────────────────────────────────────────────────
const LEAN = -36;
export const PAD = 47; // slope of the preacher pad = angle of the upper arm on it
export const inclinePose = (rep: number): Pose2D => {
  const hip = {x: 0, y: -232};
  const arm = {upper: lerp(0, 7, rep), elbow: lerp(7, 128, rep)};
  return {lean: LEAN, hip, nearLeg: legTo(hip, {x: 168, y: -30}), farLeg: legTo(hip, {x: 204, y: -30}), nearArm: arm, farArm: arm, head: 16};
};
export const preacherPose = (rep: number): Pose2D => {
  const hip = {x: 0, y: -238};
  const arm = {upper: PAD, elbow: lerp(9, 104, rep)};
  return {lean: 13, hip, nearLeg: legTo(hip, {x: 116, y: -30}), farLeg: legTo(hip, {x: 150, y: -30}), nearArm: arm, farArm: arm, head: -4};
};
export const poseOf = (ex: number, rep: number) => (ex ? preacherPose(rep) : inclinePose(rep));

// ── benches ─────────────────────────────────────────────────────────────
/** padded board: starts at a, runs `len` in direction `deg` (0 = down, like the limbs) */
export const Board: React.FC<{a: P2; deg: number; len: number; thick: number}> = ({a, deg, len, thick}) => (
  <g transform={`translate(${a.x} ${a.y}) rotate(${90 - deg})`}>
    <rect width={len} height={thick} rx={11} fill="url(#fbPad)" stroke="#070A08" strokeWidth={3} />
    <path d={`M12 6 H${len - 12}`} stroke="#93A199" strokeWidth={2.4} strokeLinecap="round" opacity={0.7} />
    <path d={`M8 ${thick - 7} H${len - 8}`} stroke="#0A0E0C" strokeWidth={2} opacity={0.8} />
  </g>
);
export const Post: React.FC<{a: P2; b: P2; w?: number}> = ({a, b, w = 17}) => {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  return <g transform={`translate(${a.x} ${a.y}) rotate(${(-Math.atan2(b.x - a.x, b.y - a.y) * 180) / Math.PI})`}><rect x={-w / 2} width={w} height={len} fill="url(#fbSteel)" stroke="#070A08" strokeWidth={2.5} /></g>;
};
export const Base: React.FC<{x0: number; x1: number}> = ({x0, x1}) => (
  <g>
    <rect x={x0} y={-20} width={x1 - x0} height={12} fill="url(#fbPad)" stroke="#070A08" strokeWidth={2.5} />
    {[x0, x1 - 46].map((x) => <rect key={x} x={x} y={-12} width={46} height={13} rx={4} fill="url(#fbPad)" stroke="#070A08" strokeWidth={2.5} />)}
  </g>
);
const InclineBench: React.FC = () => {
  const hip = {x: 0, y: -232};
  const top = along(hip, 180 - LEAN, 318, 55); // upper end of the back pad, on the side of the back
  return (
    <g>
      <Post a={{x: -150, y: -385}} b={{x: -150, y: -16}} />
      <Post a={{x: 34, y: -165}} b={{x: 34, y: -16}} />
      <Post a={{x: -148, y: -108}} b={{x: 34, y: -108}} w={13} />
      <Base x0={-190} x1={84} />
      <Board a={top} deg={-LEAN} len={288} thick={28} />
      <Board a={{x: -46, y: -186}} deg={90} len={158} thick={28} />
    </g>
  );
};
const PreacherSeat: React.FC = () => (
  <g>
    <Post a={{x: 0, y: -170}} b={{x: 0, y: -16}} />
    <Post a={{x: 116, y: -300}} b={{x: 116, y: -16}} />
    <Base x0={-52} x1={166} />
    <Board a={{x: -72, y: -192}} deg={90} len={136} thick={28} />
  </g>
);
const ArmPad: React.FC = () => {
  const {shoulder} = solve(preacherPose(0));
  return <Board a={along(shoulder, PAD, 34, -31)} deg={PAD} len={138} thick={32} />;
};

/** one athlete with the bench; `over` is drawn in the frame of the near upper arm, on top of everything */
export const Curl: React.FC<{ex: number; rep: number; id: string; breath?: number; lit?: number[]; dim?: number; over?: React.ReactNode}> = ({ex, rep, id, breath = 0, lit, dim = 0, over}) => {
  const pose = poseOf(ex, rep);
  pose.lean += (breath - 0.5) * 0.7;
  const j = solve(pose);
  const shift = ex ? {x: -apart.x, y: apart.y} : {x: 20, y: -8};
  const dir = toScreen(j.near.foreDeg);
  const far = {x: j.far.hand.x + shift.x, y: j.far.hand.y + shift.y};
  const hands = ex
    ? {near: <At p={j.near.hand}><kitP.BarGrip screen={dir} near gap={GAP} /></At>, far: <g />}
    : {near: <At p={j.near.hand}><kitI.DumbbellGrip screen={dir} turn={26} /></At>, far: <At p={far} far><kitI.DumbbellGrip screen={dir} m={-1} /></At>};
  const body = (
    <g style={{filter: `brightness(${(0.999 - 0.62 * dim).toFixed(3)})`}}>
      {ex ? <PreacherSeat /> : <InclineBench />}
      <Mannequin2D
        pose={pose}
        activation={0}
        roundAnkles
        hands={hands}
        farShift={shift}
        whiteFarArm
        held={ex ? <><ArmPad /><At p={j.near.hand} far><kitP.BarGrip screen={dir} near={false} gap={GAP} /></At></> : undefined}
        muscle={<g transform={`translate(${j.shoulder.x} ${j.shoulder.y}) rotate(${-pose.nearArm.upper})`}><Biceps id={id} k={rep} lit={lit} /></g>}
      />
    </g>
  );
  return <>{body}{over ? <g transform={`translate(${j.shoulder.x} ${j.shoulder.y}) rotate(${-pose.nearArm.upper})`}>{over}</g> : null}</>;
};

// ── large view: the same mannequin standing, head to waist ──────────────
export const standPose = (bend = 0): Pose2D => ({lean: 3, hip: {x: 0, y: -391}, nearLeg: {thigh: 2, shin: 0}, farLeg: {thigh: 2, shin: 0}, nearArm: {upper: 3, elbow: 66 + bend}, farArm: {upper: 3, elbow: 8}, head: 0});
/** the biceps of the large view: middle and half width at u = 0 (shoulder) .. 1 (elbow), frame of the upper arm */
const BIG = {y0: 26, y1: 127};
export const bigAt = (u: number) => {
  const s = Math.sin(Math.PI * Math.min(1, Math.max(0, u)) ** 0.92);
  return {x: 15 + 5.5 * s - 6 * u, y: lerp(BIG.y0, BIG.y1, u), half: 25 * s ** 0.72};
};
const bigEdge = (m: number, a = 0, z = 1) => Array.from({length: 49}, (_, i) => { const p = bigAt(lerp(a, z, i / 48)); return `${f1(p.x + m * p.half)} ${f1(p.y)}`; });
const BIG_SHAPE = `M${bigEdge(1).join('L')}L${bigEdge(-1).reverse().join('L')}Z`;
/** zones: higher, middle, near the elbow */
const BORDERS = [0.4, 0.62];
export const BIG_SPOTS = [0.24, 0.51, 0.77];
const SOFT = 0.075;
const BigBiceps: React.FC<{id: string; lit: number[]}> = ({id, lit}) => {
  const [a, b] = BORDERS;
  // opacity of the lime along the muscle, in soft steps
  const stops: [number, number][] = [[0, lit[0]], [a - SOFT, lit[0]], [a + SOFT, lit[1]], [b - SOFT, lit[1]], [b + SOFT, lit[2]], [1, lit[2]]];
  const fibres = (color: string, o: number) => <g fill="none" stroke={color} strokeWidth={1.1} strokeLinecap="round" opacity={o}>{[-0.68, -0.34, 0, 0.34, 0.68].map((m) => <path key={m} d={`M${bigEdge(m, 0.1, 0.9).join('L')}`} />)}</g>;
  return (
    <g>
      <defs>
        <linearGradient id={`${id}m`} gradientUnits="userSpaceOnUse" x1={0} y1={BIG.y0} x2={0} y2={BIG.y1}>{stops.map(([o, v], i) => <stop key={i} offset={o} stopColor="#fff" stopOpacity={v} />)}</linearGradient>
        <mask id={`${id}k`} maskUnits="userSpaceOnUse" x={-60} y={0} width={140} height={160}><rect x={-60} width={140} height={160} fill={`url(#${id}m)`} /></mask>
      </defs>
      <path d={BIG_SHAPE} fill={RED} stroke="#0A0C0F" strokeWidth={2.2} strokeLinejoin="round" paintOrder="stroke" />
      {fibres('#FFB0B0', 0.75)}
      <g mask={`url(#${id}k)`}><path d={BIG_SHAPE} fill={LIME} />{fibres('#E2FFCB', 0.9)}</g>
    </g>
  );
};
/** place of a point of the biceps in the frame of the figure; side -1 = toward the back, 1 = front */
export const onBig = (u: number, side = 0, bend = 0): P2 => {
  const pose = standPose(bend);
  const {shoulder} = solve(pose);
  const a = (pose.nearArm.upper * Math.PI) / 180;
  const q = bigAt(u);
  const x = q.x + side * q.half;
  return {x: shoulder.x + Math.sin(a) * q.y + Math.cos(a) * x, y: shoulder.y + Math.cos(a) * q.y - Math.sin(a) * x};
};
/** closed fist seen from the outside, thumb on top; forearm frame: y toward the knuckles, x up */
export const Fist: React.FC<{p: P2; deg: number}> = ({p, deg}) => (
  <g transform={`translate(${p.x} ${p.y}) rotate(${-deg})`} filter="url(#m2d-fist)">
    <g fill="#F4F6F8" stroke="#0A0C0F" strokeWidth={4} strokeLinejoin="round" paintOrder="stroke">
      <path d="M-12 -8 L12 -8 C17 0 20 8 21 18 C22 30 19 40 11 42 C2 45 -10 44 -16 39 C-21 34 -21 20 -18 10 C-16 3 -14 -2 -12 -8 Z" />
      <path d="M12 -4 C20 0 27 9 27 20 C27 30 23 35 18 33 C14 31 15 24 13 18 C11 12 9 4 12 -4 Z" strokeWidth={3} />
    </g>
    <path d="M9 41 C10 35 9 31 7 27 M-1 43 C0 37 -1 32 -3 28 M-10 42 C-9 36 -10 32 -12 29" fill="none" stroke="#8D98A6" strokeWidth={2} strokeLinecap="round" />
  </g>
);
/** over: drawn on the muscle, in the frame of the upper arm */
export const Bust: React.FC<{id: string; lit: number[]; bend?: number; breath?: number; over?: React.ReactNode; /** drawn on the trunk, in its own frame */ chest?: React.ReactNode}> = ({id, lit, bend = 0, breath = 0.5, over, chest}) => {
  const pose = standPose(bend);
  pose.lean += (breath - 0.5) * 0.5;
  const j = solve(pose);
  return (
    <>
      <Mannequin2D pose={pose} activation={0} muscle={<g />} chest={chest} neck="M-25 -26 C-22 0 -21 16 -12 52 L22 52 C19 20 24 -4 34 -22 Z" hands={{near: <Fist p={j.near.wrist} deg={j.near.foreDeg} />, far: null}} whiteFarArm farShift={{x: -6, y: 0}} />
      <g transform={`translate(${j.shoulder.x} ${j.shoulder.y}) rotate(${-pose.nearArm.upper})`}><BigBiceps id={id} lit={lit} />{over}</g>
    </>
  );
};
