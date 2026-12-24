import React from 'react';
import {AbsoluteFill, Audio, continueRender, delayRender, Easing, Img, staticFile, useCurrentFrame} from 'remotion';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/barlow-condensed/800.css';
import {Logo} from '../../../reels/kit';
import {BRAND} from '../../brand';
import {Captions} from '../../mograph';
import VO from './vo.json';
import CUES from './cues.json';
import FLAT from '../../../../public/gcf/movekit/bench-flat-card/meta.json';
import INCLINE from '../../../../public/gcf/movekit/bench-incline-card/meta.json';

/**
 * GoalCrush Fit "Flat, incline or both?" (science reel, 27 s, 1080×1920, 30 fps), on the heavy-medium-light V3 template
 * (background, fonts, glow, captions, voice, export; nearest-frame retiming, no frame blending).
 *
 * Three stacked rows (y 400–1480), the same all video: a looping MoveKit clip on the left, in a rounded card on its own
 * studio background (slightly darkened, border in the row colour), and a result bar on the right.
 * FLAT ONLY (red, "Barbell Bench Press" mirrored so all heads point right), HALF & HALF (yellow, flat and incline reps
 * alternating), INCLINE ONLY (green, "Barbell Incline Bench Press"). All rows do one rep every 1.5 s in sync, each rep
 * one real rep of its clip picked frame by frame (nearest frame only). Card frames and bar-height phase:
 * scripts/gcf/movekit/key-bench.py;
 * cues: scripts/gcf/bench/build-audio-bench.py; voice: build-vo-bench.py. 27 s = 18 reps, so the loop is seamless.
 *
 * Claims: Chaves et al. 2020, Int J Exerc Sci 13(6):859-872: untrained men, 8 weeks, flat vs incline vs both with the
 * same number of sets; upper-chest (2nd intercostal) thickness grew most with incline only; no clear difference at the
 * other chest sites. Upper-chest values are the average change per group (table, pre → post, 2nd intercostal space:
 * flat 11.9 → 15.7 mm, both 14.3 → 18.8 mm, incline 15.1 → 24.5 mm; 30 of the 47 men scanned, 10 per group), shown as
 * +4 / +4.5 / +9 mm with the bars to true scale.
 */

const FPS = 30;
export const BENCH_SECONDS = 27;
const COND = '"Barlow Condensed", "Outfit", sans-serif';
const RED = '#FF3B3B';
const YELLOW = '#FFD23F';
const GREEN = '#8CF24A';
const SHADOW = '0 6px 30px rgba(0,0,0,0.85)';

type W = {text: string; start: number; end: number};
type Ph = {id: string; text: string; start: number; end: number; words: W[]};
const PH = (VO as unknown as {phrases: Ph[]}).phrases;
const KEYS = new Set(['every', 'angle', 'wasting', 'sets', 'three', 'same', 'eight', 'weeks', 'flat', 'half', 'incline', 'upper', 'chest', 'four', 'nine', 'rest', 'no', 'difference', 'send', 'partner']);
const CAP_WORDS = PH.flatMap((p, line) => p.words.map((w, i) => ({
  text: p.text.split(/\s+/)[i] ?? w.text, start: w.start, end: PH[line + 1] ? Math.min(w.end, PH[line + 1].start - 0.08 - 0.45 - 0.02) : w.end, line,
  key: KEYS.has(w.text.toLowerCase().replace(/[^a-z]/g, '')),
})));
const C = CUES as {setup: number; weeks: number[]; groups: number; spot: number[]; spotEnd: number; scan: number; fill: number[]; value: number[]; rest: number; cta: number; rep: number};

// ── helpers
const cl = (v: number) => Math.min(1, Math.max(0, v));
const k01 = (t: number, a: number, b: number, e = Easing.out(Easing.cubic)) => e(cl((t - a) / (b - a)));
const win = (t: number, a: number, b: number, d = 0.2) => Math.min(k01(t, a, a + d), 1 - k01(t, b - d, b, Easing.in(Easing.cubic)));

