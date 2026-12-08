/**
 * Reel #01 "WHERE DOES FAT GO?" — 2D layer over the 3D: text pops, X stamps, typewriter, CTA ("minimal-graphics"
 * stand-in), the equation ("Breakdown"), the CO2 route ("map-route"), the donut ("graph"), grade and grain.
 * No footage: every character is the GoalCrush male mannequin.
 */
import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {Scene3D, SPLIT_AT} from './Scene3D';
import {
  backOut,
  BLACK,
  BLUE,
  BREAKDOWN,
  CTA,
  easeInOut,
  NUMBERS,
  ROUTE,
  DROP_LAND,
  easeOut,
  FONT,
  GUESSES,
  HOOK,
  lin,
  LIME,
  MATCH_CUT,
  OPEN_LOOP,
  QUESTION,
  RED,
  REVEAL,
  SECONDS,
  TEXT,
  TEXT_DAR,
  FONT_AR,
  type Lang,
  TWIST,
  VANISH,
  win,
  X_LEAD,
} from './story';

export const REEL01_SECONDS = SECONDS;
const FPS = 30;
const W = 1080;

// ── thermal-style look for the heat guess: luminance → false colour (blue → green → yellow → red → white) ──
const ThermalFilter: React.FC = () => (
  <svg width={0} height={0} style={{position: 'absolute'}}>
    <filter id="thermal" colorInterpolationFilters="sRGB">
      <feColorMatrix type="matrix" values="0.3 0.59 0.11 0 0  0.3 0.59 0.11 0 0  0.3 0.59 0.11 0 0  0 0 0 1 0" />
      <feComponentTransfer>
        <feFuncR type="table" tableValues="0.04 0.08 0.05 0.1 0.55 0.98 1 1 1" />
        <feFuncG type="table" tableValues="0.02 0.05 0.35 0.75 0.95 0.85 0.45 0.2 0.85" />
        <feFuncB type="table" tableValues="0.22 0.55 0.9 0.75 0.25 0.08 0.05 0.08 0.8" />
      </feComponentTransfer>
    </filter>
  </svg>
);
/** camera HUD over the thermal shot: corner brackets, crosshair, a temperature scale */
const ThermalHud: React.FC<{t: number}> = ({t}) => {
  const c = 'rgba(255,255,255,0.85)';
  const L = 70;
  const corner = (x: number, y: number, sx: number, sy: number) => (
    <path d={`M ${x} ${y + sy * L} L ${x} ${y} L ${x + sx * L} ${y}`} stroke={c} strokeWidth={5} fill="none" />
  );
  return (
    <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
      {corner(80, 330, 1, 1)}
      {corner(1000, 330, -1, 1)}
      {corner(80, 1560, 1, -1)}
      {corner(1000, 1560, -1, -1)}
      <g stroke={c} strokeWidth={3}>
        <line x1={540} y1={700} x2={540} y2={760} />
        <line x1={540} y1={800} x2={540} y2={860} />
        <line x1={460} y1={780} x2={520} y2={780} />
        <line x1={560} y1={780} x2={620} y2={780} />
      </g>
      <text x={640} y={770} fill={c} style={{font: `700 40px ${F()}`}}>{(36.4 + 3.2 * easeInOut(lin(t, GUESSES[3].at[0] + 0.2, GUESSES[3].at[1] - 0.8)) + 0.1 * Math.sin(t * 9)).toFixed(1)}°C</text>
      <defs>
        <linearGradient id="tscale" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#0d0d38" />
          <stop offset="0.3" stopColor="#0d5ae6" />
          <stop offset="0.5" stopColor="#1ac08c" />
          <stop offset="0.7" stopColor="#f5e63a" />
          <stop offset="0.85" stopColor="#ff6a14" />
          <stop offset="1" stopColor="#ffffff" />
        </linearGradient>
      </defs>
      <rect x={960} y={560} width={26} height={520} fill="url(#tscale)" stroke={c} strokeWidth={2} />
      <text x={950} y={545} fill={c} textAnchor="end" style={{font: `600 28px ${F()}`}}>38°</text>
      <text x={950} y={1110} fill={c} textAnchor="end" style={{font: `600 28px ${F()}`}}>20°</text>
    </svg>
  );
};

