import React from 'react';

/**
 * 2D mannequin: a flat, side-view vector character on a small forward-
 * kinematic skeleton. It faces +x; mirror the parent group to face left.
 *
 * Angles are in degrees, absolute, measured from "straight down":
 * positive swings toward the front (+x), 90 = horizontal forward,
 * 180 = straight up. Origin = floor point under the hips, y down.
 * The figure stands about 760 units tall.
 */
export type Pose2D = {
  /** forward trunk lean (0 = upright) */
  lean: number;
  /** hip centre relative to the origin */
  hip: {x: number; y: number};
  nearLeg: {thigh: number; shin: number};
  farLeg: {thigh: number; shin: number};
  nearArm: {upper: number; elbow: number};
  farArm: {upper: number; elbow: number};
  /** head tilt relative to the trunk */
  head?: number;
};

export type P2 = {x: number; y: number};
const rad = Math.PI / 180;
/** End point of a bone of length `len` starting at p. */
export const along = (p: P2, deg: number, len: number, side = 0): P2 => ({
  x: p.x + Math.sin(deg * rad) * len + Math.cos(deg * rad) * side,
  y: p.y + Math.cos(deg * rad) * len - Math.sin(deg * rad) * side,
});

export const L = {trunk: 212, upper: 138, fore: 122, thigh: 186, shin: 180, ankle: 30};

export const solve = (p: Pose2D) => {
  const up = 180 - p.lean;
  const shoulder = along(p.hip, up, L.trunk);
  const arm = (a: Pose2D['nearArm']) => {
    const elbow = along(shoulder, a.upper, L.upper);
    const foreDeg = a.upper + a.elbow;
    const wrist = along(elbow, foreDeg, L.fore);
    return {elbow, wrist, foreDeg, hand: along(wrist, foreDeg, 22)};
  };
  const leg = (l: Pose2D['nearLeg']) => {
    const knee = along(p.hip, l.thigh, L.thigh);
    return {knee, ankle: along(knee, l.shin, L.shin)};
  };
  return {shoulder, near: arm(p.nearArm), far: arm(p.farArm), nearLeg: leg(p.nearLeg), farLeg: leg(p.farLeg)};
};

const C = {
  body: '#F3F5F7',
  shade: '#CDD3DA',
  far: '#8B939D',
  farShade: '#747C86',
  shorts: '#23272D',
  shortsLine: '#59616C',
  seam: '#9AA3AE',
  blue: '#3D7BFF',
  blueHi: '#8DB2FF',
};

// Limb art, drawn along +y from the joint with the front of the limb at +x.
const ART = {
  upper: 'M-27 -4 C-34 34 -37 62 -29 96 C-25 116 -21 128 -19 140 A19 19 0 0 0 19 140 C22 118 31 92 29 62 C28 34 28 16 27 -4 A27 27 0 0 0 -27 -4 Z',
  upperShade: 'M-27 -4 C-34 34 -37 62 -29 96 C-25 116 -21 128 -19 140 L-6 150 C-8 116 -12 92 -12 62 C-12 30 -12 10 -8 -28 Z',
  deltoid: 'M-31 6 C-34 -18 -18 -35 2 -35 C24 -35 36 -16 34 10 C32 36 18 54 4 66 C-12 52 -28 32 -31 6 Z',
  fore: 'M-19 0 C-25 26 -23 52 -17 78 C-14 96 -13 110 -12 122 L12 122 C13 108 17 88 22 62 C27 36 24 18 19 0 A19 19 0 0 0 -19 0 Z',
  hand: 'M-13 -4 C-17 12 -17 28 -8 38 C2 44 15 38 17 25 C18 12 15 2 12 -4 Z',
  thigh: 'M-44 -8 C-52 46 -44 104 -30 146 C-26 164 -25 176 -24 188 A24 24 0 0 0 25 186 C29 158 43 112 44 62 C45 30 44 10 42 -8 Z',
  thighShade: 'M-44 -8 C-52 46 -44 104 -30 146 C-26 164 -25 176 -24 188 L-6 206 C-8 168 -20 130 -22 82 C-23 46 -20 16 -16 -8 Z',
  shin: 'M-24 0 C-41 34 -42 74 -27 112 C-20 136 -17 158 -16 184 L15 184 C16 150 24 104 26 62 C27 34 27 16 25 0 A24 24 0 0 0 -24 0 Z',
  shinShade: 'M-24 0 C-41 34 -42 74 -27 112 C-20 136 -17 158 -16 184 L-4 184 C-4 150 -14 120 -18 84 C-21 50 -14 20 -6 -10 Z',
};

const Bone: React.FC<{p: P2; deg: number; children: React.ReactNode}> = ({p, deg, children}) => (
  <g transform={`translate(${p.x} ${p.y}) rotate(${-deg})`}>{children}</g>
);

