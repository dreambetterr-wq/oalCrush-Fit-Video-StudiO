/**
 * Reel #08 "WHERE DOES FAT GO?" — 2D layer (footage, text, X stamps, data card, grade, grain) over the 3D.
 * Footage: Pexels (see assets/credits.json). `draft` marks shots that still use stand-in footage.
 */
import React from 'react';
import {AbsoluteFill, OffthreadVideo, Sequence, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Scene3D} from './Scene3D';
import {
  backOut,
  BLACK,
  CTA,
  DATA,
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
  TWIST,
  VANISH,
  win,
  X_LEAD,
} from './story';

export const REEL08_SECONDS = SECONDS;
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
      <text x={640} y={770} fill={c} style={{font: `700 40px ${FONT}`}}>{(36.4 + 0.3 * Math.sin(t * 2)).toFixed(1)}°C</text>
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
      <text x={950} y={545} fill={c} textAnchor="end" style={{font: `600 28px ${FONT}`}}>38°</text>
      <text x={950} y={1110} fill={c} textAnchor="end" style={{font: `600 28px ${FONT}`}}>20°</text>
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
    <div style={{position: 'absolute', left: 60, right: 60, top: y, textAlign: 'center', transform: `scale(${s})`, opacity: o, font: `${weight} ${size}px/1.08 ${FONT}`, color, letterSpacing: -1, textShadow: shadow ? '0 6px 28px rgba(0,0,0,0.75), 0 2px 6px rgba(0,0,0,0.6)' : undefined}}>
      {children}
    </div>
  );
};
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
  const lines = TEXT.openLoop;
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
          <div key={i} style={{font: `${isNum ? 900 : 700} ${isNum ? 96 : 72}px/1.15 ${FONT}`, color: isNum ? LIME : '#fff', minHeight: isNum ? 112 : 84, whiteSpace: 'pre'}}>
            {shown}
            {typing && cursorOn ? <span style={{color: LIME}}>▍</span> : null}
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

// ── data card ──
const DataCard: React.FC<{t: number}> = ({t}) => {
  if (t < DATA[0] || t >= DATA[1]) return null;
  const o = win(t, DATA[0], DATA[1], 0.25, 0.2);
  const split = easeOut(lin(t, DATA[0] + 0.5, DATA[0] + 1.4));
  const d = TEXT.data;
  const row = (at: number) => ({opacity: easeOut(lin(t, at, at + 0.25)), transform: `translateY(${20 * (1 - easeOut(lin(t, at, at + 0.25)))}px)`});
  return (
    <AbsoluteFill style={{background: `rgba(5,5,5,${0.72 * o})`}}>
      <div style={{position: 'absolute', left: 70, right: 70, top: 470, opacity: o}}>
        <div style={{font: `800 62px/1.1 ${FONT}`, color: '#fff', textAlign: 'center', ...row(DATA[0] + 0.1)}}>{d.title}</div>
        {/* the 10 kg bar splits into CO2 (84%) and water (16%) */}
        <div style={{marginTop: 54, height: 120, borderRadius: 24, overflow: 'hidden', display: 'flex', background: '#f1bf3a', boxShadow: '0 10px 40px rgba(0,0,0,0.5)'}}>
          <div style={{width: `${100 - 16 * split}%`, background: split > 0 ? LIME : '#f1bf3a', display: 'flex', alignItems: 'center', justifyContent: 'center', font: `900 60px ${FONT}`, color: '#0a0a0a'}}>{split > 0.6 ? `${d.co2.pct}%` : '10 kg fat'}</div>
          <div style={{width: `${16 * split}%`, background: '#62c4ff', display: 'flex', alignItems: 'center', justifyContent: 'center', font: `900 40px ${FONT}`, color: '#0a0a0a'}}>{split > 0.6 ? `${d.h2o.pct}%` : ''}</div>
        </div>
        <div style={{marginTop: 50, display: 'flex', flexDirection: 'column', gap: 28}}>
          <div style={{display: 'flex', alignItems: 'baseline', gap: 22, ...row(DATA[0] + 1.3)}}>
            <span style={{font: `900 84px ${FONT}`, color: LIME, minWidth: 300}}>{d.co2.kg}</span>
            <span style={{font: `700 46px ${FONT}`, color: '#fff'}}>{d.co2.label}</span>
          </div>
          <div style={{display: 'flex', alignItems: 'baseline', gap: 22, ...row(DATA[0] + 1.6)}}>
            <span style={{font: `900 84px ${FONT}`, color: '#62c4ff', minWidth: 300}}>{d.h2o.kg}</span>
            <span style={{font: `700 38px ${FONT}`, color: '#fff'}}>{d.h2o.label}</span>
          </div>
        </div>
        <div style={{marginTop: 46, font: `600 30px/1.3 ${FONT}`, color: 'rgba(255,255,255,0.8)', textAlign: 'center', ...row(DATA[0] + 2.0)}}>{d.equation}</div>
        <div style={{marginTop: 16, font: `600 30px/1.3 ${FONT}`, color: 'rgba(255,255,255,0.8)', textAlign: 'center', ...row(DATA[0] + 2.1)}}>{d.note}</div>
        <div style={{marginTop: 26, font: `600 24px ${FONT}`, color: 'rgba(255,255,255,0.55)', textAlign: 'center', ...row(DATA[0] + 2.2)}}>{d.source}</div>
      </div>
    </AbsoluteFill>
  );
};

