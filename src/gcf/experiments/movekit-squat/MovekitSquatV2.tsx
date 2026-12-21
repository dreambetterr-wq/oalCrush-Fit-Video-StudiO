import React from 'react';
import {AbsoluteFill, Audio, Easing, Img, interpolate, staticFile, useCurrentFrame} from 'remotion';
import {Logo} from '../../../reels/kit';
import {BRAND} from '../../brand';
import MOTION from '../../../../public/gcf/movekit/barbell-squat/motion.json';
import META from '../../../../public/gcf/movekit/barbell-squat/meta.json';

/**
 * EXPERIMENT v3 · GoalCrush Fit × MoveKit — DEEP SQUAT vs HALF SQUAT (24 s, 1080×1920, 30 fps).
 *
 * Movement: the approved iteration-2 system (scripts/gcf/movekit/build-motion.py, motion.json). Both teams follow
 * the real pose path of the source's deeper rep; HALF moves in lockstep with DEEP at 44 % of its hip depth, so
 * both reach the bottom and lock out on the same frame. No pose is moved, warped or swapped here.
 * Muscle highlight: a glow masked to each frame's own baked red muscle overlay (m_<frame>.webp), its strength
 * following that frame's measured hip depth. Camera: 2D (push / track / roll on the whole stage, parallax layers).
 */
const FPS = 30;
export const MK3_SECONDS = 24;
export type Team = 'deep' | 'half';
export type Track = {img: string[]; depth: number[]; glutes: number[][]; quads: number[][]};
export const TR = MOTION as unknown as Record<Team, Track>;
export const C = META.crop as {w: number; h: number};
export const N = TR.deep.img.length; // 123, the shared cycle
export const OFFSET = 51; // cycle index at frame 0 → first bottom (index 87) lands at 1.2 s
const BOTTOM_IDX = TR.deep.depth.indexOf(Math.max(...TR.deep.depth));
export const idx = (f: number) => (((f + OFFSET) % N) + N) % N;
/** composition times (s) of every bottom, for beats */
export const BOTTOMS = Array.from({length: 7}, (_, k) => (BOTTOM_IDX - OFFSET + k * N) / FPS).filter((t) => t >= 0 && t < MK3_SECONDS);

export const GREEN = BRAND.green;
export const RED = BRAND.red;
export const COL = {deep: GREEN, half: RED};
export const NAME = {deep: 'TEAM DEEP', half: 'TEAM HALF'};

// ── stage: both figures on one floor
export const S = 0.84;
export const FLOOR = 1480;
export const FEET = 1022;
export const X0 = {deep: 20, half: 565};
export const stagePt = (t: Team, p: number[]) => ({x: X0[t] + p[0] * S, y: FLOOR - (FEET - p[1]) * S});

// ── easing helpers
export const cl = (v: number) => Math.min(1, Math.max(0, v));
export const k01 = (t: number, a: number, b: number, e = Easing.out(Easing.cubic)) => e(cl((t - a) / (b - a)));
export const win = (t: number, a: number, b: number, d = 0.3) => Math.min(k01(t, a, a + d), 1 - k01(t, b - d, b));
const near = (t: number, at: number, d: number) => Math.max(0, 1 - Math.abs(t - at) / d);

