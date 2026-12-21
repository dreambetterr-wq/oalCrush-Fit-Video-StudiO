import React from 'react';
import {AbsoluteFill, Easing, interpolate} from 'remotion';
import {Logo} from '../../reels/kit';
import {BRAND} from '../brand';
import {captionChunks, chunkTimes} from '../captions';
import type {Character, Overlay, Side} from '../types';

/**
 * GoalCrush Fit motion-graphics library. Pure functions of time; everything they show comes from the episode
 * script. Dark-glass cards with spaced caps labels, big white captions with key words underlined, team colours
 * only for the two characters, GoalCrush green for results.
 */
export type Word = {text: string; start: number; end: number; key: boolean; line: number};
type Chars = Record<Side, Character>;

export const clampI = (t: number, a: number, b: number, e: (x: number) => number = (x) => x) =>
  interpolate(t, [a, b], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: e});
export const inOut = (t: number, from: number, to: number, d = 0.3) => Math.min(clampI(t, from, from + d, Easing.out(Easing.cubic)), 1 - clampI(t, to - d, to, Easing.in(Easing.cubic)));
const LABEL: React.CSSProperties = {fontFamily: BRAND.body, fontWeight: 600, fontSize: 28, letterSpacing: '0.2em', textTransform: 'uppercase', color: BRAND.labelHi};
const GLASS: React.CSSProperties = {background: BRAND.glass, border: `1.5px solid ${BRAND.glassLine}`, borderRadius: 26, boxShadow: '0 20px 60px rgba(0,0,0,0.45)', backdropFilter: 'blur(10px)', boxSizing: 'border-box'};
const SHADOW = '0 6px 30px rgba(0,0,0,0.7)';

/** captions: phrase chunks (src/gcf/captions.ts); spoken words white, the rest dim, key words underlined */
export const Captions: React.FC<{words: Word[]; t: number; y: number}> = ({words, t, y}) => {
  const chunks = React.useMemo(() => captionChunks(words) as Word[][], [words]);
  const times = React.useMemo(() => chunkTimes(chunks), [chunks]);
  const idx = times.findIndex((c) => t >= c.from && t < c.to);
  if (idx < 0) return null;
  const c = chunks[idx];
  // a chunk that starts with the video is fully on screen on frame 0 (no half-faded first frame)
  const k = c[0].start < 0.25 ? 1 : clampI(t, c[0].start - 0.08, c[0].start + 0.06);
  return (
    <div style={{position: 'absolute', left: 50, right: 50, top: y, display: 'flex', justifyContent: 'center', opacity: k}}>
      <div style={{padding: '14px 30px 20px', borderRadius: 18, background: 'rgba(6,10,28,0.5)', textAlign: 'center'}}>
        {c.map((w, i) => {
          const said = t >= w.start - 0.03;
          const col = said ? BRAND.white : BRAND.dimText;
          return (
            <span key={i} style={{fontFamily: BRAND.title, fontWeight: 800, fontSize: 66, lineHeight: 1.18, color: col, textShadow: '0 4px 18px rgba(0,0,0,0.6)', textDecoration: w.key ? 'underline' : 'none', textDecorationThickness: 6, textUnderlineOffset: 10, textDecorationColor: col}}>
              {w.text}
              {i < c.length - 1 ? ' ' : ''}
            </span>
          );
        })}
      </div>
    </div>
  );
};

/** hook title: a title starting at 0 is fully on screen on frame 0 (no fade-in), and fades out at `to` */
export const HookTitle: React.FC<{o: Extract<Overlay, {kind: 'title'}>; t: number}> = ({o, t}) => {
  const instant = o.from <= 0;
  const out = 1 - clampI(t, o.to - 0.3, o.to, Easing.in(Easing.cubic));
  const k = instant ? out : inOut(t, o.from, o.to, 0.3);
  if (k <= 0) return null;
  const k2 = instant ? out : inOut(t, o.from + 0.35, o.to, 0.3);
  return (
    <div style={{position: 'absolute', left: 40, right: 40, top: 220, textAlign: 'center'}}>
      <div style={{fontFamily: BRAND.title, fontWeight: 800, fontSize: 100, lineHeight: 1.02, color: '#fff', letterSpacing: '-0.02em', whiteSpace: 'pre-line', opacity: k, transform: `scale(${0.92 + 0.08 * k})`, textShadow: SHADOW}}>{o.text}</div>
      {o.sub ? (
        <div style={{marginTop: 14, fontFamily: BRAND.title, fontWeight: 800, fontSize: (o.sub?.length ?? 0) > 22 ? 62 : 76, lineHeight: 1.05, color: BRAND.green, opacity: k2, transform: `translateY(${(1 - k2) * 24}px)`, textShadow: SHADOW, textDecoration: 'underline', textDecorationThickness: 7, textUnderlineOffset: 12}}>{o.sub}</div>
      ) : null}
    </div>
  );
};