// ── text ──
const Pop: React.FC<{t: number; at: readonly [number, number]; y: number; size?: number; color?: string; weight?: number; children: React.ReactNode; delay?: number; shadow?: boolean}> = ({t, at, y, size = 92, color = '#fff', weight = 900, children, delay = 0, shadow = true}) => {
  const a = at[0] + delay;
  if (t < a || t >= at[1]) return null;
  const k = lin(t, a, a + 0.22);
  const s = 0.6 + 0.4 * backOut(k, 2.2);
  const o = Math.min(1, k * 3) * (1 - lin(t, at[1] - 0.12, at[1]));
  return (
    <div style={{position: 'absolute', left: 60, right: 60, top: y, textAlign: 'center', transform: `scale(${s})`, opacity: o, font: `${weight} ${size}px/${AR() ? 1.35 : 1.08} ${F()}`, color, letterSpacing: AR() ? 0 : -1, direction: DIR(), textShadow: shadow ? '0 6px 28px rgba(0,0,0,0.75), 0 2px 6px rgba(0,0,0,0.6)' : undefined}}>
      {children}
    </div>
  );
};
const LANG: {v: Lang} = {v: 'en'};
const AR = () => LANG.v === 'dar';
/** the font for the current language (Poppins / Cairo) */
const F = () => (AR() ? FONT_AR : FONT);
const DIR = () => (AR() ? ('rtl' as const) : ('ltr' as const));
const Lime: React.FC<{children: React.ReactNode}> = ({children}) => <span style={{color: LIME}}>{children}</span>;

// ── red X stamp ──
const XStamp: React.FC<{t: number; at: number; until: number}> = ({t, at, until}) => {
  if (t < at || t >= until) return null;
  const k = lin(t, at, at + 0.14);
  const s = 1.7 - 0.7 * easeOut(k);
  return (
    <div style={{position: 'absolute', left: W / 2 - 260, top: 960 - 260, width: 520, height: 520, transform: `scale(${s}) rotate(-8deg)`, opacity: Math.min(1, k * 4)}}>
      <svg viewBox="0 0 100 100" width={520} height={520}>
        <g stroke="#ffffff" strokeWidth={21} strokeLinecap="round">
          <line x1={18} y1={18} x2={82} y2={82} />
          <line x1={82} y1={18} x2={18} y2={82} />
        </g>
        <g stroke={RED} strokeWidth={15} strokeLinecap="round">
          <line x1={18} y1={18} x2={82} y2={82} />
          <line x1={82} y1={18} x2={18} y2={82} />
        </g>
      </svg>
    </div>
  );
};
const X_TIMES = GUESSES.map((g) => g.at[1] - X_LEAD);
/** whole-frame shake on impacts (the slam, each X) */
const frameShake = (t: number) => {
  let x = 0;
  let y = 0;
  for (const [a, amp] of [[DROP_LAND, 22], ...X_TIMES.map((a) => [a, 16])] as [number, number][]) {
    const u = t - a;
    if (u < 0 || u > 0.35) continue;
    const d = amp * Math.exp(-u * 12);
    x += Math.sin(u * 95) * d;
    y += Math.cos(u * 77) * d;
  }
  return {x, y};
};