// ── 2D camera: shots (hard cut at each `from`), eased between two framings, plus handheld drift and impact shake
export type Cam = {s: number; cx: number; cy: number; r: number};
type Shot = {from: number; to: number; a: Cam; b: Cam; e?: (x: number) => number};
const io = Easing.inOut(Easing.cubic);
const SHOTS: Shot[] = [
  // HOOK: punch in on both, settle, ride the first bottom (1.2 s), pull out to the wide
  {from: 0, to: 1.25, a: {s: 1.42, cx: 540, cy: 1150, r: -1.6}, b: {s: 1.24, cx: 540, cy: 1120, r: -0.4}, e: Easing.out(Easing.cubic)},
  {from: 1.25, to: 3.0, a: {s: 1.24, cx: 540, cy: 1120, r: -0.4}, b: {s: 1.0, cx: 540, cy: 990, r: 0}},
  // CONFLICT: tracking shot across both lifters, through the second bottom (5.3 s)
  {from: 3.0, to: 4.4, a: {s: 1.42, cx: 300, cy: 1150, r: 0.8}, b: {s: 1.42, cx: 790, cy: 1150, r: -0.8}, e: io},
  // the comparison: wide with the depth gauges, through the second bottom (5.3 s)
  {from: 4.4, to: 6.6, a: {s: 0.96, cx: 540, cy: 930, r: 0}, b: {s: 0.92, cx: 540, cy: 900, r: 0}},
  // low push-in on both with the question
  {from: 6.6, to: 8.0, a: {s: 1.1, cx: 540, cy: 1160, r: 0.6}, b: {s: 1.24, cx: 540, cy: 1200, r: -0.3}, e: io},
  // SCIENCE: close on DEEP's hips through the third bottom (9.4 s)
  {from: 8.0, to: 10.5, a: {s: 1.5, cx: 300, cy: 1150, r: -0.6}, b: {s: 1.66, cx: 310, cy: 1170, r: 0.3}, e: io},
  // the study card: figures low and smaller, slow drift
  {from: 10.5, to: 16.0, a: {s: 0.8, cx: 540, cy: 730, r: 0}, b: {s: 0.84, cx: 540, cy: 750, r: 0}, e: io},
  // PAYOFF: low hero, push into the fifth bottom (17.6 s), ease back
  {from: 16.0, to: 17.7, a: {s: 1.04, cx: 540, cy: 1000, r: 0.6}, b: {s: 1.16, cx: 540, cy: 1060, r: 0}},
  {from: 17.7, to: 21.0, a: {s: 1.16, cx: 540, cy: 1060, r: 0}, b: {s: 1.02, cx: 540, cy: 1010, r: -0.4}, e: io},
  // ENGAGEMENT
  {from: 21.0, to: MK3_SECONDS, a: {s: 1.12, cx: 540, cy: 1060, r: 0.8}, b: {s: 0.98, cx: 540, cy: 1000, r: 0}},
];
const IMPACTS = [1.2, 17.6, 21.7];
const camAt = (t: number): Cam => {
  const sh = SHOTS.find((x) => t >= x.from && t < x.to) ?? SHOTS[SHOTS.length - 1];
  const k = (sh.e ?? Easing.out(Easing.quad))(cl((t - sh.from) / (sh.to - sh.from)));
  const L = (a: number, b: number) => a + (b - a) * k;
  const shake = IMPACTS.reduce((m, at) => m + (t >= at ? Math.exp(-(t - at) * 9) : 0), 0);
  return {
    s: L(sh.a.s, sh.b.s) * (1 + 0.012 * shake),
    cx: L(sh.a.cx, sh.b.cx) + 2.5 * Math.sin(t * 1.3) + 1.5 * Math.sin(t * 2.7 + 1) + 9 * shake * Math.sin(t * 61),
    cy: L(sh.a.cy, sh.b.cy) + 2 * Math.sin(t * 1.1 + 2) + 7 * shake * Math.sin(t * 53 + 1),
    r: L(sh.a.r, sh.b.r) + 0.18 * Math.sin(t * 0.8),
  };
};
/** CSS transform for a layer with parallax p (1 = moves with the figures) */
export const layerTf = (c: Cam, p: number) => {
  const s = 1 + (c.s - 1) * p;
  return `translate(540px, 960px) rotate(${c.r * p}deg) scale(${s}) translate(${-(540 + (c.cx - 540) * p)}px, ${-(960 + (c.cy - 960) * p)}px)`;
};
export const toScreen = (c: Cam, p: {x: number; y: number}) => {
  const dx = (p.x - c.cx) * c.s;
  const dy = (p.y - c.cy) * c.s;
  const a = (c.r * Math.PI) / 180;
  return {x: 540 + dx * Math.cos(a) - dy * Math.sin(a), y: 960 + dx * Math.sin(a) + dy * Math.cos(a)};
};

// deterministic pseudo-random for dust
const rnd = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