export const TeamTag: React.FC<{c: Character; x: number; y: number; k: number}> = ({c, x, y, k}) =>
  k <= 0 ? null : (
    <div style={{position: 'absolute', left: x, top: y, transform: `translate(-50%, -100%) scale(${0.8 + 0.2 * k})`, opacity: k, display: 'flex', alignItems: 'center', gap: 12, padding: '10px 20px 10px 16px', borderRadius: 12, background: 'rgba(8,12,30,0.7)', border: `1.5px solid ${BRAND.glassLine}`, whiteSpace: 'nowrap'}}>
      <div style={{width: 18, height: 18, borderRadius: 4, background: c.color, boxShadow: `0 0 14px ${c.color}`}} />
      <div style={{fontFamily: BRAND.body, fontWeight: 700, fontSize: 30, letterSpacing: '0.14em', color: '#fff'}}>{c.label}</div>
    </div>
  );

/** intensity gauge: zones left to right, one needle per character (0..1 along the bar), moving in on entry */
export const Gauge: React.FC<{o: Extract<Overlay, {kind: 'gauge'}>; t: number; chars: Chars}> = ({o, t, chars}) => {
  const k = inOut(t, o.from, o.to, 0.35);
  if (k <= 0) return null;
  const W = 880;
  const zoneCol = ['#3a5bd9', '#8CF24A', '#ff8a3d'];
  return (
    <div style={{position: 'absolute', left: 60, top: 170, width: 960, opacity: k, transform: `translateY(${(1 - k) * -20}px)`, ...GLASS, padding: '28px 40px 36px'}}>
      <div style={LABEL}>{o.title}</div>
      <div style={{position: 'relative', marginTop: 84, height: 66, width: W, display: 'flex', gap: 6}}>
        {o.zones.map((z, i) => (
          <div key={z} style={{flex: 1, borderRadius: 10, background: zoneCol[i % 3], opacity: 0.85, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: BRAND.body, fontWeight: 800, fontSize: 30, letterSpacing: '0.1em', color: '#0a0f24'}}>
            {z}
          </div>
        ))}
        {(['a', 'b'] as Side[]).map((sd, i) => {
          const kk = clampI(t, o.from + 0.4 + i * 0.5, o.from + 1.6 + i * 0.5, Easing.out(Easing.cubic));
          const x = W * o.needles[sd] * kk;
          const above = sd === 'b';
          return (
            <div key={sd} style={{position: 'absolute', left: x, top: above ? -76 : 70, transform: 'translateX(-50%)', display: 'flex', flexDirection: above ? 'column' : 'column-reverse', alignItems: 'center'}}>
              <div style={{fontFamily: BRAND.body, fontWeight: 800, fontSize: 34, letterSpacing: '0.12em', color: chars[sd].color, whiteSpace: 'nowrap'}}>{chars[sd].label}</div>
              <div style={{width: 0, height: 0, borderLeft: '13px solid transparent', borderRight: '13px solid transparent', [above ? 'borderTop' : 'borderBottom']: `18px solid ${chars[sd].color}`}} />
            </div>
          );
        })}
      </div>
      <div style={{marginTop: 70, fontFamily: BRAND.body, fontWeight: 500, fontSize: 32, color: BRAND.labelHi}}>{o.source}</div>
    </div>
  );
};

