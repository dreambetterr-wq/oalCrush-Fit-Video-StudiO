import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {Mannequin2D, MannequinDefs, legTo, solve, type Pose2D} from '../../mannequin2d/Mannequin2D';
import {benchesAt} from '../curls/Benches';
import {BarDefs} from '../curls/Columns';
import {Biceps, FlatDefs} from '../curls/flat/Figures';
import {pr} from '../kit';

/**
 * Heavy, medium or light weights: three standing dumbbell curls, one picture,
 * no text, no voice. After Lopez et al. 2021, Med Sci Sports Exerc 53(6):
 * 1206-1216: growth does not depend on the load, strength gains are smaller
 * with light loads. The heights of the strength bars are an illustration.
 * Every section starts and ends with the arms long, so each one can be cut,
 * repeated or stretched on its own.
 */
const FPS = 30;
export const HEAVY_LIGHT_FRAMES = 36 * FPS;
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const io = (t: number, a: number, b: number) => pr(t, a, b, 'power2.inOut');
/** all, heavy, medium, light, failure, strength, empty, growth, all */
const AT = [0, 4, 7, 10, 13, 18, 23, 27, 32, 36];
const FAIL = 4;
/** reps of the three athletes in each section */
const REPS = [[1, 3, 4], [1, 2, 3], [1, 2, 3], [1, 2, 3], [], [2, 3, 5], [1, 3, 4], [2, 3, 5], [1, 3, 4]];
/** lengths in s of the reps of the failure section; the last one gets stuck */
const HARD = [[2, 3], [1.1, 1.4, 2.5], [0.8, 0.9, 1.1, 2.2]];
const STUCK = [0.62, 0.66, 0.7];

type State = {rep: number; /** 0..1 struggle */ hard: number};
const curl = (i: number, t: number): State => {
  const n = AT.findIndex((a, k) => t >= a && t < AT[k + 1]);
  const x = t - AT[n];
  if (n !== FAIL) return {rep: 0.5 - 0.5 * Math.cos((2 * Math.PI * REPS[n][i] * x) / (AT[n + 1] - AT[n])), hard: 0};
  let from = 0;
  const k = HARD[i].findIndex((d) => (x < from + d ? true : ((from += d), false)));
  const u = (x - from) / HARD[i][k];
  if (k < HARD[i].length - 1) {
    // up slower than down, more and more
    const up = 0.5 + 0.12 * (k + 1) / (HARD[i].length - 1);
    return {rep: 0.5 - 0.5 * Math.cos(Math.PI * (u < up ? u / up : 1 + (u - up) / (1 - up))), hard: 0.35 * Math.sin(Math.PI * u)};
  }
  // failure: slower and slower, stuck, trembling, then the arm sinks
  const rise = 1 - (1 - clamp(u / 0.62)) ** 2.2;
  const hold = STUCK[i] * rise * (3 - 2 * rise) * 0.5 + STUCK[i] * rise * 0.5;
  const strain = io(u, 0.25, 0.5) * (1 - io(u, 0.78, 0.9));
  return {rep: Math.max(0, hold * (1 - io(u, 0.78, 1)) + 0.016 * strain * Math.sin(t * 58 + i)), hard: strain};
};

/** 0 = lit, 1 = half light */
const dimOf = (i: number, t: number) => [1, 2, 3].reduce((v, n) => lerp(v, n === i + 1 ? 0 : 1, io(t, AT[n], AT[n] + 0.25)), 0) * (1 - io(t, AT[4], AT[4] + 0.25));