// ── layers
export const Backdrop: React.FC<{cam: Cam; t: number; lights: number; deepBoost: number; pool?: number}> = ({cam, t, lights, deepBoost, pool = 1}) => (
  <AbsoluteFill style={{background: '#04060c', overflow: 'hidden'}}>
    <AbsoluteFill style={{transform: layerTf(cam, 0.45), transformOrigin: '0 0'}}>
      {/* back wall haze, two coloured washes */}
      <div style={{position: 'absolute', left: -400, top: 200, width: 1100, height: 1500, background: `radial-gradient(ellipse at 55% 45%, ${GREEN}${Math.round(26 * lights * (1 + deepBoost)).toString(16).padStart(2, '0')} 0%, transparent 62%)`}} />
      <div style={{position: 'absolute', left: 380, top: 200, width: 1100, height: 1500, background: `radial-gradient(ellipse at 45% 45%, ${RED}${Math.round(30 * lights).toString(16).padStart(2, '0')} 0%, transparent 62%)`}} />
      {[0, 1, 2].map((i) => (
        <div key={i} style={{position: 'absolute', left: -200 + i * 420 + 60 * Math.sin(t * 0.21 + i * 2), top: 700 + 40 * Math.sin(t * 0.17 + i), width: 700, height: 420, borderRadius: '50%', background: 'radial-gradient(ellipse, rgba(150,170,230,0.07), transparent 70%)', filter: 'blur(30px)', opacity: lights}} />
      ))}
    </AbsoluteFill>
    {/* floor: perspective grid + light pools, moves almost with the figures */}
    <AbsoluteFill style={{transform: layerTf(cam, 0.9), transformOrigin: '0 0'}}>
      <svg width={2000} height={1000} viewBox="0 0 2000 1000" style={{position: 'absolute', left: -460, top: FLOOR - 40}}>
        <defs>
          <linearGradient id="v3fl" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#0c1120" />
            <stop offset="1" stopColor="#04060c" />
          </linearGradient>
          <linearGradient id="v3gr" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#8aa4ff" stopOpacity="0.3" />
            <stop offset="1" stopColor="#8aa4ff" stopOpacity="0" />
          </linearGradient>
        </defs>
        <rect width={2000} height={1000} fill="url(#v3fl)" />
        {Array.from({length: 21}, (_, i) => {
          const x = (i / 20) * 2000;
          return <line key={i} x1={1000 + (x - 1000) * 0.3} y1={0} x2={1000 + (x - 1000) * 2.4} y2={1000} stroke="url(#v3gr)" strokeWidth={1.4} />;
        })}
        {Array.from({length: 9}, (_, i) => (
          <line key={`h${i}`} x1={0} x2={2000} y1={Math.pow(i / 8, 1.8) * 1000} y2={Math.pow(i / 8, 1.8) * 1000} stroke="#8aa4ff" strokeOpacity={0.2 * (1 - i / 9)} />
        ))}
      </svg>
      {/* light pools under each lifter */}
      {(['deep', 'half'] as Team[]).map((tm) => (
        <div key={tm} style={{position: 'absolute', left: X0[tm] + 300 * S - 330, top: FLOOR - 70, width: 660, height: 140, borderRadius: '50%', background: `radial-gradient(ellipse, ${COL[tm]}${tm === 'deep' ? '50' : '44'} 0%, transparent 70%)`, opacity: pool * lights * (tm === 'deep' ? 1 + 0.6 * deepBoost : 1)}} />
      ))}
    </AbsoluteFill>
  </AbsoluteFill>
);

/** top-down volumetric beam over each lifter (stage space, slightly behind the figures) */
export const Beams: React.FC<{cam: Cam; lights: number; pulse: Record<Team, number>; deepBoost: number}> = ({cam, lights, pulse, deepBoost}) => (
  <AbsoluteFill style={{transform: layerTf(cam, 0.96), transformOrigin: '0 0', mixBlendMode: 'screen', pointerEvents: 'none'}}>
    {(['deep', 'half'] as Team[]).map((tm) => {
      const cx = X0[tm] + 300 * S;
      const k = lights * (0.75 + 0.35 * pulse[tm]) * (tm === 'deep' ? 1 + 0.5 * deepBoost : 1 - 0.25 * deepBoost);
      return (
        <div key={tm} style={{position: 'absolute', left: cx - 420, top: -200, width: 840, height: FLOOR + 260, clipPath: 'polygon(40% 0, 60% 0, 100% 100%, 0 100%)', background: `linear-gradient(180deg, ${COL[tm]}66 0%, ${COL[tm]}22 55%, transparent 100%)`, filter: 'blur(22px)', opacity: 0.55 * k}} />
      );
    })}
  </AbsoluteFill>
);

