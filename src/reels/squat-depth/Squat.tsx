import React from 'react';
import {C, Mannequin2D, SHORTS_HEM, along, legTo, solve, type P2, type Pose2D} from '../../mannequin2d/Mannequin2D';
import {lerp} from '../../mannequin2d/solid';
import {Fist} from '../curls/flat/Figures';
import {Disc} from '../rest-pause/LegPress';
import {GlowSheet, Quad} from '../../mannequin2d/GlowMuscle';
import {gluteAt} from './fields';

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
/** hinge: the shin is this many degrees ahead (+) or behind (-): hips first on the way down, knees first out of the bottom */
export const squat = (knee: number, hinge = 0): SquatState => {
  const s = shinLean(knee) + hinge;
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

/** the leg of the shorts from the fold of the hip on: in a deep squat it lies over the waistband */
const FRONT_LEG = 'M-48 106 C-52 86 -54 66 -53 44 C-30 20 8 8 50 6 C53 34 52 70 47 104 C22 115 -18 116 -48 106 Z';

export type Muscle = 'quads' | 'glutes';
export const SquatSide: React.FC<{knee: number; muscle?: Muscle; pulse?: number; on?: number; hinge?: number}> = ({knee, muscle, pulse = 0, on = 1, hinge = 0}) => {
  const s = squat(knee, hinge);
  const j = solve(s.pose);
  const seat = gluteAt(knee, hinge);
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
        quads={fold > 0 || muscle === 'quads' ? {near: <>{fold > 0 ? <g filter="url(#m2d-vol)" opacity={fold}><path d={FRONT_LEG} fill={C.shorts} /><path d={SHORTS_HEM} fill="none" stroke="#4A525D" strokeWidth={2} /></g> : null}{muscle === 'quads' ? <Quad red={on} pulse={pulse} /> : null}</>, far: null} : undefined}
        held={muscle === 'glutes' ? <g transform={`translate(${seat.x} ${seat.y}) rotate(${hinge * 0.5})`} opacity={on}><GlowSheet name="glute" knee={knee} pulse={pulse} /></g> : undefined}
      />
      <Disc p={s.bar} r={60} />
    </g>
  );
};
