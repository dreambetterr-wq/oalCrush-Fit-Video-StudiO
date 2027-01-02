import React from 'react';
import {staticFile} from 'remotion';
import {C, Mannequin2D, along, solve, type P2, type Pose2D} from '../../mannequin2d/Mannequin2D';
import {lerp} from '../../mannequin2d/solid';
import {Base, Board, Fist, Post} from '../curls/flat/Figures';
import {FLEX, LEANS, RF, SPINE, VL, patella, rfAt, rfLine, vlAt} from './thigh';

/**
 * The flat mannequin on a leg extension machine, side view, facing +x; origin:
 * the floor under the hips. i = 0 upright, 1 leaning back. The thigh never
 * moves, the knee is the pivot of the lever. flex: 110 bent .. 0 straight.
 */
export const HIP: P2 = {x: 0, y: -232};
const rad = Math.PI / 180;
const GRIP: P2 = {x: -32, y: HIP.y + 62};
export const seatPose = (i: number, flex: number, breath = 0): Pose2D => {
  const lean = LEANS[i];
  const shoulder = along(HIP, 180 - lean, 212);
  const [dx, dy] = [GRIP.x - shoulder.x, GRIP.y - shoulder.y];
  const [U, F] = [138, 140];
  const d = Math.min(U + F - 0.5, Math.hypot(dx, dy));
  const upper = Math.atan2(dx, dy) / rad - Math.acos((U * U + d * d - F * F) / (2 * U * d)) / rad;
  const e = along(shoulder, upper, U);
  const arm = {upper, elbow: Math.atan2(GRIP.x - e.x, GRIP.y - e.y) / rad - upper};
  const shin = 90 - flex;
  const leg = {thigh: 90, shin, foot: -shin + 12};
  return {lean, hip: HIP, nearLeg: leg, farLeg: leg, nearArm: arm, farArm: arm, head: lean * 0.55 + breath};
};

const STACK = -196;
const Frame: React.FC<{i: number; flex: number}> = ({i, flex}) => {
  const lean = LEANS[i];
  const lift = 62 * (1 - flex / 110);
  const knee = along(HIP, 90, 186);
  const shin = 90 - flex;
  return (
    <g>
      {/* weight stack behind the seat */}
      <rect x={STACK - 50} y={-262} width={100} height={244} rx={4} fill="#060908" stroke="#070A08" strokeWidth={3} />
      {[-30, 30].map((x) => <rect key={x} x={STACK + x - 3} y={-256} width={6} height={236} fill="url(#fbSteel)" />)}
      {Array.from({length: 9}, (_, n) => { const y = -34 - 14 * n - (n > 2 ? lift : 0); return <rect key={n} x={STACK - 41} y={y} width={82} height={12.5} rx={2.5} fill="url(#fbPad)" stroke="#070A08" strokeWidth={2} />; })}
      <path d={`M${STACK} -258 V${-148 - lift}`} stroke="#A9B5AE" strokeWidth={4} />
      {[-54, 54].map((x) => <rect key={x} x={STACK + x - 7} y={-270} width={14} height={254} fill="url(#fbSteel)" stroke="#070A08" strokeWidth={2.5} />)}
      <rect x={STACK - 64} y={-278} width={128} height={16} rx={4} fill="url(#fbPad)" stroke="#070A08" strokeWidth={2.5} />
      <Base x0={-262} x1={84} />
      {/* seat post, arm to the pivot, holder of the back pad */}
      <Post a={{x: 24, y: HIP.y + 72}} b={{x: 24, y: -18}} w={24} />
      <Post a={{x: 24, y: HIP.y + 104}} b={{x: knee.x, y: knee.y + 4}} w={20} />
      <Post a={along(HIP, 180 - lean, i ? 130 : 110, 84)} b={{x: i ? -60 : -66, y: HIP.y + 84}} w={17} />
      <Post a={{x: -84, y: HIP.y + 86}} b={{x: 34, y: HIP.y + 86}} w={18} />
      <Board a={along(HIP, 180 - lean, 292, 49)} deg={-lean} len={304} thick={31} />
      <Board a={{x: -58, y: HIP.y + 51}} deg={97} len={172} thick={31} />
      {/* lever: turns round the knee, runs along the front of the shin */}
      <Post a={along(knee, shin, 6, 31)} b={along(knee, shin, 150, 40)} w={15} />
      <circle cx={knee.x} cy={knee.y} r={37} fill="url(#lxHub)" stroke="#070A08" strokeWidth={3} />
      <circle cx={knee.x} cy={knee.y} r={31} fill="none" stroke="#0A0E0C" strokeOpacity={0.5} strokeWidth={2} />
    </g>
  );
};
const Roller: React.FC<{flex: number}> = ({flex}) => {
  const p = along(along(HIP, 90, 186), 90 - flex, 146, 38);
  return <g transform={`translate(${p.x} ${p.y})`} stroke="#070A08"><circle r={21} fill="url(#lxPad)" strokeWidth={3} /><circle r={7} fill="#AEB9B3" strokeWidth={2.5} /></g>;
};