export const Dust: React.FC<{cam: Cam; t: number; front: boolean; lights: number}> = ({cam, t, front, lights}) => (
  <AbsoluteFill style={{transform: layerTf(cam, front ? 1.35 : 0.7), transformOrigin: '0 0', pointerEvents: 'none'}}>
    {Array.from({length: front ? 9 : 34}, (_, i) => {
      const j = i + (front ? 100 : 0);
      const x = -200 + rnd(j) * 1480;
      const y = ((rnd(j + 7) * 2200 - t * (12 + rnd(j + 3) * 22)) % 2200 + 2200) % 2200 - 200;
      const r = front ? 5 + rnd(j + 5) * 7 : 1.5 + rnd(j + 5) * 2.5;
      return (
        <div key={i} style={{position: 'absolute', left: x + 14 * Math.sin(t * 0.5 + j), top: y, width: r * 2, height: r * 2, borderRadius: r, background: '#dfe7ff', opacity: lights * (front ? 0.12 : 0.18 + 0.25 * rnd(j + 9)), filter: front ? 'blur(4px)' : undefined}} />
      );
    })}
  </AbsoluteFill>
);

const Lifter: React.FC<{team: Team; k: number; dim: number; glowMax: number}> = ({team, k, dim, glowMax}) => {
  const tr = TR[team];
  const img = tr.img[k];
  const c = COL[team];
  const d = tr.depth[k];
  // muscle glow follows this frame's hip depth (illustrative load), on this frame's own muscle overlay
  const glow = glowMax * Math.pow(cl(d), 1.3);
  const box: React.CSSProperties = {position: 'absolute', left: X0[team], top: FLOOR - FEET * S, width: C.w * S, height: C.h * S};
  const mask = staticFile(`gcf/movekit/barbell-squat/m_${img}.webp`);
  const maskCss: React.CSSProperties = {WebkitMaskImage: `url(${mask})`, maskImage: `url(${mask})`, WebkitMaskSize: '100% 100%', maskSize: '100% 100%', WebkitMaskRepeat: 'no-repeat', maskRepeat: 'no-repeat'};
  return (
    <div style={{opacity: 1 - 0.82 * dim}}>
      {/* contact shadow */}
      <div style={{position: 'absolute', left: X0[team] + 300 * S - 200, top: FLOOR - 26, width: 400, height: 52, borderRadius: '50%', background: 'radial-gradient(ellipse, rgba(0,0,0,0.8) 0%, rgba(0,0,0,0.35) 45%, transparent 72%)'}} />
      <Img src={staticFile(`gcf/movekit/barbell-squat/${img}.webp`)} style={{...box, filter: `drop-shadow(0 0 1.5px ${c}) drop-shadow(0 0 20px ${c}66) brightness(${0.9 + 0.05 * d}) contrast(1.12)`}} />
      {/* load mask must be decoded before the frame is captured */}
      <Img src={mask} style={{position: 'absolute', width: 1, height: 1, opacity: 0}} />
      {glow > 0.01 ? (
        <>
          <div style={{...box, ...maskCss, background: '#ff4a2a', mixBlendMode: 'screen', opacity: 0.55 * glow}} />
          <div style={{...box, ...maskCss, background: '#ff6a3a', mixBlendMode: 'screen', opacity: 0.6 * glow, filter: 'blur(9px)'}} />
        </>
      ) : null}
    </div>
  );
};

// ── graphics
export const H1: React.CSSProperties = {fontFamily: BRAND.title, fontWeight: 800, color: '#fff', letterSpacing: '-0.01em', lineHeight: 1.0, textShadow: '0 6px 34px rgba(0,0,0,0.8)'};
export const BODY: React.CSSProperties = {fontFamily: BRAND.body, fontWeight: 600, fontSize: 42, color: BRAND.labelHi, lineHeight: 1.25};

export const Slam: React.FC<{t: number; at: number; children: React.ReactNode; style?: React.CSSProperties; poster?: boolean}> = ({t, at, children, style, poster}) => {
  if (poster) return <span style={{display: 'inline-block', ...style}}>{children}</span>;
  if (t < at) return null;
  const k = k01(t, at, at + 0.18, Easing.out(Easing.back(2.2)));
  return <span style={{display: 'inline-block', transform: `scale(${1.6 - 0.6 * k})`, opacity: cl((t - at) / 0.06), ...style}}>{children}</span>;
};

