import React from 'react';
import type {P2} from '../../mannequin2d/Mannequin2D';

const LIME = '#8CF046';
const PLATES = 12;
const PITCH = 27;
/** outer width of the frame feet and of one plate */
export const MACHINE_W = 120;
const PLATE_W = 80;
const POST = 13;
const R = 15; // wheels

export const CableMachineDefs: React.FC = () => (
  <>
    <linearGradient id="cmPost"><stop offset="0" stopColor="#59655E" /><stop offset="0.28" stopColor="#39433D" /><stop offset="1" stopColor="#161C19" /></linearGradient>
    <linearGradient id="cmBeam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6A776F" /><stop offset="0.2" stopColor="#3B453F" /><stop offset="1" stopColor="#171D1A" /></linearGradient>
    <linearGradient id="cmLight" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#EEF2EF" /><stop offset="0.25" stopColor="#C2CAC5" /><stop offset="1" stopColor="#8B9690" /></linearGradient>
    <linearGradient id="cmDark" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#66716B" /><stop offset="0.25" stopColor="#434C47" /><stop offset="1" stopColor="#2A312D" /></linearGradient>
    <linearGradient id="cmRod"><stop offset="0" stopColor="#4C5751" /><stop offset="0.4" stopColor="#B4BEB8" /><stop offset="1" stopColor="#3C4640" /></linearGradient>
  </>
);

