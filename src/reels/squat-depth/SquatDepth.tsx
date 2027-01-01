import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {MannequinDefsTall, along} from '../../mannequin2d/Mannequin2D';
import {BarDefs} from '../curls/Columns';
import {FlatDefs} from '../curls/flat/Figures';
import {env, pr} from '../kit';
import {PressDefs} from '../rest-pause/LegPress';
import {SquatFront, hipHeight} from './Front';
import {SquatSide, squat, type Muscle} from './Squat';

/**
 * Half or full squat, no text, no voice. Kubo et al. 2019, Eur J Appl Physiol
 * 119: 1933-1942: 10 weeks, muscle volume. Half squat / full squat: knee
 * extensors 4.6 / 4.9 %, gluteus maximus 2.2 / 6.7 %, adductors 2.7 / 6.2 %.
 * Every scene starts and ends at the bottom of a rep, like frame 0.
 */
const FPS = 30;
export const SQUAT_DEPTH_FRAMES = 45 * FPS;
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const io = (t: number, a: number, b: number) => pr(t, a, b, 'power2.inOut');
/** together, apart, one by one, scan, quads, glutes, adductors, pull back, loop */
const AT = [0, 5, 9, 13, 16, 22, 28, 33, 38, 45];
const REPS = [2, 2, 2, 1, 2, 2, 2, 2, 3];
const DEEP = [90, 140];
/** both move with the same timing; only the depth is different */
const kneeAt = (i: number, t: number) => {
  const n = AT.findIndex((a, k) => t >= a && t < AT[k + 1]);
  const x = ((t - AT[n]) / (AT[n + 1] - AT[n])) * REPS[n];
  return lerp(7, DEEP[i], 0.5 + 0.5 * Math.cos(2 * Math.PI * x));
};

// ── both athletes ───────────────────────────────────────────────────────
const X = [292, 716]; // ankles
const FLOOR = 1478;
const Z = 0.95;
const MID = 500;
const apart = (t: number) => io(t, AT[1] + 0.1, AT[1] + 1.6) * (t < AT[4] + 1 ? 1 : 0);
const dimOf = (i: number, t: number) => (i
  ? io(t, AT[2], AT[2] + 0.25) * (1 - io(t, AT[2] + 2, AT[2] + 2.25))
  : io(t, AT[2] + 2, AT[2] + 2.25) * (1 - io(t, AT[3] - 0.25, AT[3])));
const Pair: React.FC<{t: number}> = ({t}) => {
  const a = apart(t);
  // slow push-in, back before the scene ends
  const wave = (n: number, k: number) => (t >= AT[n] && t < AT[n + 1] ? k * (0.5 - 0.5 * Math.cos((2 * Math.PI * (t - AT[n])) / (AT[n + 1] - AT[n]))) : 0);
  const zoom = 1 + wave(0, 0.035) + wave(8, 0.02) + (t > AT[6] && t < AT[8] ? 0.035 * (1 - pr(t, AT[7], AT[7] + 3.5, 'power2.out')) : 0);
  const scan = io(t, AT[3] + 0.35, AT[3] + 2.65);
  const beam = env(t, AT[3] + 0.3, AT[3] + 2.7, 0.3, 0.3);
  const y = lerp(960, 1400, scan);
  return (
    <g transform={`translate(${MID} ${FLOOR}) scale(${zoom}) translate(${-MID} ${-FLOOR})`}>
      {[0, 1].map((i) => {
        const dim = dimOf(i, t);
        return (
          // each half moves with its own floor
          <g key={i} transform={`translate(${(i ? 20 : -20) * a} 0)`}>
            <ellipse cx={X[i] - 15} cy={FLOOR + 6} rx={215} ry={26} fill="url(#sqPool)" opacity={1 - 0.5 * dim} />
            <ellipse cx={X[i] - 20} cy={FLOOR + 2} rx={100} ry={10} fill="url(#sqShade)" />
            <g style={{filter: `brightness(${(0.999 - 0.499 * dim).toFixed(3)})`}}>
              <g transform={`translate(${X[i]} ${FLOOR}) scale(${-Z} ${Z})`}><SquatSide knee={kneeAt(i, t)} /></g>
            </g>
          </g>
        );
      })}
      {a > 0.01 ? <rect x={MID - 1.5} y={lerp(1120, 745, a)} width={3} height={lerp(0, 735, a)} fill="url(#sqLine)" opacity={a} /> : null}
      {beam > 0.01 ? (
        <g opacity={beam}>
          <rect x={70} y={y - 34} width={860} height={68} fill="url(#sqBeam)" />
          <rect x={70} y={y - 1.5} width={860} height={3} fill="url(#sqBeamLine)" />
        </g>
      ) : null}
    </g>
  );
};

