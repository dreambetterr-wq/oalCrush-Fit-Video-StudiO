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
  /** foot: toe-down angle, 0 = flat on the floor */
  nearLeg: {thigh: number; shin: number; foot?: number};
  farLeg: {thigh: number; shin: number; foot?: number};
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

export const C = {
  body: '#F3F5F7',
  shade: '#CDD3DA',
  far: '#8B939D',
  farShade: '#747C86',
  shorts: '#23272D',
  shortsLine: '#59616C',
  seam: '#9AA3AE',
  blue: '#3D7BFF',
  blueHi: '#8DB2FF',
  green: '#2FD27A',
  greenHi: '#A6F5C8',
  bone: '#E9E4D6',
  boneLine: '#8F8A7C',
};

// Limb art, drawn along +y from the joint with the front of the limb at +x.
export const ART = {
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

const SHIN_ROUND = 'M-24 0 C-41 34 -42 74 -27 112 C-20 136 -17 158 -17 180 A16.5 16.5 0 0 0 16 180 C16 150 24 104 26 62 C27 34 27 16 25 0 A24 24 0 0 0 -24 0 Z';

/**
 * The same look without the light filter of the browser: Chromium drops that
 * one when a figure is taller than about 700 px on screen. The light comes
 * from the slope of the blurred silhouette, as the difference of two copies
 * moved toward the light and away from it.
 */
export const MannequinDefsTall: React.FC = () => (
  <>
    {([['m2d-vol', 13, 5, 1.6], ['m2d-vol-s', 8, 3.4, 1.4]] as const).map(([id, blur, d, gain]) => (
      <filter key={id} id={id} x="-20%" y="-20%" width="140%" height="140%" colorInterpolationFilters="sRGB">
        <feGaussianBlur in="SourceAlpha" stdDeviation={blur} result="h" />
        <feColorMatrix in="h" values="0 0 0 1 0  0 0 0 1 0  0 0 0 1 0  0 0 0 0 1" result="g" />
        <feOffset in="g" dx={0.47 * d} dy={-0.88 * d} result="a" />
        <feColorMatrix in="h" values="0 0 0 -1 1  0 0 0 -1 1  0 0 0 -1 1  0 0 0 0 1" result="n" />
        <feOffset in="n" dx={-0.47 * d} dy={0.88 * d} result="b" />
        <feComposite in="a" in2="b" operator="arithmetic" k1={0} k2={gain} k3={gain} k4={0.9 - gain} result="lit" />
        <feComposite in="SourceGraphic" in2="lit" operator="arithmetic" k1={0.9} k2={0.14} k3={0} k4={0} result="shaded" />
        <feComposite in="shaded" in2="SourceAlpha" operator="in" />
      </filter>
    ))}
  </>
);

/**
 * Studio lighting: the blurred silhouette of each body part is used as a
 * height map, so flat vector shapes get a rounded, lit volume. Render once
 * per <svg>, inside <defs>. Apply to un-rotated groups so that the light
 * keeps one direction for the whole body.
 */
export const MannequinDefs: React.FC<{/** blurs the light a little: for close shots, where its steps would show */ smooth?: number}> = ({smooth = 0}) => (
  <>
    {([['m2d-vol', 13, 15], ['m2d-vol-s', 8, 10]] as const).map(([id, blur, depth]) => (
      <filter key={id} id={id} x="-20%" y="-20%" width="140%" height="140%" colorInterpolationFilters="sRGB">
        <feGaussianBlur in="SourceAlpha" stdDeviation={blur} result="h" />
        <feDiffuseLighting in="h" surfaceScale={depth} diffuseConstant={1.14} lightingColor="#FFFFFF" result={smooth ? 'raw' : 'lit'}>
          <feDistantLight azimuth={-62} elevation={56} />
        </feDiffuseLighting>
        {smooth ? <feGaussianBlur in="raw" stdDeviation={smooth} result="lit" /> : null}
        <feComposite in="SourceGraphic" in2="lit" operator="arithmetic" k1={0.86} k2={0.16} k3={0} k4={0} result="shaded" />
        <feComposite in="shaded" in2="SourceAlpha" operator="in" />
      </filter>
    ))}
  </>
);
const VOL = 'url(#m2d-vol)';
const VOL_S = 'url(#m2d-vol-s)';

const Bone: React.FC<{p: P2; deg: number; children: React.ReactNode}> = ({p, deg, children}) => (
  <g transform={`translate(${p.x} ${p.y}) rotate(${-deg})`}>{children}</g>
);

// The top of each shorts leg is an arc around the hip joint, and the pelvis
// piece ends in the same arc: whatever the thigh angle, the two overlap in one
// smooth outline and no corner can swing out past the waistband.
export const SHORTS_LEG = 'M-48 106 C-55 72 -56 34 -50 0 A50 50 0 0 1 50 0 C53 34 52 70 47 104 C22 115 -18 116 -48 106 Z';
export const SHORTS_HEM = 'M-48 99 C-18 109 22 108 47 97';
// trunk frame, y up
const PELVIS = 'M-43 58 C-18 51 20 51 45 58 C49 40 50 18 50 0 C50 -27 27 -50 0 -50 C-27 -50 -50 -27 -50 0 C-51 20 -49 40 -43 58 Z';
/** without shorts it runs into the belly without a step */
const PELVIS_BARE = 'M-43 60 C-18 55 8 56 24 66 C35 50 50 26 50 0 C50 -27 27 -50 0 -50 C-27 -50 -50 -27 -50 0 C-51 20 -49 40 -43 60 Z';
const WAISTBAND = 'M-43 59 C-18 52 20 52 45 59 C47 53 48 47 49 41 C22 33 -20 33 -48 41 C-47 47 -45 53 -43 59 Z';

const Leg: React.FC<{hip: P2; knee: P2; ankle: P2; pose: Pose2D['nearLeg']; far?: boolean; muscle?: React.ReactNode; tint?: string; round?: boolean; bare?: boolean}> = ({round, bare, hip, knee, ankle, pose, far, muscle, tint}) => {
  const fill = far ? C.far : tint ?? C.body;
  const shade = far ? C.farShade : C.shade;
  const shoe = (
    <>
      {/* shoe: flat on the floor whatever the shin angle */}
      <g filter={VOL_S}><g transform={`translate(${ankle.x} ${ankle.y})${pose.foot ? ` rotate(${pose.foot})` : ''}`}>
        <path d={round ? 'M-20 -21 C-24 -23 -26 -20 -27 -14 C-31 0 -32 12 -29 24 L74 24 C78 10 66 2 48 -3 C37 -6 30 -12 26 -19 C23 -25 20 -24 16 -21 C7 -16 -10 -16 -20 -21 Z' : 'M-25 -16 C-32 2 -32 14 -29 24 L74 24 C78 10 66 2 48 -3 C34 -7 24 -14 17 -22 Z'} fill={fill} />
        <path d="M-30 16 L76 16 C77 25 74 30 68 30 L-24 30 C-30 30 -32 24 -30 16 Z" fill={shade} />
      </g></g>
    </>
  );
  return (
    <g>
      {round ? null : shoe}
      <g filter={VOL}>
      <Bone p={knee} deg={pose.shin}>
        <path d={round ? SHIN_ROUND : ART.shin} fill={fill} />
        <path d={ART.shinShade} fill={shade} opacity={0.45} />
      </Bone>
      </g>
      {/* the ankle disappears in the collar of the shoe */}
      {round ? shoe : null}
      <g filter={VOL}>
      <Bone p={hip} deg={pose.thigh}>
        <path d={ART.thigh} fill={fill} />
        <path d={ART.thighShade} fill={shade} opacity={0.45} />
        {far && !bare ? <path d={SHORTS_LEG} fill="#15181C" /> : null}
      </Bone>
      </g>
      {/* mannequin knee joint */}
      <circle cx={knee.x + 5} cy={knee.y} r={12} fill="none" stroke={far ? C.farShade : C.seam} strokeWidth={2} opacity={0.75} />
      {muscle ? <Bone p={hip} deg={pose.thigh}>{muscle}</Bone> : null}
    </g>
  );
};

/**
 * Long head of the triceps, solved from its real attachments: it starts on
 * the scapula just below the shoulder socket and ends on the olecranon (tip
 * of the elbow). It is the only head that crosses the shoulder, so raising
 * the arm lengthens it. The scapula turns about 1 deg for every 3 deg of
 * arm elevation. Belly width falls as length grows (constant volume).
 */
const scapTurn = (p: Pose2D) => (p.nearArm.upper + p.lean) / 3;
export const longHead = (p: Pose2D) => {
  const j = solve(p);
  const origin = along(j.shoulder, -p.lean - 26 + scapTurn(p), 30);
  const insertion = along(j.near.elbow, j.near.foreDeg, -9, -11);
  const c1 = along(j.shoulder, p.nearArm.upper, 34, -25);
  const c2 = along(j.shoulder, p.nearArm.upper, 96, -31);
  const n = 28;
  const pts = Array.from({length: n + 1}, (_, i) => {
    const u = i / n;
    const v = 1 - u;
    const f = (k: 'x' | 'y') => v ** 3 * origin[k] + 3 * v * v * u * c1[k] + 3 * v * u * u * c2[k] + u ** 3 * insertion[k];
    return {x: f('x'), y: f('y')};
  });
  const length = pts.slice(1).reduce((s, q, i) => s + Math.hypot(q.x - pts[i].x, q.y - pts[i].y), 0);
  return {origin, insertion, pts, length};
};
const ribbon = (pts: P2[], half: number, shift = 0) => {
  const n = pts.length - 1;
  const edge = (side: number) =>
    pts.map((q, i) => {
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(n, i + 1)];
      const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      // fleshy near the shoulder, tapering into the tendon at the elbow
      const w = half * (Math.sin(Math.PI * Math.min(1, (i / n) * 0.92 + 0.05)) ** 0.8 * side + shift * Math.sin((Math.PI * i) / n));
      return `${(q.x + (-(b.y - a.y) / d) * w).toFixed(2)} ${(q.y + ((b.x - a.x) / d) * w).toFixed(2)}`;
    });
  return {edge, area: `M${edge(1).join('L')}L${edge(-1).reverse().join('L')}Z`};
};

