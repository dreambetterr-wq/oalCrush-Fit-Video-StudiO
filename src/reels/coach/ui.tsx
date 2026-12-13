/**
 * GoalCrush Fit educational UI kit (screen space 1080×1920; text ≥42 px; everything inside x<950, y<1536).
 *   Keyword    big pop-in headline pill (one or more lines, per-line colour, optional word-by-word reveal)
 *   Tag        small label pill with an animated leader line to a live point
 *   Card       two-line label card (title + role), optionally with a leader
 *   BrandBug   GOALCRUSH FIT corner mark
 */
import React from 'react';
import {Easing, interpolate} from 'remotion';
import {V} from './rig';

export const FONT = '"Poppins", sans-serif';
export const NAVY = '#0C1822';
export const LIME = '#8CF24A';
const cl = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const back = Easing.out(Easing.back(1.7));

/** visibility 0…1: in over 0.25 s at `a`, out over 0.2 s at `b` */
export const vis = (t: number, a: number, b: number) => Math.min(interpolate(t, [a, a + 0.25], [0, 1], cl), interpolate(t, [b, b + 0.2], [1, 0], cl));

export type KwLine = {text: string; color?: string; at?: number};
/**
 * Headline plate: optional lime kicker (small, tracked) above big lines. Frosted dark plate, lime accent bar,
 * no heavy border. A line with `at` grows in when it is spoken (no empty space reserved before that).
 */
