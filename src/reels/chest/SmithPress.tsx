import React from 'react';
import {C, legTo, Mannequin2D, type P2, type Pose2D} from '../../mannequin2d/Mannequin2D';

export const LIME = '#8CF046';
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const rad = Math.PI / 180;

/**
 * Smith machine press, side view, in mannequin units (floor y = 0, the bar
 * runs on x = 0). k: 0 = flat bench, 1 = backrest at 44 degrees.
 * rep: 0 = bar on the chest, 1 = arms nearly straight.
 *
 * The bar only moves up and down and everything is solved from it. At the
 * bottom the elbows are out to the side, so both arm bones look a little
 * shorter in this view; at the top they are seen at full length. Halfway the
 * elbows are widest, which keeps the forearm close to vertical.
 */
const UP = 138;
const FORE = 142; // elbow to the bar in the fist
const BAR = 7;
export const solvePress = (k: number, rep: number) => {
  const a = 44 * k * rad;
  const T = {x: -Math.cos(a), y: -Math.sin(a)}; // hip to head
  const N = {x: Math.sin(a), y: -Math.cos(a)}; // out of the chest
  const touch = lerp(152, 181, k); // where on the trunk the bar lands
  const off = lerp(57, 55, k) + BAR;
  const hip = {x: -(touch * T.x + off * N.x), y: -lerp(210, 184, k)};
  const at = (u: number, n: number): P2 => ({x: hip.x + u * T.x + n * N.x, y: hip.y + u * T.y + n * N.y});
  const shoulder = at(212, 0);
  const low = at(touch, off).y;
  const top = shoulder.y - Math.sqrt((0.982 * (UP + FORE)) ** 2 - shoulder.x ** 2);
  const bar = lerp(low, top, rep);
  const su = lerp(lerp(0.72, 0.9, k), 1, rep) - lerp(0.2, 0.27, k) * Math.sin(Math.PI * rep);
  const sf = lerp(lerp(0.9, 0.95, k), 1, rep);
  const dx = -shoulder.x;
  const dy = bar - shoulder.y;
  const d = Math.hypot(dx, dy);
  const l1 = UP * su;
  const l2 = FORE * sf;
  const c = (l1 ** 2 + d ** 2 - l2 ** 2) / (2 * d);
  const e = Math.sqrt(Math.max(0, l1 ** 2 - c ** 2));
  const elbow = {x: shoulder.x + (c * dx - e * dy) / d, y: shoulder.y + (c * dy + e * dx) / d};
  const ankle = hip.x + lerp(168, 205, k);
  const pose: Pose2D = {
    lean: -90 + 44 * k,
    hip,
    nearLeg: legTo(hip, {x: ankle, y: -30}),
    farLeg: legTo(hip, {x: ankle + 14, y: -30}),
    nearArm: {upper: 0, elbow: 0},
    farArm: {upper: 0, elbow: 0},
    head: 7, // back of the head on the pad
  };
  return {pose, bar, low, top, T, N, at, hip, shoulder, elbow, su, sf};
};
const angle = (p: P2, q: P2) => Math.atan2(q.x - p.x, q.y - p.y) / rad;