const Wheel: React.FC<P2 & {turn: number; r?: number}> = ({x, y, turn, r = R}) => (
  <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${r / R})`}>
    <circle r={R + 1.5} fill="#0B0F0D" stroke="#77847C" strokeWidth={2.5} />
    <path d="M0 -10 V10 M-10 0 H10" stroke="#77847C" strokeWidth={2.5} />
    <circle r={4} fill="#C2CAC5" />
  </g>
);

/**
 * Complete cable machine. `side` 1: the athlete stands on its right, -1: on its left.
 * high pulley: hand -> pulley -> top wheel -> stack.
 * low pulley:  hand -> pulley -> up the front post -> top wheels -> stack.
 * Everything is drawn for side 1 and mirrored, hand and pulley are given in world units.
 */
export const CableMachine: React.FC<{x: number; side: 1 | -1; top: number; floor: number; pulley: P2; hand: P2; lift: number; used: number; high: boolean; /** opacity of everything but the pulley and the free cable (x-ray scene) */ frame?: number}> = ({x, side, top, floor, pulley, hand, lift, used, high, frame = 1}) => {
  const p = {x: (pulley.x - x) * side, y: pulley.y};
  const h = {x: (hand.x - x) * side, y: hand.y};
  const front = MACHINE_W / 2 - 4 - POST / 2; // centre line of the front post
  const wy = top + 54;
  const base = floor - 22;
  const stackTop = base - PLATES * PITCH;
  const headY = stackTop - 18 - lift;
  const turn = (lift / R) * 57.3;
  const pinY = stackTop + (used - 1) * PITCH + PITCH / 2 - 1.5 - lift;
  const cable = high
    ? `M${h.x} ${h.y} L${p.x + R} ${p.y} A${R} ${R} 0 0 0 ${p.x} ${p.y - R} L${R} ${wy - R} A${R} ${R} 0 0 0 0 ${wy} V${headY}`
    : `M${h.x} ${h.y} L${p.x + R} ${p.y} A${R} ${R} 0 0 1 ${p.x} ${p.y + R} H${front + 10} A10 10 0 0 1 ${front} ${p.y + R - 10} V${wy + 4} A${front / 2} ${front / 2} 0 0 0 0 ${wy + 4} V${headY}`;
  // the part from the hand to the pulley
  const free = `M${h.x} ${h.y} L${p.x + R} ${p.y} A${R} ${R} 0 0 ${high ? 0 : 1} ${p.x} ${p.y + (high ? -R : R)}`;
  const post = (cx: number) => (
    <g key={cx}>
      <rect x={cx - POST / 2} y={top + 10} width={POST} height={floor - top - 20} fill="url(#cmPost)" stroke="#070A08" strokeWidth={1.5} />
      <rect x={cx - POST / 2 + 1.5} y={top + 26} width={1.8} height={floor - top - 48} fill="#A5B1AA" opacity={0.55} />
    </g>
  );
  return (
    <g transform={`translate(${x} 0) scale(${side} 1)`}>
      <g opacity={frame}>
      <ellipse cx={0} cy={floor + 4} rx={82} ry={11} fill="#000" opacity={0.75} filter="url(#blurS)" />
      <rect x={-front} y={top + 20} width={2 * front} height={base - top - 20} fill="#060908" opacity={0.82} />
      {/* guide rods */}
      {[-27, 27].map((dx) => <rect key={dx} x={dx - 2.5} y={top + 20} width={5} height={base - top - 20} fill="url(#cmRod)" />)}
      {/* selector rod, pulled up out of the resting plates */}
      <rect x={-3} y={pinY} width={6} height={(PLATES - used) * PITCH} fill="#5E6A63" />
      {/* the resting plates, then the moving ones */}
      {Array.from({length: PLATES}, (_, i) => {
        const on = i < used;
        const y = stackTop + i * PITCH - (on ? lift : 0);
        return (
          <g key={i}>
            <rect x={-PLATE_W / 2} y={y} width={PLATE_W} height={PITCH - 3} rx={3} fill={on ? 'url(#cmLight)' : 'url(#cmDark)'} stroke="#050706" strokeWidth={1.2} />
            <circle cy={y + PITCH / 2 - 1.5} r={3.4} fill="#0A0D0B" />
          </g>
        );
      })}
      <rect x={-PLATE_W / 2 + 3} y={stackTop - 13 - lift} width={PLATE_W - 6} height={12} rx={3} fill="url(#cmBeam)" stroke="#050706" strokeWidth={1.2} />
      <rect x={-5} y={headY - 6} width={10} height={14} rx={2.5} fill="url(#cmLight)" stroke="#050706" strokeWidth={1} />
      {/* selector pin */}
      <circle cy={pinY} r={13} fill={LIME} opacity={0.3} />
      <circle cy={pinY} r={8.5} fill={LIME} stroke="#1D3A0B" strokeWidth={2} />
      {/* frame: posts, base, top bar */}
      {post(-front)}
      {post(front)}
      <rect x={-MACHINE_W / 2 + 4} y={base} width={MACHINE_W - 8} height={14} fill="url(#cmBeam)" stroke="#070A08" strokeWidth={1.5} />
      <rect x={-MACHINE_W / 2} y={floor - 10} width={MACHINE_W} height={12} rx={3} fill="url(#cmBeam)" stroke="#070A08" strokeWidth={1.5} />
      <rect x={-MACHINE_W / 2} y={top} width={MACHINE_W} height={26} rx={4} fill="url(#cmBeam)" stroke="#070A08" strokeWidth={1.5} />
      <rect x={-MACHINE_W / 2 + 4} y={top + 2} width={MACHINE_W - 8} height={2.4} rx={1} fill="#B9C5BE" opacity={0.75} />
      {/* pulley arm on its sleeve */}
      <path d={`M${front} ${p.y - 13} L${p.x} ${p.y - 7} V${p.y + 7} L${front} ${p.y + 13} Z`} fill="#39433D" stroke="#7C8982" strokeWidth={1.8} />
      <rect x={front - POST / 2 - 4} y={p.y - 25} width={POST + 8} height={50} rx={4} fill="url(#cmPost)" stroke="#7C8982" strokeWidth={1.8} />
      {high ? <Wheel x={R} y={wy} turn={-turn} /> : <Wheel x={front / 2} y={wy + 4} r={front / 2} turn={(-turn * R * 2) / front} />}
      <path d={cable} fill="none" stroke="#050706" strokeWidth={7} opacity={0.6} />
      <path d={cable} fill="none" stroke="#C6CFC9" strokeWidth={3.4} strokeLinejoin="round" />
      </g>
      <Wheel x={p.x} y={p.y} turn={high ? -turn : turn} />
      <path d={free} fill="none" stroke="#050706" strokeWidth={7} opacity={0.6} />
      <path d={free} fill="none" stroke="#C6CFC9" strokeWidth={3.4} strokeLinejoin="round" />
    </g>
  );
};
