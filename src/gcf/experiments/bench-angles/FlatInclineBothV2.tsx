import React from 'react';
import {AbsoluteFill, Audio, continueRender, delayRender, Easing, Img, staticFile, useCurrentFrame} from 'remotion';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/barlow-condensed/800.css';
import {Logo} from '../../../reels/kit';
import {BRAND} from '../../brand';
import {captionChunks, chunkTimes} from '../../captions';
import VO from './vo-v2.json';
import CUES from './cues-v2.json';
import FLAT from '../../../../public/gcf/movekit/bench-flat-short-card/meta.json';
import INCLINE from '../../../../public/gcf/movekit/bench-incline-short-card/meta.json';

/**
 * V2 of FlatInclineBoth (V1 untouched). Changes: mannequins in charcoal shorts (scripts/gcf/bench/shorts-bench.py),
 * a normal word space in the captions, the subtitle "AVERAGE CHANGE · ONE UPPER SITE", the 28.5 s timeline
 * (setup 3–6.85, spotlights to 10.6, results from 12.5, rest 19.05, NEW "upper chest lagging? swap one flat set for
 * incline" 22.0–26.05 with the results kept, green card glowing and red card dimmed, CTA 26.05; bars reset in the last
 * 0.3 s). 28.5 s = 19 reps: seamless loop. Voice: build-vo-bench.py --v2; cues and mix: build-audio-bench.py --v2.
 *
 * GoalCrush Fit "Flat, incline or both?" (science reel, 1080×1920, 30 fps), on the heavy-medium-light V3 template
 * (background, fonts, glow, captions, voice, export; nearest-frame retiming, no frame blending).
 *
 * Three stacked rows (y 405–1470), the same all video: label, mix line, result bar and result on the left (x 40–400);
 * the looping MoveKit clip on the right (x 430–1050) in a rounded card on its own studio background (slightly darkened,
 * border in the row colour). Nothing but the cards sits right of x 940 below y 950 (Instagram buttons).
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
export const BENCH_V2_SECONDS = 28.5;
const COND = '"Barlow Condensed", "Outfit", sans-serif';
const RED = '#FF3B3B';
const YELLOW = '#FFD23F';
const GREEN = '#8CF24A';
const SHADOW = '0 6px 30px rgba(0,0,0,0.85)';

type W = {text: string; start: number; end: number};
type Ph = {id: string; text: string; start: number; end: number; words: W[]};
const PH = (VO as unknown as {phrases: Ph[]}).phrases;
const KEYS = new Set(['every', 'angle', 'wasting', 'sets', 'three', 'same', 'eight', 'weeks', 'flat', 'half', 'incline', 'upper', 'chest', 'four', 'nine', 'rest', 'no', 'difference', 'lagging', 'swap', 'send', 'partner']);
const CAP_WORDS = PH.flatMap((p, line) => p.words.map((w, i) => ({
  text: p.text.split(/\s+/)[i] ?? w.text, start: w.start, end: PH[line + 1] ? Math.min(w.end, PH[line + 1].start - 0.08 - 0.45 - 0.02) : w.end, line,
  key: KEYS.has(w.text.toLowerCase().replace(/[^a-z]/g, '')),
})));
const C = CUES as {setup: number; weeks: number[]; groups: number; spot: number[]; spotEnd: number; scan: number; fill: number[]; value: number[]; rest: number; swap: number; cta: number; reset: number; rep: number; duration: number};

// ── helpers
const cl = (v: number) => Math.min(1, Math.max(0, v));
const k01 = (t: number, a: number, b: number, e = Easing.out(Easing.cubic)) => e(cl((t - a) / (b - a)));
const win = (t: number, a: number, b: number, d = 0.2) => Math.min(k01(t, a, a + d), 1 - k01(t, b - d, b, Easing.in(Easing.cubic)));

// ── the clips: one real rep each (top → bar on the chest → top), found from the bar height in meta.json
type Meta = {frames: number; crop: {w: number; h: number}; phase: number[]};
type Clip = {dir: string; meta: Meta; bottom: number; top: number; figY: number; name: string};
const clip = (dir: string, meta: Meta, figY: number, name: string): Clip => {
  const p = meta.phase;
  const half = Math.floor(p.length * 0.7);
  let bottom = 0;
  for (let i = 0; i < half; i++) if (p[i] > p[bottom]) bottom = i;
  let top = bottom;
  for (let i = bottom; i < Math.min(p.length, bottom + 60); i++) if (p[i] < p[top]) top = i;
  return {dir, meta, bottom, top, figY, name};
};
// figY: the vertical centre of the lifter incl. plates and feet over the whole clip (source rows 20–1059 / 15–1047)
const FLAT_CLIP = clip('bench-flat-short-card', FLAT as Meta, 539.5 / 1072, 'FLAT'); // frames already mirrored (head points right)
const INCLINE_CLIP = clip('bench-incline-short-card', INCLINE as Meta, 531 / 1072, 'INCLINE');
const DOWN = 0.6; // share of the rep spent lowering the bar
/** clip frame at time t: lowering 0 → bottom, pressing bottom → top (the clip's own next lock-out) */
const frameOf = (c: Clip, t: number) => {
  const u = (t / C.rep) % 1;
  return Math.round(u < DOWN ? c.bottom * (u / DOWN) : c.bottom + (c.top - c.bottom) * ((u - DOWN) / (1 - DOWN)));
};

