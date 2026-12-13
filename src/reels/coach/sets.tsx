/**
 * Reusable backgrounds for the coach rig (world space 1080×1920, same as the coach).
 *   HomeSet  living room with a window: `day` 0 = night (moon, stars, lamp on) → 0.5 dawn → 1 morning (sun, light beam)
 *            + wall clock (`hours`, 0–24) + a dumbbell resting on the floor. Draw the coach after it; `HomeLight` on top
 *            tints the whole room (coach included) so lighting stays consistent.
 */
import React from 'react';
import {K} from './rig';

const mix = (a: string, b: string, k: number) => {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const A = p(a);
  const B = p(b);
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * Math.max(0, Math.min(1, k)))).join(',')})`;
};
/** three-stop colour ramp night → dawn → morning */
const ramp3 = (n: string, d: string, m: string, k: number) => (k < 0.5 ? mix(n, d, k * 2) : mix(d, m, (k - 0.5) * 2));

export const HomeSet: React.FC<{day: number; hours: number; time: number}> = ({day, hours, time}) => {
  const skyTop = ramp3('#0A1430', '#5D6FB8', '#86CDF2', day);
  const skyBot = ramp3('#1C2B57', '#F6A97A', '#DDF2FB', day);
  const wall = ramp3('#2A3556', '#9C8A86', '#EADFCB', day);
  const floor = ramp3('#3B2C24', '#7E5D45', '#B88B60', day);
  const sofa = ramp3('#2E3A57', '#4D5D80', '#56709E', day);
  const sofaHi = ramp3('#36446A', '#5B6D94', '#6A86B5', day);
  const moonY = 360 + 260 * day;
  const sunY = 700 - 330 * Math.max(0, (day - 0.35) / 0.65);
  const starA = Math.max(0, 1 - day * 2.2);
  const hA = ((hours % 12) / 12) * 360;
  const mA = ((hours % 1) * 360) % 360;
  const lamp = Math.max(0, 1 - day * 1.8);
  return (
    <g>
      <defs>
        <linearGradient id="hs-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={skyTop} />
          <stop offset="1" stopColor={skyBot} />
        </linearGradient>
        <radialGradient id="hs-lamp" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#FFD58A" stopOpacity={0.55} />
          <stop offset="1" stopColor="#FFD58A" stopOpacity={0} />
        </radialGradient>
        <linearGradient id="hs-beam" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFF4D6" stopOpacity={0.5} />
          <stop offset="1" stopColor="#FFF4D6" stopOpacity={0} />
        </linearGradient>
        <clipPath id="hs-win">
          <rect x={660} y={270} width={290} height={360} rx={8} />
        </clipPath>
      </defs>
      <rect width={1080} height={1920} fill={wall} />
      {/* skirting + floor */}
      <rect y={1250} width={1080} height={670} fill={floor} />
      {Array.from({length: 7}, (_, i) => (
        <line key={i} x1={0} y1={1300 + i * 90} x2={1080} y2={1300 + i * 90} stroke="#000" strokeOpacity={0.08} strokeWidth={4} />
      ))}
      <rect y={1236} width={1080} height={20} fill="#000" opacity={0.12} />
      {/* window */}
      <g clipPath="url(#hs-win)">
        <rect x={660} y={270} width={290} height={360} fill="url(#hs-sky)" />
        {Array.from({length: 14}, (_, i) => {
          const x = 670 + ((i * 97) % 270);
          const y = 285 + ((i * 53) % 300);
          const tw = 0.6 + 0.4 * Math.sin(time * 5 + i * 1.7);
          return <circle key={i} cx={x} cy={y} r={i % 3 === 0 ? 3.5 : 2.2} fill="#fff" opacity={starA * tw} />;
        })}
        <g opacity={Math.max(0, 1 - day * 1.6)}>
          <circle cx={760} cy={moonY} r={42} fill="#F4F1DE" />
          <circle cx={778} cy={moonY - 10} r={40} fill={skyTop} />
        </g>
        <circle cx={880} cy={sunY} r={56} fill="#FFD866" opacity={Math.min(1, Math.max(0, (day - 0.3) * 3))} />
        <circle cx={880} cy={sunY} r={90} fill="#FFE9A0" opacity={0.35 * Math.min(1, Math.max(0, (day - 0.3) * 3))} />
        {/* rooftops */}
        <path d="M 660 600 L 700 560 L 740 600 L 760 600 L 760 575 L 820 575 L 820 600 L 870 600 L 900 570 L 950 600 L 950 630 L 660 630 Z" fill={ramp3('#0E1630', '#3E4670', '#7C93B8', day)} />
      </g>
      <rect x={652} y={262} width={306} height={376} rx={12} fill="none" stroke="#F5F1E8" strokeWidth={16} />
      <line x1={805} y1={270} x2={805} y2={630} stroke="#F5F1E8" strokeWidth={10} />
      <line x1={660} y1={450} x2={950} y2={450} stroke="#F5F1E8" strokeWidth={10} />
      <rect x={636} y={632} width={338} height={22} rx={6} fill="#E9E2D2" />
      {/* morning light beam */}
      <path d="M 660 640 L 950 640 L 1080 1250 L 520 1250 Z" fill="url(#hs-beam)" opacity={Math.max(0, (day - 0.55) / 0.45)} />
      {/* wall clock */}
      <g transform="translate(230 430)">
        <circle r={86} fill="#F7F3EA" stroke={K.line} strokeWidth={8} />
        {Array.from({length: 12}, (_, i) => (
          <line key={i} x1={0} y1={-70} x2={0} y2={i % 3 === 0 ? -54 : -62} stroke={K.line} strokeWidth={i % 3 === 0 ? 6 : 3} transform={`rotate(${i * 30})`} />
        ))}
        <line x1={0} y1={8} x2={0} y2={-42} stroke={K.line} strokeWidth={9} strokeLinecap="round" transform={`rotate(${hA})`} />
        <line x1={0} y1={10} x2={0} y2={-62} stroke="#2F9140" strokeWidth={5} strokeLinecap="round" transform={`rotate(${mA})`} />
        <circle r={8} fill={K.line} />
      </g>
      {/* floor lamp */}
      <g>
        <circle cx={120} cy={720} r={260} fill="url(#hs-lamp)" opacity={lamp} />
        <line x1={120} y1={760} x2={120} y2={1270} stroke="#2B3440" strokeWidth={10} />
        <ellipse cx={120} cy={1272} rx={60} ry={14} fill="#2B3440" />
        <path d="M 70 760 L 170 760 L 150 680 L 90 680 Z" fill={lamp > 0.1 ? '#FFE3A6' : '#E8DCC2'} stroke={K.line} strokeWidth={5} strokeLinejoin="round" />
      </g>
      {/* sofa (behind the coach) */}
      <g stroke={K.line} strokeWidth={6} strokeLinejoin="round">
        <rect x={290} y={700} width={500} height={380} rx={50} fill={sofa} />
        <rect x={250} y={880} width={110} height={300} rx={40} fill={sofaHi} />
        <rect x={720} y={880} width={110} height={300} rx={40} fill={sofaHi} />
        <rect x={330} y={1030} width={420} height={140} rx={30} fill={sofaHi} />
      </g>
      {[300, 770].map((x) => (
        <rect key={x} x={x} y={1176} width={22} height={60} rx={6} fill="#2B3440" />
      ))}
      {/* dumbbell resting on the floor */}
      <g transform="translate(900 1420) rotate(-8)">
        <rect x={-70} y={-9} width={140} height={18} rx={6} fill={K.bell} stroke={K.line} strokeWidth={5} />
        {[-1, 1].map((s) => (
          <rect key={s} x={s * 62 - 22} y={-52} width={44} height={104} rx={12} fill={K.bell} stroke={K.line} strokeWidth={6} />
        ))}
      </g>
    </g>
  );
};

/** night tint over the whole room (coach included) — keeps lighting consistent */
export const HomeLight: React.FC<{day: number}> = ({day}) => (
  <rect x={-2000} y={-2000} width={5000} height={6000} fill="#0A1430" opacity={0.38 * Math.max(0, 1 - day * 1.5)} />
);
