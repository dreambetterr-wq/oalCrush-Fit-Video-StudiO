import React from 'react';
import {AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame} from 'remotion';
import {GlassLeg, type LegSpot} from '../../mannequin2d/GlassLeg';
import {heelPath, heelR, rig} from '../../mannequin2d/glassLeg';
import {legTo, Mannequin2D, solve, type P2, type Pose2D} from '../../mannequin2d/Mannequin2D';
import {Lock, TubeDefs} from '../dropset/DropSet';
import {env, pr} from '../kit';
import {Defs, Dumbbells, FIG, FLOOR, FONT, inOut, LIME, Room, Texture} from '../macro-test/MacroTest';
import {Titles, w, type Title} from '../titles';
import {buildVoTimeline, kf, type VoManifest} from '../voTimeline';
import voTimes from './vo-times.json';
import vo from './vo.json';

/**
 * "Calves won't grow?"
 * Kassiano et al. 2023, doi:10.1519/JSC.0000000000004460: 42 young women,
 * 8 weeks, 3 days a week, calf raise on a horizontal leg press. Thickness of
 * the inner calf (medial gastrocnemius): top half (0 to +25 deg) +3.4%, full
 * rep (-25 to +25) +6.7%, bottom half (-25 to 0) +15.2%, p <= 0.009.
 * 15.2 / 6.7 = 2.3 and 15.2 / 3.4 = 4.5.
 */
const T = buildVoTimeline(vo as VoManifest, {start: 0.06, gap: 0.1, pauseAfter: {1: 0.25, 8: 0.15, 9: 0.45, 10: 0.2, 11: 0.2, 12: 4.5333 - 0.1, 13: 0.35, 14: 0.15, 15: 0.45}});
const {S, word: W} = T;
/** the line about 2.3X and 4.5X, spoken between "fifteen percent!" and "Why?" */
const TIMES = buildVoTimeline(voTimes as VoManifest, {start: T.lines[11].end + 0.28, gap: 0});
export const CALVES_SECONDS = Math.ceil((T.speechEnd + 0.75) * 30) / 30;
const END = CALVES_SECONDS;
const RED = '#FF3B3B';
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const ln = Math.log;
const lin = (x: number) => x;
const frame = (s: number) => Math.round(s * 30) / 30;
const TXT: React.CSSProperties = {position: 'absolute', fontFamily: FONT, fontWeight: 800, lineHeight: 1, color: '#fff', whiteSpace: 'nowrap', textShadow: '0 3px 18px #000, 0 0 6px #000'};

const cut = {
  women: frame(S(5) - 0.08),
  legs: frame(S(6) - 0.1),
  guess: S(9) - 0.3, // the legs make room for the bars
  x23: TIMES.word(1, 'double') - 0.05,
  x45: TIMES.word(1, 'four') - 0.05,
  why: S(13) - 0.12,
  dive: W(13, 'may') - 0.35,
  back: S(14) - 0.3,
  phone: frame(S(16) - 0.08),
};

const MID = (cut.dive + cut.back) / 2; // deep inside the muscle: before it we go in, after it we come out

// ── heel positions ──────────────────────────────────────────────────────
const wave = (t: number, period: number) => {
  const x = (((t / period) % 1) + 1) % 1;
  return kf(x, [[0, 0], [0.08, 0], [0.48, 1], [0.58, 1], [0.97, 0], [1, 0]]);
};
const RANGE = [
  {name: 'TOP HALF', from: 0, to: 25, period: 1.5, pct: 3.4, at: W(10, 'plus') - 0.05, hit: W(10, 'three')},
  {name: 'FULL REP', from: -25, to: 25, period: 2, pct: 6.7, at: W(11, 'almost') - 0.05, hit: W(11, 'seven')},
  {name: 'BOTTOM HALF', from: -25, to: 0, period: 1.5, pct: 15.2, at: W(12, 'plus') - 0.05, hit: W(12, 'fifteen')},
];
const calm = (t: number) => pr(t, cut.guess, cut.guess + 0.5, 'power2.inOut');
export const heelOf = (i: number, t: number) => {
  const r = RANGE[i];
  // the bottom half starts high and sinks on the word "drops"
  // and stays down until "stretches" is said
  const down = W(8, 'drops') + 0.35;
  const up = W(8, 'stretches') + 0.4;
  if (i === 2) {
    // deep, up to a flat foot, a clear stop there, down again: never onto the toes
    const at = t < down ? t - down : Math.max(0, t - up);
    const x = (((at / 1.7) % 1) + 1) % 1;
    return kf(x, [[0, -25], [0.08, -25], [0.42, 0], [0.62, 0], [0.96, -25], [1, -25]]) * (1 - calm(t));
  }
  const at = t - cut.legs;
  return lerp(r.from + (r.to - r.from) * wave(at, r.period), 0, calm(t));
};
/** sink, hold about 1.4 s, push only to flat (0 degrees), stop, sink again: the bottom half of the study */
const SINK = {a: W(15, 'let') + 0.05, b: W(15, 'sink') + 0.55, c: W(15, 'then') - 0.05, d: W(15, 'then') + 0.45, again: W(15, 'then') + 0.8};
const quick = (t: number) => 1 + 24 * (0.5 - 0.5 * Math.cos((2 * Math.PI * (t - cut.back - 0.5)) / 0.62));
/** the single big leg: hook, stretch under the zoom, skipped half, one perfect bottom-half rep */
export const heelBig = (t: number) => {
  if (t < cut.women) return -25 + 50 * wave(t, 2);
  if (t < cut.back + 0.35) return kf(t, [[cut.why, 0], [W(13, 'muscle'), 0], [W(13, 'loaded') + 0.75, -25]]) + (t > cut.dive ? 7 * (0.5 - 0.5 * Math.cos((2 * Math.PI * (t - cut.dive)) / 1.4)) : 0);
  const q0 = S(15) - 0.45; // the demo starts flat and never goes above flat
  if (t < q0) return lerp(-20, quick(t), pr(t, cut.back + 0.35, cut.back + 0.6, 'power2.inOut'));
  return kf(t, [[q0, quick(q0)], [q0 + 0.4, 0], [SINK.a, 0], [SINK.b, -25], [SINK.c, -25], [SINK.d, 0], [SINK.again, 0], [SINK.again + 0.6, -25]]);
};
const glowAt = (heel: number) => {
  const x = clamp((2 - heel) / 24);
  return x * x * (3 - 2 * x);
};