// ── open loop: typewriter on black ──
const Typewriter: React.FC<{t: number}> = ({t}) => {
  if (t < OPEN_LOOP[0] || t >= OPEN_LOOP[1]) return null;
  const lines = AR() ? TEXT_DAR.openLoop : TEXT.openLoop;
  const total = lines.join('').length;
  const n = Math.floor(total * lin(t, OPEN_LOOP[0] + 0.2, OPEN_LOOP[1] - 1.0));
  let left = n;
  const cursorOn = Math.floor(t * 3) % 2 === 0;
  return (
    <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', flexDirection: 'column', gap: 6}}>
      {lines.map((l, i) => {
        const shown = l.slice(0, Math.max(0, Math.min(l.length, left)));
        const typing = left >= 0 && left < l.length;
        left -= l.length;
        const isNum = i === 2;
        return (
          <div key={i} style={{font: `${isNum ? 900 : 700} ${isNum ? 96 : 72}px/1.15 ${F()}`, color: isNum ? LIME : '#fff', minHeight: isNum ? 112 : 84, whiteSpace: 'pre', direction: DIR()}}>
            {shown}
            {typing && cursorOn ? <span style={{color: LIME}}>▍</span> : null}
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

// ── HOW ("Breakdown" stand-in, 2D part): the equation builds in sync with the 3D molecules ──
const SPLIT = BREAKDOWN[0] + SPLIT_AT;
const Token: React.FC<{t: number; at: number; color: string; children: React.ReactNode; size?: number}> = ({t, at, color, children, size = 62}) => {
  if (t < at) return <span style={{opacity: 0, font: `900 ${size}px ${F()}`}}>{children}</span>;
  const k = lin(t, at, at + 0.18);
  return <span style={{display: 'inline-block', font: `900 ${size}px ${F()}`, color, transform: `scale(${0.5 + 0.5 * backOut(k, 2.4)})`, opacity: Math.min(1, k * 3), margin: '0 8px'}}>{children}</span>;
};
const Equation: React.FC<{t: number}> = ({t}) => {
  if (t < BREAKDOWN[0] || t >= BREAKDOWN[1]) return null;
  const e = AR() ? TEXT_DAR.equation : TEXT.equation;
  const o = 1 - lin(t, BREAKDOWN[1] - 0.12, BREAKDOWN[1]);
  const flash = Math.max(0, 1 - Math.abs(t - SPLIT) / 0.18);
  return (
    <>
      <AbsoluteFill style={{background: `radial-gradient(circle at 50% 42%, rgba(139,210,63,${0.55 * flash}), rgba(139,210,63,0) 55%)`}} />
      <div style={{position: 'absolute', left: 0, right: 0, top: 240, textAlign: 'center', opacity: o}}><span style={{font: `800 40px ${F()}`, color: '#050505', background: LIME, borderRadius: 30, padding: '6px 26px'}}>{AR() ? TEXT_DAR.how : 'HOW?'}</span></div>
      <div style={{position: 'absolute', left: 40, right: 40, top: 1230, textAlign: 'center', opacity: o, lineHeight: 1.35, background: 'rgba(5,5,5,0.82)', border: '2px solid rgba(139,210,63,0.5)', borderRadius: 36, padding: '22px 10px'}}>
        <div>
          <Token t={t} at={BREAKDOWN[0] + 0.08} color="#f1bf3a">{e[0]}</Token>
          <Token t={t} at={BREAKDOWN[0] + 0.35} color="#ff5a5a">{e[1]}</Token>
          <Token t={t} at={SPLIT} color="#fff">{e[2]}</Token>
        </div>
        <div>
          <Token t={t} at={SPLIT + 0.12} color={LIME}>{e[3]}</Token>
          <Token t={t} at={SPLIT + 0.3} color={BLUE}>{e[4]}</Token>
          <Token t={t} at={SPLIT + 0.48} color="#fff" size={48}>{e[5]}</Token>
        </div>
      </div>
      {/* where each product goes */}
      <div style={{position: 'absolute', left: 90, top: 330, font: `800 40px ${F()}`, color: LIME, opacity: o * lin(t, SPLIT + 0.4, SPLIT + 0.6)}}>{AR() ? TEXT_DAR.co2Out : 'CO₂ → lungs'}</div>
      <div style={{position: 'absolute', right: 70, top: 1080, font: `800 40px ${F()}`, color: BLUE, opacity: o * lin(t, SPLIT + 0.55, SPLIT + 0.75)}}>{AR() ? TEXT_DAR.h2oOut : 'H₂O → out'}</div>
    </>
  );
};

// ── ROUTE ("map-route" stand-in): CO2 path drawn like a map route over the dim body ──
/** screen points (camera of the route beat: body centred, 1 m ≈ 748 px) */
const ROUTE_PTS: {x: number; y: number; label: number; side: 1 | -1}[] = [
  {x: 470, y: 1190, label: 0, side: -1},
  {x: 505, y: 900, label: 1, side: -1},
  {x: 578, y: 700, label: 2, side: 1},
  {x: 488, y: 650, label: 3, side: -1},
  {x: 540, y: 470, label: 4, side: 1},
  {x: 300, y: 300, label: 5, side: -1},
];
const segLen = ROUTE_PTS.slice(1).map((p, i) => Math.hypot(p.x - ROUTE_PTS[i].x, p.y - ROUTE_PTS[i].y));
const totalLen = segLen.reduce((a, b) => a + b, 0);
const pointAt = (d: number) => {
  let left = d;
  for (let i = 0; i < segLen.length; i++) {
    if (left <= segLen[i]) {
      const k = left / segLen[i];
      return {x: ROUTE_PTS[i].x + (ROUTE_PTS[i + 1].x - ROUTE_PTS[i].x) * k, y: ROUTE_PTS[i].y + (ROUTE_PTS[i + 1].y - ROUTE_PTS[i].y) * k};
    }
    left -= segLen[i];
  }
  return ROUTE_PTS[ROUTE_PTS.length - 1];
};
const Pin: React.FC<{x: number; y: number; k: number; label: string; side: 1 | -1; last: boolean}> = ({x, y, k, label, side, last}) => {
  if (k <= 0) return null;
  const s = backOut(k, 2.2);
  return (
    <g transform={`translate(${x} ${y})`}>
      <g transform={`scale(${s})`}>
        <path d="M0 0 C -16 -22 -22 -32 -22 -44 A 22 22 0 1 1 22 -44 C 22 -32 16 -22 0 0 Z" fill={last ? '#fff' : LIME} stroke="#050505" strokeWidth={3} />
        <circle cx={0} cy={-44} r={8} fill="#050505" />
      </g>
      <g opacity={Math.min(1, k * 2)} transform={`translate(${side * 36} -44)`}>
        <rect x={side > 0 ? 0 : -(label.length * 21 + 34)} y={-30} width={label.length * 21 + 34} height={60} rx={30} fill="rgba(5,5,5,0.85)" stroke={LIME} strokeWidth={2} />
        <text x={side > 0 ? 17 : -17} y={12} textAnchor={side > 0 ? 'start' : 'end'} fill="#fff" style={{font: `800 34px ${F()}`}}>
          {label}
        </text>
      </g>
    </g>
  );
};
const RouteMap: React.FC<{t: number}> = ({t}) => {
  if (t < ROUTE[0] || t >= ROUTE[1]) return null;
  const o = win(t, ROUTE[0], ROUTE[1], 0.15, 0.15);
  const draw = easeInOut(lin(t, ROUTE[0] + 0.15, ROUTE[1] - 0.45));
  const d = draw * totalLen;
  const head = pointAt(d);
  let acc = 0;
  const reach = ROUTE_PTS.map((_, i) => {
    if (i > 0) acc += segLen[i - 1];
    return acc;
  });
  const path = `M ${ROUTE_PTS.map((p) => `${p.x} ${p.y}`).join(' L ')}`;
  return (
    <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, opacity: o}}>
      <defs>
        <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="8" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      {/* the faint full route, then the drawn part (dashed like a map route) */}
      <path d={path} fill="none" stroke="rgba(139,210,63,0.18)" strokeWidth={14} strokeLinecap="round" strokeLinejoin="round" />
      <path d={path} fill="none" stroke={LIME} strokeWidth={12} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={`${d} ${totalLen + 10}`} filter="url(#glow)" />
      <path d={path} fill="none" stroke="#050505" strokeWidth={4} strokeDasharray="14 16" strokeDashoffset={-t * 60} style={{clipPath: 'none'}} opacity={0.65} mask="none" strokeLinecap="round" />
      {/* the CO2 "traveller" */}
      <g transform={`translate(${head.x} ${head.y})`} filter="url(#glow)">
        <circle cx={-20} cy={0} r={12} fill="#e1262e" />
        <circle cx={0} cy={0} r={14} fill="#151515" stroke="#fff" strokeWidth={2} />
        <circle cx={20} cy={0} r={12} fill="#e1262e" />
      </g>
      {ROUTE_PTS.map((p, i) => (
        <Pin key={i} x={p.x} y={p.y} k={lin(d, reach[i] - 20, reach[i] + 60)} label={(AR() ? TEXT_DAR.route : TEXT.route)[p.label]} side={p.side} last={i === ROUTE_PTS.length - 1} />
      ))}
      <text x={540} y={1490} textAnchor="middle" fill="rgba(255,255,255,0.6)" style={{font: `600 30px ${F()}`}}>
        {AR() ? TEXT_DAR.simplified : 'simplified'}
      </text>
      <text x={540} y={270} textAnchor="middle" fill={LIME} style={{font: `800 38px ${F()}`}}>
        {AR() ? TEXT_DAR.routeTitle : 'THE ROUTE OUT'}
      </text>
    </svg>
  );
};

// ── NUMBERS ("graph" stand-in): 10 kg ring splits into 84% CO2 + 16% water ──
const Graph: React.FC<{t: number}> = ({t}) => {
  if (t < NUMBERS[0] || t >= NUMBERS[1]) return null;
  const n = AR() ? TEXT_DAR.numbers : TEXT.numbers;
  const o = win(t, NUMBERS[0], NUMBERS[1], 0.15, 0.15);
  const ring = easeOut(lin(t, NUMBERS[0] + 0.05, NUMBERS[0] + 0.45));
  const split = easeInOut(lin(t, NUMBERS[0] + 0.5, NUMBERS[0] + 1.15));
  const cx = 540;
  const cy = 740;
  const r = 240;
  const C = 2 * Math.PI * r;
  const co2 = 0.84 * split;
  const pct = Math.round(84 * split);
  const row = (at: number) => ({opacity: easeOut(lin(t, at, at + 0.2)), transform: `translateY(${16 * (1 - easeOut(lin(t, at, at + 0.2)))}px)`});
  return (
    <AbsoluteFill style={{opacity: o}}>
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={84} />
        {/* the 10 kg of fat */}
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="#f1bf3a" strokeWidth={84} strokeDasharray={`${C * ring * (1 - split)} ${C}`} strokeDashoffset={-C * split} transform={`rotate(-90 ${cx} ${cy})`} />
        {/* CO2 grows from 12 o'clock clockwise, water after it */}
        <circle cx={cx} cy={cy} r={r} fill="none" stroke={LIME} strokeWidth={84} strokeDasharray={`${C * co2} ${C}`} transform={`rotate(-90 ${cx} ${cy})`} />
        <circle cx={cx} cy={cy} r={r} fill="none" stroke={BLUE} strokeWidth={84} strokeDasharray={`${C * 0.16 * split} ${C}`} strokeDashoffset={-C * 0.84} transform={`rotate(-90 ${cx} ${cy})`} opacity={split > 0.02 ? 1 : 0} />
        <text x={cx} y={cy + (split > 0.5 ? 10 : 30)} textAnchor="middle" fill={split > 0.5 ? LIME : '#fff'} style={{font: `900 ${split > 0.5 ? 140 : AR() ? 80 : 110}px ${F()}`}}>
          {split > 0.5 ? `${pct}%` : AR() ? TEXT_DAR.ring[0] : '10 kg'}
        </text>
        <text x={cx} y={cy + 80} textAnchor="middle" fill="rgba(255,255,255,0.85)" style={{font: `700 40px ${F()}`}}>
          {split > 0.5 ? (AR() ? TEXT_DAR.ring[2] : 'as CO₂') : AR() ? TEXT_DAR.ring[1] : 'of fat'}
        </text>
      </svg>
      <div style={{position: 'absolute', left: 110, right: 90, top: 1060, display: 'flex', flexDirection: 'column', gap: 22, direction: DIR()}}>
        <div style={{display: 'flex', alignItems: 'baseline', gap: 24, ...row(NUMBERS[0] + 1.05)}}>
          <span style={{font: `900 82px ${F()}`, color: LIME, minWidth: 290}}>{n.co2.kg}</span>
          <span style={{font: `700 44px ${F()}`, color: '#fff'}}>{n.co2.label}</span>
        </div>
        <div style={{display: 'flex', alignItems: 'baseline', gap: 24, ...row(NUMBERS[0] + 1.25)}}>
          <span style={{font: `900 82px ${F()}`, color: BLUE, minWidth: 290}}>{n.h2o.kg}</span>
          <span style={{font: `700 44px ${F()}`, color: '#fff'}}>
            {n.h2o.label} <span style={{font: `600 28px ${F()}`, color: 'rgba(255,255,255,0.7)'}}>({n.h2o.sub})</span>
          </span>
        </div>
      </div>
      <div style={{position: 'absolute', left: 0, right: 0, top: 1380, textAlign: 'center', direction: DIR(), font: `600 32px ${F()}`, color: 'rgba(255,255,255,0.85)', ...row(NUMBERS[0] + 1.5)}}>{n.note}</div>
      <div style={{position: 'absolute', left: 0, right: 0, top: 1440, textAlign: 'center', font: `600 26px ${F()}`, color: 'rgba(255,255,255,0.55)', ...row(NUMBERS[0] + 1.6)}}>{n.source}</div>
    </AbsoluteFill>
  );
};

// ── heater gag: heat waves rising off him (outside the false-colour filter) ──
const HeatWaves: React.FC<{t: number}> = ({t}) => (
  <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, mixBlendMode: 'screen'}}>
    {Array.from({length: 7}, (_, i) => {
      const x = 300 + i * 80;
      const ph = t * 3 + i;
      const y0 = 1150 - ((t * 260 + i * 120) % 700);
      const d = Array.from({length: 9}, (_, k) => `${k ? 'L' : 'M'} ${x + 18 * Math.sin(ph + k * 0.9)} ${y0 - k * 26}`).join(' ');
      return <path key={i} d={d} fill="none" stroke="#ffb347" strokeWidth={6} strokeLinecap="round" opacity={0.55 * Math.sin(Math.PI * (((t * 260 + i * 120) % 700) / 700))} />;
    })}
  </svg>
);

// ── CTA ──
const Cta: React.FC<{t: number}> = ({t}) => {
  if (t < CTA[0]) return null;
  const k = (d: number) => backOut(lin(t, CTA[0] + d, CTA[0] + d + 0.25), 2);
  const fade = 1 - lin(t, CTA[1] - 0.5, CTA[1] - 0.15); // gone before the last frame: clean loop
  return (
    <AbsoluteFill style={{alignItems: 'center', opacity: fade}}>
      <div style={{position: 'absolute', top: 560, transform: `scale(${k(0)})`, padding: '22px 54px', background: LIME, borderRadius: 999, font: `900 96px ${F()}`, color: '#0a0a0a', boxShadow: '0 12px 40px rgba(139,210,63,0.45)'}}>{AR() ? TEXT_DAR.cta.part : TEXT.cta.part}</div>
      <div style={{position: 'absolute', top: 760, transform: `scale(${k(0.25)})`, padding: '18px 60px', border: '5px solid #fff', borderRadius: 999, font: `800 72px ${F()}`, color: '#fff', background: 'rgba(0,0,0,0.45)'}}>{AR() ? TEXT_DAR.cta.follow : TEXT.cta.follow}</div>
      <div style={{position: 'absolute', top: 920, opacity: lin(t, CTA[0] + 0.45, CTA[0] + 0.7), font: `700 38px ${F()}`, color: 'rgba(255,255,255,0.85)'}}>GoalCrush Fit</div>
    </AbsoluteFill>
  );
};

// ── grade: vignette + 3% film grain ──
const Grain: React.FC<{frame: number}> = ({frame}) => (
  <svg width={W} height={1920} style={{position: 'absolute', inset: 0, opacity: 0.06, mixBlendMode: 'overlay', pointerEvents: 'none'}}>
    <filter id={`g${frame}`}>
      <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={frame % 97} stitchTiles="stitch" />
      <feColorMatrix type="saturate" values="0" />
    </filter>
    <rect width="100%" height="100%" filter={`url(#g${frame})`} />
  </svg>
);
const Vignette: React.FC = () => <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 45%, rgba(0,0,0,0.6) 100%)', pointerEvents: 'none'}} />;

// ── hook variants (first 3 s only) ──
export type HookId = 'A' | 'B' | 'C' | 'D' | 'E';
export const HOOK_END = QUESTION[1];
const HookText: React.FC<{t: number; hook: HookId}> = ({t, hook}) => {
  if (t >= HOOK_END) return null;
  if (hook === 'B')
    return (
      <>
        <Pop t={t} at={[0.12, 1.5]} y={330} size={104}>
          Where does
          <br />
          <Lime>fat</Lime> go…
        </Pop>
        <Pop t={t} at={[1.5, HOOK_END]} y={330} size={104}>
          …when you
          <br />
          <Lime>lose it?</Lime>
        </Pop>
      </>
    );
  if (hook === 'C')
    return (
      <>
        <Pop t={t} at={[0.12, 1.5]} y={300} size={92}>
          Even many doctors
          <br />
          get this <span style={{color: RED}}>wrong.</span>
        </Pop>
        <Pop t={t} at={[1.5, HOOK_END]} y={330} size={110}>
          Where does
          <br />
          <Lime>fat</Lime> go?
        </Pop>
      </>
    );
  if (hook === 'D') {
    // a label pinned on the breath cloud, the "?" flickering
    const k = lin(t, 0.4, 0.65);
    if (k <= 0) return null;
    const flick = Math.floor(t * 12) % 3 === 0 || (t > 2.2 && Math.floor(t * 20) % 2 === 0) ? 0.15 : 1;
    const o = Math.min(1, k * 3) * (1 - lin(t, HOOK_END - 0.12, HOOK_END));
    return (
      <div style={{position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, opacity: o}}>
        <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
          <path d={`M 470 640 Q 470 720 ${D_CLOUD.x} ${D_CLOUD.y}`} fill="none" stroke={LIME} strokeWidth={8} strokeLinecap="round" strokeDasharray={`${260 * easeOut(k)} 900`} />
          <circle cx={D_CLOUD.x} cy={D_CLOUD.y} r={14 * easeOut(k)} fill={LIME} />
        </svg>
        <div style={{position: 'absolute', left: 120, right: 60, top: 400, textAlign: 'left', transform: `scale(${0.6 + 0.4 * backOut(k, 2.2)})`, transformOrigin: '30% 50%', font: `900 104px/1.05 ${F()}`, color: '#fff', letterSpacing: -1, textShadow: '0 6px 28px rgba(0,0,0,0.75)'}}>
          this is
          <br />
          your <Lime>fat</Lime>
          <span style={{color: LIME, opacity: flick}}>?</span>
        </div>
      </div>
    );
  }
  // E: a fill-in-the-blank quiz with three options
  const opts = ['mouth', 'nose', 'skin'];
  return (
    <>
      <Pop t={t} at={[0.12, HOOK_END]} y={300} size={92}>
        Your fat leaves
        <br />
        through your <Lime>… ?</Lime>
      </Pop>
      {opts.map((o, i) => {
        const a = 1.45 + 0.3 * i;
        if (t < a) return null;
        const k = lin(t, a, a + 0.2);
        const out = 1 - lin(t, HOOK_END - 0.12, HOOK_END);
        return (
          <div key={o} style={{position: 'absolute', left: 0, right: 0, top: 1120 + i * 125, textAlign: 'center', opacity: Math.min(1, k * 3) * out, transform: `scale(${0.6 + 0.4 * backOut(k, 2.4)})`}}>
            <span style={{display: 'inline-block', minWidth: 360, font: `800 58px ${F()}`, color: '#fff', background: 'rgba(5,5,5,0.8)', border: `4px solid ${LIME}`, borderRadius: 60, padding: '10px 40px'}}>
              <span style={{color: LIME}}>{'ABC'[i]}</span> &nbsp;{o}
            </span>
          </div>
        );
      })}
    </>
  );
};
/** where the breath cloud sits on screen in hook D (measured from a still) */
const D_CLOUD = {x: 380, y: 790};

/** cover: the fat block on the scale at 10.0 kg, title on top (no other text) */
const Cover: React.FC = () => (
  <AbsoluteFill style={{background: BLACK, overflow: 'hidden'}}>
    <AbsoluteFill style={{transform: 'scale(1.03)'}}>
      <Scene3D t={0.9} />
    </AbsoluteFill>
    <Vignette />
    <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(5,5,5,0.85) 0%, rgba(5,5,5,0.35) 30%, rgba(5,5,5,0) 45%)'}} />
    <div style={{position: 'absolute', left: 50, right: 50, top: 260, textAlign: 'center', font: `900 150px/1.0 ${FONT}`, color: '#fff', letterSpacing: -3, textShadow: '0 8px 36px rgba(0,0,0,0.8)'}}>
      WHERE DOES
      <br />
      <span style={{color: LIME}}>FAT</span> GO?
    </div>
    <div style={{position: 'absolute', left: 0, right: 0, top: 600, textAlign: 'center'}}>
      <span style={{font: `800 44px ${FONT}`, color: '#050505', background: LIME, borderRadius: 40, padding: '10px 34px'}}>Most people get this wrong</span>
    </div>
  </AbsoluteFill>
);