export const MachineDefs: React.FC = () => (
  <>
    <linearGradient id="lxHub" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#DCE4E0" /><stop offset="1" stopColor="#66726B" /></linearGradient>
    <radialGradient id="lxPad" cx="0.38" cy="0.3"><stop offset="0" stopColor="#66736B" /><stop offset="0.6" stopColor="#323C36" /><stop offset="1" stopColor="#161C19" /></radialGradient>
    <linearGradient id="lxBone" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FBF8EE" /><stop offset="0.5" stopColor="#E2DCCB" /><stop offset="1" stopColor="#9F9A89" /></linearGradient>
    <linearGradient id="lxTopG" gradientUnits="userSpaceOnUse" x1="0" y1="70" x2="0" y2="116"><stop offset="0" stopColor="#fff" /><stop offset="1" stopColor="#000" /></linearGradient>
    <mask id="lxTop" maskUnits="userSpaceOnUse" x="-150" y="-100" width="300" height="400"><rect x={-150} y={-100} width={300} height={400} fill="url(#lxTopG)" /></mask>
  </>
);

// ── muscles, in thigh coordinates ───────────────────────────────────────
const Cell: React.FC<{name: string; s: {n: number; cols: number; box: number}; k: number; at: P2; o?: number}> = ({name, s, k, at, o = 1}) => (
  <svg x={at.x - s.box / 2} y={at.y - s.box / 2} width={s.box} height={s.box} viewBox={`${(k % s.cols) * s.box} ${Math.floor(k / s.cols) * s.box} ${s.box} ${s.box}`} opacity={o}>
    <image href={staticFile(`textures/${name}.webp`)} width={s.cols * s.box} height={Math.ceil(s.n / s.cols) * s.box} />
  </svg>
);
const glow = (p: number) => ({filter: `brightness(${1.02 + 0.34 * p}) saturate(${1 + 0.2 * p})`});
const Rectus: React.FC<{i: number; flex: number; pulse: number; /** extra light on the half near the hip */ top?: number}> = ({i, flex, pulse, top = 0}) => {
  const f = Math.min(FLEX.n - 1.001, Math.max(0, ((flex - FLEX.from) / (FLEX.to - FLEX.from)) * (FLEX.n - 1)));
  const n = Math.floor(f);
  const pic = <><Cell name="rf" s={RF} k={i * FLEX.n + n} at={rfAt} />{f - n > 0.02 ? <Cell name="rf" s={RF} k={i * FLEX.n + n + 1} at={rfAt} o={f - n} /> : null}</>;
  const l = rfLine(i, flex), q = l.at(0.28);
  return (
    <g>
      <g style={{filter: `brightness(${(1.02 + 0.3 * pulse - 0.24 * top).toFixed(3)}) saturate(${1 + 0.2 * pulse})`}}>{pic}</g>
      {top > 0 ? <g opacity={top}><ellipse cx={q.x} cy={q.y} rx={24} ry={52} fill="#FF3B3B" opacity={0.3 + 0.3 * pulse} filter="url(#glow)" /><g mask="url(#lxTop)" style={{filter: `brightness(${1.45 + 0.35 * pulse}) saturate(1.15)`}}>{pic}</g></g> : null}
    </g>
  );
};