// ── close windows and bars ──────────────────────────────────────────────
const WIN = {x: [70, 520], y: 722, w: 410, h: 452};
const BASE = 1490;
const PX = 38; // px per percent, from zero, the same in every scene
const LOOKS: {muscle: Muscle | 'adductors'; n: number; values: [number, number]}[] = [
  {muscle: 'quads', n: 4, values: [4.6, 4.9]},
  {muscle: 'glutes', n: 5, values: [2.2, 6.7]},
  {muscle: 'adductors', n: 6, values: [2.7, 6.2]},
];
const Close: React.FC<{t: number; muscle: Muscle | 'adductors'; i: number}> = ({t, muscle, i}) => {
  const knee = kneeAt(i, t);
  if (muscle === 'adductors') {
    // both windows share one floor line; they rise together when the higher hips would leave the picture
    const z = 1.38;
    const up = Math.max(0, hipHeight(kneeAt(0, t)) + 34 - (WIN.h - 24) / z);
    const floor = WIN.h / 2 - 15 + up * z;
    return (
      <g transform={`translate(0 ${floor}) scale(${z})`}>
        <ellipse cx={0} cy={4} rx={190} ry={13} fill="url(#sqPool)" />
        <path d="M-220 0 H220" stroke="#3F8A5F" strokeOpacity={0.5} strokeWidth={1.5} />
        <SquatFront knee={knee} />
      </g>
    );
  }
  // the window stays with the muscle
  const s = squat(knee);
  const c = muscle === 'quads' ? along(s.hip, s.thigh, 84 + 22 * Math.min(1, knee / 80), 4) : along(s.hip, (s.thigh - 90 - 82 - s.lean) / 2 + 30, 26);
  if (muscle === 'glutes') { c.x += 23; c.y -= 30 - 16 * Math.max(0, 1 - knee / 70); }
  const z = muscle === 'quads' ? 1.95 : 2.7;
  return <g transform={`scale(${-z} ${z}) translate(${-c.x} ${-c.y})`}><SquatSide knee={knee} muscle={muscle} /></g>;
};
const Look: React.FC<{t: number; q: (typeof LOOKS)[number]}> = ({t, q}) => {
  const [a, b] = [AT[q.n], AT[q.n + 1]];
  // one picture leaves before the next one comes: never two muscles at once
  const k = io(t, a + (q.n > 4 ? 0.2 : 0), a + 0.5) * (1 - io(t, b, b + 0.2));
  if (k <= 0.001) return null;
  const rise = pr(t, b - 2, b - 1.05, 'power2.inOut');
  const win = q.values[1] - q.values[0] > 1;
  return (
    <g opacity={k}>
      {[0, 1].map((i) => {
        const [x, y] = [WIN.x[i], WIN.y];
        const h = q.values[i] * PX * rise;
        const cx = x + WIN.w / 2;
        return (
          <g key={i}>
            <clipPath id={`sqw${q.n}${i}`}><rect x={x} y={y} width={WIN.w} height={WIN.h} rx={26} /></clipPath>
            <g clipPath={`url(#sqw${q.n}${i})`}>
              <rect x={x} y={y} width={WIN.w} height={WIN.h} fill="#06150D" />
              <ellipse cx={cx} cy={y + WIN.h * 0.5} rx={330} ry={300} fill="url(#sqWin)" />
              <g transform={`translate(${cx} ${y + WIN.h / 2}) scale(${lerp(0.93, 1, pr(t, a, a + 0.8))})`}><Close t={t} muscle={q.muscle} i={i} /></g>
            </g>
            <rect x={x} y={y} width={WIN.w} height={WIN.h} rx={26} fill="none" stroke="#3F8A5F" strokeOpacity={0.75} strokeWidth={3} />
            {h > 0.4 ? <rect x={cx - 78} y={BASE - h} width={156} height={h} fill={win && i ? 'url(#barLime)' : 'url(#barGrey)'} /> : null}
            <rect x={cx - 125} y={BASE} width={250} height={5} rx={2.5} fill="#98A49E" />
          </g>
        );
      })}
    </g>
  );
};

export const SquatDepth: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  const away = io(t, AT[4], AT[4] + 0.4) * (1 - io(t, AT[7], AT[7] + 0.5));
  return (
    <AbsoluteFill style={{backgroundColor: '#030504'}}>
      <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0}}>
        <defs>
          <MannequinDefsTall /><FlatDefs /><BarDefs /><PressDefs />
          <radialGradient id="sqGlow"><stop offset="0" stopColor="#0F5536" /><stop offset="0.45" stopColor="#082C1C" /><stop offset="1" stopColor="#030504" stopOpacity="0" /></radialGradient>
          <radialGradient id="sqWin"><stop offset="0" stopColor="#115B3A" /><stop offset="1" stopColor="#06150D" stopOpacity="0" /></radialGradient>
          <radialGradient id="sqPool"><stop offset="0" stopColor="#2F8A5E" stopOpacity="0.55" /><stop offset="1" stopColor="#2F8A5E" stopOpacity="0" /></radialGradient>
          <radialGradient id="sqShade"><stop offset="0" stopColor="#000" stopOpacity="0.75" /><stop offset="1" stopColor="#000" stopOpacity="0" /></radialGradient>
          <linearGradient id="sqLine" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#BFF5D8" stopOpacity="0" /><stop offset="0.2" stopColor="#BFF5D8" stopOpacity="0.9" /><stop offset="0.8" stopColor="#BFF5D8" stopOpacity="0.9" /><stop offset="1" stopColor="#BFF5D8" stopOpacity="0" /></linearGradient>
          <linearGradient id="sqBeam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7DF0B4" stopOpacity="0" /><stop offset="0.5" stopColor="#7DF0B4" stopOpacity="0.28" /><stop offset="1" stopColor="#7DF0B4" stopOpacity="0" /></linearGradient>
          <linearGradient id="sqBeamLine"><stop offset="0" stopColor="#D5FFE8" stopOpacity="0" /><stop offset="0.12" stopColor="#D5FFE8" stopOpacity="0.9" /><stop offset="0.88" stopColor="#D5FFE8" stopOpacity="0.9" /><stop offset="1" stopColor="#D5FFE8" stopOpacity="0" /></linearGradient>
        </defs>
        <rect width={1080} height={1920} fill="#030504" />
        <ellipse cx={500} cy={1180} rx={760} ry={560} fill="url(#sqGlow)" />
        {away < 0.999 ? <g opacity={1 - away}><Pair t={t} /></g> : null}
        {LOOKS.map((q) => <Look key={q.n} t={t} q={q} />)}
      </svg>
    </AbsoluteFill>
  );
};
