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

/**
 * BedroomSet — the coach asleep in bed, seen from the foot of the bed (same front view as the rig):
 * wall + window (night → morning), headboard, pillow, mattress, nightstand with lamp, water, alarm clock and a
 * phone lying face-down (no scrolling). Draw `Coach` with legs={false} and underArms={<Duvet …/>} on top.
 */
/** 8-point zellige star, centred in a 96 px tile */
const ZSTAR = Array.from({length: 16}, (_, k) => {
  const r = k % 2 ? 21 : 34;
  const a = (k * Math.PI) / 8 - Math.PI / 2;
  return `${(48 + r * Math.cos(a)).toFixed(1)},${(48 + r * Math.sin(a)).toFixed(1)}`;
}).join(' ');
const ZOCT = Array.from({length: 8}, (_, k) => {
  const a = (k * Math.PI) / 4 + Math.PI / 8;
  return `${(48 + 12 * Math.cos(a)).toFixed(1)},${(48 + 12 * Math.sin(a)).toFixed(1)}`;
}).join(' ');

/** flat Moroccan zellige wall (blue / white / sand), darkened at night through `day` */
const Zellige: React.FC<{day: number}> = ({day}) => {
  const ground = ramp3('#232D4C', '#8E8288', '#E4D8C4', day);
  const blue = ramp3('#18223F', '#4D5D86', '#3F6EA5', day);
  const white = ramp3('#2C3656', '#B4B2B6', '#F4F1EA', day);
  const grey = ramp3('#1E2846', '#6E7486', '#8FA0B4', day);
  const line = ramp3('#141B33', '#5C5866', '#9C8E78', day);
  return (
    <>
      <defs>
        <pattern id="bs-zel" width={96} height={96} patternUnits="userSpaceOnUse">
          <rect width={96} height={96} fill={ground} />
          {[[0, 0], [96, 0], [0, 96], [96, 96]].map(([x, y]) => (
            <polygon key={`${x}${y}`} points={`${x},${y - 15} ${x + 15},${y} ${x},${y + 15} ${x - 15},${y}`} fill={grey} stroke={line} strokeWidth={2} />
          ))}
          <polygon points={ZSTAR} fill={blue} stroke={line} strokeWidth={2.5} strokeLinejoin="round" />
          <polygon points={ZOCT} fill={white} stroke={line} strokeWidth={2} />
          <circle cx={48} cy={48} r={4} fill={blue} />
          {[0, 1, 2, 3].map((k) => {
            const a = (k * Math.PI) / 2;
            return <circle key={k} cx={48 + 41 * Math.cos(a + Math.PI / 4)} cy={48 + 41 * Math.sin(a + Math.PI / 4)} r={3.5} fill={white} />;
          })}
        </pattern>
      </defs>
      <rect width={1080} height={1920} fill="url(#bs-zel)" />
    </>
  );
};