/** one continuous arm: shoulder, upper arm, elbow, forearm and a fist closed around the bar */
const PressArm: React.FC<{shoulder: P2; elbow: P2; hand: P2; su: number; sf: number; far?: boolean}> = ({shoulder, elbow, hand, su, sf, far}) => {
  const up = angle(shoulder, elbow);
  const fo = angle(elbow, hand);
  const bend = Math.abs(((fo - up + 540) % 360) - 180); // 0 = straight
  const fill = far ? C.far : C.body;
  const at = (p: P2, deg: number) => `translate(${p.x} ${p.y}) rotate(${-deg})`;
  const upper = (
    <g transform={at(shoulder, up)}>
      <path transform={`scale(1 ${su})`} d="M-29 2 C-33 34 -35 60 -30 88 C-26 108 -21 124 -20 138 A20 20 0 0 0 20 138 C22 118 30 92 29 62 C29 36 32 20 32 2 A31 31 0 0 0 -29 2 Z" fill={fill} />
      <circle r={32} cx={1} cy={-1} fill={fill} />
    </g>
  );
  const fore = (
    <g transform={at(elbow, fo)}>
      <path transform={`scale(1 ${sf})`} d="M-20 0 C-26 24 -25 50 -19 76 C-16 94 -14 106 -14 120 C-20 126 -23 134 -22 144 C-21 157 -11 164 2 163 C16 162 23 154 22 141 C21 131 18 124 14 119 C15 106 19 88 23 62 C27 38 25 18 20 0 A20 20 0 0 0 -20 0 Z" fill={fill} />
    </g>
  );
  return (
    <g>
      <g filter={far ? undefined : 'url(#armShadow)'}><g filter="url(#m2d-vol)">{upper}</g></g>
      {/* folded: the forearm lies in front of the upper arm; straight: one line */}
      <g filter={far ? undefined : `url(#armShadow${bend > 60 ? '' : '0'})`}><g filter="url(#m2d-vol)">{bend > 60 ? null : upper}{fore}</g></g>
      {far ? null : (
        <g transform={`${at(elbow, fo)} translate(0 ${FORE * sf})`}>
          {/* fingers curled over the bar */}
          <path d="M-19 -4 C-20 9 -13 18 1 18 C13 18 19 11 19 0" fill="none" stroke={C.seam} strokeWidth={2} strokeLinecap="round" />
          <path d="M-14 -13 C-6 -18 6 -18 13 -12" fill="none" stroke={C.seam} strokeWidth={2} strokeLinecap="round" opacity={0.7} />
        </g>
      )}
    </g>
  );
};

export const SmithDefs: React.FC = () => (
  <>
    <linearGradient id="smRail"><stop offset="0" stopColor="#DCE5E0" /><stop offset="0.1" stopColor="#A9B5AF" /><stop offset="0.45" stopColor="#85918B" /><stop offset="0.88" stopColor="#59645E" /><stop offset="1" stopColor="#98A49E" /></linearGradient>
    <linearGradient id="smTop" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#D5DFD9" /><stop offset="0.16" stopColor="#95A19B" /><stop offset="1" stopColor="#525D57" /></linearGradient>
    <linearGradient id="smCarriage"><stop offset="0" stopColor="#C3CDC8" /><stop offset="0.14" stopColor="#5E6963" /><stop offset="1" stopColor="#3B4540" /></linearGradient>
    <linearGradient id="smPad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7C8882" /><stop offset="0.14" stopColor="#4C5751" /><stop offset="0.75" stopColor="#343D38" /><stop offset="1" stopColor="#222925" /></linearGradient>
    <radialGradient id="smPlate" cx="0.36" cy="0.26" r="0.9"><stop offset="0" stopColor="#8D9993" /><stop offset="0.5" stopColor="#5E6963" /><stop offset="1" stopColor="#3A433E" /></radialGradient>
    <radialGradient id="smCap" cx="0.35" cy="0.3"><stop offset="0" stopColor="#FFFFFF" /><stop offset="0.5" stopColor="#B3BEB8" /><stop offset="1" stopColor="#4C5751" /></radialGradient>
    <radialGradient id="chestGlow"><stop offset="0" stopColor={LIME} stopOpacity="0.95" /><stop offset="0.45" stopColor={LIME} stopOpacity="0.55" /><stop offset="1" stopColor={LIME} stopOpacity="0" /></radialGradient>
    <clipPath id="smTrunk"><path d="M-42 -10 C-52 22 -40 52 -39 84 C-40 124 -56 158 -50 196 C-46 226 -26 240 2 240 C28 240 42 226 50 202 C60 174 56 146 47 122 C41 96 42 50 42 -10 Z" /></clipPath>
    {[['armShadow', 0.5], ['armShadow0', 0.3]].map(([id, o]) => (
      <filter key={id} id={id as string} x="-30%" y="-30%" width="160%" height="160%" colorInterpolationFilters="sRGB">
        <feDropShadow dx={1.5} dy={3} stdDeviation={4} floodColor="#101A22" floodOpacity={o} />
      </filter>
    ))}
  </>
);