const Bones: React.FC<{i: number; flex: number; k: number; line: number; pulse: number}> = ({i, flex, k, line, pulse}) => {
  const p = patella(flex);
  const l = rfLine(i, flex);
  const bone = {fill: 'url(#lxBone)', stroke: '#6F6B5E', strokeWidth: 1.6, strokeLinejoin: 'round' as const};
  // the length, on a line next to the muscle
  const n = {x: (l.e.y - l.o.y) / l.len, y: -(l.e.x - l.o.x) / l.len};
  const off = 40;
  const [a, b] = [{x: l.o.x + n.x * off, y: l.o.y + n.y * off}, {x: l.e.x + n.x * off, y: l.e.y + n.y * off}];
  const to = {x: lerp(a.x, b.x, line), y: lerp(a.y, b.y, line)};
  const c = i ? '#B5FF3A' : '#DCE5E0';
  const thigh = `translate(${HIP.x} ${HIP.y}) rotate(-90)`;
  return (
    <g opacity={k}>
      <g transform={thigh}>
        {/* femur: head, neck, outer knob, shaft, rounded end */}
        <path d="M6 -12 C-4 -16 -13 -8 -12 2 C-13 6 -17 6 -23 7 C-31 9 -32 20 -28 30 C-24 40 -17 46 -15 60 C-12 92 -10 124 -13 148 C-15 162 -24 170 -25 184 C-26 200 -14 210 2 208 C18 207 27 197 24 183 C22 170 10 162 8 148 C4 120 2 92 1 62 C1 44 6 30 8 18 C16 12 16 -6 6 -12 Z" {...bone} />
        <path d="M-20 24 C-13 40 -8 52 -7 72 C-5 100 -4 124 -6 148" fill="none" stroke="#8A8574" strokeWidth={2} opacity={0.5} strokeLinecap="round" />
      </g>
      <g transform={`translate(${HIP.x} ${HIP.y}) rotate(${LEANS[i]}) scale(1 -1)`}>
        <path d="M19 23 C20 27 25 28 25 33 C25 38 21 41 24 47 C27 53 40 56 39 65 C38 86 12 99 -14 94 C-38 89 -52 72 -48 56 C-46 47 -36 46 -35 36 C-34 24 -24 20 -25 8 C-26 -4 -37 -8 -39 -20 C-41 -38 -31 -52 -17 -50 C-4 -48 2 -40 13 -36 C24 -32 38 -28 38 -16 C37 -6 25 -6 21 3 C18 10 17 17 19 23 Z M-14 -22 C-20 -28 -20 -38 -12 -38 C-2 -38 12 -30 12 -24 C10 -17 -6 -15 -14 -22 Z" fillRule="evenodd" {...bone} />
        <path d="M-40 62 C-22 78 10 78 32 62 M-22 44 C-12 52 6 50 16 38" fill="none" stroke="#8A8574" strokeWidth={2} opacity={0.45} strokeLinecap="round" />
        <circle r={19} fill="#B9B4A3" stroke="#6F6B5E" strokeWidth={1.6} />
      </g>
      <g transform={thigh}>
        <circle r={14.5} cx={0} cy={0} {...bone} />
        <g transform={`translate(${p.x} ${p.y}) rotate(${p.deg})`}><path d="M-6 -13 C2 -17 9 -10 10 0 C10 9 4 16 -2 15 C-7 12 -9 -6 -6 -13 Z" {...bone} /></g>
        <Rectus i={i} flex={flex} pulse={pulse} />
        {[l.o, l.e].map((q, m) => <circle key={m} cx={q.x} cy={q.y} r={4.2} fill="#FFF8E6" stroke="#5B1512" strokeWidth={1.8} />)}
        {line > 0.001 ? (
          <>
          <path d={`M${a.x} ${a.y}L${to.x} ${to.y}M${a.x - n.x * 7} ${a.y - n.y * 7}L${a.x + n.x * 7} ${a.y + n.y * 7}`} stroke="#07100B" strokeWidth={7} strokeLinecap="round" />
          <g stroke={c} strokeWidth={2.6} strokeLinecap="round" fill="none">
            <path d={`M${a.x} ${a.y}L${to.x} ${to.y}`} />
            <path d={`M${a.x - n.x * 7} ${a.y - n.y * 7}L${a.x + n.x * 7} ${a.y + n.y * 7}`} />
            {line > 0.98 ? <path d={`M${b.x - n.x * 7} ${b.y - n.y * 7}L${b.x + n.x * 7} ${b.y + n.y * 7}`} /> : null}
            <path d={`M${l.o.x + n.x * 9} ${l.o.y + n.y * 9}L${a.x - n.x * 9} ${a.y - n.y * 9}${line > 0.98 ? `M${l.e.x + n.x * 12} ${l.e.y + n.y * 12}L${b.x - n.x * 9} ${b.y - n.y * 9}` : ''}`} strokeWidth={1.5} strokeDasharray="3 5" opacity={0.7} />
          </g>
          </>
        ) : null}
      </g>
    </g>
  );
};

export type Show = {dim: number; vl: number; rf: number; xray: number; line: number; pulse: number};
export const LegExtension: React.FC<{i: number; flex: number; breath?: number} & Show> = ({i, flex, breath = 0, dim, vl, rf, xray, line, pulse}) => {
  const pose = seatPose(i, flex, breath);
  const j = solve(pose);
  const light = (b: number) => ({filter: `brightness(${(0.999 * b * (1 - 0.7 * dim)).toFixed(3)})`});
  return (
    <g>
      <g style={light(1 - 0.72 * xray)}><Frame i={i} flex={flex} /></g>
      <g style={light(1 - 0.68 * xray)}>
        <Mannequin2D
          pose={pose}
          activation={0}
          muscle={<g />}
          roundAnkles
          whiteFarArm
          farShift={{x: 7, y: -3}}
          neck="M-25 -26 C-22 0 -21 16 -12 52 L22 52 C19 20 24 -4 34 -22 Z"
          hands={{near: <Fist p={j.near.wrist} deg={j.near.foreDeg} />, far: <g />}}
          quads={{far: null, near: (
            <>
              {vl > 0.01 ? <g opacity={vl} style={glow(pulse)}><Cell name="vl" s={VL} k={0} at={vlAt} /></g> : null}
              {rf > 0.01 ? <g opacity={rf}><Rectus i={i} flex={flex} pulse={pulse} top={1} /></g> : null}
            </>
          )}}
          held={<><Post a={{x: GRIP.x, y: GRIP.y + 4}} b={{x: GRIP.x + 8, y: HIP.y + 92}} w={12} /><rect x={GRIP.x - 30} y={GRIP.y - 8} width={60} height={15} rx={7} fill="url(#fbPad)" stroke="#070A08" strokeWidth={2.5} /></>}
        />
        <Roller flex={flex} />
      </g>
      {xray > 0.01 ? <Bones i={i} flex={flex} k={xray} line={line} pulse={pulse} /> : null}
    </g>
  );
};
export {C, SPINE};
