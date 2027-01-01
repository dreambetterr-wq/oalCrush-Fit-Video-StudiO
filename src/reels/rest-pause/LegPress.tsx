import React from 'react';
import {along, legTo, Mannequin2D, solve, type P2, type Pose2D} from '../../mannequin2d/Mannequin2D';
import {Base, Board, Fist, Post} from '../curls/flat/Figures';

/**
 * The flat mannequin on a 45 degree leg press, side view. Same units and rule
 * as the other flat figures: it faces +x, the parent group mirrors it, the
 * origin is the floor under the hips.
 * push: 0 = knees bent, 1 = legs long but not locked.
 */
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const RAIL = 135; // direction of the sled: 45 degrees up
const LEAN = -39;
const HIP: P2 = {x: 0, y: -176};
const NEAR = {bent: 244, long: 356}; // hip to ankle, along the sled
const FOOT = 16; // the feet are a little lower on the platform than the hips
/** a point of the sled: u along the rail from the hip, v toward the floor side */
const at = (u: number, v: number): P2 => along(HIP, RAIL, u, -v);

export const pressPose = (push: number): Pose2D => {
  const leg = {...legTo(HIP, at(lerp(NEAR.bent, NEAR.long, push), FOOT)), foot: RAIL * -1};
  return {lean: LEAN, hip: HIP, nearLeg: leg, farLeg: leg, nearArm: {upper: 20, elbow: 42}, farArm: {upper: 20, elbow: 42}, head: -12};
};

// ── thigh muscle, in the frame of the thigh (origin hip, +y to the knee, front +x) ──
const Y0 = 26, Y1 = 170;
const edge = (m: number, a = 0, z = 1) => Array.from({length: 41}, (_, i) => {
  const u = lerp(a, z, i / 40);
  const s = Math.sin(Math.PI * u ** 0.9);
  return `${(17 + 5 * s - 7 * u + m * 25 * s ** 0.75).toFixed(2)} ${lerp(Y0, Y1, u).toFixed(2)}`;
});
const SHAPE = `M${edge(1).join('L')}L${edge(-1).reverse().join('L')}Z`;
/** work: 0 resting .. 1 pushing */
export const Quad: React.FC<{work: number}> = ({work}) => (
  <g>
    <path d={SHAPE} fill="#FF3B3B" stroke="#0A0C0F" strokeWidth={3} strokeLinejoin="round" paintOrder="stroke" style={{filter: `brightness(${(0.8 + 0.2 * work).toFixed(3)})`}} />
    <g fill="none" stroke="#FFB0B0" strokeWidth={1.8} strokeLinecap="round" opacity={0.45 + 0.35 * work}>{[-0.6, -0.2, 0.2, 0.6].map((m) => <path key={m} d={`M${edge(m, 0.1, 0.9).join('L')}`} />)}</g>
  </g>
);

export const PressDefs: React.FC = () => (
  <>
    <linearGradient id="lpPlate" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#E8EEEB" /><stop offset="0.5" stopColor="#AEB9B3" /><stop offset="1" stopColor="#6B7770" /></linearGradient>
    <linearGradient id="lpFace" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#7E8A84" /><stop offset="1" stopColor="#CBD4CF" /></linearGradient>
  </>
);
export const Disc: React.FC<{p: P2; r: number}> = ({p, r}) => (
  <g transform={`translate(${p.x} ${p.y})`} stroke="#070A08">
    <circle r={r} fill="url(#lpPlate)" strokeWidth={3} />
    <circle r={r * 0.78} fill="url(#lpFace)" strokeWidth={2} strokeOpacity={0.55} />
    <circle r={r * 0.34} fill="url(#lpPlate)" strokeWidth={2.5} />
    <circle r={r * 0.15} fill="#F4F8F6" strokeWidth={2.5} />
  </g>
);

