import React from 'react';
import {AbsoluteFill, Easing, interpolate} from 'remotion';
import {Logo, reel} from '../reels/kit';
import type {EpisodeScript, Side} from './types';

/**
 * GCF VS overlays, after the style reference: dark-glass HUD cards with small spaced caps labels, a study card with
 * an accent bar, big white bold captions with the key words underlined, team tags over the walkers.
 * Everything they show comes from the episode script.
 */
export type Word = {text: string; start: number; end: number; key: boolean; line: number};

const clampI = (t: number, a: number, b: number, e: (x: number) => number = (x) => x) => interpolate(t, [a, b], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: e});
const inOut = (t: number, from: number, to: number, d = 0.3) => Math.min(clampI(t, from, from + d, Easing.out(Easing.cubic)), 1 - clampI(t, to - d, to, Easing.in(Easing.cubic)));
const LABEL: React.CSSProperties = {fontFamily: reel.body, fontWeight: 600, fontSize: 24, letterSpacing: '0.22em', textTransform: 'uppercase', color: 'rgba(205,215,255,0.72)'};
const glass = (s: EpisodeScript): React.CSSProperties => ({background: s.palette.glass, border: `1.5px solid ${s.palette.glassLine}`, borderRadius: 26, boxShadow: '0 20px 60px rgba(0,0,0,0.45)', backdropFilter: 'blur(10px)'});

/** captions: the current line in chunks of ≤ 4 words; spoken words white, the rest dim, key words underlined */
export const Captions: React.FC<{s: EpisodeScript; words: Word[]; t: number; y?: number}> = ({s, words, t, y = 1330}) => {
  // chunk per line: break after punctuation or 4 words
  const chunks: Word[][] = [];
  let cur: Word[] = [];
  words.forEach((w, i) => {
    cur.push(w);
    const next = words[i + 1];
    if (!next || next.line !== w.line || cur.length >= 4 || (/[,.:;!?]$/.test(w.text) && cur.length >= 2)) {
      chunks.push(cur);
      cur = [];
    }
  });
  const idx = chunks.findIndex((c, i) => {
    const next = chunks[i + 1];
    const end = next && next[0].line === c[0].line ? next[0].start - 0.05 : c[c.length - 1].end + 0.45;
    return t >= c[0].start - 0.08 && t < end;
  });
  if (idx < 0) return null;
  const c = chunks[idx];
  const k = clampI(t, c[0].start - 0.08, c[0].start + 0.06);
  return (
    <div style={{position: 'absolute', left: 50, right: 50, top: y, display: 'flex', justifyContent: 'center', opacity: k}}>
      <div style={{padding: '14px 30px 20px', borderRadius: 18, background: 'rgba(6,10,28,0.5)', textAlign: 'center'}}>
        {c.map((w, i) => {
          const said = t >= w.start - 0.03;
          return (
            <span key={i} style={{fontFamily: reel.title, fontWeight: 800, fontSize: 66, lineHeight: 1.18, color: said ? s.palette.text : s.palette.dimText, textShadow: '0 4px 18px rgba(0,0,0,0.6)', textDecoration: w.key ? 'underline' : 'none', textDecorationThickness: 6, textUnderlineOffset: 10, textDecorationColor: said ? s.palette.text : s.palette.dimText}}>
              {w.text}
              {i < c.length - 1 ? ' ' : ''}
            </span>
          );
        })}
      </div>
    </div>
  );
};

export const TitleCard: React.FC<{s: EpisodeScript; t: number}> = ({s, t}) => (
  <>
    {s.titles.map((ti, i) => {
      const k = inOut(t, ti.from, ti.to, 0.35);
      if (k <= 0) return null;
      const k2 = inOut(t, ti.from + 0.45, ti.to, 0.35);
      return (
        <div key={i} style={{position: 'absolute', left: 40, right: 40, top: 230, textAlign: 'center'}}>
          <div style={{fontFamily: reel.title, fontWeight: 800, fontSize: 92, lineHeight: 1.04, color: '#fff', letterSpacing: '-0.02em', opacity: k, transform: `translateY(${(1 - k) * 24}px)`, textShadow: '0 6px 30px rgba(0,0,0,0.7)'}}>{ti.text}</div>
          {ti.sub ? (
            <div style={{marginTop: 12, fontFamily: reel.title, fontWeight: 800, fontSize: 92, lineHeight: 1.04, color: s.palette.accent, letterSpacing: '-0.02em', opacity: k2, transform: `translateY(${(1 - k2) * 24}px)`, textShadow: '0 6px 30px rgba(0,0,0,0.7)', textDecoration: 'underline', textDecorationThickness: 8, textUnderlineOffset: 14}}>
              {ti.sub}
            </div>
          ) : null}
        </div>
      );
    })}
  </>
);

