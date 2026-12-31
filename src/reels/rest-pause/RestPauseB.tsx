import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {MannequinDefs} from '../../mannequin2d/Mannequin2D';
import {BarDefs} from '../curls/Columns';
import {FlatDefs} from '../curls/flat/Figures';
import {env, pr} from '../kit';
import {LIME} from '../macro-test/MacroTest';
import {LegPress, LOW, PressDefs} from './LegPress';

/**
 * Second picture for the rest-pause study (Prestes et al. 2019): the two
 * athletes one above the other, no text, no voice. Top 3 x 6, bottom
 * rest-pause; thigh growth 1% and 11%, so the top bar is 1/11 of the lower
 * one. Every section starts and ends with the legs long and can be cut or
 * repeated on its own.
 */
const FPS = 30;
export const REST_PAUSE_B_FRAMES = 32 * FPS;
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const io = (t: number, a: number, b: number) => pr(t, a, b, 'power2.inOut');
/** both, top, bottom, both, bar of the top, bar of the bottom, both */
const AT = [0, 6, 10, 16, 23, 26, 29, 32];
type Rep = {d: number; /** 0 easy .. 1 last one possible */ hard?: number; rest?: boolean};
const even = (n: number, d: number): Rep[] => Array.from({length: n}, () => ({d: d / n}));
const REPS: Rep[][][] = [
  [even(4, 6), [{d: 2}, {d: 2, rest: true}], even(4, 6), even(5, 7), even(2, 3), even(2, 3), even(2, 3)],
  [even(4, 6), even(3, 4), [{d: 0.85}, {d: 1.05, hard: 0.35}, {d: 1.6, hard: 1}, {d: 0.9, rest: true}, {d: 1.6, hard: 1}], even(5, 7), even(2, 3), even(2, 3), even(2, 3)],
];
const LONG = 0.965;
/** the short rest of the athlete below, with the ring */
const PAUSE = {a: AT[2] + 3.5, b: AT[2] + 4.4};
const press = (i: number, t: number) => {
  const n = AT.findIndex((a, k) => t >= a && t < AT[k + 1]);
  let from = AT[n];
  const list = REPS[i][n];
  const k = list.findIndex((q, j) => (t < from + q.d || j === list.length - 1 ? true : ((from += q.d), false)));
  const {d, hard = 0, rest} = list[k];
  const u = clamp((t - from) / d);
  // resting: only the breath moves the sled a little
  if (rest) return {push: LONG - 0.014 * Math.sin(Math.PI * u) ** 2 * (0.6 + 0.4 * Math.cos(2 * Math.PI * u)), work: 1 - env(t, from, from + d, 0.25, 0.25)};
  const down = lerp(0.5, 0.27, hard); // the way up takes longer and longer
  if (u < down) return {push: LONG * (0.5 + 0.5 * Math.cos((Math.PI * u) / down)), work: 1};
  const v = (u - down) / (1 - down);
  // hard: nearly stops half way, trembles, gets through
  const w = v + 0.125 * hard * Math.sin(2 * Math.PI * v);
  const shake = 0.011 * hard * Math.sin(t * 60) * clamp((v - 0.35) / 0.1) * clamp((0.95 - v) / 0.1);
  return {push: LONG * (0.5 - 0.5 * Math.cos(Math.PI * w)) + shake, work: 1};
};
/** 0 = lit, 1 = half light */
const dimOf = (i: number, t: number) => {
  const keys: [number, number][] = i
    ? [[AT[1], 1], [AT[2], 0], [AT[4], 1], [AT[5], 0]]
    : [[AT[2], 1], [AT[3], 0], [AT[5], 1], [AT[6], 0]];
  return keys.reduce((v, [at, to]) => lerp(v, to, io(t, at, at + 0.25)), 0);
};
/** push-in on the active one, back before the section ends */
const pushIn = (i: number, t: number) => 1 + 0.04 * (i ? [2, 5] : [1, 4]).reduce((v, n) => v + (t > AT[n] && t < AT[n + 1] ? 0.5 - 0.5 * Math.cos((2 * Math.PI * (t - AT[n])) / (AT[n + 1] - AT[n])) : 0), 0);

// ── layout ──────────────────────────────────────────────────────────────
const Z = 0.9;
const X = 415; // hips
const FLOOR = [964, 1434];
const BAR = {x: 60, w: 880, h: 29, dy: 7};
const RING = {x: 868, dy: -205, r: 54};

const Bar: React.FC<{i: number; t: number}> = ({i, t}) => {
  const full = BAR.w - 10;
  const w = i ? full * pr(t, AT[5] + 0.25, AT[5] + 1.9, 'power2.inOut') : (full / 11) * pr(t, AT[4] + 0.25, AT[4] + 1.2, 'power2.inOut');
  return (
    <g transform={`translate(${BAR.x} ${FLOOR[i] + BAR.dy})`}>
      <rect x={1.5} y={1.5} width={BAR.w - 3} height={BAR.h - 3} rx={8} fill="#0A0C0D" stroke="#8C9692" strokeOpacity={0.75} strokeWidth={3} />
      {w > 0.3 ? <rect x={5} y={5} width={w} height={BAR.h - 10} rx={4} fill={i ? 'url(#rbLime)' : '#F4F8F6'} /> : null}
    </g>
  );
};