// ── CTA ──
const Cta: React.FC<{t: number}> = ({t}) => {
  if (t < CTA[0]) return null;
  const k = (d: number) => backOut(lin(t, CTA[0] + d, CTA[0] + d + 0.25), 2);
  const fade = 1 - lin(t, CTA[1] - 0.5, CTA[1] - 0.15); // gone before the last frame: clean loop
  return (
    <AbsoluteFill style={{alignItems: 'center', opacity: fade}}>
      <div style={{position: 'absolute', top: 560, transform: `scale(${k(0)})`, padding: '22px 54px', background: LIME, borderRadius: 999, font: `900 96px ${FONT}`, color: '#0a0a0a', boxShadow: '0 12px 40px rgba(139,210,63,0.45)'}}>{TEXT.cta.part}</div>
      <div style={{position: 'absolute', top: 760, transform: `scale(${k(0.25)})`, padding: '18px 60px', border: '5px solid #fff', borderRadius: 999, font: `800 72px ${FONT}`, color: '#fff', background: 'rgba(0,0,0,0.45)'}}>{TEXT.cta.follow}</div>
      <div style={{position: 'absolute', top: 920, opacity: lin(t, CTA[0] + 0.45, CTA[0] + 0.7), font: `700 38px ${FONT}`, color: 'rgba(255,255,255,0.85)'}}>GoalCrush Fit</div>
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

export const Reel08: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const sh = frameShake(t);
  const heat = GUESSES[3];
  const heatOn = t >= heat.at[0] && t < heat.at[1];
  return (
    <AbsoluteFill style={{background: BLACK, overflow: 'hidden'}}>
      <ThermalFilter />
      <AbsoluteFill style={{transform: `translate(${sh.x}px, ${sh.y}px) scale(1.03)`}}>
        {/* 3D (the heat guess goes through the thermal-style false-colour filter) */}
        <AbsoluteFill style={heatOn ? {background: '#000', filter: 'url(#thermal)'} : undefined}>
          <Scene3D t={t} />
        </AbsoluteFill>
        {heatOn ? <ThermalHud t={t} /> : null}
        {/* the breath cloud bridges the cut */}
        <AbsoluteFill style={{background: 'radial-gradient(circle at 45% 55%, rgba(255,255,255,0.85), rgba(255,255,255,0) 60%)', opacity: win(t, MATCH_CUT - 0.3, MATCH_CUT + 0.35, 0.25, 0.4)}} />
      </AbsoluteFill>
      <Vignette />

      {/* HOOK + QUESTION */}
      <Pop t={t} at={[0.12, VANISH[1] + 0.12]} y={330} size={96}>
        10 kg of fat
      </Pop>
      <Pop t={t} at={[VANISH[0], HOOK[1]]} y={440} size={120} color={LIME}>
        vanished.
      </Pop>
      <Pop t={t} at={QUESTION} y={330} size={100}>
        Where did it
        <br />
        <Lime>actually</Lime> go?
      </Pop>
      <Pop t={t} at={QUESTION} delay={0.45} y={1380} size={44} weight={700} color="rgba(255,255,255,0.9)">
        {TEXT.questionSub}
      </Pop>

      {/* QUIZ */}
      {GUESSES.map((g, i) => (
        <React.Fragment key={g.id}>
          <div style={{position: 'absolute', left: 0, right: 0, top: 250, textAlign: 'center', font: `800 38px ${FONT}`, color: LIME, opacity: win(t, g.at[0], g.at[1], 0.15, 0.1)}}>GUESS {i + 1}/4</div>
          <Pop t={t} at={g.at} y={1250} size={104}>
            {g.text}
          </Pop>
          <XStamp t={t} at={g.at[1] - X_LEAD} until={g.at[1]} />
        </React.Fragment>
      ))}

      {/* OPEN LOOP */}
      <Typewriter t={t} />

      {/* REVEAL */}
      <Pop t={t} at={[MATCH_CUT + 0.1, DATA[0]]} y={300} size={84}>
        You
      </Pop>
      <Pop t={t} at={[MATCH_CUT + 0.3, DATA[0]]} y={390} size={170} color={LIME}>
        BREATHE
      </Pop>
      <Pop t={t} at={[MATCH_CUT + 0.55, DATA[0]]} y={590} size={84}>
        it out.
      </Pop>
      <DataCard t={t} />

      {/* TWIST + CTA */}
      <Pop t={t} at={TWIST} y={330} size={84}>
        So why can’t you
        <br />
        just <Lime>breathe faster?</Lime>
      </Pop>
      <Cta t={t} />

      <Grain frame={frame} />
    </AbsoluteFill>
  );
};