// ── the athletes ────────────────────────────────────────────────────────
const X = [246, 570, 894]; // hips
const FLOOR = 1261;
const Z = 0.715;
const HEADS = [{r: 11.5, deep: 7}, {r: 7.6, deep: 4.8}, {r: 4.7, deep: 3}];
const kit = benchesAt(30, 12);
const FAR = {x: 12, y: -4};
const Athlete: React.FC<{i: number; t: number}> = ({i, t}) => {
  const {rep, hard} = curl(i, t);
  const glow = io(t, AT[7] + 0.2, AT[7] + 1.2) * (1 - io(t, AT[8] - 0.6, AT[8]));
  const hip = {x: 0, y: -395};
  const arm = {upper: lerp(1, 6, rep), elbow: lerp(13, 126, rep)};
  const pose: Pose2D = {lean: 2.5 - 3.5 * hard, hip, nearLeg: legTo(hip, {x: 0, y: -30}), farLeg: legTo(hip, {x: 34, y: -30}), nearArm: arm, farArm: {upper: arm.upper + 7, elbow: arm.elbow - 3}, head: -3 * hard};
  const j = solve(pose);
  const grip = (far: boolean) => {
    const p = far ? {x: j.far.hand.x + FAR.x, y: j.far.hand.y + FAR.y} : j.near.hand;
    return <g transform={`translate(${p.x} ${p.y}) scale(-1 1)`} style={{filter: `brightness(${far ? 0.9 : 0.999})`}}><kit.DumbbellGrip screen={90 + (far ? j.far : j.near).foreDeg} m={far ? -1 : 1} turn={far ? -TURN : TURN} head={HEADS[i]} /></g>;
  };
  return (
    <Mannequin2D
      pose={pose}
      activation={0}
      roundAnkles
      whiteFarArm
      farShift={FAR}
      neck="M-25 -26 C-22 0 -21 16 -12 52 L22 52 C19 20 24 -4 34 -22 Z"
      hands={{near: grip(false), far: grip(true)}}
      muscle={
        <g transform={`translate(${j.shoulder.x} ${j.shoulder.y}) rotate(${-pose.nearArm.upper})`} style={{filter: glow > 0.01 ? `brightness(${1 + 0.12 * glow}) drop-shadow(0 0 ${(7 * glow).toFixed(1)}px rgba(255,80,70,${(0.75 * glow).toFixed(2)}))` : undefined}}>
          <Biceps id={`hl${i}`} k={rep} />
        </g>
      }
    />
  );
};
/** hands turned a little inward: the handle and the fingers stay in sight between the heads */
const TURN = 42;

// ── bars ────────────────────────────────────────────────────────────────
const BAR = {y0: 1300, y1: 1492, w: 150, dx: -15};
const FULL = BAR.y1 - BAR.y0 - 12;
const STRENGTH = [0.86, 0.86, 0.46];
const GROWTH = 0.86;
const Bar: React.FC<{i: number; t: number}> = ({i, t}) => {
  const fill = (n: number) => io(t, AT[n] + 0.1, AT[n] + 1.3) * (1 - io(t, AT[n + 1] - 0.6, AT[n + 1] - 0.03));
  const [s, g] = [STRENGTH[i] * fill(5), GROWTH * fill(7)];
  const h = FULL * Math.max(s, g);
  const pulse = t >= AT[6] && t < AT[7] ? 0.5 - 0.5 * Math.cos(2 * Math.PI * (t - AT[6])) : 0;
  return (
    <g transform={`translate(${X[i] + BAR.dx - BAR.w / 2} ${BAR.y0})`}>
      <rect width={BAR.w} height={BAR.y1 - BAR.y0} rx={10} fill="#06140C" fillOpacity={0.78} stroke="#A9B8AF" strokeOpacity={0.62 + 0.38 * pulse} strokeWidth={4} />
      {pulse > 0 ? <rect x={6} y={6} width={BAR.w - 12} height={FULL} rx={5} fill="#D3DDD6" opacity={0.13 * pulse} /> : null}
      {h > 0.3 ? <rect x={6} y={BAR.y1 - BAR.y0 - 6 - h} width={BAR.w - 12} height={h} rx={4} fill={g > s ? 'url(#barLime)' : 'url(#barGrey)'} /> : null}
    </g>
  );
};

export const HeavyLight: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  return (
    <AbsoluteFill style={{backgroundColor: '#040605'}}>
      <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0}}>
        <defs>
          <MannequinDefs /><FlatDefs /><BarDefs />
          <radialGradient id="hlGlow"><stop offset="0" stopColor="#1B552F" /><stop offset="0.45" stopColor="#0E3019" /><stop offset="1" stopColor="#040605" stopOpacity="0" /></radialGradient>
          <radialGradient id="hlPool"><stop offset="0" stopColor="#3B7A50" stopOpacity="0.55" /><stop offset="1" stopColor="#3B7A50" stopOpacity="0" /></radialGradient>
          <radialGradient id="hlShade"><stop offset="0" stopColor="#000" stopOpacity="0.75" /><stop offset="1" stopColor="#000" stopOpacity="0" /></radialGradient>
        </defs>
        <rect width={1080} height={1920} fill="#040605" />
        <ellipse cx={540} cy={960} rx={820} ry={760} fill="url(#hlGlow)" />
        {X.map((x, i) => {
          const dim = dimOf(i, t);
          return (
            <g key={x}>
              <ellipse cx={x - 15} cy={FLOOR + 5} rx={190} ry={30} fill="url(#hlPool)" opacity={1 - 0.5 * dim} />
              <ellipse cx={x - 18} cy={FLOOR + 1} rx={88} ry={9} fill="url(#hlShade)" />
              <g style={{filter: `brightness(${(0.999 - 0.499 * dim).toFixed(3)})`}}>
                <g transform={`translate(${x} ${FLOOR}) scale(${-Z} ${Z})`}><Athlete i={i} t={t} /></g>
                <Bar i={i} t={t} />
              </g>
            </g>
          );
        })}
      </svg>
    </AbsoluteFill>
  );
};