const Room: React.FC = () => (
  <g>
    <rect width={1080} height={1920} fill="url(#rbWall)" />
    {/* wall panels, nearly dark */}
    <g stroke="#0B0D0E" strokeWidth={3} opacity={0.55}>{[180, 420, 660, 900].map((x) => <path key={x} d={`M${x} 0 V1920`} />)}</g>
    <rect width={1080} height={1920} fill="url(#rbRim)" />
    <rect width={1080} height={1920} fill="url(#rbEdge)" />
  </g>
);

export const RestPauseB: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  const ring = env(t, PAUSE.a, PAUSE.b + 0.1, 0.12, 0.12);
  const left = 1 - clamp((t - PAUSE.a - 0.06) / (PAUSE.b - PAUSE.a - 0.06));
  const len = 2 * Math.PI * RING.r;
  return (
    <AbsoluteFill style={{backgroundColor: '#0B0D0E'}}>
      <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0}}>
        <defs>
          <MannequinDefs /><FlatDefs /><BarDefs /><PressDefs />
          <linearGradient id="rbWall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0C0E0F" /><stop offset="0.35" stopColor="#1E2224" /><stop offset="0.7" stopColor="#1B1F21" /><stop offset="1" stopColor="#090B0C" /></linearGradient>
          <radialGradient id="rbRim" gradientUnits="userSpaceOnUse" cx={1130} cy={1000} r={760} gradientTransform="translate(1130 1000) scale(0.72 1.15) translate(-1130 -1000)"><stop offset="0" stopColor={LIME} stopOpacity="0.36" /><stop offset="0.35" stopColor={LIME} stopOpacity="0.13" /><stop offset="1" stopColor={LIME} stopOpacity="0" /></radialGradient>
          <linearGradient id="rbEdge"><stop offset="0" stopColor="#050607" stopOpacity="0.75" /><stop offset="0.3" stopColor="#050607" stopOpacity="0" /></linearGradient>
          <linearGradient id="rbLime"><stop offset="0" stopColor="#6CC631" /><stop offset="1" stopColor="#A6FF5C" /></linearGradient>
          <radialGradient id="rbShade"><stop offset="0" stopColor="#000" stopOpacity="0.7" /><stop offset="1" stopColor="#000" stopOpacity="0" /></radialGradient>
          {/* thin lime light on the edges that look to the right */}
          <filter id="rbLight" x="-5%" y="-5%" width="110%" height="110%" colorInterpolationFilters="sRGB">
            <feOffset in="SourceAlpha" dx={-5} dy={1.5} result="o" />
            <feComposite in="SourceAlpha" in2="o" operator="out" result="e" />
            <feGaussianBlur in="e" stdDeviation={1.6} result="b" />
            <feFlood floodColor={LIME} floodOpacity={0.62} />
            <feComposite in2="b" operator="in" />
            <feComposite in2="SourceAlpha" operator="in" result="rim" />
            <feMerge><feMergeNode in="SourceGraphic" /><feMergeNode in="rim" /></feMerge>
          </filter>
        </defs>
        <Room />
        <rect x={0} y={1018} width={1080} height={4} fill="#050607" />
        {[0, 1].map((i) => {
          const {push, work} = press(i, t);
          const dim = dimOf(i, t);
          return (
            <g key={i}>
              <g transform={`translate(${X + 85} ${FLOOR[i]}) scale(${pushIn(i, t)})`}>
                <ellipse cx={0} cy={-2} rx={300} ry={12} fill="url(#rbShade)" />
                <g style={{filter: `brightness(${(0.999 - 0.499 * dim).toFixed(3)})`}}>
                  <g filter="url(#rbLight)">
                    <g transform={`translate(-85 ${LOW * Z}) scale(${Z})`}><LegPress low push={push} work={work} breath={0.5 + 0.5 * Math.sin(Math.PI * t)} /></g>
                  </g>
                </g>
              </g>
              <Bar i={i} t={t} />
            </g>
          );
        })}
        {ring > 0.01 ? (
          <g transform={`translate(${RING.x} ${FLOOR[1] + RING.dy}) rotate(-90) scale(${0.86 + 0.14 * ring})`} opacity={ring} fill="none" strokeWidth={11} strokeLinecap="round">
            <circle r={RING.r} stroke="#3A4240" />
            {left > 0.01 ? <circle r={RING.r} stroke={LIME} strokeDasharray={`${len * left} ${len * 2}`} /> : null}
          </g>
        ) : null}
      </svg>
    </AbsoluteFill>
  );
};