/** small pill above a walker's head, like the reference's team labels */
export const TeamTag: React.FC<{s: EpisodeScript; side: Side; x: number; y: number; k: number}> = ({s, side, x, y, k}) => {
  if (k <= 0) return null;
  const c = s.characters[side];
  return (
    <div style={{position: 'absolute', left: x, top: y, transform: `translate(-50%, -100%) scale(${0.8 + 0.2 * k})`, opacity: k, display: 'flex', alignItems: 'center', gap: 12, padding: '10px 20px 10px 16px', borderRadius: 12, background: 'rgba(8,12,30,0.7)', border: `1.5px solid ${s.palette.glassLine}`, whiteSpace: 'nowrap'}}>
      <div style={{width: 18, height: 18, borderRadius: 4, background: c.color, boxShadow: `0 0 14px ${c.color}`}} />
      <div style={{fontFamily: reel.body, fontWeight: 700, fontSize: 30, letterSpacing: '0.14em', color: '#fff'}}>{c.label}</div>
    </div>
  );
};

/** heart-rate HUD: two live lines (no axis numbers), one per walker */
export const HeartHud: React.FC<{s: EpisodeScript; t: number}> = ({s, t}) => {
  const h = s.hud;
  const k = inOut(t, h.from, h.to, 0.35);
  if (k <= 0) return null;
  const W = 900;
  const Hh = 250;
  const draw = clampI(t, h.from + 0.2, h.from + 1.8, Easing.out(Easing.cubic));
  const path = (side: Side) => {
    const pts: string[] = [];
    const n = 90;
    for (let i = 0; i <= n * draw; i++) {
      const x = (i / n) * W;
      const tt = t - (1 - i / n) * 4; // the last 4 s, scrolling
      const lvl = h.level[side] + h.wiggle[side] * (Math.sin(tt * 2.3 + (side === 'a' ? 0 : 1.7)) * 0.6 + Math.sin(tt * 5.1) * 0.4);
      pts.push(`${i ? 'L' : 'M'} ${x.toFixed(1)} ${(Hh - lvl * Hh).toFixed(1)}`);
    }
    return pts.join(' ');
  };
  return (
    <div style={{position: 'absolute', left: 60, top: 150, width: 960, opacity: k, transform: `translateY(${(1 - k) * -20}px)`, ...glass(s), padding: '26px 30px 30px', boxSizing: 'border-box'}}>
      <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18}}>
        <div style={LABEL}>{h.label}</div>
        <div style={{display: 'flex', gap: 26}}>
          {(['a', 'b'] as Side[]).map((sd) => (
            <div key={sd} style={{...LABEL, color: s.characters[sd].color, letterSpacing: '0.16em'}}>
              {s.characters[sd].label}
            </div>
          ))}
        </div>
      </div>
      <svg width={W} height={Hh} style={{overflow: 'visible', display: 'block'}}>
        {[0.25, 0.5, 0.75].map((g) => (
          <line key={g} x1={0} x2={W} y1={Hh * g} y2={Hh * g} stroke="rgba(150,175,255,0.12)" strokeWidth={1.5} />
        ))}
        {(['a', 'b'] as Side[]).map((sd) => (
          <path key={sd} d={path(sd)} fill="none" stroke={s.characters[sd].color} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" style={{filter: `drop-shadow(0 0 8px ${s.characters[sd].color})`}} />
        ))}
      </svg>
    </div>
  );
};

/** label pill with a line to a screen point (the x-ray heart) */
export const Pointer: React.FC<{at: {x: number; y: number}; text: string; k: number; color: string; dx?: number; dy?: number}> = ({at, text, k, color, dx = 170, dy = -150}) => {
  if (k <= 0) return null;
  const to = {x: at.x + dx * k, y: at.y + dy * k};
  return (
    <>
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        <line x1={at.x} y1={at.y} x2={to.x} y2={to.y} stroke="#fff" strokeWidth={3} opacity={0.85 * k} />
        <circle cx={at.x} cy={at.y} r={10 * k} fill="none" stroke="#fff" strokeWidth={3} />
      </svg>
      <div style={{position: 'absolute', left: to.x, top: to.y, transform: `translate(${dx > 0 ? '0' : '-100%'}, -50%)`, opacity: k, padding: '8px 20px', borderRadius: 999, background: '#fff', color: '#0a0f24', fontFamily: reel.body, fontWeight: 700, fontSize: 30, letterSpacing: '0.12em', whiteSpace: 'nowrap', boxShadow: `0 0 24px ${color}`}}>
        {text}
      </div>
    </>
  );
};

