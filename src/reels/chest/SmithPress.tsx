import React from 'react';
import {staticFile} from 'remotion';
import {ART, legTo, Mannequin2D, type P2, type Pose2D} from '../../mannequin2d/Mannequin2D';

const LIME = '#8CF046';
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const rad = Math.PI / 180;

/**
 * Smith machine press, side view, in mannequin units (floor y = 0, the bar
 * runs on x = 0). k: 0 = flat bench, 1 = backrest at 44 degrees.
 * rep: 0 = bar on the chest, 1 = arms nearly straight.
 *
 * The bar can only move up and down, so everything is solved from it: the bar
 * touches the chest at the bottom, the elbow stays below the bar (forearm
 * vertical in this view) and the hands are wider than the shoulders. The two
 * arm bones keep their real length in 3D; only their visible length changes.
 */
const UP = 138;
const FORE = 144; // elbow to the middle of the hand
const BAR = 7;
export const solvePress = (k: number, rep: number) => {
  const a = 44 * k * rad;
  const T = {x: -Math.cos(a), y: -Math.sin(a)}; // hip to head
  const N = {x: Math.sin(a), y: -Math.cos(a)}; // out of the chest
  const hipY = -lerp(203, 176, k);
  const touch = lerp(152, 181, k); // where on the trunk the bar lands
  const off = lerp(57, 55, k) + BAR;
  const hip = {x: -(touch * T.x + off * N.x), y: hipY};
  const low = hipY + touch * T.y + off * N.y;
  const shoulder = {x: hip.x + 212 * T.x, y: hip.y + 212 * T.y};
  const dx = -shoulder.x;
  const side = Math.sqrt(UP ** 2 - dx ** 2); // upper arm seen from the head end
  const vis = lerp(1, 0.9, k); // forearm at the bottom
  const dyLow = low + FORE * vis - shoulder.y;
  const wide = Math.sqrt(Math.max(0, side ** 2 - dyLow ** 2)) + FORE * Math.sqrt(1 - vis ** 2);
  const top = shoulder.y - Math.sqrt((lerp(0.985, 0.972, k) * (side + FORE)) ** 2 - wide ** 2);
  const y = lerp(low, top, rep);
  // elbow: two links in the plane across the body
  const h = y - shoulder.y;
  const d = Math.hypot(h, wide);
  const c = (side ** 2 + d ** 2 - FORE ** 2) / (2 * d);
  const e = Math.sqrt(Math.max(0, side ** 2 - c ** 2));
  const elbowY = shoulder.y + (h * c) / d + (wide * e) / d;
  const upper = Math.atan2(dx, elbowY - shoulder.y) / rad;
  const arm = {upper, elbow: 180 - upper, su: Math.hypot(dx, elbowY - shoulder.y) / UP, sf: (elbowY - y) / FORE};
  const ankle = hip.x + lerp(166, 176, k);
  const pose: Pose2D = {
    lean: -90 + 44 * k,
    hip,
    nearLeg: legTo(hip, {x: ankle, y: -30}),
    farLeg: legTo(hip, {x: ankle + 26, y: -30}),
    nearArm: arm,
    farArm: arm,
    head: lerp(-3, 2, k),
  };
  return {pose, bar: y, elbow: elbowY, low, top, T, N, hip, shoulder};
};

export const SmithDefs: React.FC = () => (
  <>
    <linearGradient id="smPost"><stop offset="0" stopColor="#69766E" /><stop offset="0.2" stopColor="#3A443E" /><stop offset="1" stopColor="#161C19" /></linearGradient>
    <linearGradient id="smBeam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6C7971" /><stop offset="0.22" stopColor="#39433D" /><stop offset="1" stopColor="#151A17" /></linearGradient>
    <linearGradient id="smRod"><stop offset="0" stopColor="#47524C" /><stop offset="0.38" stopColor="#E3EBE6" /><stop offset="0.65" stopColor="#87938C" /><stop offset="1" stopColor="#252C28" /></linearGradient>
    <linearGradient id="smPad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#4B5650" /><stop offset="0.16" stopColor="#2C342F" /><stop offset="1" stopColor="#0E1210" /></linearGradient>
    <radialGradient id="smPlate" cx="0.36" cy="0.28" r="0.85"><stop offset="0" stopColor="#66736B" /><stop offset="0.45" stopColor="#333C37" /><stop offset="1" stopColor="#111613" /></radialGradient>
    <radialGradient id="smCap" cx="0.35" cy="0.3"><stop offset="0" stopColor="#FFFFFF" /><stop offset="0.5" stopColor="#B3BEB8" /><stop offset="1" stopColor="#4C5751" /></radialGradient>
    <clipPath id="smChest"><rect x={0} y={100} width={80} height={130} /></clipPath>
  </>
);