const RAIL_V = 112; // the rails run under the legs
/** how far the floor is raised in the low version of the machine */
export const LOW = 70;
const Frame: React.FC<{low?: boolean}> = ({low}) => (low ? (
  <g>
    <g transform={`translate(0 ${-LOW})`}><Base x0={-176} x1={362} /></g>
    <Post a={at(376, RAIL_V)} b={{x: at(376, RAIL_V).x, y: -16 - LOW}} w={20} />
    <Post a={at(-36, RAIL_V)} b={at(402, RAIL_V)} w={22} />
    <Post a={{x: -118, y: -262}} b={{x: -118, y: -16 - LOW}} w={18} />
    <Board a={along(HIP, 180 - LEAN, 290, 41)} deg={-LEAN} len={250} thick={30} />
    <Board a={{x: -34, y: -129}} deg={98} len={118} thick={28} />
  </g>
) : (
  <g>
    <Base x0={-176} x1={374} />
    {/* rail and its two legs */}
    <Post a={at(388, RAIL_V)} b={{x: at(388, RAIL_V).x, y: -16}} w={20} />
    <Post a={at(-110, RAIL_V)} b={at(414, RAIL_V)} w={22} />
    {/* seat frame */}
    <Post a={{x: -118, y: -262}} b={{x: -118, y: -16}} w={18} />
    <Post a={{x: 20, y: -112}} b={{x: 20, y: -16}} w={18} />
    <Board a={along(HIP, 180 - LEAN, 290, 41)} deg={-LEAN} len={250} thick={30} />
    <Board a={{x: -34, y: -129}} deg={98} len={118} thick={28} />
  </g>
));
/** sled: platform for the feet, arm to the rail, plates on their horn */
const Sled: React.FC<{u: number; front?: boolean; low?: boolean}> = ({u, front, low}) => {
  const plate = low ? at(u + 80, 52) : at(u + 106, -14);
  const R = low ? 56 : 62;
  if (front) return <><Disc p={plate} r={R} /></>;
  return (
    <g>
      <Disc p={{x: plate.x + 15, y: plate.y - 9}} r={R} />
      <Post a={at(u + 36, -12)} b={at(u + (low ? 78 : 128), -12)} w={30} />
      <Post a={at(u + 40, 40)} b={at(u + 40, RAIL_V + 6)} w={26} />
      <Post a={at(u + 100, -10)} b={at(u + 52, RAIL_V - 4)} w={20} />
      <Post a={at(u - 8, RAIL_V)} b={at(u + 66, RAIL_V)} w={36} />
      <Board a={at(u + 30, low ? -72 : -106)} deg={RAIL - 90} len={low ? 180 : 214} thick={18} />
    </g>
  );
};

export const LegPress: React.FC<{push: number; work?: number; breath?: number; dim?: number; /** shorter legs under the machine, plates closer to the rail */ low?: boolean}> = ({push, work = 1, breath = 0.5, dim = 0, low}) => {
  const pose = pressPose(push);
  pose.head = (pose.head ?? 0) + (breath - 0.5) * 1.5;
  const j = solve(pose);
  const u = lerp(NEAR.bent, NEAR.long, push);
  const grip = j.near.hand;
  return (
    <g style={{filter: `brightness(${(0.999 - 0.66 * dim).toFixed(3)})`}}>
      <Frame low={low} />
      <Sled u={u} low={low} />
      <Mannequin2D pose={pose} activation={0} muscle={<g />} roundAnkles whiteFarArm neck="M-25 -26 C-22 0 -21 16 -12 52 L22 52 C19 20 24 -4 34 -22 Z" farShift={{x: 6, y: -4}} quads={{near: <Quad work={work} />, far: null}} hands={{near: <Fist p={j.near.wrist} deg={j.near.foreDeg} />, far: <g />}}
        held={<Post a={{x: grip.x + 2, y: grip.y - 16}} b={{x: grip.x - 6, y: -112}} w={13} />} />
      <Sled u={u} front low={low} />
    </g>
  );
};