export const Reel01: React.FC<{hook?: HookId; lang?: Lang; cover?: boolean}> = ({hook = 'A', lang = 'en', cover = false}) => {
  LANG.v = lang;
  const D = TEXT_DAR;
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  if (cover) return <Cover />;
  // hook D opens on the (slow-motion) breath shot instead of the scale; everything from 3.0 s is shared
  const breathHook = hook === 'D' && t < HOOK_END;
  const t3d = breathHook ? 14.75 + t * 0.38 : t;
  const sh = breathHook ? {x: 0, y: 0} : frameShake(t);
  const heat = GUESSES[3];
  const heatOn = t >= heat.at[0] && t < heat.at[1];
  return (
    <AbsoluteFill style={{background: BLACK, overflow: 'hidden'}}>
      <ThermalFilter />
      <AbsoluteFill style={{transform: `translate(${sh.x}px, ${sh.y}px) scale(1.03)`}}>
        {/* 3D (the heat guess goes through the thermal-style false-colour filter) */}
        <AbsoluteFill style={heatOn ? {background: '#000', filter: 'url(#thermal)'} : undefined}>
          <Scene3D t={t3d} />
        </AbsoluteFill>
        {heatOn ? <HeatWaves t={t} /> : null}
        {heatOn ? <ThermalHud t={t} /> : null}
        {/* the breath cloud bridges the cut */}
        <AbsoluteFill style={{background: 'radial-gradient(circle at 45% 55%, rgba(255,255,255,0.85), rgba(255,255,255,0) 60%)', opacity: win(t, MATCH_CUT - 0.3, MATCH_CUT + 0.35, 0.25, 0.4)}} />
      </AbsoluteFill>
      <Vignette />

      {/* HOOK + QUESTION (variant A–E: only the first 3 s differ) */}
      {hook === 'A' ? (
        <>
      <Pop t={t} at={[0.12, VANISH[1] + 0.12]} y={330} size={96}>
        {lang === 'dar' ? D.hook[0] : '10 kg of fat'}
      </Pop>
      <Pop t={t} at={[VANISH[0], HOOK[1]]} y={440} size={120} color={LIME}>
        {lang === 'dar' ? D.hook[1] : 'vanished.'}
      </Pop>
      <Pop t={t} at={QUESTION} y={330} size={100}>
        {lang === 'dar' ? D.question[0] : 'Where did it'}
        <br />
        <Lime>{lang === 'dar' ? D.question[1] : 'actually'}</Lime>
        {lang === 'dar' ? null : ' go?'}
      </Pop>
      <Pop t={t} at={QUESTION} delay={0.45} y={1380} size={44} weight={700} color="rgba(255,255,255,0.9)">
        {lang === 'dar' ? D.questionSub : TEXT.questionSub}
      </Pop>

        </>
      ) : (
        <HookText t={t} hook={hook} />
      )}

      {/* QUIZ */}
      {GUESSES.map((g, i) => (
        <React.Fragment key={g.id}>
          <div style={{position: 'absolute', left: 0, right: 0, top: 1170, textAlign: 'center', opacity: win(t, g.at[0], g.at[1], 0.15, 0.1)}}>
            <span style={{font: `800 34px ${F()}`, color: '#050505', background: LIME, borderRadius: 30, padding: '6px 22px'}}>{lang === 'dar' ? `${D.guess} ${i + 1}/4` : `GUESS ${i + 1}/4`}</span>
          </div>
          <Pop t={t} at={g.at} y={1250} size={104}>
            {lang === 'dar' ? D.guesses[i] : g.text}
          </Pop>
          <XStamp t={t} at={g.at[1] - X_LEAD} until={g.at[1]} />
        </React.Fragment>
      ))}

      {/* OPEN LOOP */}
      <Typewriter t={t} />

      {/* REVEAL */}
      <Pop t={t} at={[MATCH_CUT + 0.1, REVEAL[1]]} y={300} size={84}>
        {lang === 'dar' ? D.reveal[0] : 'You'}
      </Pop>
      <Pop t={t} at={[MATCH_CUT + 0.3, REVEAL[1]]} y={390} size={170} color={LIME}>
        {lang === 'dar' ? D.reveal[1] : 'BREATHE'}
      </Pop>
      <Pop t={t} at={[MATCH_CUT + 0.55, REVEAL[1]]} y={590} size={84}>
        {lang === 'dar' ? D.reveal[2] : 'it out.'}
      </Pop>

      {/* HOW · ROUTE · NUMBERS */}
      <Equation t={t} />
      <RouteMap t={t} />
      <Graph t={t} />

      {/* TWIST + CTA */}
      <Pop t={t} at={TWIST} y={330} size={84}>
        {lang === 'dar' ? D.twist[0] : 'So why can’t you'}
        <br />
        {lang === 'dar' ? <Lime>{D.twist[1]}</Lime> : <>just <Lime>breathe faster?</Lime></>}
      </Pop>
      <Cta t={t} />

      <Grain frame={frame} />
    </AbsoluteFill>
  );
};