const Leg: React.FC<{hip: P2; knee: P2; ankle: P2; pose: Pose2D['nearLeg']; far?: boolean}> = ({hip, knee, ankle, pose, far}) => {
  const fill = far ? C.far : C.body;
  const shade = far ? C.farShade : C.shade;
  return (
    <g>
      {/* shoe: flat on the floor whatever the shin angle */}
      <g transform={`translate(${ankle.x} ${ankle.y})`}>
        <path d="M-25 -16 C-32 2 -32 14 -29 24 L74 24 C78 10 66 2 48 -3 C34 -7 24 -14 17 -22 Z" fill={fill} />
        <path d="M-30 16 L76 16 C77 25 74 30 68 30 L-24 30 C-30 30 -32 24 -30 16 Z" fill={shade} />
      </g>
      <Bone p={knee} deg={pose.shin}>
        <path d={ART.shin} fill={fill} />
        <path d={ART.shinShade} fill={shade} />
      </Bone>
      <Bone p={hip} deg={pose.thigh}>
        <path d={ART.thigh} fill={fill} />
        <path d={ART.thighShade} fill={shade} />
        {/* shorts leg */}
        <path d="M-52 -22 C-58 32 -56 72 -48 108 C-18 118 22 118 48 106 C52 66 52 20 48 -22 Z" fill={far ? '#15181C' : C.shorts} stroke={C.shortsLine} strokeWidth={far ? 1.5 : 2.5} />
      </Bone>
      {/* mannequin knee joint */}
      <circle cx={knee.x + 5} cy={knee.y} r={12} fill="none" stroke={far ? C.farShade : C.seam} strokeWidth={2} opacity={0.75} />
    </g>
  );
};

/**
 * Triceps, in the upper-arm frame. `stretch` 0 = shortened and bunched,
 * 1 = long and flat. The long head runs past the shoulder to the scapula.
 */
const Triceps: React.FC<{stretch: number; on: number; focus: number}> = ({stretch, on, focus}) => {
  const b = 1 - stretch;
  const bulge = 38 + 11 * b;
  const top = 4 - 16 * stretch;
  const lateral = `M-9 ${top + 14} C-15 38 -20 56 -21 72 C-20 92 -13 106 -9 124 C1 104 5 74 2 46 C0 30 -4 20 -9 ${top + 14} Z`;
  const long = `M-21 ${top} C-${bulge} ${30 - 6 * b} -${bulge + 2} ${66 - 6 * b} -29 98 C-26 114 -20 128 -13 140 C-13 118 -19 98 -21 74 C-22 48 -18 26 -21 ${top} Z`;
  return (
    <g>
      <path d={long} fill={C.blue} opacity={on} />
      <path d={lateral} fill={C.blue} opacity={on * (0.82 - 0.5 * focus)} />
      {/* fibres */}
      <g fill="none" stroke={C.blueHi} strokeLinecap="round" strokeWidth={2} opacity={on * (0.55 + 0.45 * focus)}>
        <path d={`M-25 ${top + 16} C-${bulge - 5} 38 -${bulge - 4} 68 -24 104`} />
        <path d={`M-23 ${top + 26} C-${bulge - 11} 44 -${bulge - 10} 70 -21 108`} />
      </g>
    </g>
  );
};

const Arm: React.FC<{shoulder: P2; elbow: P2; wrist: P2; foreDeg: number; pose: Pose2D['nearArm']; far?: boolean; muscle?: {stretch: number; on: number; focus: number}}> = ({shoulder, elbow, wrist, foreDeg, pose, far, muscle}) => {
  const fill = far ? C.far : C.body;
  const cut = far ? {} : {stroke: '#0A0C0F', strokeWidth: 5, strokeLinejoin: 'round' as const, paintOrder: 'stroke' as const};
  return (
    <g>
      <Bone p={shoulder} deg={pose.upper}>
        <path d={ART.upper} fill={fill} {...cut} />
        {far ? null : <path d={ART.upperShade} fill={C.shade} />}
      </Bone>
      <Bone p={elbow} deg={foreDeg}>
        <path d={ART.fore} fill={fill} {...cut} />
        <path d="M-19 0 C-25 26 -23 52 -17 78 C-14 96 -13 110 -12 122 L-3 122 C-6 90 -12 60 -8 -12 Z" fill={far ? C.farShade : C.shade} />
      </Bone>
      <Bone p={wrist} deg={foreDeg}>
        <path d={ART.hand} fill={fill} />
      </Bone>
      <Bone p={shoulder} deg={pose.upper}>
        {muscle ? <Triceps {...muscle} /> : null}
        <path d={ART.deltoid} fill={fill} />
        {far ? null : <path d="M-22 26 C-14 42 -4 54 4 62 C16 52 28 38 32 18" fill="none" stroke={C.seam} strokeWidth={2.5} strokeLinecap="round" />}
      </Bone>
      <circle cx={elbow.x} cy={elbow.y} r={11} fill={fill} stroke={far ? C.farShade : C.seam} strokeWidth={2} />
    </g>
  );
};