export const Keyword: React.FC<{t: number; a: number; b: number; lines: KwLine[]; y: number; size?: number; dark?: boolean; kicker?: string}> = ({t, a, b, lines, y, size = 64, kicker}) => {
  const o = vis(t, a, b);
  if (o <= 0) return null;
  const sc = interpolate(t, [a, a + 0.35], [0.9, 1], {...cl, easing: back});
  const lh = size * 1.1;
  return (
    <div style={{position: 'absolute', left: 70, width: 870, top: y, display: 'flex', justifyContent: 'center', opacity: o}}>
      <div style={{position: 'relative', padding: '22px 38px 24px', borderRadius: 26, background: 'rgba(8,16,24,0.8)', backdropFilter: 'blur(10px)', textAlign: 'center', transform: `scale(${sc})`, boxShadow: '0 16px 44px rgba(0,0,0,0.32)'}}>
        <div style={{position: 'absolute', left: '50%', top: 0, width: 84, height: 7, marginLeft: -42, borderRadius: '0 0 4px 4px', background: LIME}} />
        {kicker ? <div style={{font: `800 42px/1.25 ${FONT}`, letterSpacing: 4, color: LIME, marginBottom: 2, whiteSpace: 'nowrap'}}>{kicker}</div> : null}
        {lines.map((l, i) => {
          const lo = l.at === undefined ? 1 : Easing.out(Easing.cubic)(interpolate(t, [l.at, l.at + 0.25], [0, 1], cl));
          return (
            <div key={i} style={{height: lh * lo, overflow: 'hidden'}}>
              <div style={{font: `900 ${size}px/${lh}px ${FONT}`, letterSpacing: 0.5, color: l.color ?? '#fff', opacity: lo, transform: `translateY(${(1 - lo) * 24}px)`, whiteSpace: 'nowrap'}}>
                {l.text}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/** pill label at (x,y) (top-left) with a leader from its anchor side to `to` */
export const Tag: React.FC<{t: number; a: number; b: number; x: number; y: number; text: string; color: string; to?: V; from?: 'left' | 'right' | 'top' | 'bottom'; w?: number}> = ({t, a, b, x, y, text, color, to, from = 'left', w}) => {
  const o = vis(t, a, b);
  if (o <= 0) return null;
  const grow = interpolate(t, [a, a + 0.35], [0, 1], cl);
  const H = 76;
  const width = w ?? text.length * 30 + 56;
  const start = from === 'left' ? {x, y: y + H / 2} : from === 'right' ? {x: x + width, y: y + H / 2} : from === 'top' ? {x: x + width / 2, y} : {x: x + width / 2, y: y + H};
  return (
    <>
      {to ? (
        <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{position: 'absolute', inset: 0, opacity: o}}>
          <line x1={start.x} y1={start.y} x2={start.x + (to.x - start.x) * grow} y2={start.y + (to.y - start.y) * grow} stroke={NAVY} strokeOpacity={0.6} strokeWidth={8} strokeLinecap="round" />
          <line x1={start.x} y1={start.y} x2={start.x + (to.x - start.x) * grow} y2={start.y + (to.y - start.y) * grow} stroke={color} strokeWidth={4} strokeLinecap="round" />
          <circle cx={to.x} cy={to.y} r={10 * grow} fill={color} stroke={NAVY} strokeWidth={3} />
          <circle cx={to.x} cy={to.y} r={10 + 16 * ((t * 1.4) % 1)} fill="none" stroke={color} strokeWidth={3} opacity={grow * (1 - ((t * 1.4) % 1))} />
        </svg>
      ) : null}
      <div style={{position: 'absolute', left: x, top: y, width, height: H, boxSizing: 'border-box', borderRadius: 38, background: 'rgba(8,16,24,0.85)', backdropFilter: 'blur(8px)', border: `3px solid ${color}`, color: '#fff', font: `800 44px/68px ${FONT}`, letterSpacing: 1, textAlign: 'center', whiteSpace: 'nowrap', opacity: o, transform: `scale(${interpolate(t, [a, a + 0.3], [0.8, 1], {...cl, easing: back})})`}}>
        {text}
      </div>
    </>
  );
};

/** two-line card: title (white) + role (colour) */
export const Card: React.FC<{t: number; a: number; b: number; x: number; y: number; w: number; title: string; sub: string; color: string; to?: V; lane?: number}> = ({t, a, b, x, y, w, title, sub, color, to, lane}) => {
  const o = vis(t, a, b);
  if (o <= 0) return null;
  const H = 132;
  const grow = interpolate(t, [a, a + 0.35], [0, 1], cl);
  const lx = lane ?? x + 36;
  const dx = interpolate(t, [a, a + 0.3], [-40, 0], {...cl, easing: Easing.out(Easing.cubic)});
  const path = to ? `M ${lx} ${y + H / 2} L ${lx} ${to.y} L ${to.x} ${to.y}` : '';
  return (
    <>
      {to ? (
        <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{position: 'absolute', inset: 0, opacity: o}}>
          <path d={path} fill="none" stroke={NAVY} strokeOpacity={0.55} strokeWidth={8} pathLength={1} strokeDasharray={`${grow} 1`} />
          <path d={path} fill="none" stroke={color} strokeWidth={4} pathLength={1} strokeDasharray={`${grow} 1`} />
          <circle cx={to.x} cy={to.y} r={10 * grow} fill={color} stroke={NAVY} strokeWidth={3} />
          <circle cx={to.x} cy={to.y} r={10 + 16 * ((t * 1.4) % 1)} fill="none" stroke={color} strokeWidth={3} opacity={grow * (1 - ((t * 1.4) % 1))} />
        </svg>
      ) : null}
      <div style={{position: 'absolute', left: x, top: y, width: w, height: H, boxSizing: 'border-box', padding: '16px 26px 0 80px', borderRadius: 24, background: 'rgba(8,16,24,0.85)', backdropFilter: 'blur(8px)', border: `2px solid ${color}`, opacity: o, transform: `translateX(${dx}px)`}}>
        <div style={{position: 'absolute', left: lx - x - 14, top: H / 2 - 17, width: 28, height: 28, borderRadius: 14, background: color}} />
        <div style={{font: `900 48px/1.05 ${FONT}`, color: '#fff', letterSpacing: 1, whiteSpace: 'nowrap'}}>{title}</div>
        <div style={{font: `700 42px/1.25 ${FONT}`, color, letterSpacing: 1, whiteSpace: 'nowrap'}}>{sub}</div>
      </div>
    </>
  );
};

export const BrandBug: React.FC<{light: boolean; o?: number}> = ({light, o = 1}) => (
  <div style={{position: 'absolute', left: 64, top: 64, opacity: o, font: `900 46px/1 ${FONT}`, color: light ? '#fff' : '#1D374A', letterSpacing: 1, textShadow: light ? '0 3px 12px rgba(0,0,0,0.45)' : 'none'}}>
    GOALCRUSH <span style={{color: light ? LIME : '#2F9140'}}>FIT</span>
  </div>
);