/** live line chart without axis numbers (qualitative: higher / lower) */
export const LineChart: React.FC<{o: Extract<Overlay, {kind: 'lineChart'}>; t: number; chars: Chars}> = ({o, t, chars}) => {
  const k = inOut(t, o.from, o.to, 0.35);
  if (k <= 0) return null;
  const W = 900;
  const Hh = 230;
  const draw = clampI(t, o.from + 0.2, o.from + 1.6, Easing.out(Easing.cubic));
  const path = (sd: Side) => {
    const pts: string[] = [];
    const n = 90;
    const ecg = o.ecg?.[sd];
    const nn = ecg ? 360 : n;
    for (let i = 0; i <= nn * draw; i++) {
      const tt = t - (1 - i / nn) * 4;
      // heart-rate trace: a sharp QRS spike once per beat (scrolling with time), a small T wave after it
      const ph = ecg ? (((tt * ecg + (sd === 'a' ? 0 : 0.37)) % 1) + 1) % 1 : 0;
      const spike = ecg ? Math.exp(-(((ph - 0.1) / 0.018) ** 2)) - 0.28 * Math.exp(-(((ph - 0.14) / 0.015) ** 2)) + 0.14 * Math.exp(-(((ph - 0.38) / 0.06) ** 2)) : 0;
      const lvl = ecg ? o.level[sd] + o.wiggle[sd] * spike : o.level[sd] + o.wiggle[sd] * (Math.sin(tt * 2.3 + (sd === 'a' ? 0 : 1.7)) * 0.6 + Math.sin(tt * 5.1) * 0.4);
      const n = nn;
      pts.push(`${i ? 'L' : 'M'} ${((i / n) * W).toFixed(1)} ${(Hh - lvl * Hh).toFixed(1)}`);
    }
    return pts.join(' ');
  };
  return (
    <div style={{position: 'absolute', left: 60, top: o.top ?? 170, width: 960, opacity: k, transform: `translateY(${(1 - k) * -20}px)`, ...GLASS, padding: '26px 30px 30px'}}>
      <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16}}>
        <div style={LABEL}>{o.title}</div>
        <div style={{display: 'flex', gap: 26}}>
          {(['a', 'b'] as Side[]).map((sd) => (
            <div key={sd} style={{...LABEL, color: chars[sd].color, letterSpacing: '0.16em'}}>
              {chars[sd].label}
            </div>
          ))}
        </div>
      </div>
      <svg width={W} height={Hh} style={{overflow: 'visible', display: 'block'}}>
        {[0.25, 0.5, 0.75].map((g) => (
          <line key={g} x1={0} x2={W} y1={Hh * g} y2={Hh * g} stroke="rgba(150,175,255,0.12)" strokeWidth={1.5} />
        ))}
        {(['a', 'b'] as Side[]).map((sd) => (
          <path key={sd} d={path(sd)} fill="none" stroke={chars[sd].color} strokeWidth={o.ecg ? 5 : 6} strokeLinecap="round" strokeLinejoin="round" style={{filter: `drop-shadow(0 0 8px ${chars[sd].color})`}} />
        ))}
      </svg>
      {o.note ? <div style={{marginTop: 18, fontFamily: BRAND.body, fontWeight: 600, fontSize: 30, color: BRAND.labelHi, letterSpacing: '0.02em'}}>{o.note}</div> : null}
    </div>
  );
};

/** energy meters: a bar per character, filling in its colour; no numbers (the levels are illustrative and sway so
 * the lead changes hands: the video never declares a winner) */
export const Meter: React.FC<{o: Extract<Overlay, {kind: 'meter'}>; t: number; chars: Chars}> = ({o, t, chars}) => {
  const k = inOut(t, o.from, o.to, 0.35);
  if (k <= 0) return null;
  const W = 600;
  const fill = clampI(t, o.from + 0.15, o.from + 1.4, Easing.out(Easing.cubic));
  const sway = o.sway ?? 0.08;
  return (
    <div style={{position: 'absolute', left: 60, top: o.top ?? 170, width: 960, opacity: k, transform: `translateY(${(1 - k) * -20}px)`, ...GLASS, padding: '24px 34px 26px'}}>
      <div style={{...LABEL, marginBottom: 14}}>{o.title}</div>
      {(['a', 'b'] as Side[]).map((sd, i) => {
        const lv = Math.max(0.05, Math.min(1, o.level[sd] + sway * Math.sin(t * 1.9 + i * Math.PI)));
        const c = chars[sd].color;
        return (
          <div key={sd} style={{display: 'flex', alignItems: 'center', gap: 22, marginTop: i ? 14 : 0}}>
            <div style={{...LABEL, width: 250, color: c, letterSpacing: '0.12em', fontSize: 27, whiteSpace: 'nowrap'}}>{o.labels?.[sd] ?? chars[sd].label}</div>
            <div style={{position: 'relative', width: W, height: 30, borderRadius: 15, background: 'rgba(150,175,255,0.1)', overflow: 'hidden'}}>
              <div style={{position: 'absolute', left: 0, top: 0, bottom: 0, width: W * lv * fill, borderRadius: 15, background: `linear-gradient(90deg, ${c}55, ${c})`, boxShadow: `0 0 18px ${c}`}} />
              {[0.25, 0.5, 0.75].map((g) => (
                <div key={g} style={{position: 'absolute', left: W * g, top: 6, bottom: 6, width: 2, background: 'rgba(5,10,28,0.45)'}} />
              ))}
            </div>
          </div>
        );
      })}
      {o.note ? <div style={{marginTop: 16, fontFamily: BRAND.body, fontWeight: 600, fontSize: 27, color: BRAND.labelHi}}>{o.note}</div> : null}
    </div>
  );
};