// ── placement: every leg is put on screen by the ball of its foot ───────
const BIG = {x: 655, y: 1404, z: 3.2};
/** after the zoom the leg stands a little higher: the lowest heel position stays above y 1520 */
const DEMO_Y = 1374;
const COL = [210, 500, 790];
const spot = (i: number, t: number) => {
  const k = calm(t);
  return {x: lerp(258 + 304 * i, COL[i] + 24, k), y: lerp(1200, 948, k), z: lerp(1.98, 1.55, k)};
};
const calfOf = (heel: number, grow = 0) => {
  const [a, b] = rig(heel, grow).caliper;
  return {x: (a.x + b.x) / 2, y: (a.y + b.y) / 2};
};
const bigLogZ = (t: number) =>
  t < cut.women
    ? lerp(ln(3.2), ln(3.32), t / cut.women)
    : kf(t, [
        [cut.why, ln(1.55)],
        [cut.why + 0.75, ln(3.3), inOut],
        [cut.dive, ln(5.6), (x) => x ** 1.5],
        [cut.dive + 1.0, ln(74), inOut],
        [cut.back, ln(96), lin],
        [cut.back + 0.85, ln(BIG.z), inOut],
        [cut.phone, ln(BIG.z * 1.04), lin],
      ]);
const bigSpot = (t: number): LegSpot => {
  const heel = heelBig(t);
  const z = Math.exp(bigLogZ(t));
  const zooming = t > cut.why && t < cut.back + 0.9;
  const y0 = t < cut.women ? BIG.y : DEMO_Y;
  if (!zooming) return {heel, glow: glowAt(heel), x: BIG.x, y: y0, z};
  const c = calfOf(heel);
  const s2 = spot(2, cut.why);
  const from = t < MID ? {x: s2.x + c.x * s2.z, y: s2.y + c.y * s2.z} : {x: BIG.x + c.x * z, y: y0 + c.y * z};
  const k = t < MID ? pr(t, cut.why, cut.why + 0.75, 'power2.inOut') : 1 - pr(t, cut.back + 0.1, cut.back + 0.85, 'power2.inOut');
  const p = {x: lerp(from.x, 540, k), y: lerp(from.y, 950, k)};
  return {heel, glow: glowAt(heel), x: p.x - c.x * z, y: p.y - c.y * z, z, grow: t < MID ? 0.152 * (1 - pr(t, cut.why, cut.why + 0.7)) : 0};
};

/** clean version for other languages: no text, numbers or voice */
const Clean = React.createContext(false);
const useClean = () => React.useContext(Clean);

// ── drawing helpers ─────────────────────────────────────────────────────
const Step: React.FC<{w?: number; h?: number; id: string}> = ({w: width = 150, h = 90, id}) => (
  <g>
    <linearGradient id={`${id}-front`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3B4640" /><stop offset="0.18" stopColor="#1C2320" /><stop offset="1" stopColor="#0B0F0D" /></linearGradient>
    <rect x={-3} y={0} width={width} height={h} rx={3} fill={`url(#${id}-front)`} stroke="#050807" strokeWidth={1} />
    <rect x={-3} y={0} width={width} height={6} rx={2.5} fill="#59665F" />
    <rect x={-3} y={0} width={width} height={1.6} rx={0.8} fill="#B9C5BE" />
    <rect x={-3} y={0} width={5} height={h} rx={2} fill="#4A564F" opacity={0.75} />
    <rect x={10} y={11} width={width - 26} height={2} rx={1} fill={LIME} opacity={0.65} />
  </g>
);
/** turns the arc so that its zero lies exactly on the level of a flat foot */
const level = (r: number) => (Math.asin(8.8 / (heelR + r)) + Math.atan(1.2 / 79)) * (180 / Math.PI);
const arcD = (a: number, b: number, r: number, off = 0) => {
  const p = heelPath(a - off, r);
  const q = heelPath(b - off, r);
  const R = heelR + r;
  return `M${p.x} ${p.y} A${R} ${R} 0 0 ${b > a ? 1 : 0} ${q.x} ${q.y}`;
};
/** Range of the heel; the knob is where the heel is now. `skip` turns the lower half dashed red. */
const HeelArc: React.FC<{from: number; to: number; heel: number; r: number; s?: number; skip?: number; /** zero on the flat line */ flat?: boolean}> = ({from, to, heel, r, s = 1, skip = 0, flat}) => {
  const off = flat ? level(r) : 0;
  const tick = (a: number) => {
    const p = heelPath(a - off, r - 5 * s);
    const q = heelPath(a - off, r + 5 * s);
    return `M${p.x} ${p.y} L${q.x} ${q.y}`;
  };
  const k = heelPath(heel - off, r);
  return (
    <g fill="none" strokeLinecap="round">
      {to - from < 40 ? <path d={arcD(-25, 25, r, off)} stroke="#7F8B84" strokeWidth={2 * s} strokeDasharray={`${1 * s} ${5 * s}`} /> : null}
      <path d={arcD(from, to, r, off)} stroke="#050807" strokeWidth={7.5 * s} opacity={0.6} />
      <path d={arcD(from, to, r, off)} stroke={LIME} strokeWidth={4 * s} opacity={1 - skip} />
      {skip > 0 ? (
        <g opacity={skip}>
          <path d={arcD(0, 25, r, off)} stroke={LIME} strokeWidth={4 * s} />
          <path d={arcD(-25, -3, r, off)} stroke={RED} strokeWidth={4.4 * s} strokeDasharray="5 6.6" />
        </g>
      ) : null}
      <path d={tick(to)} stroke={LIME} strokeWidth={3 * s} />
      <path d={tick(from)} stroke={skip > 0.5 ? RED : LIME} strokeWidth={3 * s} />
      <circle cx={k.x} cy={k.y} r={6.2 * s} fill="#fff" stroke="#0B120A" strokeWidth={1.6 * s} />
    </g>
  );
};
/** dashed line on the level of a flat foot, drawn from left to right */
const FlatLine: React.FC<{x1: number; x2: number; y: number; k: number; draw: number}> = ({x1, x2, y, k, draw}) =>
  k <= 0.01 ? null : (
    <g opacity={k}>
      {[['#050807', 10, 0.6], [LIME, 4.5, 1]].map(([c, sw, o]) => (
        <path key={c} d={Array.from({length: Math.floor(((x2 - x1) * draw) / 30)}, (_, i) => `M${x1 + i * 30} ${y} h18`).join(' ')} stroke={c as string} strokeWidth={sw as number} opacity={o as number} strokeLinecap="round" fill="none" />
      ))}
    </g>
  );
const Badge: React.FC<{i: number; x: number; y: number; size: number; text: string; on: number}> = ({i, x, y, size, text, on}) => useClean() ? null : (
  <div style={{...TXT, left: x - 200, width: 400, top: y, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 10, opacity: 0.45 + 0.55 * on, fontSize: size}}>
    <span style={{width: size * 1.14, height: size * 1.14, borderRadius: '50%', background: LIME, color: '#0B120A', textShadow: 'none', textAlign: 'center', fontSize: size * 0.96, lineHeight: `${size * 1.1}px`}}>{i + 1}</span>
    {text}
  </div>
);
/** Label with a thin line; one at a time. */
const Tag: React.FC<{k: number; rows: string[]; x: number; y: number; to: P2; color?: string}> = ({k, rows, x, y, to, color = '#fff'}) => {
  const clean = useClean();
  if (clean || k <= 0.01) return null;
  const x0 = x + 14;
  const p = {x: lerp(x0, to.x, k), y: lerp(y, to.y, k)};
  return (
    <>
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, opacity: k}}>
        <line x1={x0} y1={y} x2={p.x} y2={p.y} stroke="#050807" strokeWidth={8} strokeLinecap="round" opacity={0.6} />
        <line x1={x0} y1={y} x2={p.x} y2={p.y} stroke={color} strokeWidth={3.5} strokeLinecap="round" />
        <circle cx={p.x} cy={p.y} r={8} fill={color} stroke="#050807" strokeWidth={2.5} />
      </svg>
      <div style={{...TXT, right: 1080 - x, top: y - rows.length * 29, textAlign: 'right', fontSize: 58, color, opacity: k}}>{rows.map((r) => <div key={r}>{r}</div>)}</div>
    </>
  );
};