export const Mannequin2D: React.FC<{
  pose: Pose2D;
  /** 0 = triceps short/bunched, 1 = fully stretched */
  stretch: number;
  /** triceps highlight opacity */
  activation: number;
  /** 0..1 isolates the long head */
  longHead?: number;
  /** anything held in the near hand (drawn behind the fingers) */
  held?: React.ReactNode;
}> = ({pose, stretch, activation, longHead = 0, held}) => {
  const j = solve(pose);
  const up = 180 - pose.lean;
  return (
    <g>
      <Leg hip={pose.hip} {...j.farLeg} pose={pose.farLeg} far />
      <Arm shoulder={{x: j.shoulder.x + 8, y: j.shoulder.y + 4}} elbow={{x: j.far.elbow.x + 8, y: j.far.elbow.y + 4}} wrist={{x: j.far.wrist.x + 8, y: j.far.wrist.y + 4}} foreDeg={j.far.foreDeg} pose={pose.farArm} far />
      <Leg hip={pose.hip} {...j.nearLeg} pose={pose.nearLeg} />
      {/* trunk frame: y grows from hip toward the shoulder, front stays +x */}
      <g transform={`translate(${pose.hip.x} ${pose.hip.y}) rotate(${180 - up}) scale(1 -1)`}>
        {/* neck + head */}
        <g transform={`translate(4 236) rotate(${pose.head ?? 0})`}>
          <path d="M-25 -26 C-22 0 -23 18 -27 38 L22 40 C19 20 24 -4 34 -22 Z" fill={C.shade} />
          <path d="M-42 82 C-44 116 -20 138 10 137 C38 136 52 116 51 92 C51 84 57 76 58 70 C58 66 52 65 51 62 C51 50 49 38 40 33 C28 28 12 32 0 40 C-22 42 -40 56 -42 82 Z" fill={C.body} />
          <path d="M-42 82 C-44 116 -20 138 10 137 C-14 128 -26 106 -22 82 C-20 62 -10 48 0 40 C-22 42 -40 56 -42 82 Z" fill={C.shade} />
          <path d="M16 136 C26 112 26 78 16 36" fill="none" stroke={C.seam} strokeWidth={2} opacity={0.55} />
        </g>
        {/* trunk */}
        <path d="M-42 -10 C-52 22 -40 52 -39 84 C-40 124 -56 158 -50 196 C-46 226 -26 240 2 240 C28 240 42 226 50 202 C60 174 56 146 47 122 C41 96 42 50 42 -10 Z" fill={C.body} />
        <path d="M-42 -10 C-52 22 -40 52 -39 84 C-40 124 -56 158 -50 196 C-46 226 -26 240 2 240 C-22 220 -30 192 -24 156 C-18 118 -16 60 -18 -10 Z" fill={C.shade} />
        <path d="M54 150 C40 136 22 136 10 146" fill="none" stroke={C.seam} strokeWidth={2.5} strokeLinecap="round" />
        <path d="M34 112 C26 108 20 108 14 110 M36 82 C28 78 22 78 16 80 M37 52 C30 48 24 48 18 50" fill="none" stroke={C.seam} strokeWidth={2} strokeLinecap="round" opacity={0.7} />
        {/* shorts top */}
        <path d="M-47 34 C-20 28 20 28 44 34 C49 10 50 -16 48 -40 L-52 -40 C-56 -12 -54 12 -47 34 Z" fill={C.shorts} />
        <path d="M-47 34 C-20 28 20 28 44 34 L45 22 C20 16 -20 16 -50 22 Z" fill="#3A414B" />
      </g>
      {held}
      <Arm shoulder={j.shoulder} {...j.near} pose={pose.nearArm} muscle={{stretch, on: activation, focus: longHead}} />
    </g>
  );
};

/** Leg angles that put the ankle on `target` (knee bends forward). */
export const legTo = (hip: P2, target: P2) => {
  const dx = target.x - hip.x;
  const dy = target.y - hip.y;
  const d = Math.min(Math.hypot(dx, dy), L.thigh + L.shin - 0.5);
  const base = Math.atan2(dx, dy) / rad;
  const a = Math.acos((L.thigh ** 2 + d ** 2 - L.shin ** 2) / (2 * L.thigh * d)) / rad;
  const b = Math.acos((L.shin ** 2 + d ** 2 - L.thigh ** 2) / (2 * L.shin * d)) / rad;
  return {thigh: base + a, shin: base - b};
};

/** Cable pushdown: elbow flexion in degrees (90 = start, 0 = locked out). */
export const pushdownPose = (flex: number): Pose2D => {
  const hip = {x: -6, y: -391};
  return {
    lean: 7,
    hip,
    nearLeg: legTo(hip, {x: 2, y: -30}),
    farLeg: legTo(hip, {x: 34, y: -30}),
    nearArm: {upper: 6, elbow: flex},
    farArm: {upper: -8, elbow: 16},
    head: 0,
  };
};

/** Overhead cable extension, back to the machine, staggered stance. */
export const overheadPose = (flex: number): Pose2D => {
  const hip = {x: -4, y: -376};
  return {
    lean: 13,
    hip,
    nearLeg: legTo(hip, {x: -92, y: -30}),
    farLeg: legTo(hip, {x: 92, y: -30}),
    nearArm: {upper: 170, elbow: flex},
    farArm: {upper: 4, elbow: 22},
    head: -4,
  };
};