/** one large plate, 154 units across */
const Plate: React.FC = () => (
  <g>
    <circle r={77} fill="url(#smPlate)" stroke="#0B100D" strokeWidth={1.5} />
    <circle r={74.5} fill="none" stroke="#D3DDD7" strokeWidth={2.4} opacity={0.9} />
    <circle r={66} fill="none" stroke="#2A322E" strokeWidth={4} />
    <circle r={63} fill="none" stroke="#98A49E" strokeWidth={1.3} />
    {[0, 120, 240].map((d) => <path key={d} transform={`rotate(${d})`} d="M-19 -49 Q0 -56 19 -49 L15 -36 Q0 -41 -15 -36 Z" fill="#161C19" stroke="#98A49E" strokeWidth={1.3} strokeLinejoin="round" />)}
    <circle r={28} fill="#454F4A" stroke="#C3CEC8" strokeWidth={2} />
    <circle r={20} fill="#2A322E" stroke="#8D9993" strokeWidth={1.4} />
  </g>
);

export type PressProps = {
  k: number;
  rep: number;
  /** screen position of the bar line and of the floor, px per unit */
  x: number;
  floor: number;
  z: number;
  /** 0..1 lime light on the upper chest */
  glow?: number;
  /** drawn behind the athlete and the plate, in front of the rail (screen px) */
  behind?: React.ReactNode;
};
/** chest point in screen px, for the lines of the chest circle */
export const chestPoint = ({k, x, floor, z}: Pick<PressProps, 'k' | 'x' | 'floor' | 'z'>): P2 => {
  const p = solvePress(k, 0).at(180, 52);
  return {x: x + z * p.x, y: floor + z * p.y};
};
export const RAIL = 662;