/** a lime line under tension in a fibre, with a bright pulse running along it */
const Tension: React.FC<{x: number; t: number; seed: number; k: number}> = ({x, t, seed, k}) => {
  const y = 700 + ((t * 0.8 + seed) % 1) * 1900;
  return (
    <div style={{position: 'absolute', left: x - 20, top: 0, width: 40, height: 3200, opacity: k, maskImage: 'linear-gradient(transparent 25%, #000 36%, #000 62%, transparent 74%)'}}>
      <div style={{position: 'absolute', left: 16, top: 0, width: 8, height: 3200, background: LIME, opacity: 0.85, boxShadow: '0 0 14px 2px rgba(20,60,8,0.7)'}} />
      <div style={{position: 'absolute', left: 13, top: y - 150, width: 14, height: 300, borderRadius: 7, background: 'linear-gradient(transparent, #F4FFE9, transparent)'}} />
    </div>
  );
};

// ── 42 women, 8 weeks ───────────────────────────────────────────────────
const People: React.FC<{t: number}> = ({t}) => {
  const weeks = W(5, 'eight') - 0.05;
  const clean = useClean();
  return (
    <>
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        {Array.from({length: 42}, (_, i) => {
          const at = cut.women + 0.02 + i * 0.022;
          const p = pr(t, at, at + 0.2, 'back.out(2)');
          const col = i % 14;
          return (
            <g key={i} transform={`translate(${98 + col * 62} ${668 + Math.floor(i / 14) * 200 + 4 * Math.sin(t * 4 + i * 0.9)}) scale(${1.72 * Math.max(0, p)})`}>
              <circle cy={-42} r={10} fill="#F3F5F7" />
              <path d="M-12 -26 Q0 -32 12 -26 L15.5 4 L10.5 5 L8 -12 L7 -2 L8.5 8 L-8.5 8 L-7 -2 L-8 -12 L-10.5 5 L-15.5 4 Z" fill="#E4E9ED" />
              <path d="M-9 6 H9 L9 26 H1.5 L0 14 L-1.5 26 H-9 Z" fill="#2B3138" stroke="#4A525D" strokeWidth={1} />
              <path d="M-8 26 H-2 L-3 50 H-8 Z M2 26 H8 L8 50 H3 Z" fill="#CBD1D8" />
            </g>
          );
        })}
      </svg>
      <div style={{...TXT, left: 70, width: 860, top: 1236, display: 'flex', justifyContent: 'space-between', opacity: pr(t, weeks - 0.1, weeks + 0.05)}}>
        {Array.from({length: 8}, (_, i) => {
          const on = pr(t, weeks + i * 0.08, weeks + 0.12 + i * 0.08, 'back.out(2)');
          return <div key={i} style={{width: 96, height: 104, borderRadius: 16, border: `4px solid ${on > 0.5 ? LIME : '#59645D'}`, background: on > 0.5 ? LIME : '#070B09', color: on > 0.5 ? '#0B120A' : '#A9B5AE', textShadow: 'none', fontSize: 72, lineHeight: '96px', textAlign: 'center', transform: `scale(${1 + 0.1 * Math.sin(Math.PI * clamp(on))})`}}>{clean ? null : i + 1}</div>;
        })}
      </div>
    </>
  );
};