// ── the clips: one real rep each (top → bar on the chest → top), found from the bar height in meta.json
type Meta = {frames: number; crop: {w: number; h: number}; phase: number[]};
type Clip = {dir: string; meta: Meta; bottom: number; top: number; mirror: boolean};
const clip = (dir: string, meta: Meta, mirror: boolean): Clip => {
  const p = meta.phase;
  const half = Math.floor(p.length * 0.7);
  let bottom = 0;
  for (let i = 0; i < half; i++) if (p[i] > p[bottom]) bottom = i;
  let top = bottom;
  for (let i = bottom; i < Math.min(p.length, bottom + 60); i++) if (p[i] < p[top]) top = i;
  return {dir, meta, bottom, top, mirror};
};
const FLAT_CLIP = clip('bench-flat-card', FLAT as Meta, false); // frames already mirrored (head points right)
const INCLINE_CLIP = clip('bench-incline-card', INCLINE as Meta, false);
const DOWN = 0.6; // share of the rep spent lowering the bar
/** clip frame at time t: lowering 0 → bottom, pressing bottom → top (the clip's own next lock-out) */
const frameOf = (c: Clip, t: number) => {
  const u = (t / C.rep) % 1;
  return Math.round(u < DOWN ? c.bottom * (u / DOWN) : c.bottom + (c.top - c.bottom) * ((u - DOWN) / (1 - DOWN)));
};

type Row = {label: string; color: string; mm: number; value: string; clips: Clip[]};
const ROWS: Row[] = [
  {label: 'FLAT ONLY', color: RED, mm: 4, value: '+4 mm', clips: [FLAT_CLIP]},
  {label: 'HALF & HALF', color: YELLOW, mm: 4.5, value: '+4.5 mm', clips: [FLAT_CLIP, INCLINE_CLIP]},
  {label: 'INCLINE ONLY', color: GREEN, mm: 9, value: '+9 mm 🏆', clips: [INCLINE_CLIP]},
];
const ROW_TOP = 400;
const ROW_H = 360;
const CARD = {x: 30, y: 10, w: 614, h: 340}; // the full clip frame (1936×1072) at 0.317
const BAR_X = 700;
const BAR_W = 340; // 9 mm = full width: the bars are to true scale

/** the clip in a rounded card on its own (slightly darkened) studio background, with the row's colour as border */
const Lift: React.FC<{row: Row; t: number; lit: number}> = ({row, t, lit}) => {
  const c = row.clips[Math.floor(t / C.rep) % row.clips.length];
  const id = String(frameOf(c, t)).padStart(3, '0');
  return (
    <div style={{position: 'absolute', left: CARD.x, top: CARD.y, width: CARD.w, height: CARD.h, borderRadius: 24, overflow: 'hidden', border: `4px solid ${row.color}`, boxShadow: `0 0 ${18 + 30 * lit}px ${row.color}${lit > 0.5 ? 'aa' : '55'}`, background: '#cfcfcc'}}>
      <Img src={staticFile(`gcf/movekit/${c.dir}/f${id}.webp`)} style={{position: 'absolute', left: -2, top: -2, width: CARD.w, height: CARD.h, objectFit: 'cover', filter: 'brightness(0.84) contrast(1.04)'}} />
    </div>
  );
};

// ── background: near-black, soft colour light, a perspective grid floor
const HORIZON = 1150;
const Background: React.FC<{t: number}> = ({t}) => {
  const ph = (t * 0.35) % 1;
  const rows = Array.from({length: 16}, (_, k) => k + 1 - ph).filter((u) => u > 0.6);
  return (
    <AbsoluteFill style={{background: '#05060a'}}>
      <div style={{position: 'absolute', left: 60 + 40 * Math.sin(t * 0.3), top: 260, width: 640, height: 640, borderRadius: '50%', background: 'radial-gradient(circle, rgba(140,242,74,0.16), rgba(140,242,74,0) 70%)', filter: 'blur(30px)'}} />
      <div style={{position: 'absolute', left: 480 - 40 * Math.sin(t * 0.25), top: 820, width: 700, height: 700, borderRadius: '50%', background: 'radial-gradient(circle, rgba(255,59,59,0.14), rgba(255,59,59,0) 70%)', filter: 'blur(30px)'}} />
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        <defs>
          <linearGradient id="floorfade" x1="0" y1={HORIZON} x2="0" y2={1920} gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#fff" stopOpacity={0} />
            <stop offset="0.25" stopColor="#fff" stopOpacity={0.6} />
            <stop offset="1" stopColor="#fff" stopOpacity={1} />
          </linearGradient>
          <mask id="floormask">
            <rect x={0} y={HORIZON} width={1080} height={920} fill="url(#floorfade)" />
          </mask>
        </defs>
        <g mask="url(#floormask)" stroke="rgba(160,185,255,0.2)" strokeWidth={2}>
          {Array.from({length: 25}, (_, i) => i - 12).map((i) => {
            const xb = 540 + i * 150;
            const k = (HORIZON - 760) / (1920 - 760);
            return <line key={i} x1={540 + (xb - 540) * k} y1={HORIZON} x2={xb} y2={1920} />;
          })}
          {rows.map((u, k) => {
            const y = HORIZON + 920 / u;
            return y < 1920 ? <line key={k} x1={0} y1={y} x2={1080} y2={y} /> : null;
          })}
        </g>
        <line x1={0} y1={HORIZON} x2={1080} y2={HORIZON} stroke="rgba(160,185,255,0.12)" strokeWidth={2} />
      </svg>
    </AbsoluteFill>
  );
};