export const TeamTag: React.FC<{team: Team; x: number; y: number; k: number}> = ({team, x, y, k}) =>
  k <= 0 ? null : (
    <div style={{position: 'absolute', left: x, top: y, transform: `translate(-50%, ${(1 - k) * -26}px)`, opacity: k, display: 'flex', alignItems: 'center', gap: 14, padding: '12px 26px', borderRadius: 14, background: 'rgba(6,9,20,0.8)', border: `2px solid ${COL[team]}`, boxShadow: `0 0 26px ${COL[team]}55`, whiteSpace: 'nowrap'}}>
      <div style={{width: 18, height: 18, borderRadius: 5, background: COL[team], boxShadow: `0 0 12px ${COL[team]}`}} />
      <div style={{fontFamily: BRAND.title, fontWeight: 800, fontSize: 46, color: '#fff'}}>{NAME[team]}</div>
    </div>
  );

/** the comparison, simplified: how far each lifter's hips go down, live, with each team's lowest point marked */
const HipGauges: React.FC<{k: number; d: Record<Team, number>}> = ({k, d}) => {
  if (k <= 0) return null;
  const H = 300;
  const max = {deep: Math.max(...TR.deep.depth), half: Math.max(...TR.half.depth)};
  return (
    <div style={{position: 'absolute', left: 190, width: 700, boxSizing: 'border-box', top: 300, transform: `translateY(${(1 - k) * -20}px)`, opacity: k, padding: '26px 44px 30px', borderRadius: 26, background: 'rgba(8,12,30,0.82)', border: '1.5px solid rgba(150,175,255,0.22)', boxShadow: '0 20px 60px rgba(0,0,0,0.5)'}}>
      <div style={{fontFamily: BRAND.title, fontWeight: 800, fontSize: 46, color: '#fff', textAlign: 'center', marginBottom: 18, whiteSpace: 'nowrap'}}>HOW LOW THE HIPS GO</div>
      <div style={{display: 'flex', gap: 120, justifyContent: 'center'}}>
        {(['deep', 'half'] as Team[]).map((tm) => (
          <div key={tm} style={{display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
            <div style={{position: 'relative', width: 64, height: H, borderRadius: 32, background: 'rgba(150,175,255,0.12)', overflow: 'hidden'}}>
              <div style={{position: 'absolute', left: 0, right: 0, top: 0, height: H * (d[tm] / max.deep), background: `linear-gradient(180deg, ${COL[tm]}40, ${COL[tm]})`, boxShadow: `0 0 22px ${COL[tm]}`, borderRadius: 32}} />
              <div style={{position: 'absolute', left: 0, right: 0, top: H * (max[tm] / max.deep) - 2, height: 4, background: '#fff', opacity: 0.85}} />
            </div>
            <div style={{fontFamily: BRAND.title, fontWeight: 800, fontSize: 46, color: COL[tm], marginTop: 14}}>{tm === 'deep' ? 'DEEP' : 'HALF'}</div>
          </div>
        ))}
      </div>
    </div>
  );
};

const Leader: React.FC<{at: {x: number; y: number}; dx: number; dy: number; text: string; k: number}> = ({at, dx, dy, text, k}) => {
  if (k <= 0) return null;
  const to = {x: at.x + dx * k, y: at.y + dy * k};
  return (
    <>
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        <line x1={at.x} y1={at.y} x2={to.x} y2={to.y} stroke="#fff" strokeWidth={4} opacity={0.9 * k} />
        <circle cx={at.x} cy={at.y} r={14 * k} fill="none" stroke="#fff" strokeWidth={4} />
      </svg>
      <div style={{position: 'absolute', left: to.x, top: to.y, transform: `translate(${dx > 0 ? '0' : '-100%'}, -50%)`, opacity: k, padding: '10px 26px', borderRadius: 999, background: '#fff', color: '#0a0f24', fontFamily: BRAND.body, fontWeight: 800, fontSize: 46, letterSpacing: '0.04em', whiteSpace: 'nowrap', boxShadow: '0 0 30px rgba(255,90,60,0.8)'}}>{text}</div>
    </>
  );
};

/** one muscle from Kubo 2019: mean bars with ± SD whiskers (values from the abstract), p for the group difference */
const StudyRow: React.FC<{label: string; sub: string; deep: [number, number]; half: [number, number]; note: string; t: number; at: number}> = ({label, sub, deep, half, note, t, at}) => {
  const scale = 66; // px per %, 10.2 % (6.7 + 3.5) fits in 680 px
  const k = (i: number) => k01(t, at + i * 0.2, at + i * 0.2 + 0.7);
  return (
    <div style={{marginTop: 26, opacity: k01(t, at - 0.1, at + 0.2)}}>
      <div style={{display: 'flex', alignItems: 'baseline', justifyContent: 'space-between'}}>
        <div>
          <span style={{fontFamily: BRAND.title, fontWeight: 800, fontSize: 50, color: '#fff'}}>{label}</span>
          <span style={{...BODY, fontSize: 36, marginLeft: 14}}>{sub}</span>
        </div>
        <div style={{fontFamily: BRAND.body, fontWeight: 800, fontSize: 38, color: '#fff', opacity: k(1)}}>{note}</div>
      </div>
      {([['deep', deep], ['half', half]] as [Team, [number, number]][]).map(([tm, [m, sd]], i) => (
        <div key={tm} style={{position: 'relative', display: 'flex', alignItems: 'center', height: 54, marginTop: 6}}>
          <div style={{width: 130, fontFamily: BRAND.body, fontWeight: 800, fontSize: 40, color: COL[tm]}}>{tm === 'deep' ? 'FULL' : 'HALF'}</div>
          <div style={{position: 'relative', width: 700, height: 40}}>
            <div style={{position: 'absolute', left: 0, top: 0, height: 40, width: m * scale * k(i), borderRadius: 8, background: `linear-gradient(90deg, ${COL[tm]}66, ${COL[tm]})`}} />
            {/* ± SD whisker */}
            <div style={{position: 'absolute', top: 18, height: 4, left: Math.max(0, m - sd) * scale, width: (Math.min(m, sd) + sd) * scale, background: '#fff', opacity: 0.75 * k(i)}} />
            <div style={{position: 'absolute', top: 8, height: 24, width: 4, left: (m + sd) * scale - 2, background: '#fff', opacity: 0.75 * k(i)}} />
            <div style={{position: 'absolute', top: -2, left: (m + sd) * scale + 16, fontFamily: BRAND.title, fontWeight: 800, fontSize: 40, color: '#fff', opacity: k(i), whiteSpace: 'nowrap'}}>+{m.toFixed(1)}%</div>
          </div>
        </div>
      ))}
    </div>
  );
};

export const MovekitSquatV3: React.FC = () => {
  const f = useCurrentFrame();
  const t = f / FPS;
  const cam = camAt(t);
  const k = idx(f);
  const d = {deep: TR.deep.depth[k], half: TR.half.depth[k]};
  const pulse = {deep: cl(d.deep), half: cl(d.half / 0.5)};

  // lights: hard switch-on at frame 1 with a short flicker, then steady
  const lights = f === 0 ? 1 : t < 0.35 ? (Math.floor(t * 40) % 3 === 1 ? 0.35 : 1) : 1;
  const deepBoost = k01(t, 16.0, 16.8) * (1 - k01(t, 20.7, 21.0));
  const solo: Team | null = t >= 8 && t < 10.5 ? 'deep' : null;
  // light sweep on every hard cut
  const sweep = [3.0, 4.4, 6.6, 8.0, 10.5, 16.0, 21.0].map((at) => (t >= at && t < at + 0.35 ? (t - at) / 0.35 : -1)).find((v) => v >= 0) ?? -1;
  const flash = Math.max(f >= 1 ? 0.4 * Math.exp(-(t - 0.033) * 14) : 0, ...IMPACTS.map((at) => (t >= at ? 0.06 * Math.exp(-(t - at) * 18) : 0)));

  const ptDeep = (kind: 'glutes' | 'quads') => toScreen(cam, stagePt('deep', TR.deep[kind][k]));
  const head = (tm: Team) => toScreen(cam, stagePt(tm, [300, 30]));

  return (
    <AbsoluteFill style={{background: '#04060c', overflow: 'hidden'}}>
      <Backdrop cam={cam} t={t} lights={lights} deepBoost={deepBoost} />
      <Dust cam={cam} t={t} front={false} lights={lights} />
      <Beams cam={cam} lights={lights} pulse={pulse} deepBoost={deepBoost} />
      <AbsoluteFill style={{transform: layerTf(cam, 1), transformOrigin: '0 0'}}>
        {(['deep', 'half'] as Team[]).map((tm) => (
          <Lifter key={tm} team={tm} k={k} dim={solo && solo !== tm ? 1 : t >= 16 && t < 21 && tm === 'half' ? 0.25 * deepBoost : 0} glowMax={1} />
        ))}
      </AbsoluteFill>
      <Dust cam={cam} t={t} front lights={lights} />
      {/* grade */}
      <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 52%, transparent 42%, rgba(0,0,0,0.7) 100%)'}} />
      <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(2,4,10,0.8) 0%, transparent 24%, transparent 76%, rgba(2,4,10,0.85) 100%)'}} />
      {sweep >= 0 ? <AbsoluteFill style={{background: `linear-gradient(115deg, transparent ${-30 + sweep * 130}%, rgba(255,255,255,0.22) ${-15 + sweep * 130}%, transparent ${0 + sweep * 130}%)`, mixBlendMode: 'screen'}} /> : null}

      {/* HOOK 0–3 */}
      {t < 3.1 ? (
        <div style={{position: 'absolute', left: 30, right: 30, top: 190 - 40 * k01(t, 2.0, 2.6), textAlign: 'center', opacity: 1 - k01(t, 2.8, 3.05), transform: `scale(${1 - 0.18 * k01(t, 2.0, 2.6)})`, transformOrigin: '50% 0'}}>
          <div style={{...H1, fontSize: 132}}>
            <Slam t={t} at={0.03} poster={f === 0} style={{color: GREEN}}>DEEP SQUAT</Slam>
          </div>
          <div style={{...H1, fontSize: 132, marginTop: 6}}>
            <Slam t={t} at={0.35} poster={f === 0}>OR</Slam> <Slam t={t} at={0.6} poster={f === 0} style={{color: RED}}>HALF?</Slam>
          </div>
        </div>
      ) : null}
      {t >= 2.0 && t < 3.0 ? (['deep', 'half'] as Team[]).map((tm) => <TeamTag key={tm} team={tm} x={head(tm).x} y={head(tm).y - 30} k={win(t, 2.0 + (tm === 'half' ? 0.12 : 0), 3.0, 0.25)} />) : null}

      {/* CONFLICT 3–8 */}
      {t >= 3.0 && t < 4.4 ? (
        <>
          <TeamTag team="deep" x={toScreen(cam, stagePt('deep', [300, 0])).x} y={260} k={win(t, 3.05, 4.4, 0.2)} />
          <TeamTag team="half" x={toScreen(cam, stagePt('half', [300, 0])).x} y={260} k={win(t, 3.6, 4.4, 0.2)} />
        </>
      ) : null}
      {t >= 4.4 && t < 6.6 ? (
        <>
          <HipGauges k={win(t, 4.45, 6.6, 0.3)} d={d} />
          <div style={{position: 'absolute', left: 40, right: 40, top: 180, textAlign: 'center', opacity: win(t, 4.45, 6.6, 0.25)}}>
            <div style={{...H1, fontSize: 64}}>Same lift. Different depth.</div>
          </div>
        </>
      ) : null}
      {t >= 6.6 && t < 8.0 ? (
        <div style={{position: 'absolute', left: 40, right: 40, top: 200, textAlign: 'center', opacity: win(t, 6.65, 8.0, 0.2)}}>
          <div style={{...H1, fontSize: 84}}>Which one builds</div>
          <div style={{...H1, fontSize: 84, color: GREEN}}>more muscle?</div>
        </div>
      ) : null}

      {/* SCIENCE 8–16 */}
      {t >= 8.0 && t < 10.5 ? (
        <>
          <div style={{position: 'absolute', left: 40, right: 40, top: 200, textAlign: 'center', opacity: win(t, 8.05, 10.5, 0.25)}}>
            <div style={{...H1, fontSize: 70}}>At the bottom of a</div>
            <div style={{...H1, fontSize: 70, color: GREEN}}>full squat</div>
          </div>
          <Leader at={ptDeep('glutes')} dx={-150} dy={240} text="GLUTES" k={k01(t, 8.6, 8.95) * (1 - k01(t, 10.2, 10.5))} />
          <Leader at={ptDeep('quads')} dx={170} dy={260} text="QUADS" k={k01(t, 9.0, 9.35) * (1 - k01(t, 10.2, 10.5))} />
        </>
      ) : null}
      {t >= 10.5 && t < 16.0 ? (
        <div style={{position: 'absolute', left: 50, right: 50, top: 170, opacity: win(t, 10.55, 16.0, 0.3), transform: `translateY(${(1 - k01(t, 10.55, 10.9)) * -20}px)`, background: 'rgba(8,12,30,0.86)', border: '1.5px solid rgba(150,175,255,0.22)', borderRadius: 28, padding: '28px 36px 30px', boxShadow: '0 24px 70px rgba(0,0,0,0.55)'}}>
          <div style={{...BODY, fontSize: 38, fontWeight: 800, letterSpacing: '0.08em', color: '#fff'}}>MUSCLE GROWTH AFTER 10 WEEKS</div>
          <div style={{...BODY, fontSize: 36, marginTop: 4}}>Kubo et al. 2019 · MRI · 17 men</div>
          <StudyRow label="Glutes" sub="(gluteus max.)" deep={[6.7, 3.5]} half={[2.2, 2.6]} note="FULL > HALF" t={t} at={11.0} />
          <StudyRow label="Adductors" sub="(inner thigh)" deep={[6.2, 2.6]} half={[2.7, 3.1]} note="FULL > HALF" t={t} at={12.0} />
          <div style={{marginTop: 26, opacity: k01(t, 13.1, 13.5)}}>
            <span style={{fontFamily: BRAND.title, fontWeight: 800, fontSize: 50, color: '#fff'}}>Quads</span>
            <span style={{...BODY, marginLeft: 16, color: '#fff'}}>grew in both: +4.9% / +4.6%</span>
          </div>
          <div style={{...BODY, fontSize: 36, marginTop: 18, paddingTop: 14, borderTop: '1.5px solid rgba(150,175,255,0.2)', opacity: k01(t, 13.9, 14.3)}}>
            <span style={{color: '#fff', fontWeight: 800}}>Bloomquist 2013:</span> deep grew the front thigh more.
          </div>
          <div style={{...BODY, fontSize: 34, marginTop: 8, opacity: k01(t, 14.5, 14.9)}}>Bars = average · line = ± SD · small studies</div>
        </div>
      ) : null}

      {/* PAYOFF 16–21 */}
      {t >= 16.0 && t < 21.0 ? (
        <div style={{position: 'absolute', left: 40, right: 40, top: 190, textAlign: 'center', opacity: win(t, 16.05, 21.0, 0.3)}}>
          <div style={{...H1, fontSize: 64, opacity: k01(t, 16.05, 16.4)}}>In a 10-week study</div>
          <div style={{...H1, fontSize: 94, color: GREEN, marginTop: 10, transform: `scale(${0.92 + 0.08 * k01(t, 16.3, 16.7, Easing.out(Easing.back(2)))})`, opacity: k01(t, 16.3, 16.5)}}>FULL SQUATS GREW<br />MORE GLUTES</div>
          <div style={{...H1, fontSize: 56, marginTop: 18, opacity: k01(t, 17.6, 17.9)}}>Both depths grew the quads.</div>
          <div style={{display: 'inline-block', marginTop: 22, padding: '14px 28px', borderRadius: 20, background: 'rgba(8,12,30,0.82)', border: '1.5px solid rgba(150,175,255,0.22)', ...BODY, fontSize: 36, opacity: k01(t, 18.6, 19.0)}}>
            Kubo 2019 · Bloomquist 2013
            <br />
            Small studies · young men · 10–12 weeks
          </div>
        </div>
      ) : null}

      {/* ENGAGEMENT 21–24 */}
      {t >= 21.0 ? (
        <div style={{position: 'absolute', left: 30, right: 30, top: 200, textAlign: 'center'}}>
          <div style={{...H1, fontSize: 120}}>
            <Slam t={t} at={21.0} style={{color: GREEN}}>TEAM DEEP</Slam>
          </div>
          <div style={{...H1, fontSize: 120, marginTop: 6}}>
            <Slam t={t} at={21.25}>OR</Slam> <Slam t={t} at={21.45} style={{color: RED}}>TEAM HALF?</Slam>
          </div>
          <div style={{display: 'inline-block', marginTop: 34, padding: '16px 42px', borderRadius: 999, background: '#fff', color: '#0a0f24', fontFamily: BRAND.title, fontWeight: 800, fontSize: 62, opacity: k01(t, 21.7, 21.9), transform: `scale(${0.8 + 0.2 * k01(t, 21.7, 21.95, Easing.out(Easing.back(2.5)))})`}}>COMMENT BELOW! 👇</div>
        </div>
      ) : null}
      {t >= 22.4 ? <Logo x={540} y={1420} k={k01(t, 22.4, 23.3, (x) => x)} scale={0.85} /> : null}

      <AbsoluteFill style={{background: '#fff', opacity: flash, pointerEvents: 'none'}} />
      <Audio src={staticFile('gcf/movekit/deep-vs-half-v3-sfx.wav')} />
    </AbsoluteFill>
  );
};