// ── bars under the legs ─────────────────────────────────────────────────
const TOP = 1108;
const TH = 226;
const TW = 168;
const grown = (i: number, t: number) => pr(t, RANGE[i].hit - 0.05, RANGE[i].hit + 0.55, 'power3.out');
/** 2.3X compares 3 with 2, 4.5X compares 3 with 1: the bar left out steps back */
const focus = (i: number, t: number) => {
  if (i === 2) return 1;
  const out = i === 0 ? env(t, cut.x23, cut.x45, 0.2, 0.2) : pr(t, cut.x45, cut.x45 + 0.2);
  return 1 - 0.68 * out;
};
const Bars: React.FC<{t: number}> = ({t}) => {
  const clean = useClean();
  return (
  <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
    <defs>
      <TubeDefs />
      {[['#FFFFFF', '#D3DDD6', '#93A399'], ['#FFFFFF', '#D3DDD6', '#93A399'], ['#E6FFD0', LIME, '#4C9A1C']].map((c, i) => <linearGradient key={i} id={`cf${i}`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor={c[0]} /><stop offset="0.45" stopColor={c[1]} /><stop offset="1" stopColor={c[2]} /></linearGradient>)}
    </defs>
    {RANGE.map((r, i) => {
      const pop = pr(t, cut.guess + 0.3 + i * 0.1, cut.guess + 0.65 + i * 0.1, 'back.out(1.6)');
      const open = clamp((t - r.at) / 0.5);
      const grow = grown(i, t);
      const level = (r.pct / 16) * TH * grow; // one scale for all three: a full tube = 16%
      const ask = 1 - pr(t, r.at, r.at + 0.15);
      const wavy = Array.from({length: 17}, (_, j) => `${-TW / 2 + (j * TW) / 16} ${(TOP + TH - level + 3 * Math.sin(j * 0.7 + t * 8)).toFixed(1)}`).join('L');
      const beat = 1 + (i === 2 ? 0.06 * env(t, r.hit + 0.3, r.hit + 0.75, 0.12, 0.3) : 0);
      return (
        <g key={i} transform={`translate(${COL[i]} ${40 * (1 - pop)})`} opacity={clamp(pop) * focus(i, t)}>
          <clipPath id={`ct${i}`}><rect x={-TW / 2} y={TOP} width={TW} height={TH} rx={24} /></clipPath>
          <rect x={-TW / 2} y={TOP} width={TW} height={TH} rx={24} fill="#0D1310" />
          <g clipPath={`url(#ct${i})`}>
            {grow > 0 ? <path d={`M${-TW / 2} ${TOP + TH + 5} L${wavy} L${TW / 2} ${TOP + TH + 5} Z`} fill={`url(#cf${i})`} /> : null}
            <rect x={-TW / 2} y={TOP + TH * ((((t * 0.8 + i * 0.4) % 1.3) + 1.3) % 1.3) - 60} width={TW} height={60} fill={LIME} opacity={0.12 * ask} />
            <rect x={-TW / 2} y={TOP} width={TW} height={TH} fill="url(#glass)" />
          </g>
          <rect x={-TW / 2} y={TOP} width={TW} height={TH} rx={24} fill="none" stroke={i === 2 && grow > 0 ? LIME : '#8D9A92'} strokeWidth={5} />
          {clean ? null : (
          <g fontFamily={FONT} fontWeight={800} textAnchor="middle" transform={`translate(0 ${TOP - 20}) scale(${beat})`} style={{paintOrder: 'stroke'}} stroke="#050807" strokeWidth={8} strokeLinejoin="round">
            <text y={3 * Math.sin(t * 4 + i)} fontSize={92} fill="#fff" opacity={ask}>?</text>
            <text fontSize={i === 2 ? 98 : 88} fill={i === 2 ? LIME : '#fff'} opacity={clamp(grow * 3)}>+{grow > 0.98 ? r.pct : (r.pct * grow).toFixed(1)}%</text>
          </g>
          )}
          <g transform={`translate(0 ${TOP + 112}) scale(0.86)`}><Lock t={t} x={0} y={0} open={open} seed={i * 1.7} /></g>
        </g>
      );
    })}
  </svg>
  );
};
/** line across the thickest part of each calf, where the scan measured */
const Calipers: React.FC<{t: number}> = ({t}) => (
  <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
    {RANGE.map((r, i) => {
      const k = pr(t, r.at, r.at + 0.3, 'power2.out') * (1 - pr(t, cut.why, cut.why + 0.2));
      if (k <= 0.01) return null;
      const s = spot(i, t);
      const [a, b] = rig(heelOf(i, t), (r.pct / 100) * grown(i, t)).caliper;
      const A = {x: s.x + a.x * s.z, y: s.y + a.y * s.z};
      const B = {x: s.x + b.x * s.z, y: s.y + b.y * s.z};
      const m = {x: (A.x + B.x) / 2, y: (A.y + B.y) / 2};
      const L = Math.hypot(B.x - A.x, B.y - A.y) / 2;
      const deg = (Math.atan2(B.y - A.y, B.x - A.x) * 180) / Math.PI;
      const d = `M${-L * k} 0 H${L * k} M${-L * k} -13 V13 M${L * k} -13 V13`;
      return (
        <g key={i} transform={`translate(${m.x} ${m.y}) rotate(${deg})`} opacity={focus(i, t)} fill="none" strokeLinecap="round">
          <path d={d} stroke="#050807" strokeWidth={11} opacity={0.75} />
          <path d={d} stroke={i === 2 ? LIME : '#fff'} strokeWidth={5} />
        </g>
      );
    })}
  </svg>
);
const Times: React.FC<{t: number; from: number; to: number; n: string; sub: string}> = ({t, from, to, n, sub}) => {
  const clean = useClean();
  if (clean || t < from || t >= to) return null;
  const k = pr(t, from, from + 0.22, 'back.out(2)');
  return (
    <div style={{...TXT, left: 90, width: 820, top: 236, textAlign: 'center', transform: `scale(${0.8 + 0.2 * k})`, opacity: clamp(k * 2)}}>
      <div style={{fontSize: 172, lineHeight: 0.86, color: LIME}}>{n}</div>
      <div style={{fontSize: 76, marginTop: 6}}>{sub}</div>
      <div style={{fontSize: 44, fontWeight: 600, marginTop: 2}}>in this study</div>
    </div>
  );
};

// ── the friend's phone ──────────────────────────────────────────────────
const sendAt = W(16, 'friend') + 0.05;
const PHONE = {dx: -170, x: 585, y: 912, z: 0.74, z0: 3.6};
const phoneLogZ = (t: number) => kf(t, [[cut.phone, ln(PHONE.z0)], [sendAt, ln(PHONE.z0 * 1.05), lin], [sendAt + 0.75, ln(PHONE.z), inOut], [END, ln(PHONE.z * 1.015), lin]]);
const phonePose = (t: number): Pose2D => {
  const breathe = Math.sin((t - cut.phone) * 2.4);
  const tap = env(t, sendAt - 0.23, sendAt + 0.12, 0.12, 0.15);
  const hip = {x: -4, y: -391};
  return {
    lean: 3 + 0.8 * breathe,
    hip,
    nearLeg: legTo(hip, {x: -14, y: -30}),
    farLeg: legTo(hip, {x: 30, y: -30}),
    nearArm: {upper: 24 + 1.5 * breathe, elbow: 88 - 4 * tap},
    farArm: {upper: 34 + 1.5 * breathe, elbow: 74 + 9 * tap},
    head: 8 - 3 * tap,
  };
};
const phoneAt = (t: number): P2 => {
  const h = solve(phonePose(t)).near.hand;
  return {x: FIG.x + PHONE.dx + FIG.scale * (h.x + 10), y: FLOOR + FIG.scale * (h.y - 62)};
};
const phoneCam = (t: number): P2 => {
  const at = phoneAt(t);
  const u = Math.max(0, Math.min(1, (1 / Math.exp(phoneLogZ(t)) - 1 / PHONE.z0) / (1 / PHONE.z - 1 / PHONE.z0)));
  return {x: at.x + (PHONE.x - at.x) * u, y: at.y + (PHONE.y - at.y) * u};
};
const PLANE = 'M-26 -18 L30 0 L-26 18 L-14 2 L8 0 L-14 -2 Z';
const Plane: React.FC<{t: number}> = ({t}) => {
  const k = clamp((t - sendAt) / 1.45);
  if (k <= 0 || k >= 1) return null;
  const from = phoneAt(sendAt);
  const at = (u: number) => ({x: from.x + 24 + 860 * u, y: from.y + 50 - 250 * u - 110 * Math.sin(Math.PI * u)});
  const e = k ** 1.9;
  const p = at(e);
  const q = at(e + 0.02);
  return (
    <g>
      {Array.from({length: 12}, (_, i) => {
        const v = e - 0.03 * (i + 1);
        return v < 0 ? null : <circle key={i} cx={at(v).x} cy={at(v).y} r={8 - i * 0.55} fill={LIME} opacity={0.8 - i * 0.06} />;
      })}
      <path transform={`translate(${p.x} ${p.y}) rotate(${(Math.atan2(q.y - p.y, q.x - p.x) * 180) / Math.PI}) scale(${(0.6 + 2 * Math.min(1, k * 4)) * (PHONE.z / Math.exp(phoneLogZ(t))) ** 0.6})`} d={PLANE} fill={LIME} stroke="#0B120A" strokeWidth={1.5} strokeLinejoin="round" />
    </g>
  );
};
const PhoneScene: React.FC<{t: number}> = ({t}) => {
  const z = Math.exp(phoneLogZ(t));
  const c = phoneCam(t);
  const pose = phonePose(t);
  const hand = solve(pose).near.hand;
  const at = phoneAt(t);
  const press = env(t, sendAt - 0.14, sendAt + 0.16, 0.1, 0.18);
  const s = 1.7 * FIG.scale * z; // one phone unit on screen
  const heel = -25 + 50 * wave(t - cut.phone, 1.6);
  const mini = 46 / 1080;
  const clean = useClean();
  const shell = (screen: boolean) => (
    <g transform={`translate(${hand.x + 10} ${hand.y - 62}) rotate(6) scale(1.7)`}>
      {screen ? (
        <>
          <rect x={-20} y={36.5} width={40} height={1.3} rx={0.6} fill="#fff" opacity={0.3} />
          <rect x={-20} y={36.5} width={40 * clamp((t - cut.phone) / (END - cut.phone))} height={1.3} rx={0.6} fill="#fff" />
          <g transform={`translate(15 27) scale(${1 + 0.35 * press})`}>
            <circle r={5.6} fill={LIME} />
            <path transform="rotate(-28) scale(0.12)" d={PLANE} fill="#0B120A" />
          </g>
        </>
      ) : (
        <>
          <ellipse rx={50} ry={70} fill={LIME} opacity={0.11 + 0.04 * Math.sin(t * 5)} filter="url(#glow)" />
          <rect x={-27} y={-49} width={54} height={98} rx={8} fill="#0A0D0B" stroke="#93A099" strokeWidth={1.8} />
        </>
      )}
    </g>
  );
  const view = `translate(540 960) scale(${z}) translate(${-c.x} ${-c.y})`;
  const fig = `translate(${FIG.x + PHONE.dx} ${FLOOR}) scale(${FIG.scale})`;
  return (
    <>
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        <Defs />
        <g transform={view}>
          <g transform={`translate(400 ${FLOOR}) scale(1.2) translate(0 ${-FLOOR})`}><g transform="translate(-220 0)"><Room rack={false} /></g></g>
          <g transform="translate(150 0)"><Dumbbells /></g>
          <ellipse cx={FIG.x + PHONE.dx + 12} cy={FLOOR + 3} rx={120} ry={11} fill="#000" opacity={0.6} filter="url(#soft)" />
          <g transform={fig}><Mannequin2D pose={pose} activation={0} muscle={<g />} held={shell(false)} /></g>
        </g>
      </svg>
      {/* the phone plays this very reel */}
      <div style={{position: 'absolute', left: 0, top: 0, width: 1080, height: 1920, borderRadius: 60, overflow: 'hidden', background: 'radial-gradient(circle at 50% 52%, #1F5A36, #08100B 62%)', transformOrigin: '540px 960px', transform: `translate(${(at.x - c.x) * z}px, ${(at.y - c.y) * z}px) rotate(6deg) scale(${s * mini})`}}>
        <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}><g transform={`translate(${BIG.x} ${BIG.y}) scale(${BIG.z})`}><Step id="mini" w={150} h={40} /></g></svg>
        <div style={{position: 'absolute', inset: 0, maskImage: 'linear-gradient(transparent 560px, #000 660px)'}}><GlassLeg t={t} res={Math.min(1, s * mini * 1.4)} leg={{heel, glow: glowAt(heel), ...BIG}} /></div>
        {clean ? null : <div style={{...TXT, left: 0, width: 1080, top: 200, textAlign: 'center', fontSize: 160, lineHeight: 0.96}}><div>CALVES</div><div style={{color: RED}}>WON'T GROW?</div></div>}
      </div>
      {/* rebuilt for every frame: otherwise the plane comes back after it has left the picture */}
      <svg key={t} width={1080} height={1920} style={{position: 'absolute', inset: 0, willChange: 'transform'}}>
        <g transform={view}><g transform={fig}>{shell(true)}</g><Plane t={t} /></g>
      </svg>
      <AbsoluteFill style={{opacity: 1 - 0.75 * pr(t, sendAt, sendAt + 0.75, 'power2.inOut'), background: 'linear-gradient(rgba(3,5,4,0.94) 0%, rgba(3,5,4,0.93) 29%, rgba(3,5,4,0) 36%, rgba(3,5,4,0) 74%, rgba(3,5,4,0.94) 88%)'}} />
    </>
  );
};

// ── text ────────────────────────────────────────────────────────────────
const TITLES: Title[] = [
  {from: -1, to: S(2) - 0.06, size: 128, rows: [[w('CALVES', -1)], [w("WON'T GROW?", -1, RED)]]},
  {from: S(2) - 0.06, to: S(3) - 0.06, size: 128, rows: [[w('TRAINING THE', W(2, 'training') - 0.4)], [w('WRONG HALF?', W(2, 'wrong'), RED)]]},
  {from: S(3) - 0.06, to: S(4) - 0.06, size: 128, rows: [[w('MORE THAN', W(3, 'more'))], [w('DOUBLED', W(3, 'doubled'), LIME)]]},
  {from: S(4) - 0.06, to: W(4, 'they') - 0.05, size: 128, rows: [[w('SAME SETS', S(4)), w('✓', W(4, 'sets') + 0.1, LIME)], [w('SAME REPS', W(4, 'same', 1)), w('✓', W(4, 'reps') + 0.1, LIME)]]},
  {from: W(4, 'they') - 0.05, to: cut.women, size: 90, rows: [[w('THEY CHANGED', W(4, 'they')), w('ONE THING', W(4, 'one'))], [w('THE RANGE', W(4, 'one') + 0.05, LIME, 150)]]},
  {from: cut.women, to: cut.legs, size: 132, rows: [[w('42 YOUNG WOMEN', S(5))], [w('8 WEEKS', W(5, 'eight'), LIME)]]},
  {from: cut.legs, to: S(7) - 0.06, size: 128, rows: [[w('GROUP 1:', S(6))], [w('TOP HALF', W(6, 'top'), LIME)]]},
  {from: S(7) - 0.06, to: S(8) - 0.06, size: 128, rows: [[w('GROUP 2:', S(7))], [w('FULL REPS', W(7, 'full'), LIME)]]},
  {from: S(8) - 0.06, to: W(8, 'where') - 0.05, size: 128, rows: [[w('GROUP 3:', S(8))], [w('BOTTOM HALF', W(8, 'bottom'), LIME)]]},
  {from: W(8, 'where') - 0.05, to: S(9) - 0.1, size: 128, rows: [[w('HEEL DROPS', W(8, 'heel'))], [w('CALF STRETCHES', W(8, 'calf'), LIME)]]},
  {from: S(9) - 0.1, to: S(10) - 0.08, size: 140, rows: [[w('GUESS:', S(9))], [w('1,', W(9, 'one'), LIME), w('2', W(9, 'two'), LIME), w('OR 3?', W(9, 'or'), LIME)]]},
  {from: S(10) - 0.08, to: cut.x23, size: 128, rows: [[w('INNER CALF', S(10))], [w('THICKNESS', S(10) + 0.12, LIME)]]},
  {from: cut.why, to: W(13, 'a') - 0.05, size: 190, rows: [[w('WHY?', S(13))]]},
  {from: W(13, 'a') - 0.05, to: W(13, 'may') - 0.05, size: 128, rows: [[w('MUSCLE', W(13, 'muscle')), w('LOADED', W(13, 'loaded'))], [w('IN THE STRETCH', W(13, 'in'), LIME)]]},
  {from: W(13, 'may') - 0.05, to: S(14) - 0.06, size: 128, rows: [[w('MAYBE A STRONGER', W(13, 'may'))], [w('GROWTH SIGNAL', W(13, 'signal'), LIME)]]},
  {from: S(14) - 0.06, to: S(15) - 0.06, size: 128, rows: [[w('THE PART', S(14) + 0.1), w('MOST', W(14, 'most'))], [w('PEOPLE', W(14, 'people')), w('RUSH', W(14, 'rush'), RED)]]},
  {from: S(15) - 0.06, to: W(15, 'let') - 0.06, size: 150, rows: [[w('EVERY', S(15) + 0.1), w('REP:', W(15, 'rep'))]]},
  {from: W(15, 'let') - 0.06, to: W(15, 'pause') - 0.06, size: 128, rows: [[w('LET YOUR', W(15, 'let'))], [w('HEEL SINK', W(15, 'heel'), LIME)]]},
  {from: W(15, 'pause') - 0.06, to: W(15, 'then') - 0.02, size: 190, rows: [[w('PAUSE', W(15, 'pause'), LIME)]]},
  {from: W(15, 'then') - 0.02, to: cut.phone, size: 128, rows: [[w('PUSH', W(15, 'then') + 0.1, LIME)], [w('ONLY TO FLAT', W(15, 'push'))]]},
  {from: cut.phone, to: END + 1, size: 112, rows: [[w('SEND THIS TO', S(16))], [w('THE FRIEND WITH', W(16, 'the'))], [w('SKINNY CALVES', W(16, 'skinny'), LIME)]]},
];
const SMALL: React.CSSProperties = {...TXT, left: 60, width: 880, textAlign: 'center', fontWeight: 600, fontSize: 34, textShadow: '0 0 3px #000, 0 0 7px #000, 0 2px 12px #000'};

export const Calves: React.FC<{samples: number; clean?: boolean}> = ({samples, clean = false}) => {
  const f = useCurrentFrame();
  const t = samples === 1 ? f / 30 : (Math.floor(f / samples) + ((f % samples) / samples) * 0.6) / 30;
  const women = t >= cut.women && t < cut.legs;
  const three = t >= cut.legs && t < cut.why + 0.4;
  const single = t < cut.women || (t >= cut.why && t < cut.phone);
  const phone = t >= cut.phone;
  const big = single ? bigSpot(t) : null;
  const lz = big ? ln(big.z) : 0;
  const inside = t > cut.why && t < cut.back + 0.85;
  const fade = (a: number, b: number) => (inside ? clamp((lz - ln(a)) / ln(b / a)) : 0);
  const active = t < S(7) - 0.05 ? 0 : t < S(8) - 0.05 ? 1 : 2;
  const onOf = (i: number) => (t < cut.guess ? (i === active ? 1 : 0) : Math.max(i === 2 ? 1 : 0, calm(t)));
  const leave = 1 - pr(t, cut.why, cut.why + 0.35);
  const stretch = big ? clamp((-big.heel - 17) / 8) : 0;
  const skip = env(t, W(14, 'part') - 0.05, S(15) + 0.05, 0.2, 0.25);
  const demo = pr(t, S(15) - 0.05, S(15) + 0.25);
  const arcs = big ? (t < cut.women ? 1 : pr(t, cut.back + 0.6, cut.back + 0.9)) : 0;
  const R = big ? rig(big.heel, big.grow) : null;
  const on = (p: P2): P2 => ({x: big!.x + p.x * big!.z, y: big!.y + p.y * big!.z});
  const knob = big ? on(heelPath(big.heel, 26)) : {x: 0, y: 0};
  const label = (a: number, b: number) => env(t, a, b, 0.2, 0.15);
  const soft = fade(5, 11);
  const mask = `linear-gradient(transparent 532px, rgba(0,0,0,${0.5 - 0.3 * soft}) ${575 + 25 * soft}px, #000 ${625 + 145 * soft}px)` // keeps the title clear;
  const floorY = single ? 1504 : lerp(1300, 1010, calm(t));

  return (
    <Clean.Provider value={clean}>
    <AbsoluteFill style={{background: '#050706', overflow: 'hidden'}}>
      {phone ? <PhoneScene t={t} /> : null}
      {!phone && fade(9, 20) < 1 ? (
        <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, opacity: 1 - fade(9, 20)}}>
          <Defs />
          <g transform={`translate(540 950) scale(${1 + 0.9 * fade(3, 20)}) translate(-540 -950)`}>
            <g style={{filter: `blur(6px) brightness(${women ? 0.6 : lerp(1.15, 0.85, three ? calm(t) : 0)})`}}><g transform={`translate(540 1504) scale(1.35) translate(-400 ${-FLOOR})`}><Room /></g></g>
            <radialGradient id="behind"><stop offset="0" stopColor="#2F7A4B" stopOpacity="0.55" /><stop offset="1" stopColor="#2F7A4B" stopOpacity="0" /></radialGradient>
            <ellipse cx={single ? 565 : 530} cy={floorY - 540} rx={single ? 380 : 520} ry={520} fill="url(#behind)" />
          </g>
          {big ? <g transform={`translate(${big.x} ${big.y}) scale(${big.z})`} opacity={inside ? pr(t, cut.why, cut.why + 0.3) : 1}><Step id="st" w={150} h={40} /></g> : null}
          {three ? RANGE.map((r, i) => {
            const s = spot(i, t);
            return i === 2 && t >= cut.why ? null : <g key={i} transform={`translate(${s.x} ${s.y}) scale(${s.z})`} opacity={(0.5 + 0.5 * onOf(i)) * leave}><Step id={`st${i}`} w={42} h={30} /></g>;
          }) : null}
        </svg>
      ) : null}
      {phone ? null : <AbsoluteFill style={{background: `linear-gradient(rgba(3,5,4,0.97) 0%, rgba(3,5,4,0.94) 20%, rgba(3,5,4,0.8) 25%, rgba(3,5,4,0) 32%, rgba(3,5,4,0) 76%, rgba(3,5,4,0.85) 88%)`}} />}

      <div style={{position: 'absolute', inset: 0, maskImage: mask}}>
        {three ? RANGE.map((r, i) => {
          if (i === 2 && t >= cut.why) return null;
          const heel = heelOf(i, t);
          return <GlassLeg key={i} t={t} opacity={(0.38 + 0.62 * onOf(i)) * focus(i, t) * leave} leg={{heel, glow: glowAt(heel) * onOf(i) * (1 - calm(t)), grow: (r.pct / 100) * grown(i, t), ...spot(i, t)}} />;
        }) : null}
        {big && fade(34, 58) < 1 ? <GlassLeg key="big" t={t} leg={big} opacity={1 - fade(34, 58)} /> : null}
      </div>
      {inside && lz > ln(12) ? (
        <Texture src="bundle" aim={1131} scale={Math.exp(lz) / 74} k={fade(13, 32)} sy={1 + 0.3 * stretch} sx={1 - 0.07 * stretch} bright={0.74 + 0.12 * stretch}>
          {[640, 742, 905, 1070, 1225, 1390, 1545].map((x, i) => <Tension key={x} x={x} t={t} seed={(i * 0.37) % 1} k={0.5 + 0.5 * stretch} />)}
        </Texture>
      ) : null}
      {inside ? <AbsoluteFill style={{opacity: fade(9, 24), background: 'linear-gradient(rgba(3,5,4,0.88) 8%, rgba(3,5,4,0.6) 22%, rgba(3,5,4,0) 36%, rgba(3,5,4,0) 68%, rgba(3,5,4,0.75) 78%, rgba(3,5,4,0.8) 100%)'}} /> : null}

      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        {three ? <FlatLine x1={66} x2={940} y={spot(0, t).y + 2} k={1 - pr(t, cut.guess, cut.guess + 0.25)} draw={pr(t, cut.legs + 0.2, cut.legs + 0.9, 'power2.out')} /> : null}
        {big && t > cut.back ? <FlatLine x1={66} x2={BIG.x - 6} y={big.y + 2} k={demo} draw={pr(t, S(15), S(15) + 0.6, 'power2.out')} /> : null}
        {three ? RANGE.map((r, i) => {
          const s = spot(i, t);
          return <g key={i} transform={`translate(${s.x} ${s.y}) scale(${s.z})`} opacity={(0.4 + 0.6 * onOf(i)) * (1 - pr(t, cut.guess, cut.guess + 0.25))}><HeelArc flat from={r.from} to={r.to} heel={heelOf(i, t)} r={22} s={0.95} /></g>;
        }) : null}
        {big && arcs > 0 ? <g transform={`translate(${big.x} ${big.y}) scale(${big.z})`} opacity={arcs}>
          {demo < 1 ? <g opacity={1 - demo}><HeelArc flat={t > cut.women} from={-25} to={25} heel={big.heel} r={26} skip={skip} /></g> : null}
          {demo > 0 ? <g opacity={demo}><HeelArc flat from={-25} to={0} heel={big.heel} r={26} /></g> : null}
        </g> : null}
      </svg>

      {/* rebuilt for every frame, see Soreness.tsx */}
      <AbsoluteFill key={f} style={{willChange: 'transform'}}>
        {big && R ? (
          <>
            <Tag k={label(W(2, 'you') + 0.1, S(3) - 0.05)} rows={['HEEL']} x={228} y={1400} to={{x: knob.x - 24, y: knob.y}} />
            <Tag k={label(W(3, 'study'), S(4) - 0.05)} rows={['CALF']} x={250} y={880} to={on({x: R.caliper[0].x + 6, y: R.caliper[0].y})} />
            <Tag k={label(S(4) + 0.1, W(4, 'they') + 0.1)} rows={['ACHILLES', 'TENDON']} x={300} y={1130} to={on(R.toWorld({x: (R.tendon.back(R.ins.y - 42) + R.tendon.front(R.ins.y - 42)) / 2, y: R.ins.y - 42}))} />
            <Tag k={skip} rows={['SKIPPED']} x={262} y={1440} to={{x: on(heelPath(-14 - level(26), 26)).x - 22, y: on(heelPath(-14 - level(26), 26)).y}} color={RED} />
            {clean ? null : <div style={{...TXT, right: 1080 - 276, top: 1170, textAlign: 'right', fontSize: 66, opacity: env(t, W(14, 'most') - 0.05, S(15) + 0.05, 0.15, 0.25)}}><div>DON'T</div><div>BOUNCE</div></div>}
            {clean ? null : <div style={{...TXT, right: 1080 - 286, top: big.y - 78, fontSize: 60, color: LIME, opacity: pr(t, SINK.d - 0.1, SINK.d + 0.05)}}>STOP HERE</div>}
          </>
        ) : null}
        {/* the fibres push two markers apart */}
        {inside && fade(30, 60) > 0 ? (
          <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, opacity: fade(30, 60), filter: 'drop-shadow(0 0 7px #000)'}}>
            {[-1, 1].map((d) => {
              const gap = 150 + 130 * stretch;
              return (
                <g key={d} transform={`translate(850 ${930 + d * gap}) scale(1 ${d})`} fill="none" stroke="#fff" strokeWidth={9} strokeLinecap="round" strokeLinejoin="round">
                  <path d={`M0 ${-gap + 26} V8 M-24 -18 L0 10 L24 -18`} />
                  <path d="M-44 32 H44" stroke={LIME} />
                </g>
              );
            })}
          </svg>
        ) : null}
        {women ? <People t={t} /> : null}
        {t >= cut.legs && t < cut.why + 0.3 ? (
          <div style={{opacity: 1 - pr(t, cut.why, cut.why + 0.25)}}>
            {t > cut.guess ? <Bars t={t} /> : null}
            <Calipers t={t} />
            {RANGE.map((r, i) => {
              const s = spot(i, t);
              const k = calm(t);
              return <Badge key={i} i={i} x={COL[i]} y={lerp(1320, 1352, k)} size={46} text={r.name} on={onOf(i) * focus(i, t)} />;
            })}
          </div>
        ) : null}
        {clean ? null : <Titles t={t} list={TITLES} />}
        {!clean && phone ? <div style={{...SMALL, left: 100, top: 598, fontSize: 56, fontWeight: 700, opacity: pr(t, END - 1.03, END - 0.88)}}>DO YOU LET YOUR HEEL SINK?</div> : null}
        <Times t={t} from={cut.x23} to={cut.x45} n="2.3X" sub="VS FULL REPS" />
        <Times t={t} from={cut.x45} to={cut.why} n="4.5X" sub="VS TOP HALF" />
        {!clean && t >= S(3) - 0.05 && t < cut.women ? <div style={{...SMALL, left: BIG.x + 6, width: 280, top: 1448, fontSize: 32, lineHeight: 1.06}}>Kassiano et al., 2023<br />42 young women</div> : null}
        {!clean && t >= cut.women && t < cut.why + 0.2 ? <div style={{...SMALL, top: 1436, opacity: 1 - pr(t, cut.why, cut.why + 0.2)}}>Kassiano et al., 2023 · 42 young women</div> : null}
        {clean ? null : <div style={{...SMALL, top: 1478, opacity: t < cut.why ? env(t, S(10) - 0.1, cut.why + 0.1, 0.2, 0.1) : 0, fontWeight: 800, fontSize: 38}}>INNER CALF THICKNESS</div>}
        {clean ? null : <div style={{...SMALL, top: 1470, opacity: fade(13, 24)}}>Illustration, not to scale</div>}
      </AbsoluteFill>
      {samples === 1 ? (
        <>
          <Sound />
          {clean ? null : [...T.lines, ...TIMES.lines].map((l) => <Sequence key={l.file} from={Math.round(l.start * 30)} layout="none"><Audio src={staticFile(l.file)} /></Sequence>)}
        </>
      ) : null}
    </AbsoluteFill>
    </Clean.Provider>
  );
};