export type MuscleColors = {
  /** triceps in the normal view, and its fibre lines */
  main: string;
  mainHi: string;
  /** long head when singled out */
  long: string;
  longHi: string;
  /** the other heads in the x-ray view */
  side: string;
  sideHi: string;
};
const DEFAULT_COLORS: MuscleColors = {main: C.blue, mainHi: C.blueHi, long: C.green, longHi: C.greenHi, side: C.blue, sideHi: C.blueHi};

const Triceps: React.FC<{pose: Pose2D; on: number; green: number; colors: MuscleColors}> = ({pose, on, green, colors}) => {
  const j = solve(pose);
  const lh = longHead(pose);
  const half = 13.5 * Math.sqrt(130 / lh.length);
  const {area} = ribbon(lh.pts, half);
  const fibre = (k: number) => `M${ribbon(lh.pts.slice(3, -5), half * k).edge(1).join('L')}`;
  return (
    <g>
      {/* lateral head: humerus to elbow only, never crosses the shoulder */}
      <Bone p={j.shoulder} deg={pose.nearArm.upper}>
        <path d="M-5 30 C-17 46 -21 64 -19 84 C-17 102 -14 114 -10 128 C2 110 7 84 5 60 C4 46 0 36 -5 30 Z" fill={colors.main} opacity={on * (0.85 - 0.3 * green)} />
        <path d="M-6 44 C-12 64 -12 88 -9 114 M0 50 C-4 68 -5 86 -6 102" fill="none" stroke={colors.mainHi} strokeWidth={1.4} strokeLinecap="round" opacity={on * 0.5} />
      </Bone>
      <path d={area} fill={colors.main} opacity={on} />
      <path d={area} fill={colors.long} opacity={green} />
      <g fill="none" stroke={green > 0.5 ? colors.longHi : colors.mainHi} strokeWidth={1.5} strokeLinecap="round" opacity={on * 0.6}>
        {[-0.55, -0.05, 0.45].map((k) => <path key={k} d={fibre(k)} />)}
      </g>
    </g>
  );
};