/** split-screen tag: a team-coloured label pinned to one half of a split beat */
export const SplitTag: React.FC<{text: string; color: string; y: number; k: number}> = ({text, color, y, k}) =>
  k <= 0 ? null : (
    <div style={{position: 'absolute', left: 50, top: y, opacity: k, transform: `translateX(${(1 - k) * -30}px)`, display: 'flex', alignItems: 'center', gap: 14, padding: '12px 26px 12px 18px', borderRadius: 14, background: 'rgba(8,12,30,0.72)', border: `2px solid ${color}`, boxShadow: `0 0 24px ${color}55`}}>
      <div style={{width: 20, height: 20, borderRadius: 5, background: color, boxShadow: `0 0 14px ${color}`}} />
      <div style={{fontFamily: BRAND.title, fontWeight: 800, fontSize: 44, letterSpacing: '0.04em', color: '#fff'}}>{text}</div>
    </div>
  );

export const Pointer: React.FC<{at: {x: number; y: number}; text: string; k: number; color: string; dx: number; dy: number}> = ({at, text, k, color, dx, dy}) => {
  if (k <= 0) return null;
  const to = {x: at.x + dx * k, y: at.y + dy * k};
  return (
    <>
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        <line x1={at.x} y1={at.y} x2={to.x} y2={to.y} stroke="#fff" strokeWidth={3} opacity={0.85 * k} />
        <circle cx={at.x} cy={at.y} r={10 * k} fill="none" stroke="#fff" strokeWidth={3} />
      </svg>
      <div style={{position: 'absolute', left: to.x, top: to.y, transform: `translate(${dx > 0 ? '0' : '-100%'}, -50%)`, opacity: k, padding: '8px 20px', borderRadius: 999, background: '#fff', color: '#0a0f24', fontFamily: BRAND.body, fontWeight: 700, fontSize: 30, letterSpacing: '0.1em', whiteSpace: 'nowrap', boxShadow: `0 0 24px ${color}`}}>
        {text}
      </div>
    </>
  );
};

export const StudyCard: React.FC<{o: Extract<Overlay, {kind: 'study'}>; t: number; at?: number[]}> = ({o, t, at = []}) => {
  const k = inOut(t, o.from, o.to, 0.35);
  if (k <= 0) return null;
  return (
    <div style={{position: 'absolute', left: 60, top: 560, width: 960, opacity: k, transform: `translateX(${(1 - k) * -40}px)`, ...GLASS, padding: '40px 44px 44px 54px', overflow: 'hidden'}}>
      <div style={{position: 'absolute', left: 0, top: 0, bottom: 0, width: 12, background: BRAND.green, boxShadow: `0 0 26px ${BRAND.green}`}} />
      <div style={LABEL}>{o.tag}</div>
      <div style={{marginTop: 14, fontFamily: BRAND.title, fontWeight: 800, fontSize: 64, lineHeight: 1.05, color: '#fff'}}>{o.title}</div>
      <div style={{marginTop: 22, display: 'flex', flexDirection: 'column', gap: 10}}>
        {o.lines.map((ln, i) => {
          const a0 = at[i] ?? o.from + 0.45 + i * 0.35;
          const kk = clampI(t, a0 - 0.1, a0 + 0.25, Easing.out(Easing.cubic));
          return (
            <div key={i} style={{fontFamily: BRAND.body, fontWeight: 600, fontSize: 44, color: 'rgba(225,232,255,0.92)', opacity: kk, transform: `translateX(${(1 - kk) * 20}px)`}}>
              {ln}
            </div>
          );
        })}
      </div>
    </div>
  );
};