type Row = {label: string; mix: string; color: string; mm: number; value: string; clips: Clip[]};
const ROWS: Row[] = [
  {label: 'FLAT ONLY', mix: '100% FLAT', color: RED, mm: 4, value: '+4 mm', clips: [FLAT_CLIP]},
  {label: 'HALF & HALF', mix: '50% FLAT · 50% INCLINE', color: YELLOW, mm: 4.5, value: '+4.5 mm', clips: [FLAT_CLIP, INCLINE_CLIP]},
  {label: 'INCLINE ONLY', mix: '100% INCLINE', color: GREEN, mm: 9, value: '+9 mm', clips: [INCLINE_CLIP]},
];
const ROW_TOP = 405; // 30 px below the title band (150–375)
const ROW_H = 355;
// cards on the right (x 430–1050); labels, bars and results on the left (x 40–400): the bottom right stays free of
// text for the Instagram buttons. The card shows the full frame width (cover fit, ~1.03× zoom): any tighter would cut
// the plates or the feet, which span the frame's height.
const CARD = {x: 430, y: 5, w: 620, h: 335};
const BAR_X = 40;
const BAR_W = 340; // 9 mm = full width: the bars are to true scale

/** the clip in a rounded card on its own studio background, border in the row colour; dimming darkens the image
 * itself (the card stays opaque, the floor grid never shows through) */
const Lift: React.FC<{row: Row; t: number; lit: number; dim: number; tag?: boolean}> = ({row, t, lit, dim, tag}) => {
  const c = row.clips[Math.floor(t / C.rep) % row.clips.length];
  const id = String(frameOf(c, t)).padStart(3, '0');
  const ih = (CARD.w / 960) * 532; // image height at full card width
  const top = Math.min(0, Math.max(CARD.h - ih, CARD.h / 2 - c.figY * ih));
  return (
    <div style={{position: 'absolute', left: CARD.x, top: CARD.y, width: CARD.w, height: CARD.h, borderRadius: 24, overflow: 'hidden', border: `4px solid ${row.color}`, boxSizing: 'border-box', boxShadow: `0 0 ${18 + 30 * lit}px ${row.color}${lit > 0.5 ? 'aa' : '44'}`, background: '#0b0d14'}}>
      <Img src={staticFile(`gcf/movekit/${c.dir}/f${id}.webp`)} style={{position: 'absolute', left: -4, top: top - 4, width: CARD.w, height: ih, filter: `brightness(${0.84 * (1 - 0.68 * dim)}) contrast(1.04)`}} />
      {tag ? (
        <div style={{position: 'absolute', left: 10, top: 8, padding: '2px 12px 0', borderRadius: 8, background: 'rgba(10,12,20,0.82)', color: row.color, fontFamily: COND, fontWeight: 800, fontSize: 30, lineHeight: 1.15, opacity: 1 - 0.6 * dim}}>{c.name}</div>
      ) : null}
    </div>
  );
};