const Sound: React.FC = () => {
  const fx = (name: string, s: number, volume = 1) => (
    <Sequence key={`${name}${s}`} from={Math.max(0, Math.round(s * 30))} layout="none"><Audio src={staticFile(`audio/reel-dropset/${name}.wav`)} volume={volume} /></Sequence>
  );
  const weeks = W(5, 'eight') - 0.05;
  return (
    <>
      <Audio src={staticFile('audio/reel-calves/bed.wav')} />
      {fx('hit', 0, 0.5)}
      {[1.3, 3.3, 5.3].map((s) => fx('strain', s, 0.22))}
      {fx('hit', W(3, 'doubled'), 0.4)}
      {fx('tick', S(4), 0.5)}
      {fx('tick', W(4, 'same', 1), 0.5)}
      {fx('ding', W(4, 'one'), 0.35)}
      {fx('swish', cut.women - 0.12, 0.5)}
      {fx('pops', cut.women + 0.02, 0.6)}
      {fx('pops', cut.women + 0.45, 0.45)}
      {Array.from({length: 8}, (_, i) => fx('tick', weeks + i * 0.08, 0.42))}
      {fx('swish', cut.legs - 0.12, 0.55)}
      {fx('tick', S(7) - 0.05, 0.6)}
      {fx('tick', S(8) - 0.05, 0.6)}
      {fx('strain', W(8, 'drops') - 0.1, 0.5)}
      {fx('swish', cut.guess, 0.6)}
      {fx('lock', cut.guess + 0.4, 0.7)}
      {['one', 'two', 'or'].map((x) => fx('tick', W(9, x), 0.45))}
      {RANGE.map((r) => fx('unlock', r.at, 0.75))}
      {fx('fill1', RANGE[0].hit - 0.05, 0.4)}
      {fx('fill1', RANGE[1].hit - 0.05, 0.6)}
      {fx('fill2', RANGE[2].hit - 0.05, 0.8)}
      {fx('hit', RANGE[2].hit + 0.4, 0.65)}
      {fx('hit', cut.x23, 0.5)}
      {fx('ding', cut.x23 + 0.05, 0.4)}
      {fx('hit', cut.x45, 0.6)}
      {fx('ding', cut.x45 + 0.05, 0.6)}
      {fx('swish', cut.why, 0.5)}
      {fx('strain', W(13, 'loaded'), 0.5)}
      {fx('dive', cut.dive + 0.1, 0.75)}
      {fx('pull', cut.back, 0.7)}
      {fx('lock', W(14, 'part'), 0.5)}
      {fx('strain', SINK.a + 0.1, 0.4)}
      {fx('ding', W(15, 'pause'), 0.45)}
      {fx('swish', SINK.c, 0.5)}
      {fx('hit', SINK.d - 0.1, 0.4)}
      {fx('swish', cut.phone - 0.08, 0.6)}
      {fx('send', sendAt - 0.03, 0.8)}
    </>
  );
};