export const SmithPress: React.FC<PressProps> = ({k, rep, x, floor, z, glow = 0, behind}) => {
  const s = solvePress(k, rep);
  const {hip, at} = s;
  const BACK = -49; // surface of the backrest
  const THICK = 33;
  const seatTilt = lerp(0, 11, k);
  const H = -RAIL;
  const line = {stroke: '#0B100D', strokeWidth: 1.5};
  const bar = (a: P2, b: P2, w: number) => (
    <g>
      <path d={`M${a.x} ${a.y} L${b.x} ${b.y}`} stroke="#0B100D" strokeWidth={w + 3} />
      <path d={`M${a.x} ${a.y} L${b.x} ${b.y}`} stroke="#727E78" strokeWidth={w} />
      <path d={`M${a.x - w * 0.36} ${a.y} L${b.x - w * 0.36} ${b.y}`} stroke="#D3DDD7" strokeWidth={2.2} opacity={0.85} />
    </g>
  );
  const hinge = at(lerp(60, 44, k), BACK - THICK + 6);
  const mid = at(228, BACK - THICK + 3);
  const footL = hip.x - lerp(250, 196, k);
  const seatX = hip.x + 34;
  const pad = {fill: 'url(#smPad)', stroke: '#0B100D', strokeWidth: 1.5};
  const far = {x: 9, y: 4};
  const move = (p: P2) => ({x: p.x + far.x, y: p.y + far.y});
  const hand = {x: 0, y: s.bar};
  const holes = Math.floor((RAIL - 90) / 34);
  return (
    <g>
      <g transform={`translate(${x} ${floor}) scale(${z})`}>
        <ellipse cx={30} cy={5} rx={290} ry={12} fill="#000" opacity={0.7} filter="url(#soft)" />
        {/* one solid rail */}
        <rect x={-19} y={H} width={38} height={RAIL - 6} rx={5} fill="url(#smRail)" {...line} />
        {Array.from({length: holes}, (_, i) => <rect key={i} x={-5} y={H + 34 + i * 34} width={10} height={15} rx={5} fill="#1B221E" stroke="#C3CEC8" strokeWidth={1} />)}
        <rect x={-62} y={-20} width={124} height={13} rx={4} fill="url(#smTop)" {...line} />
        {/* sliding carriage with the safety hook */}
        <g transform={`translate(0 ${s.bar})`}>
          <rect x={-29} y={-58} width={58} height={198} rx={9} fill="url(#smCarriage)" {...line} />
          <rect x={-29} y={-58} width={58} height={198} rx={9} fill="none" stroke="#C3CEC8" strokeWidth={1.4} opacity={0.6} />
          {[94, 124].map((y) => <circle key={y} cy={y} r={7} fill="#97A39D" stroke="#1B221E" strokeWidth={2} />)}
          <path d="M-27 92 H-45 V114 C-45 127 -63 127 -63 114 V104" fill="none" stroke="#0B100D" strokeWidth={13} strokeLinecap="round" strokeLinejoin="round" />
          <path d="M-27 92 H-45 V114 C-45 127 -63 127 -63 114 V104" fill="none" stroke="#B4C0BA" strokeWidth={9.5} strokeLinecap="round" strokeLinejoin="round" />
        </g>
      </g>
      {behind}
      <g transform={`translate(${x} ${floor}) scale(${z})`}>
        <g transform={`translate(0 ${s.bar})`}>
          <circle cx={3} cy={5} r={77} fill="#000" opacity={0.45} filter="url(#soft)" />
          <Plate />
        </g>
        {/* bench: solid legs, thick seat and backrest */}
        {bar({x: footL, y: -10}, mid, 17)}
        {bar({x: seatX, y: -10}, {x: seatX, y: hip.y - BACK + 24}, 22)}
        {bar(hinge, {x: seatX, y: hip.y - BACK + 72}, 14)}
        <rect x={footL - 24} y={-18} width={seatX - footL + 60} height={13} rx={3} fill="url(#smTop)" {...line} />
        {[footL - 26, seatX + 6].map((fx) => <rect key={fx} x={fx} y={-11} width={38} height={11} rx={4} fill="#2A322E" stroke="#98A49E" strokeWidth={1} />)}
        <g transform={`translate(${at(0, BACK).x} ${at(0, BACK).y}) rotate(${44 * k})`}>
          <rect x={-368} y={0} width={lerp(362, 350, k)} height={THICK} rx={13} {...pad} />
          <path d={`M-355 2 H${lerp(-18, -30, k)}`} stroke="#CBD6D0" strokeWidth={2} opacity={0.75} strokeLinecap="round" />
        </g>
        <g transform={`translate(${hip.x} ${hip.y}) rotate(${-seatTilt})`}>
          <rect x={lerp(-4, -20, k)} y={-BACK} width={lerp(100, 122, k)} height={THICK} rx={13} {...pad} />
          <path d={`M${lerp(10, -6, k)} ${-BACK + 2} H${lerp(84, 90, k)}`} stroke="#CBD6D0" strokeWidth={2} opacity={0.75} strokeLinecap="round" />
        </g>
        <Mannequin2D
          pose={s.pose}
          activation={0}
          neck="M-25 -26 C-22 0 -25 22 -38 68 L22 60 C19 20 24 -4 34 -22 Z"
          chest={glow ? <g clipPath="url(#smTrunk)" opacity={glow}><ellipse cx={44} cy={188} rx={50} ry={46} fill="url(#chestGlow)" /></g> : undefined}
          arms={{
            near: <PressArm shoulder={s.shoulder} elbow={s.elbow} hand={hand} su={s.su} sf={s.sf} />,
            far: <PressArm shoulder={move(s.shoulder)} elbow={move(s.elbow)} hand={move(hand)} su={s.su} sf={s.sf} far />,
          }}
        />
        {/* end of the bar in the fist */}
        <g transform={`translate(0 ${s.bar})`}>
          <circle r={11} fill="#1B221E" opacity={0.5} />
          <circle r={9} fill="url(#smCap)" stroke="#1A201D" strokeWidth={1.4} />
          <circle r={3} fill="#39433D" />
        </g>
      </g>
    </g>
  );
};