/** captions for this reel: the shared style (phrase chunks, spoken words white, key words underlined) with the
 * unspoken words at 70 % white, a 0.28 em word space as a margin (the underline stops at each word's end), and the block kept within
 * x 40–940 (the bottom right is under the Instagram buttons) */
type CapW = {text: string; start: number; end: number; key: boolean; line: number};
const ReelCaptions: React.FC<{words: CapW[]; t: number; y: number}> = ({words, t, y}) => {
  const chunks = React.useMemo(() => captionChunks(words) as CapW[][], [words]);
  const times = React.useMemo(() => chunkTimes(chunks), [chunks]);
  const idx = times.findIndex((c) => t >= c.from && t < c.to);
  if (idx < 0) return null;
  const c = chunks[idx];
  const k = c[0].start < 0.25 ? 1 : k01(t, c[0].start - 0.08, c[0].start + 0.06, (x) => x);
  return (
    <div style={{position: 'absolute', left: 40, width: 900, top: y, display: 'flex', justifyContent: 'center', opacity: k}}>
      <div style={{padding: '12px 26px 18px', borderRadius: 18, background: 'rgba(6,10,28,0.5)', textAlign: 'center'}}>
        {c.map((w, i) => {
          const col = t >= w.start - 0.03 ? '#ffffff' : 'rgba(255,255,255,0.7)';
          return (
            <React.Fragment key={i}>
              {/* the word space is a margin on the word: the underline stops at the word's end */}
              <span style={{display: 'inline-block', marginRight: i < c.length - 1 ? '0.28em' : 0, fontFamily: BRAND.title, fontWeight: 800, fontSize: 62, lineHeight: 1.18, color: col, textShadow: '0 4px 18px rgba(0,0,0,0.6)', textDecoration: w.key ? 'underline' : 'none', textDecorationThickness: 6, textUnderlineOffset: 10, textDecorationColor: col}}>{w.text}</span>
            </React.Fragment>
          );
        })}
      </div>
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
    <div style={{position: 'absolute', left: 20, right: 20, top: 150, height: 225, display: 'flex', flexDirection: 'column', justifyContent: 'center', textAlign: 'center', fontFamily: COND, fontWeight: 800, lineHeight: 0.92, color: '#fff', textShadow: SHADOW, opacity: o, transform: `translateY(${(1 - o) * 12}px)`}}>
      {lines.map(([txt, col, size = 105], i) => <div key={i} style={{fontSize: size, color: col, whiteSpace: 'nowrap', marginTop: size < 105 ? 12 : 0}}>{txt}</div>)}
    </div>
  );

let fontHandle: number | null = null;
if (typeof document !== 'undefined') {
  fontHandle = delayRender('Barlow Condensed');
  Promise.all([document.fonts.load(`800 60px "Barlow Condensed"`), document.fonts.load(`700 60px "Barlow Condensed"`)])
    .then(() => continueRender(fontHandle!))
    .catch(() => continueRender(fontHandle!));
}

export const FlatInclineBothV2: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  const spotOn = win(t, C.spot[0] - 0.1, C.spotEnd, 0.15);
  const spotIdx = C.spot.reduce((k, s, i) => (t >= s - 0.1 ? i : k), 0);
  const resultsDim = 1 - 0.55 * win(t, C.rest, C.swap, 0.25); // the upper-chest bars step back for "the rest of the chest"
  const barsOut = 1 - k01(t, C.reset, C.duration, Easing.inOut(Easing.cubic)); // bars reset in the last 0.3 s: loops into frame 0
  const swapOn = win(t, C.swap, C.cta, 0.25); // "swap one flat set for incline": green card glows, red card dims
  const shake = t >= C.scan && t < C.fill[0] ? Math.sin(t * 60) * 5 * k01(t, C.scan, C.scan + 0.2) : 0;
  const weekK = k01(t, C.weeks[0], C.weeks[1], (x) => x);
  const week = Math.min(8, 1 + Math.floor(weekK * 7 + 1e-6));

  return (
    <AbsoluteFill style={{background: '#05060a', overflow: 'hidden'}}>
      <Background t={t} />

      {/* ── the three rows: labels, bars and results on the left, cards on the right */}
      {ROWS.map((r, i) => {
        const top = ROW_TOP + i * ROW_H;
        const dim = spotOn > 0 && i !== spotIdx ? spotOn : 0;
        const cardDim = Math.max(dim, i === 0 ? 0.7 * swapOn : 0);
        const fill = k01(t, C.fill[i], C.value[i], Easing.inOut(Easing.cubic)) * barsOut;
        const vk = t >= C.value[i] ? k01(t, C.value[i], C.value[i] + 0.25, Easing.out(Easing.back(2.2))) * barsOut : 0;
        const big = i === 2 ? 1 + 0.06 * Math.sin(Math.PI * cl((t - C.value[2]) / 0.5)) : 1;
        const glowOn = Math.max(spotOn > 0 && i === spotIdx ? spotOn : 0, i === 2 ? swapOn : 0);
        const textO = 1 - 0.65 * dim;
        const mixO = 1 - k01(t, C.fill[i] - 0.2, C.fill[i]) * barsOut; // the mix line makes room for the result
        return (
          <div key={r.label} style={{position: 'absolute', left: 0, right: 0, top, height: ROW_H}}>
            <Lift row={r} t={t} lit={glowOn} dim={cardDim} tag={r.clips.length > 1} />
            <div style={{position: 'absolute', left: BAR_X, top: 28, opacity: textO}}>
              <span style={{display: 'inline-block', padding: '4px 18px 2px', borderRadius: 12, background: r.color, color: '#0a0c14', fontFamily: COND, fontWeight: 800, fontSize: 48, lineHeight: 1.1, whiteSpace: 'nowrap', boxShadow: `0 0 24px ${r.color}55`}}>{r.label}</span>
            </div>
            {mixO > 0.01 ? (
              <div style={{position: 'absolute', left: BAR_X + 2, top: 100, fontFamily: COND, fontWeight: 700, fontSize: 34, lineHeight: 1, color: 'rgba(235,240,255,0.9)', whiteSpace: 'nowrap', opacity: textO * mixO}}>{r.mix}</div>
            ) : null}
            <div style={{position: 'absolute', left: BAR_X + shake * (i % 2 ? -1 : 1), top: 160, width: BAR_W, height: 62, borderRadius: 14, background: 'rgba(255,255,255,0.08)', border: '2px solid rgba(255,255,255,0.14)', boxSizing: 'border-box', opacity: resultsDim * textO}}>
              <div style={{position: 'absolute', left: 0, top: 0, bottom: 0, width: (BAR_W - 4) * (r.mm / 9) * fill, borderRadius: 12, background: r.color, boxShadow: `0 0 26px ${r.color}aa`}} />
              {shake !== 0 ? <div style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: COND, fontWeight: 800, fontSize: 50, color: 'rgba(255,255,255,0.8)'}}>?</div> : null}
            </div>
            {vk > 0.01 ? (
              <div style={{position: 'absolute', left: BAR_X, top: 236, fontFamily: COND, fontWeight: 800, fontSize: 96, lineHeight: 1, color: r.color, whiteSpace: 'nowrap', textShadow: `0 0 24px ${r.color}88, ${SHADOW}`, transformOrigin: 'left center', transform: `scale(${vk * big})`, opacity: cl(vk) * resultsDim}}>{r.value}</div>
            ) : null}
            {/* trophy on the green card's top-left corner */}
            {i === 2 && vk > 0.01 ? (
              <div style={{position: 'absolute', left: CARD.x - 30, top: CARD.y - 4, fontSize: 72, lineHeight: 1, transform: `scale(${vk * big}) rotate(-12deg)`, opacity: cl(vk) * resultsDim, filter: 'drop-shadow(0 4px 12px rgba(0,0,0,0.7))'}}>🏆</div>
            ) : null}
          </div>
        );
      })}

      {/* ── titles (y 264–392, inside the safe zone) */}
      <Title o={1 - k01(t, C.setup - 0.15, C.setup)} lines={[['DOING EVERY', '#fff'], ['BENCH ANGLE?', YELLOW]]} />
      <Title o={win(t, C.setup, C.groups, 0.15)} lines={[['SAME SETS', '#fff'], ['8 WEEKS', GREEN]]} />
      {/* week counter 1 → 8, right of the title */}
      {win(t, C.setup, C.groups, 0.15) > 0.01 ? (
        <div style={{position: 'absolute', left: 840, top: 200, width: 200, height: 124, textAlign: 'center', fontFamily: COND, fontWeight: 800, lineHeight: 1, color: '#fff', opacity: win(t, C.setup, C.groups, 0.15)}}>
          <div style={{fontSize: 42, color: 'rgba(222,230,255,0.8)', letterSpacing: '0.08em'}}>WEEK</div>
          <div style={{fontSize: 80, color: GREEN, textShadow: `0 0 20px ${GREEN}66`}}>{week}<span style={{fontSize: 42, color: 'rgba(222,230,255,0.6)'}}> / 8</span></div>
        </div>
      ) : null}
      <Title o={win(t, C.groups, C.scan, 0.15)} lines={[['FLAT, INCLINE', '#fff'], ['OR BOTH?', YELLOW]]} />
      <Title o={win(t, C.scan, C.rest, 0.15)} lines={[[<><span style={{color: GREEN}}>UPPER CHEST</span> GROWTH{t < C.fill[0] ? '?' : ''}</>, '#fff'], ...(t >= C.fill[0] - 0.1 ? [['AVERAGE CHANGE · ONE UPPER SITE', 'rgba(222,230,255,0.8)', 42] as [string, string, number]] : [])]} />
      <Title o={win(t, C.rest, C.swap, 0.15)} lines={[['REST OF THE CHEST:', '#fff'], ['NO CLEAR DIFFERENCE', YELLOW]]} />
      <Title o={win(t, C.swap, C.cta, 0.15)} lines={[['UPPER CHEST LAGGING?', '#fff'], ['SWAP 1 FLAT SET → INCLINE', GREEN, 80]]} />
      <Title o={k01(t, C.cta, C.cta + 0.25)} lines={[['SEND THIS TO YOUR', '#fff'], ['CHEST DAY PARTNER', GREEN]]} />
      {t >= C.cta + 0.2 ? <Logo x={1004} y={262} k={k01(t, C.cta + 0.2, C.cta + 0.9, (x) => x)} scale={0.3} wordmark={false} /> : null}

      {/* captions + source line */}
      <ReelCaptions words={CAP_WORDS} t={t} y={1462} />
      <div style={{position: 'absolute', left: 30, right: 30, top: 1592, textAlign: 'center', fontFamily: BRAND.body, fontWeight: 600, fontSize: 32, lineHeight: 1.1, color: 'rgba(222,230,255,0.88)', textShadow: SHADOW}}>
        Chaves et al., 2020 · untrained men · 30 scanned
      </div>
      <Audio src={staticFile('gcf/bench-v2/mix.wav')} />
    </AbsoluteFill>
  );
};