/** results: each bar grows when its cue word is spoken (`at`); the card enters just before the first one */
export const StatBars: React.FC<{o: Extract<Overlay, {kind: 'bars'}>; t: number; at: number[]}> = ({o, t, at}) => {
  const k = inOut(t, o.from, o.to, 0.35);
  if (k <= 0) return null;
  const max = Math.max(...o.bars.map((b) => b.value));
  return (
    // compact card in the upper third (≈ 880 × 470 px, was 960 × 590 at y 430): both walkers stay visible below it
    <div style={{position: 'absolute', left: 100, top: 236, width: 880, boxSizing: 'border-box', opacity: k, transform: `translateY(${(1 - k) * 30}px)`, ...GLASS, padding: '30px 38px 32px'}}>
      <div style={LABEL}>{o.title}</div>
      <div style={{marginTop: 20, display: 'flex', flexDirection: 'column', gap: 26}}>
        {o.bars.map((b, i) => {
          const kb = clampI(t, at[i] - 0.15, at[i] + 0.65, Easing.out(Easing.cubic));
          return (
            <div key={i} style={{opacity: clampI(t, at[i] - 0.3, at[i] - 0.05), transform: `translateX(${(1 - clampI(t, at[i] - 0.3, at[i], Easing.out(Easing.cubic))) * 30}px)`}}>
              <div style={{fontFamily: BRAND.body, fontWeight: 600, fontSize: 34, color: '#fff', marginBottom: 8}}>{b.label}</div>
              <div style={{display: 'flex', alignItems: 'center', gap: 24}}>
                <div style={{height: 32, width: Math.max(8, 500 * (b.value / max) * kb), borderRadius: 10, background: b.color ?? o.color, boxShadow: `0 0 26px ${b.color ?? o.color}99`}} />
                {/* the final value only (never an intermediate number): it appears with the bar, scale 0.8 → 1 */}
                <div style={{fontFamily: BRAND.title, fontWeight: 800, fontSize: 64, color: b.color ?? o.color, opacity: clampI(t, at[i] - 0.05, at[i] + 0.15), transform: `scale(${0.8 + 0.2 * clampI(t, at[i] - 0.05, at[i] + 0.25, Easing.out(Easing.back(2)))})`, transformOrigin: 'left center', textShadow: '0 4px 18px rgba(0,0,0,0.5)', fontVariantNumeric: 'tabular-nums'}}>{b.text}</div>
              </div>
            </div>
          );
        })}
      </div>
      <div style={{marginTop: 22, fontFamily: BRAND.body, fontWeight: 500, fontSize: 31, lineHeight: 1.35, color: o.noteColor ?? BRAND.labelHi, opacity: clampI(t, at[at.length - 1] + 0.4, at[at.length - 1] + 0.9)}}>{o.note}</div>
    </div>
  );
};

export const Chip: React.FC<{o: Extract<Overlay, {kind: 'chip'}>; t: number}> = ({o, t}) => {
  const k = inOut(t, o.from, o.to, 0.3);
  if (k <= 0) return null;
  return (
    <div style={{position: 'absolute', left: 0, right: 0, top: o.y, display: 'flex', justifyContent: 'center', opacity: k, transform: `translateY(${(1 - k) * -16}px)`}}>
      <div style={{display: 'flex', alignItems: 'center', gap: 14, padding: '14px 28px', borderRadius: 14, ...GLASS}}>
        <div style={{width: 16, height: 16, borderRadius: 999, background: o.color, boxShadow: `0 0 14px ${o.color}`}} />
        {o.plain ? (
          // a sentence-case science line: larger, wraps inside the frame
          <div style={{fontFamily: BRAND.title, fontWeight: 800, fontSize: 48, lineHeight: 1.2, color: '#fff', maxWidth: 900, textAlign: 'center', whiteSpace: 'pre-line'}}>{o.text}</div>
        ) : (
          <div style={{fontFamily: BRAND.body, fontWeight: 800, fontSize: 34, letterSpacing: '0.12em', color: '#fff', textTransform: 'uppercase'}}>{o.text}</div>
        )}
      </div>
    </div>
  );
};

const ICON: Record<string, (c: string) => React.ReactNode> = {
  talk: (c) => <path d="M10 14 h60 a8 8 0 0 1 8 8 v30 a8 8 0 0 1 -8 8 h-34 l-16 14 v-14 h-10 a8 8 0 0 1 -8 -8 v-30 a8 8 0 0 1 8 -8z" fill="none" stroke={c} strokeWidth={6} strokeLinejoin="round" />,
  sing: (c) => (
    <g fill="none" stroke={c} strokeWidth={6} strokeLinecap="round">
      <path d="M32 62 V18 l34 -8 v44" />
      <circle cx={24} cy={62} r={9} fill={c} />
      <circle cx={58} cy={54} r={9} fill={c} />
    </g>
  ),
  walk: (c) => <circle cx={44} cy={44} r={28} fill="none" stroke={c} strokeWidth={6} />,
  heart: (c) => <path d="M44 72 C10 50 8 22 28 16 C38 13 44 22 44 26 C44 22 50 13 60 16 C80 22 78 50 44 72z" fill="none" stroke={c} strokeWidth={6} />,
  clock: (c) => (
    <g fill="none" stroke={c} strokeWidth={6} strokeLinecap="round">
      <circle cx={44} cy={44} r={30} />
      <path d="M44 26 V44 L56 52" />
    </g>
  ),
};