export const StudyCard: React.FC<{s: EpisodeScript; t: number}> = ({s, t}) => {
  const st = s.study;
  const k = inOut(t, st.from, st.to, 0.4);
  if (k <= 0) return null;
  return (
    <div style={{position: 'absolute', left: 60, top: 640, width: 960, opacity: k, transform: `translateX(${(1 - k) * -40}px)`, ...glass(s), padding: '40px 44px 44px 54px', boxSizing: 'border-box', overflow: 'hidden'}}>
      <div style={{position: 'absolute', left: 0, top: 0, bottom: 0, width: 12, background: s.palette.accent, boxShadow: `0 0 26px ${s.palette.accent}`}} />
      <div style={LABEL}>{st.tag}</div>
      <div style={{marginTop: 14, fontFamily: reel.title, fontWeight: 800, fontSize: 66, lineHeight: 1.05, color: '#fff'}}>{st.title}</div>
      <div style={{marginTop: 22, display: 'flex', flexDirection: 'column', gap: 10}}>
        {st.lines.map((ln, i) => {
          const kk = clampI(t, st.from + 0.5 + i * 0.35, st.from + 0.85 + i * 0.35, Easing.out(Easing.cubic));
          return (
            <div key={i} style={{fontFamily: reel.body, fontWeight: 600, fontSize: 44, color: 'rgba(225,232,255,0.92)', opacity: kk, transform: `translateX(${(1 - kk) * 20}px)`}}>
              {ln}
            </div>
          );
        })}
      </div>
    </div>
  );
};

/** results: one bar per number, each growing when its number is spoken (`at`), plus the caveat */
export const ResultsCard: React.FC<{s: EpisodeScript; t: number; at: number[]}> = ({s, t, at}) => {
  const r = s.results;
  const k = inOut(t, r.from, r.to, 0.4);
  if (k <= 0) return null;
  const max = Math.max(...r.bars.map((b) => b.value));
  return (
    <div style={{position: 'absolute', left: 60, top: 470, width: 960, opacity: k, transform: `translateY(${(1 - k) * 30}px)`, ...glass(s), padding: '38px 44px 40px', boxSizing: 'border-box'}}>
      <div style={LABEL}>{r.title}</div>
      <div style={{marginTop: 26, display: 'flex', flexDirection: 'column', gap: 34}}>
        {r.bars.map((b, i) => {
          const kb = clampI(t, at[i] - 0.15, at[i] + 0.65, Easing.out(Easing.cubic));
          return (
            <div key={i} style={{opacity: clampI(t, at[i] - 0.25, at[i])}}>
              <div style={{fontFamily: reel.body, fontWeight: 600, fontSize: 38, color: '#fff', marginBottom: 12}}>{b.label}</div>
              <div style={{display: 'flex', alignItems: 'center', gap: 24}}>
                <div style={{height: 34, width: 620 * (b.value / max) * kb, borderRadius: 10, background: r.color, boxShadow: `0 0 26px ${r.color}99`}} />
                <div style={{fontFamily: reel.title, fontWeight: 800, fontSize: 64, color: r.color, opacity: kb, textShadow: '0 4px 18px rgba(0,0,0,0.5)'}}>{b.text}</div>
              </div>
            </div>
          );
        })}
      </div>
      <div style={{marginTop: 32, fontFamily: reel.body, fontWeight: 500, fontSize: 31, lineHeight: 1.35, color: 'rgba(205,215,255,0.72)', opacity: clampI(t, at[at.length - 1] + 0.5, at[at.length - 1] + 1)}}>{r.note}</div>
    </div>
  );
};

export const Cta: React.FC<{s: EpisodeScript; t: number}> = ({s, t}) => {
  const c = s.cta;
  if (t < c.from) return null;
  const k1 = clampI(t, c.from, c.from + 0.45, Easing.out(Easing.back(1.5)));
  const k2 = clampI(t, c.from + 0.45, c.from + 0.9, Easing.out(Easing.back(1.5)));
  const k3 = clampI(t, c.from + 0.8, c.from + 2.2);
  // colour each team's name
  const paint = (line: string) =>
    line.split(/(\s+)/).map((w, i) => {
      const side = (['a', 'b'] as Side[]).find((sd) => w.replace(/[^A-Za-z]/g, '') === s.characters[sd].label);
      return (
        <span key={i} style={{color: side ? s.characters[side].color : '#fff'}}>
          {w}
        </span>
      );
    });
  return (
    <AbsoluteFill>
      <div style={{position: 'absolute', left: 40, right: 40, top: 170, textAlign: 'center'}}>
        <div style={{fontFamily: reel.title, fontWeight: 800, fontSize: 84, lineHeight: 1.08, opacity: k1, transform: `scale(${0.8 + 0.2 * k1})`, textShadow: '0 6px 30px rgba(0,0,0,0.7)'}}>{paint(c.text[0])}</div>
        <div style={{marginTop: 18, fontFamily: reel.title, fontWeight: 800, fontSize: 72, color: '#fff', opacity: k2, transform: `translateY(${(1 - k2) * 20}px)`, textDecoration: 'underline', textDecorationThickness: 7, textUnderlineOffset: 12, textShadow: '0 6px 30px rgba(0,0,0,0.7)'}}>
          {c.text[1]}
        </div>
      </div>
      <Logo x={540} y={1560} k={k3} scale={0.5} />
    </AbsoluteFill>
  );
};

/** cinematic vignette + top/bottom shade for text legibility */
export const Vignette: React.FC = () => <AbsoluteFill style={{background: 'radial-gradient(ellipse 85% 70% at 50% 52%, rgba(0,0,0,0) 55%, rgba(2,4,14,0.55) 100%)', pointerEvents: 'none'}} />;