/** Bones of the shoulder and arm, shown with the triceps in the science beat. */
const Anatomy: React.FC<{pose: Pose2D; k: number; green: number; colors: MuscleColors}> = ({pose, k, green, colors}) => {
  if (k <= 0.001) return null;
  const j = solve(pose);
  const bone = {fill: C.bone, stroke: C.boneLine, strokeWidth: 1.5, strokeLinejoin: 'round' as const};
  return (
    <g opacity={k}>
      {/* scapula: socket at the origin, blade running down the back */}
      <Bone p={j.shoulder} deg={-pose.lean + scapTurn(pose)}>
        <path d="M-7 -13 C-22 -22 -38 -22 -49 -14 C-52 14 -46 56 -37 92 C-30 90 -20 58 -14 32 C-11 24 -7 18 -6 11 Z" {...bone} opacity={0.75} />
      </Bone>
      <Bone p={j.near.elbow} deg={j.near.foreDeg}>
        <path d="M2 6 C8 40 10 80 5 118 L12 120 C18 80 16 36 11 4 Z" {...bone} />
        <path d="M-12 -12 C-16 -2 -10 6 -8 16 C-7 50 -8 84 -6 119 L1 119 C1 84 2 46 1 14 C3 6 0 0 -3 -3 C-3 -9 -7 -14 -12 -12 Z" {...bone} />
      </Bone>
      <Bone p={j.shoulder} deg={pose.nearArm.upper}>
        <path d="M-12 -8 C-13 6 -6 14 -5 30 C-5 66 -5 94 -6 116 C-12 124 -13 134 -8 140 C0 145 10 143 13 137 C15 128 8 122 7 112 C6 84 7 54 8 28 C15 18 16 2 11 -8 C5 -17 -7 -17 -12 -8 Z" {...bone} />
      </Bone>
      <Triceps pose={pose} on={1} green={green} colors={{...colors, main: colors.side, mainHi: colors.sideHi}} />
    </g>
  );
};