/** rule card: an optional title, big icon cards with a check or a cross (each popping in on its cue word), a sub line */
export const IconRow: React.FC<{o: Extract<Overlay, {kind: 'iconRow'}>; t: number; at: number[]}> = ({o, t, at}) => {
  const k = inOut(t, o.from, o.to, 0.3);
  if (k <= 0) return null;
  // the sub line is the message to read: it comes in right after the first cue word (≈ 2.3 s on screen in the
  // pilot), not after the last one (was ≈ 0.5 s fully visible)
  const kSub = clampI(t, at[0] + 0.25, at[0] + 0.6, Easing.out(Easing.cubic));
  return (
    <div style={{position: 'absolute', left: 60, right: 60, top: 160, display: 'flex', flexDirection: 'column', alignItems: 'center', opacity: k}}>
      {o.title ? <div style={{fontFamily: BRAND.title, fontWeight: 800, fontSize: 76, letterSpacing: '0.02em', color: '#fff', textShadow: SHADOW, transform: `translateY(${(1 - k) * -20}px)`}}>{o.title}</div> : null}
      <div style={{marginTop: 24, display: 'flex', justifyContent: 'center', gap: 36}}>
        {o.items.map((it, i) => {
          const kk = clampI(t, at[i] - 0.1, at[i] + 0.35, Easing.out(Easing.back(1.8)));
          const col = it.ok ? BRAND.green : BRAND.red;
          return (
            <div key={i} style={{width: 400, padding: '22px 20px 24px', ...GLASS, border: `3px solid ${col}`, boxShadow: `0 0 40px ${col}55, 0 20px 60px rgba(0,0,0,0.45)`, display: 'flex', flexDirection: 'column', alignItems: 'center', opacity: Math.min(1, kk * 1.5), transform: `scale(${0.7 + 0.3 * kk})`}}>
              <svg width={118} height={118} viewBox="0 0 88 88">
                {ICON[it.icon](col)}
              </svg>
              <div style={{display: 'flex', alignItems: 'center', gap: 22, marginTop: 6}}>
                <div style={{fontFamily: BRAND.title, fontWeight: 800, fontSize: 66, color: '#fff'}}>{it.label}</div>
                <div style={{fontFamily: BRAND.title, fontWeight: 800, fontSize: 72, color: col}}>{it.ok ? '✓' : '✕'}</div>
              </div>
            </div>
          );
        })}
      </div>
      {o.sub ? <div style={{marginTop: 20, maxWidth: 900, padding: '14px 34px 16px', borderRadius: 16, background: 'rgba(5,8,22,0.86)', border: '2px solid rgba(255,255,255,0.14)', boxShadow: '0 12px 40px rgba(0,0,0,0.5)', fontFamily: BRAND.title, fontWeight: 700, fontSize: 50, lineHeight: 1.18, textAlign: 'center', textWrap: 'balance', color: '#fff', textShadow: '0 2px 8px rgba(0,0,0,0.6)', opacity: kSub, transform: `translateY(${(1 - kSub) * 16}px)`}}>{o.sub}</div> : null}
    </div>
  );
};