const Plate: React.FC<{r: number}> = ({r}) => (
  <g>
    <circle r={r} fill="url(#smPlate)" stroke="#060907" strokeWidth={2} />
    <circle r={r - 3.5} fill="none" stroke="#93A099" strokeWidth={1.6} opacity={0.75} />
    <circle r={r * 0.72} fill="none" stroke="#0A0E0B" strokeWidth={4} />
    <circle r={r * 0.72 - 2.6} fill="none" stroke="#6E7B73" strokeWidth={1} opacity={0.7} />
    {[0, 120, 240].map((d) => <path key={d} transform={`rotate(${d + 30})`} d={`M${-r * 0.2} ${-r * 0.5} Q0 ${-r * 0.63} ${r * 0.2} ${-r * 0.5} L${r * 0.15} ${-r * 0.36} Q0 ${-r * 0.44} ${-r * 0.15} ${-r * 0.36} Z`} fill="#050807" stroke="#6E7B73" strokeWidth={0.9} />)}
    <circle r={r * 0.2} fill="#0C100E" stroke="#93A099" strokeWidth={1.6} />
  </g>
);

export type PressProps = {
  k: number;
  rep: number;
  /** screen position of the bar line and of the floor, px per unit */
  x: number;
  floor: number;
  z: number;
  /** 0..1 lime light in the upper chest */
  glow?: number;
  /** height of the machine in units */
  height?: number;
};
export const SmithPress: React.FC<PressProps> = ({k, rep, x, floor, z, glow = 0, height = 640}) => {
  const s = solvePress(k, rep);
  const {hip, T, N} = s;
  const deg = 44 * k;
  const at = (u: number, n: number): P2 => ({x: hip.x + u * T.x + n * N.x, y: hip.y + u * T.y + n * N.y});
  const BACK = -49; // surface of the backrest
  const thigh = s.pose.nearLeg.thigh;
  const seatTilt = lerp(0, thigh - 90, k); // the seat follows the thighs
  const hinge = at(-4, BACK - 13);
  const mid = at(190, BACK - 24);
  const post = {x: hip.x - lerp(10, -6, k), y: -26};
  const far = {x: hip.x - lerp(270, 200, k), y: -16};
  const H = -height;
  const steel = {stroke: '#070A08', strokeWidth: 1.5};
  const tube = (a: P2, b: P2, w: number) => (
    <g>
      <path d={`M${a.x} ${a.y} L${b.x} ${b.y}`} stroke="#070A08" strokeWidth={w + 3} strokeLinecap="round" />
      <path d={`M${a.x} ${a.y} L${b.x} ${b.y}`} stroke="#36403A" strokeWidth={w} strokeLinecap="round" />
      <path d={`M${a.x - 1.5} ${a.y - 1.5} L${b.x - 1.5} ${b.y - 1.5}`} stroke="#7F8D85" strokeWidth={1.8} strokeLinecap="round" opacity={0.8} />
    </g>
  );
  const chest = (
    <g transform="translate(0 214) scale(1 -1)">
      <image href={staticFile('textures/chest/pec-side.webp')} x={0} y={0} width={64} height={92} />
      <image href={staticFile('textures/chest/pec-side-upper.webp')} x={0} y={0} width={64} height={92} opacity={glow} />
      <image href={staticFile('textures/chest/pec-side-glow.webp')} x={0} y={0} width={64} height={92} opacity={glow * (0.45 + 0.55 * rep)} />
    </g>
  );
  return (
    <g transform={`translate(${x} ${floor}) scale(${z})`}>
      <ellipse cx={0} cy={6} rx={270} ry={13} fill="#000" opacity={0.7} filter="url(#soft)" />
      {/* frame behind the athlete: feet, two posts, top beam, polished guide */}
      <rect x={-128} y={-14} width={256} height={14} rx={3} fill="url(#smBeam)" {...steel} />
      {[-104, 84].map((px) => (
        <g key={px}>
          <rect x={px} y={H + 14} width={20} height={height - 26} fill="url(#smPost)" {...steel} />
          {Array.from({length: Math.floor((height - 90) / 26)}, (_, i) => <circle key={i} cx={px + 10} cy={H + 56 + i * 26} r={3.1} fill="#040605" stroke="#5B6860" strokeWidth={0.8} />)}
        </g>
      ))}
      <rect x={-116} y={H} width={232} height={24} rx={4} fill="url(#smBeam)" {...steel} />
      <rect x={-113} y={H + 2} width={226} height={2} fill="#B9C5BE" opacity={0.7} />
      <rect x={-6} y={H + 24} width={12} height={height - 38} fill="url(#smRod)" {...steel} />
      <rect x={-17} y={H + 22} width={34} height={14} rx={3} fill="#1C231F" stroke="#77847C" strokeWidth={1.4} />
      <rect x={-17} y={-30} width={34} height={17} rx={3} fill="#1C231F" stroke="#77847C" strokeWidth={1.4} />
      {/* sleeve that slides on the guide, with the plates */}
      <g transform={`translate(0 ${s.bar})`}>
        <rect x={-14} y={-36} width={28} height={72} rx={5} fill="url(#smPost)" stroke="#8D9A92" strokeWidth={1.6} />
        <g transform="translate(3 3)"><circle r={59} fill="#000" opacity={0.5} filter="url(#soft)" /></g>
        <Plate r={58} />
        <Plate r={41} />
      </g>

      {/* bench: base, support, seat, backrest */}
      {tube({x: far.x - 24, y: far.y + 8}, {x: hip.x + 60, y: -8}, 10)}
      {tube({x: far.x, y: -10}, mid, 11)}
      {tube(post, hinge, 14)}
      {tube({x: hip.x + 40, y: -10}, {x: hip.x + 34, y: hip.y - BACK + 18}, 11)}
      {[far.x - 20, hip.x + 56].map((fx) => <rect key={fx} x={fx - 17} y={-9} width={34} height={9} rx={3} fill="#0A0D0B" stroke="#59645D" strokeWidth={1} />)}
      <g transform={`translate(${at(0, BACK).x} ${at(0, BACK).y}) rotate(${deg})`}>
        <rect x={-346} y={0} width={lerp(352, 336, k)} height={23} rx={9} fill="url(#smPad)" stroke="#060907" strokeWidth={1.6} />
        <path d={`M-338 1.6 H${lerp(-2, -18, k)}`} stroke="#8C9991" strokeWidth={1.8} opacity={0.75} />
      </g>
      <g transform={`translate(${hip.x} ${hip.y}) rotate(${-seatTilt})`}>
        <rect x={lerp(-6, -22, k)} y={-BACK} width={lerp(94, 116, k)} height={23} rx={9} fill="url(#smPad)" stroke="#060907" strokeWidth={1.6} />
        <path d={`M${lerp(4, -12, k)} ${-BACK + 1.6} H${lerp(80, 86, k)}`} stroke="#8C9991" strokeWidth={1.8} opacity={0.75} />
      </g>

      <Mannequin2D
        pose={s.pose}
        activation={0}
        muscle={<g />}
        chest={chest}
        held={null}
      />
      {/* the shoulder hides the upper chest from the side: when it lights up it shines through, but stays behind the forearm */}
      {glow > 0 ? (
        <>
          <mask id="smFore" maskUnits="userSpaceOnUse" x={-400} y={-900} width={800} height={900}>
            <rect x={-400} y={-900} width={800} height={900} fill="#fff" />
            <path transform={`translate(0 ${s.elbow}) rotate(180) scale(1 ${s.pose.nearArm.sf})`} d={ART.fore} fill="#000" stroke="#000" strokeWidth={6} />
          </mask>
          <g mask="url(#smFore)">
            <g opacity={glow} transform={`translate(${hip.x} ${hip.y}) rotate(${s.pose.lean}) scale(1 -1)`}>
              <ellipse cx={32} cy={193} rx={30} ry={17} fill={LIME} opacity={0.45} filter="url(#glow)" />
              <g transform="translate(0 214) scale(1 -1)">
                <image href={staticFile('textures/chest/pec-side-upper.webp')} x={0} y={0} width={64} height={92} />
                <image href={staticFile('textures/chest/pec-side-glow.webp')} x={0} y={0} width={64} height={92} opacity={0.45 + 0.55 * rep} />
              </g>
            </g>
          </g>
        </>
      ) : null}
      {/* end of the bar in the fist */}
      <g transform={`translate(0 ${s.bar})`}>
        <circle r={9.5} fill="#0A0E0B" opacity={0.55} />
        <circle r={7.5} fill="url(#smCap)" stroke="#1A201D" strokeWidth={1.4} />
        <circle r={2.4} fill="#39433D" />
      </g>
    </g>
  );
};