const Arm: React.FC<{shoulder: P2; elbow: P2; wrist: P2; foreDeg: number; pose: Pose2D['nearArm']; far?: boolean; muscle?: React.ReactNode; hand?: React.ReactNode; /** a far arm in the same white, with the outline of the near one */ white?: boolean}> = ({shoulder, elbow, wrist, foreDeg, pose, far: behind, muscle, hand, white}) => {
  const far = behind && !white;
  const fill = far ? C.far : C.body;
  const raised = Math.max(0, Math.min(1, (pose.upper - 30) / 130));
  const cut = far ? {} : {stroke: '#0A0C0F', strokeWidth: 5, strokeLinejoin: 'round' as const, paintOrder: 'stroke' as const};
  return (
    <g>
      <g filter={VOL}>
        <Bone p={shoulder} deg={pose.upper}>
          <path d={ART.upper} fill={fill} {...cut} />
          {far ? null : <path d={ART.upperShade} fill={C.shade} opacity={0.45} />}
        </Bone>
      </g>
      {muscle}
      <g filter={VOL_S}>
        {hand ? null : <Bone p={wrist} deg={foreDeg}>
          <path d={ART.hand} fill={fill} />
        </Bone>}
        <Bone p={elbow} deg={foreDeg}>
          <path d={ART.fore} fill={fill} {...cut} />
        </Bone>
      </g>
      {hand}
      <g filter={VOL_S}>
        <Bone p={shoulder} deg={pose.upper}>
          {/* the deltoid rides up the arm as it is raised */}
          <path d={ART.deltoid} fill={fill} transform={`translate(0 ${16 * raised}) scale(${1 - 0.16 * raised})`} />
        </Bone>
      </g>
      {far ? null : (
        <Bone p={shoulder} deg={pose.upper}>
          <path d="M-22 26 C-14 42 -4 54 4 62 C16 52 28 38 32 18" fill="none" stroke={C.seam} strokeWidth={2} strokeLinecap="round" opacity={0.7} transform={`translate(0 ${16 * raised}) scale(${1 - 0.16 * raised})`} />
        </Bone>
      )}
      <circle cx={elbow.x} cy={elbow.y} r={11} fill={fill} stroke={far ? C.farShade : C.seam} strokeWidth={2} />
    </g>
  );
};