/** CTA: big lines (team names in team colours) popping in one by one, then the underlined call and the logo */
export const Cta: React.FC<{o: Extract<Overlay, {kind: 'cta'}>; t: number; chars: Chars}> = ({o, t, chars}) => {
  if (t < o.from || t > o.to) return null;
  const big = o.text.slice(0, -1);
  const call = o.text[o.text.length - 1];
  const tq = o.from + (o.lead ? 0.25 * o.lead.length + 0.25 : 0);
  const kc = clampI(t, tq + 0.35 * big.length + 0.2, tq + 0.35 * big.length + 0.6, Easing.out(Easing.back(1.5)));
  const kl = o.lead ? clampI(t, tq + 0.5, tq + 1.2) : clampI(t, o.from + 1.2, o.from + 2.6); // Ep1 timing unchanged
  const paint = (line: string) =>
    line.split(/(\s+)/).map((w, i) => {
      const wc = w.replace(/[^A-Za-z0-9-]/g, '');
      // lead-style CTAs (Ep 2+) also colour a word that extends a team label (RUN → RUNNING); Ep 1 matches exactly
      const sd = (['a', 'b'] as Side[]).find((s) => wc === chars[s].label || (!!o.lead && wc.length > chars[s].label.length && wc.toUpperCase().startsWith(chars[s].label)));
      return (
        <span key={i} style={{color: sd ? chars[sd].color : '#fff', textShadow: sd ? `0 0 30px ${chars[sd].color}88, ${SHADOW}` : SHADOW}}>
          {w}
        </span>
      );
    });
  return (
    <AbsoluteFill>
      <div style={{position: 'absolute', left: 30, right: 30, top: o.lead ? 200 : 170, textAlign: 'center'}}>
        {(o.lead ?? []).map((line, i) => {
          const k = clampI(t, o.from + i * 0.25, o.from + i * 0.25 + 0.3, Easing.out(Easing.cubic));
          return (
            <div key={`l${i}`} style={{fontFamily: BRAND.title, fontWeight: 800, fontSize: 54, lineHeight: 1.15, color: '#fff', opacity: k, transform: `translateY(${(1 - k) * 16}px)`, textShadow: SHADOW, marginBottom: i === (o.lead?.length ?? 0) - 1 ? 30 : 0}}>
              {paint(line)}
            </div>
          );
        })}
        {big.map((line, i) => {
          const t0 = o.from + (o.lead ? 0.25 * o.lead.length + 0.25 : 0);
          const k = clampI(t, t0 + i * 0.35, t0 + i * 0.35 + 0.4, Easing.out(Easing.back(1.6)));
          return (
            <div key={i} style={{fontFamily: BRAND.title, fontWeight: 800, fontSize: line.length > 14 ? Math.round((104 * 14) / line.length) : 104, lineHeight: 1.04, letterSpacing: '-0.01em', whiteSpace: 'nowrap', opacity: k, transform: `scale(${0.75 + 0.25 * k})`}}>
              {paint(line)}
            </div>
          );
        })}
        {/[A-Za-z0-9]/.test(call) ? (
          <div style={{marginTop: 22, fontFamily: BRAND.title, fontWeight: 800, fontSize: 66, color: '#fff', opacity: kc, transform: `translateY(${(1 - kc) * 20}px)`, textDecoration: 'underline', textDecorationThickness: 7, textUnderlineOffset: 12, textDecorationColor: BRAND.green, textShadow: SHADOW}}>{call}</div>
        ) : (
          // an emoji call (e.g. 👇): large, no underline, a small bounce
          <div style={{marginTop: 10, fontSize: 110, lineHeight: 1, opacity: kc, transform: `translateY(${(1 - kc) * 20 + Math.sin((t - o.from) * 6) * 8}px)`}}>{call}</div>
        )}
      </div>
      <Logo x={540} y={1580} k={kl} scale={0.5} />
    </AbsoluteFill>
  );
};

/** a big label above each walker (`at`: projected head-top points); rows cross-fade at their times */
export const Hud: React.FC<{o: Extract<Overlay, {kind: 'hud'}>; t: number; chars: Chars; at: Record<Side, {x: number; y: number}>}> = ({o, t, chars, at}) => {
  const k = inOut(t, o.from, o.to, 0.3);
  if (k <= 0) return null;
  return (
    <AbsoluteFill>
      {(['a', 'b'] as Side[]).map((sd, j) =>
        o.rows.map((r, i) => {
          const next = o.rows[i + 1]?.at ?? o.to + 1;
          const kin = clampI(t, r.at + j * 0.15, r.at + j * 0.15 + 0.35, Easing.out(Easing.back(1.6)));
          const kout = 1 - clampI(t, next - 0.2, next, Easing.in(Easing.cubic));
          const kk = Math.min(kin, kout) * k;
          if (kk <= 0) return null;
          const c = chars[sd].color;
          return (
            <div key={`${sd}${i}`} style={{position: 'absolute', left: o.size ? Math.max(262, Math.min(818, at[sd].x)) : at[sd].x, top: at[sd].y - 24, transform: `translate(-50%, -100%) scale(${0.7 + 0.3 * kk})`, opacity: kk, ...GLASS, borderColor: c, padding: '14px 26px 16px', whiteSpace: o.size ? 'pre' : 'nowrap', width: 'max-content', textAlign: 'center'}}>
              <div style={{fontFamily: BRAND.body, fontWeight: 700, fontSize: 26, letterSpacing: '0.16em', color: c}}>{chars[sd].label}</div>
              <div style={{fontFamily: BRAND.title, fontWeight: 800, fontSize: o.size ?? 64, lineHeight: 1.05, color: '#fff', textShadow: `0 0 24px ${c}66`}}>{r.text[sd]}</div>
            </div>
          );
        }),
      )}
    </AbsoluteFill>
  );
};

/** cut transition: a short exposure dip at a change of location (`k` 0..1..0 across the cut) */
export const CutDip: React.FC<{k: number}> = ({k}) => (k <= 0 ? null : <AbsoluteFill style={{background: `rgba(2,4,14,${0.85 * k})`, pointerEvents: 'none'}} />);

