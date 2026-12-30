import React from 'react';
import {along, legTo, Mannequin2D, solve, type P2, type Pose2D} from '../../../mannequin2d/Mannequin2D';
import {LIME} from '../../macro-test/MacroTest';

/**
 * Side-view curls with the flat mannequin of triceps-swap. Same units and the
 * same rule: the figure faces +x, the parent group mirrors it.
 */
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const RED = '#FF3B3B';
const f1 = (n: number) => n.toFixed(2);

export const FlatDefs: React.FC = () => (
  <>
    <linearGradient id="fbPad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#525E57" /><stop offset="0.3" stopColor="#38423C" /><stop offset="1" stopColor="#1B221E" /></linearGradient>
    <linearGradient id="fbSteel"><stop offset="0" stopColor="#59655E" /><stop offset="0.3" stopColor="#97A39C" /><stop offset="1" stopColor="#3A443E" /></linearGradient>
    <linearGradient id="fbPlate" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#EEF2EF" /><stop offset="0.35" stopColor="#B7C0BB" /><stop offset="1" stopColor="#7C8781" /></linearGradient>
    <linearGradient id="fbGrip" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#D5DBD8" /><stop offset="1" stopColor="#6D7872" /></linearGradient>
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

// ── weights: the handle lies across the palm, the plates are seen half from the side ──
const Weight: React.FC<{hand: P2; deg: number; bar?: boolean; far?: boolean}> = ({hand, deg, bar, far}) => {
  const [r, w, x] = bar ? [50, 17, 50] : [35, 13, 34];
  const plate = (side: number) => (
    <g key={side} transform={`translate(${side * x} 0)`}>
      {/* rim, then the face that looks at the viewer */}
      <ellipse cx={-6} rx={w} ry={r} fill="#6B766F" stroke="#070A08" strokeWidth={3} />
      <ellipse cx={3} rx={w} ry={r} fill="url(#fbPlate)" stroke="#070A08" strokeWidth={3} />
      <ellipse cx={3} rx={w * 0.62} ry={r * 0.66} fill="none" stroke="#5C6761" strokeWidth={2.5} />
      <ellipse cx={3} rx={w * 0.26} ry={r * 0.22} fill="#4A544E" />
    </g>
  );
  return (
    <g transform={`translate(${hand.x} ${hand.y}) rotate(${-deg})`} style={far ? {filter: 'brightness(0.55)'} : undefined}>
      <rect x={-x - (bar ? 22 : 8)} y={-6} width={2 * x + (bar ? 44 : 16)} height={12} rx={5} fill="url(#fbGrip)" stroke="#070A08" strokeWidth={2} />
      {plate(-1)}
      {plate(1)}
    </g>
  );
};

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
const Board: React.FC<{a: P2; deg: number; len: number; thick: number}> = ({a, deg, len, thick}) => (
  <g transform={`translate(${a.x} ${a.y}) rotate(${90 - deg})`}>
    <rect width={len} height={thick} rx={11} fill="url(#fbPad)" stroke="#070A08" strokeWidth={3} />
    <path d={`M12 6 H${len - 12}`} stroke="#93A199" strokeWidth={2.4} strokeLinecap="round" opacity={0.7} />
    <path d={`M8 ${thick - 7} H${len - 8}`} stroke="#0A0E0C" strokeWidth={2} opacity={0.8} />
  </g>
);
const Post: React.FC<{a: P2; b: P2; w?: number}> = ({a, b, w = 17}) => {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  return <g transform={`translate(${a.x} ${a.y}) rotate(${(-Math.atan2(b.x - a.x, b.y - a.y) * 180) / Math.PI})`}><rect x={-w / 2} width={w} height={len} fill="url(#fbSteel)" stroke="#070A08" strokeWidth={2.5} /></g>;
};
const Base: React.FC<{x0: number; x1: number}> = ({x0, x1}) => (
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
  const far = {x: j.far.hand.x + 8, y: j.far.hand.y + 4};
  const body = (
    <g style={{filter: `brightness(${(0.999 - 0.62 * dim).toFixed(3)})`}}>
      {ex ? <PreacherSeat /> : <InclineBench />}
      {ex ? null : <Weight hand={{x: far.x + 16, y: far.y - 6}} deg={j.far.foreDeg} far />}
      <Mannequin2D
        pose={pose}
        activation={0}
        roundAnkles
        held={<>{ex ? <ArmPad /> : null}<Weight hand={j.near.hand} deg={j.near.foreDeg} bar={!!ex} /></>}
        muscle={<g transform={`translate(${j.shoulder.x} ${j.shoulder.y}) rotate(${-pose.nearArm.upper})`}><Biceps id={id} k={rep} lit={lit} /></g>}
      />
    </g>
  );
  return <>{body}{over ? <g transform={`translate(${j.shoulder.x} ${j.shoulder.y}) rotate(${-pose.nearArm.upper})`}>{over}</g> : null}</>;
};