// ── text blocks
const Title: React.FC<{lines: [React.ReactNode, string, number?][]; o: number}> = ({lines, o}) =>
  o <= 0.01 ? null : (
    <div style={{position: 'absolute', left: 30, right: 30, top: 264, height: 128, display: 'flex', flexDirection: 'column', justifyContent: 'center', textAlign: 'center', fontFamily: COND, fontWeight: 800, lineHeight: 0.9, color: '#fff', textShadow: SHADOW, opacity: o, transform: `translateY(${(1 - o) * 12}px)`}}>
      {lines.map(([txt, col, size = 72], i) => <div key={i} style={{fontSize: size, color: col, whiteSpace: 'nowrap', marginTop: size < 72 ? 10 : 0}}>{txt}</div>)}
    </div>
  );

let fontHandle: number | null = null;
if (typeof document !== 'undefined') {
  fontHandle = delayRender('Barlow Condensed');
  Promise.all([document.fonts.load(`800 60px "Barlow Condensed"`), document.fonts.load(`700 60px "Barlow Condensed"`)])
    .then(() => continueRender(fontHandle!))
    .catch(() => continueRender(fontHandle!));
}

export const FlatInclineBoth: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  const spotOn = win(t, C.spot[0] - 0.1, C.spotEnd, 0.15);
  const spotIdx = C.spot.reduce((k, s, i) => (t >= s - 0.1 ? i : k), 0);
  const resultsDim = 1 - 0.55 * win(t, C.rest, C.cta, 0.25); // the upper-chest bars step back for "the rest of the chest"
  const barsOut = 1 - k01(t, C.cta + 1.6, C.cta + 2.6); // bars empty again by the end: the last frame loops into frame 0
  const shake = t >= C.scan && t < C.fill[0] ? Math.sin(t * 60) * 5 * k01(t, C.scan, C.scan + 0.2) : 0;
  const weekK = k01(t, C.weeks[0], C.weeks[1], (x) => x);
  const week = Math.min(8, 1 + Math.floor(weekK * 7 + 1e-6));

  return (
    <AbsoluteFill style={{background: '#05060a', overflow: 'hidden'}}>
      <Background t={t} />

      {/* ── the three rows */}
      {ROWS.map((r, i) => {
        const top = ROW_TOP + i * ROW_H;
        const lit = spotOn > 0 ? (i === spotIdx ? 1 : 1 - 0.65 * spotOn) : 1;
        const fill = k01(t, C.fill[i], C.value[i], Easing.inOut(Easing.cubic)) * barsOut;
        const vk = t >= C.value[i] ? k01(t, C.value[i], C.value[i] + 0.25, Easing.out(Easing.back(2.2))) * barsOut : 0;
        const big = i === 2 ? 1 + 0.06 * Math.sin(Math.PI * cl((t - C.value[2]) / 0.5)) : 1;
        const glowOn = spotOn > 0 && i === spotIdx ? spotOn : 0;
        return (
          <div key={r.label} style={{position: 'absolute', left: 0, right: 0, top, height: ROW_H, opacity: lit}}>
            <Lift row={r} t={t} lit={glowOn} />
            {/* label, bar, value */}
            <div style={{position: 'absolute', left: BAR_X, top: 46}}>
              <span style={{display: 'inline-block', padding: '4px 18px 2px', borderRadius: 12, background: r.color, color: '#0a0c14', fontFamily: COND, fontWeight: 800, fontSize: 48, lineHeight: 1.1, whiteSpace: 'nowrap', boxShadow: `0 0 24px ${r.color}55`}}>{r.label}</span>
            </div>
            <div style={{position: 'absolute', left: BAR_X + shake * (i % 2 ? -1 : 1), top: 140, width: BAR_W, height: 62, borderRadius: 14, background: 'rgba(255,255,255,0.08)', border: '2px solid rgba(255,255,255,0.14)', opacity: resultsDim}}>
              <div style={{position: 'absolute', left: 0, top: 0, bottom: 0, width: (BAR_W - 4) * (r.mm / 9) * fill, borderRadius: 12, background: r.color, boxShadow: `0 0 26px ${r.color}aa`}} />
              {shake !== 0 ? <div style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: COND, fontWeight: 800, fontSize: 50, color: 'rgba(255,255,255,0.8)'}}>?</div> : null}
            </div>
            {vk > 0.01 ? (
              <div style={{position: 'absolute', left: BAR_X, top: 214, fontFamily: COND, fontWeight: 800, fontSize: 96, lineHeight: 1, color: r.color, whiteSpace: 'nowrap', textShadow: `0 0 24px ${r.color}88, ${SHADOW}`, transformOrigin: 'left center', transform: `scale(${vk * big})`, opacity: cl(vk) * resultsDim}}>{r.value}</div>
            ) : null}
          </div>
        );
      })}

      {/* ── titles (y 264–392, inside the safe zone) */}
      <Title o={1 - k01(t, C.setup - 0.15, C.setup)} lines={[['DOING EVERY', '#fff'], ['BENCH ANGLE?', YELLOW]]} />
      <Title o={win(t, C.setup, C.groups, 0.15)} lines={[['SAME SETS', '#fff'], ['8 WEEKS', GREEN]]} />
      {/* week counter 1 → 8, right of the title */}
      {win(t, C.setup, C.groups, 0.15) > 0.01 ? (
        <div style={{position: 'absolute', left: 840, top: 266, width: 200, height: 124, textAlign: 'center', fontFamily: COND, fontWeight: 800, lineHeight: 1, color: '#fff', opacity: win(t, C.setup, C.groups, 0.15)}}>
          <div style={{fontSize: 42, color: 'rgba(222,230,255,0.8)', letterSpacing: '0.08em'}}>WEEK</div>
          <div style={{fontSize: 80, color: GREEN, textShadow: `0 0 20px ${GREEN}66`}}>{week}<span style={{fontSize: 42, color: 'rgba(222,230,255,0.6)'}}> / 8</span></div>
        </div>
      ) : null}
      <Title o={win(t, C.groups, C.scan, 0.15)} lines={[['FLAT, INCLINE', '#fff'], ['OR BOTH?', YELLOW]]} />
      <Title o={win(t, C.scan, C.rest, 0.15)} lines={[[<><span style={{color: GREEN}}>UPPER CHEST</span> GROWTH{t < C.fill[0] ? '?' : ''}</>, '#fff'], ...(t >= C.fill[0] - 0.1 ? [['AVERAGE CHANGE', 'rgba(222,230,255,0.8)', 42] as [string, string, number]] : [])]} />
      <Title o={win(t, C.rest, C.cta, 0.15)} lines={[['REST OF THE CHEST:', '#fff'], ['NO CLEAR DIFFERENCE', YELLOW]]} />
      <Title o={k01(t, C.cta, C.cta + 0.25)} lines={[['SEND THIS TO YOUR', '#fff'], ['CHEST DAY PARTNER', GREEN]]} />
      {t >= C.cta + 0.2 ? <Logo x={930} y={328} k={k01(t, C.cta + 0.2, C.cta + 0.9, (x) => x)} scale={0.34} wordmark={false} /> : null}

      {/* captions + source line */}
      <Captions words={CAP_WORDS} t={t} y={1484} />
      <div style={{position: 'absolute', left: 30, right: 30, top: 1602, textAlign: 'center', fontFamily: BRAND.body, fontWeight: 600, fontSize: 32, lineHeight: 1.1, color: 'rgba(222,230,255,0.88)', textShadow: SHADOW}}>
        Chaves et al., 2020 · untrained men · 30 scanned
      </div>
      <Audio src={staticFile('gcf/bench/mix.wav')} />
    </AbsoluteFill>
  );
};