export const Vignette: React.FC = () => <AbsoluteFill style={{background: 'radial-gradient(ellipse 85% 70% at 50% 52%, rgba(0,0,0,0) 55%, rgba(2,4,14,0.55) 100%)', pointerEvents: 'none'}} />;

/** time-lapse clock, top centre: hh:mm read off the keys (linear), the minute digits never show a fraction */
export const Clock: React.FC<{o: Extract<Overlay, {kind: 'clock'}>; t: number}> = ({o, t}) => {
  const k = inOut(t, o.from, o.to, 0.25);
  if (k <= 0) return null;
  const ks = o.keys;
  let m = ks[0][1];
  for (let i = 1; i < ks.length; i++) {
    if (t <= ks[i][0]) {
      const [t0, m0] = ks[i - 1];
      const [t1, m1] = ks[i];
      m = m0 + (m1 - m0) * Math.max(0, Math.min(1, (t - t0) / (t1 - t0)));
      break;
    }
    m = ks[i][1];
  }
  const mm = Math.floor(m);
  const hh = Math.floor(mm / 60);
  const txt = `${String(hh).padStart(2, '0')}:${String(mm % 60).padStart(2, '0')}`;
  // the hand sweeps one turn per hour
  const ang = ((m % 60) / 60) * 360;
  return (
    <div style={{position: 'absolute', left: 0, right: 0, top: 200, display: 'flex', justifyContent: 'center', opacity: k, transform: `translateY(${(1 - k) * -20}px)`}}>
      <div style={{display: 'flex', alignItems: 'center', gap: 26, padding: '20px 40px 20px 28px', borderRadius: 26, ...GLASS}}>
        <svg width={92} height={92} viewBox="0 0 92 92">
          <circle cx={46} cy={46} r={40} fill="none" stroke="#fff" strokeWidth={6} />
          <line x1={46} y1={46} x2={46 + 22 * Math.sin(((m / 720) * 360 * Math.PI) / 180)} y2={46 - 22 * Math.cos(((m / 720) * 360 * Math.PI) / 180)} stroke="#fff" strokeWidth={6} strokeLinecap="round" />
          <line x1={46} y1={46} x2={46 + 32 * Math.sin((ang * Math.PI) / 180)} y2={46 - 32 * Math.cos((ang * Math.PI) / 180)} stroke={BRAND.green} strokeWidth={5} strokeLinecap="round" />
        </svg>
        <div>
          <div style={{fontFamily: BRAND.title, fontWeight: 800, fontSize: 88, lineHeight: 1, color: '#fff', fontVariantNumeric: 'tabular-nums', textShadow: SHADOW}}>{txt}</div>
          {o.label ? <div style={{marginTop: 8, fontFamily: BRAND.body, fontWeight: 700, fontSize: 28, letterSpacing: '0.14em', color: BRAND.labelHi}}>{o.label}</div> : null}
        </div>
      </div>
    </div>
  );
};

/** rule card: a title, then rows marked ✅ / ❌ popping in one after another */
export const RuleCard: React.FC<{o: Extract<Overlay, {kind: 'rule'}>; t: number}> = ({o, t}) => {
  const k = inOut(t, o.from, o.to, 0.3);
  if (k <= 0) return null;
  return (
    <div style={{position: 'absolute', left: 70, right: 70, top: 220, opacity: k, transform: `translateY(${(1 - k) * 30}px)`, ...GLASS, padding: '34px 40px 38px'}}>
      <div style={LABEL}>{o.title}</div>
      <div style={{marginTop: 22, display: 'flex', flexDirection: 'column', gap: 26}}>
        {o.rows.map((r, i) => {
          const ki = clampI(t, o.from + 0.35 + i * 0.6, o.from + 0.75 + i * 0.6, Easing.out(Easing.back(1.6)));
          return (
            <div key={i} style={{display: 'flex', alignItems: 'center', gap: 24, opacity: ki, transform: `translateX(${(1 - ki) * 30}px)`}}>
              <div style={{fontSize: 70, lineHeight: 1, transform: `scale(${0.7 + 0.3 * ki})`}}>{r.ok ? '✅' : '❌'}</div>
              <div>
                <div style={{fontFamily: BRAND.title, fontWeight: 800, fontSize: 58, lineHeight: 1.08, color: r.ok ? BRAND.green : '#fff'}}>{r.text}</div>
                {r.sub ? <div style={{marginTop: 6, fontFamily: BRAND.body, fontWeight: 600, fontSize: 32, color: BRAND.labelHi}}>{r.sub}</div> : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