export const Mannequin2D: React.FC<{
  pose: Pose2D;
  /** triceps highlight opacity */
  activation: number;
  /** 0..1 turns the long head green */
  longHeadK?: number;
  colors?: MuscleColors;
  /** 0..1 dims the skin and shows bones + triceps */
  xray?: number;
  /** anything held in the near hand (drawn behind the fingers) */
  held?: React.ReactNode;
  /** replaces the flat triceps; drawn between the upper arm and the forearm */
  muscle?: React.ReactNode;
  /** drawn on the front of each thigh, in thigh coordinates, over the shorts */
  quads?: {near: React.ReactNode; far: React.ReactNode};
  /** drawn on the trunk in its own frame (origin hip, y toward the shoulder, front = +x) */
  chest?: React.ReactNode;
  /** neck outline, for a head that is tilted back */
  neck?: string;
  /** the shins end round, inside the shoes */
  roundAnkles?: boolean;
  /** replace the two arms */
  arms?: {near: React.ReactNode; far: React.ReactNode};
  /** replace the simple hands, with what they hold; drawn over each forearm */
  hands?: {near: React.ReactNode; far: React.ReactNode};
  /** the far arm is white like the near one */
  whiteFarArm?: boolean;
  /** place of the far arm from the near one */
  farShift?: P2;
  /** without shorts: skin from the waist to the knee, for the muscle close-ups */
  bare?: boolean;
  /** colour of the near leg, default = body */
  legs?: string;
}> = ({bare, hands, whiteFarArm, farShift: fs = {x: 8, y: 4}, legs, chest, neck, roundAnkles, arms, pose, activation, longHeadK = 0, xray = 0, colors = DEFAULT_COLORS, held, muscle, quads}) => {
  const j = solve(pose);
  const up = 180 - pose.lean;
  return (
    <g>
      {/* always filtered: without this isolated layer Chromium drops the
          lighting on the parts painted first (legs, far arm) */}
      <g style={{filter: `brightness(${0.999 - 0.7 * xray})`}}>
      <Leg hip={pose.hip} {...j.farLeg} pose={pose.farLeg} round={roundAnkles} far bare={bare} muscle={quads?.far} />
      {arms ? arms.far : <Arm shoulder={{x: j.shoulder.x + fs.x, y: j.shoulder.y + fs.y}} elbow={{x: j.far.elbow.x + fs.x, y: j.far.elbow.y + fs.y}} wrist={{x: j.far.wrist.x + fs.x, y: j.far.wrist.y + fs.y}} foreDeg={j.far.foreDeg} pose={pose.farArm} far white={whiteFarArm} hand={hands?.far} />}
      <Leg hip={pose.hip} {...j.nearLeg} pose={pose.nearLeg} round={roundAnkles} tint={legs} />
      {/* trunk frame: y grows from hip toward the shoulder, front stays +x */}
      <g filter={VOL}><g transform={`translate(${pose.hip.x} ${pose.hip.y}) rotate(${180 - up}) scale(1 -1)`}>
        {/* neck + head */}
        <g transform={`translate(4 236) rotate(${pose.head ?? 0})`}>
          <path d={neck ?? 'M-25 -26 C-22 0 -23 18 -27 38 L22 40 C19 20 24 -4 34 -22 Z'} fill={C.shade} />
          <path d="M-42 82 C-44 116 -20 138 10 137 C38 136 52 116 51 92 C51 84 57 76 58 70 C58 66 52 65 51 62 C51 50 49 38 40 33 C28 28 12 32 0 40 C-22 42 -40 56 -42 82 Z" fill={C.body} />
          <path d="M-42 82 C-44 116 -20 138 10 137 C-14 128 -26 106 -22 82 C-20 62 -10 48 0 40 C-22 42 -40 56 -42 82 Z" fill={C.shade} opacity={0.5} />
          <path d="M16 136 C26 112 26 78 16 36" fill="none" stroke={C.seam} strokeWidth={2} opacity={0.55} />
        </g>
        {/* trunk */}
        <path d="M-42 -10 C-52 22 -40 52 -39 84 C-40 124 -56 158 -50 196 C-46 226 -26 240 2 240 C28 240 42 226 50 202 C60 174 56 146 47 122 C41 96 42 50 42 -10 Z" fill={C.body} />
        <path d="M-42 -10 C-52 22 -40 52 -39 84 C-40 124 -56 158 -50 196 C-46 226 -26 240 2 240 C-22 220 -30 192 -24 156 C-18 118 -16 60 -18 -10 Z" fill={C.shade} opacity={0.5} />
        <path d="M54 150 C40 136 22 136 10 146" fill="none" stroke={C.seam} strokeWidth={2.5} strokeLinecap="round" />
        <path d="M34 112 C26 108 20 108 14 110 M36 82 C28 78 22 78 16 80 M37 52 C30 48 24 48 18 50" fill="none" stroke={C.seam} strokeWidth={2} strokeLinecap="round" opacity={0.7} />
      </g></g>
      {/* shorts: waist and near leg are lit as one garment */}
      <g filter={VOL}>
        <Bone p={pose.hip} deg={pose.nearLeg.thigh}>
          {bare ? <path d={ART.thigh} fill={C.body} /> : <><path d={SHORTS_LEG} fill={C.shorts} /><path d={SHORTS_HEM} fill="none" stroke="#4A525D" strokeWidth={2} /></>}
        </Bone>
        <g transform={`translate(${pose.hip.x} ${pose.hip.y}) rotate(${180 - up}) scale(1 -1)`}>
          {bare ? <linearGradient id="m2d-bare" gradientUnits="userSpaceOnUse" x1={0} y1={26} x2={0} y2={60}><stop offset="0" stopColor={C.body} /><stop offset="1" stopColor={C.body} stopOpacity={0} /></linearGradient> : null}
          <path d={bare ? PELVIS_BARE : PELVIS} fill={bare ? 'url(#m2d-bare)' : C.shorts} />
          {bare ? null : <path d={WAISTBAND} fill="#3A414B" />}
        </g>
      </g>
      {quads ? <Bone p={pose.hip} deg={pose.nearLeg.thigh}>{quads.near}</Bone> : null}
      {chest ? <g transform={`translate(${pose.hip.x} ${pose.hip.y}) rotate(${180 - up}) scale(1 -1)`}>{chest}</g> : null}
      {held}
      {arms ? arms.near : <Arm shoulder={j.shoulder} {...j.near} pose={pose.nearArm} hand={hands?.near} muscle={muscle ?? <Triceps pose={pose} on={activation} green={longHeadK} colors={colors} />} />}
      </g>
      <Anatomy pose={pose} k={xray} green={longHeadK} colors={colors} />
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