export const BedroomSet: React.FC<{day: number; hours: number; time: number; zellige?: boolean}> = ({day, hours, time, zellige = false}) => {
  const skyTop = ramp3('#0A1430', '#5D6FB8', '#86CDF2', day);
  const skyBot = ramp3('#1C2B57', '#F6A97A', '#DDF2FB', day);
  const wall = ramp3('#232D4C', '#8E7F86', '#E6DCCB', day);
  const wood = ramp3('#2B2232', '#6A4C3D', '#9C6E4C', day);
  const woodHi = ramp3('#3A2E42', '#80604C', '#B5855E', day);
  const sheet = ramp3('#3E4A73', '#8C96B8', '#C9D3EA', day);
  const pillow = ramp3('#4A5680', '#A3ABC6', '#EEF1F8', day);
  const starA = Math.max(0, 1 - day * 2.2);
  const lamp = Math.max(0, 1 - day * 1.8);
  const h = Math.floor(hours) % 24;
  const m = Math.floor((hours % 1) * 60);
  const clock = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  const sunK = Math.min(1, Math.max(0, (day - 0.3) * 3));
  return (
    <g>
      <defs>
        <linearGradient id="bs-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={skyTop} />
          <stop offset="1" stopColor={skyBot} />
        </linearGradient>
        <radialGradient id="bs-lamp" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#FFD58A" stopOpacity={0.6} />
          <stop offset="1" stopColor="#FFD58A" stopOpacity={0} />
        </radialGradient>
        <linearGradient id="bs-beam" x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFF4D6" stopOpacity={0.45} />
          <stop offset="1" stopColor="#FFF4D6" stopOpacity={0} />
        </linearGradient>
        <clipPath id="bs-win">
          <rect x={800} y={170} width={280} height={420} />
        </clipPath>
      </defs>
      <rect width={1080} height={1920} fill={wall} />
      {zellige ? <Zellige day={day} /> : null}
      {/* window (right, cut by the frame) */}
      <g clipPath="url(#bs-win)">
        <rect x={800} y={170} width={280} height={420} fill="url(#bs-sky)" />
        {Array.from({length: 10}, (_, i) => (
          <circle key={i} cx={815 + ((i * 89) % 250)} cy={190 + ((i * 61) % 330)} r={i % 3 === 0 ? 3.5 : 2.2} fill="#fff" opacity={starA * (0.6 + 0.4 * Math.sin(time * 5 + i * 1.7))} />
        ))}
        <g opacity={Math.max(0, 1 - day * 1.6)}>
          <circle cx={900} cy={260 + 240 * day} r={40} fill="#E9F3D9" />
          <circle cx={917} cy={250 + 240 * day} r={38} fill={skyTop} />
        </g>
        <circle cx={1000} cy={620 - 330 * Math.max(0, (day - 0.35) / 0.65)} r={54} fill="#FFD866" opacity={sunK} />
        <circle cx={1000} cy={620 - 330 * Math.max(0, (day - 0.35) / 0.65)} r={88} fill="#FFE9A0" opacity={0.35 * sunK} />
        <path d="M 800 540 Q 850 500 900 530 Q 960 490 1020 525 Q 1060 505 1080 520 L 1080 590 L 800 590 Z" fill={ramp3('#0E1630', '#3E4670', '#6E9A78', day)} />
      </g>
      <rect x={792} y={162} width={300} height={436} fill="none" stroke={woodHi} strokeWidth={16} />
      <line x1={940} y1={170} x2={940} y2={590} stroke={woodHi} strokeWidth={10} />
      <line x1={800} y1={380} x2={1080} y2={380} stroke={woodHi} strokeWidth={10} />
      {/* morning light across the bed */}
      <path d="M 800 590 L 1080 590 L 760 1920 L 200 1920 Z" fill="url(#bs-beam)" opacity={Math.max(0, (day - 0.55) / 0.45)} />
      {/* headboard */}
      <rect x={250} y={400} width={580} height={330} rx={26} fill={wood} stroke={K.line} strokeWidth={6} />
      <rect x={280} y={430} width={520} height={60} rx={14} fill={woodHi} opacity={0.6} />
      {/* mattress / sheet in perspective */}
      <path d="M 250 640 L 830 640 L 1000 1920 L 80 1920 Z" fill={sheet} stroke={K.line} strokeWidth={6} strokeLinejoin="round" />
      {/* pillow (head rests on it) */}
      <path d="M 330 450 Q 540 405 750 450 Q 790 560 750 670 Q 540 700 330 670 Q 290 560 330 450 Z" fill={pillow} stroke={K.line} strokeWidth={6} strokeLinejoin="round" />
      <path d="M 360 640 Q 540 665 720 640" fill="none" stroke={K.line} strokeOpacity={0.25} strokeWidth={5} />
      {/* nightstand (left) */}
      <g>
        <circle cx={120} cy={600} r={300} fill="url(#bs-lamp)" opacity={lamp} />
        <rect x={0} y={760} width={240} height={330} rx={10} fill={wood} stroke={K.line} strokeWidth={6} />
        <rect x={-10} y={740} width={260} height={34} rx={8} fill={woodHi} stroke={K.line} strokeWidth={6} />
        <rect x={30} y={830} width={180} height={10} rx={4} fill={K.line} opacity={0.4} />
        <circle cx={120} cy={930} r={9} fill={K.line} opacity={0.6} />
        {/* lamp */}
        <rect x={60} y={660} width={14} height={82} fill="#2B3440" />
        <path d="M 20 670 L 114 670 L 96 590 L 38 590 Z" fill={lamp > 0.1 ? '#FFE3A6' : '#E8DCC2'} stroke={K.line} strokeWidth={5} strokeLinejoin="round" />
        {/* glass of water */}
        <path d="M 130 672 L 170 672 L 165 740 L 135 740 Z" fill="#BFE6F7" fillOpacity={0.55} stroke={K.line} strokeWidth={4} />
        <path d="M 133 695 L 167 695 L 165 740 L 135 740 Z" fill="#7FC8EE" fillOpacity={0.55} />
        {/* alarm clock */}
        <rect x={172} y={688} width={70} height={52} rx={10} fill="#1C232B" stroke={K.line} strokeWidth={4} />
        <text x={207} y={724} textAnchor="middle" fill="#FF5A5A" style={{font: '700 24px "Poppins", sans-serif'}}>
          {clock}
        </text>
        {/* phone face-down */}
        <rect x={30} y={748} width={70} height={18} rx={5} fill="#1C232B" transform="rotate(-6 65 757)" />
      </g>
    </g>
  );
};

/** duvet pulled up to the chest, with soft folds and knee bumps */
export const Duvet: React.FC<{day: number; breath?: number}> = ({day, breath = 0}) => {
  const c = ramp3('#2C3A66', '#6E7FB0', '#7F9BD6', day);
  const hi = ramp3('#3A4A7E', '#8494C4', '#9DB4E6', day);
  const fold = ramp3('#4A5680', '#B5BCD6', '#F2F4FA', day);
  const y = 880 - 6 * breath;
  return (
    <g>
      <path d={`M 230 ${y} Q 540 ${y - 22} 850 ${y} L 1040 1940 L 40 1940 Z`} fill={c} stroke={K.line} strokeWidth={6} strokeLinejoin="round" />
      {/* folded-back sheet */}
      <path d={`M 224 ${y - 4} Q 540 ${y - 28} 856 ${y - 4} L 862 ${y + 58} Q 540 ${y + 36} 218 ${y + 58} Z`} fill={fold} stroke={K.line} strokeWidth={6} strokeLinejoin="round" />
      {/* knees under the duvet */}
      <ellipse cx={440} cy={1420} rx={120} ry={80} fill={hi} opacity={0.7} />
      <ellipse cx={650} cy={1430} rx={120} ry={80} fill={hi} opacity={0.7} />
      {[
        'M 300 1080 Q 380 1180 360 1320',
        'M 770 1100 Q 700 1210 730 1330',
        'M 545 1200 Q 560 1450 540 1700',
        'M 220 1500 Q 300 1600 260 1800',
        'M 860 1520 Q 800 1640 840 1820',
      ].map((d, i) => (
        <path key={i} d={d} fill="none" stroke={K.line} strokeOpacity={0.28} strokeWidth={6} strokeLinecap="round" />
      ))}
    </g>
  );
};
