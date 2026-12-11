/**
 * GoalCrush Math — reusable editing effects (the "template kit", brief E03 §6).
 * Every effect is a pure function of the current time t (seconds) plus parameters, so an episode is just
 * a config file (episodes/E0X.json) + images. Used by MathCut.tsx.
 *
 *   beatGrid / snap            fixed BPM grid (or the beat list from scripts/detect-beats.py)
 *   KenBurns                   push-in / pull-out on a still
 *   StripReveal                vertical strips sliding in one per beat, then merging into one full image
 *   StripWipe                  vertical-strip transition from image A to image B
 *   BandParallax               a still cut into horizontal bands that drift apart (layers "explode")
 *   speedRamp                  time remap: fast at the start of each shot, slow-mo / freeze segments
 *   impact                     scale punch + shake + glow pulse (returns numbers for any element)
 *   Counter / Digits           animated counter with tabular (fixed-width) digits — no jitter
 *   SplitScreen                two layers, top/bottom, with a sliding divider
 *   Grade                      film grain + teal/green grade + soft vignette
 *   Flash                      one-frame-ish light flash on a hit
 */
import React from 'react';
import {AbsoluteFill, Img, random, staticFile} from 'remotion';
import {clamp01, EMPH, lin} from '../reel10v2/story';

export const W = 1080;
export const H = 1920;

// ── beat grid ──
export type BeatSpec = {bpm: number; offset?: number} | {beats: number[]};
/** time (s) of beat n: on the fixed grid, or from a detected beat list (extrapolated past its end) */
export const beatTime = (spec: BeatSpec, n: number): number => {
  if ('beats' in spec) {
    const b = spec.beats;
    if (n < b.length && n >= 0 && Number.isInteger(n)) return b[n];
    const i = Math.min(Math.max(Math.floor(n), 0), b.length - 2);
    const step = b[i + 1] - b[i];
    return b[i] + (n - i) * step;
  }
  return (spec.offset ?? 0) + (n * 60) / spec.bpm;
};
/** the beat index of time t (fractional) */
export const beatOf = (spec: BeatSpec, t: number) => {
  if ('beats' in spec) {
    const b = spec.beats;
    let i = 0;
    while (i < b.length - 2 && t >= b[i + 1]) i++;
    return i + (t - b[i]) / (b[i + 1] - b[i]);
  }
  return ((t - (spec.offset ?? 0)) * spec.bpm) / 60;
};

// ── stills ──
/** a still that fills the frame (cover) with a slow push-in from `from` to `to` scale over [a, b] */
export const KenBurns: React.FC<{src: string; t: number; a: number; b: number; from?: number; to?: number; origin?: string; dark?: number; style?: React.CSSProperties}> = ({src, t, a, b, from = 1.0, to = 1.12, origin = '50% 50%', dark = 0, style}) => {
  const k = lin(t, a, b);
  const s = from + (to - from) * k;
  return (
    <AbsoluteFill style={{overflow: 'hidden', ...style}}>
      <Img src={staticFile(src)} style={{position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${s})`, transformOrigin: origin}} />
      {dark > 0 ? <AbsoluteFill style={{background: `rgba(0,0,0,${dark})`}} /> : null}
    </AbsoluteFill>
  );
};

/** one vertical slice of a full-frame still, the slice showing the matching part of the image */
const Slice: React.FC<{src: string; x: number; w: number; scale?: number; dy?: number; opacity?: number; centre?: boolean}> = ({src, x, w, scale = 1, dy = 0, opacity = 1, centre}) => (
  <div style={{position: 'absolute', left: x, top: 0, width: w, height: H, overflow: 'hidden', opacity}}>
    <Img src={staticFile(src)} style={{position: 'absolute', left: centre ? -(W - w) / 2 : -x, top: dy, width: W, height: H, objectFit: 'cover', transform: `scale(${scale})`}} />
  </div>
);

/**
 * StripReveal — n vertical strips (images[i]), strip i slides in (alternating from top / bottom) at land[i];
 * at `merge` every strip switches to its slice of `full` and the gaps close, then `full` pushes in until `end`.
 * Behind the strips: `full`, dark and soft, so frame 0 is never empty.
 */
export const StripReveal: React.FC<{t: number; images: string[]; full: string; land: number[]; merge: number; end: number; gap?: number}> = ({t, images, full, land, merge, end, gap = 14}) => {
  const n = images.length;
  const sw = W / n;
  const mk = EMPH(lin(t, merge, merge + 0.24));
  const push = 1 + 0.1 * EMPH(lin(t, merge, end + 0.3));
  if (t >= merge + 0.24)
    return (
      <AbsoluteFill style={{overflow: 'hidden', background: '#000'}}>
        <Img src={staticFile(full)} style={{position: 'absolute', inset: 0, width: W, height: H, objectFit: 'cover', transform: `scale(${push})`}} />
      </AbsoluteFill>
    );
  return (
    <AbsoluteFill style={{background: '#000'}}>
      <KenBurns src={full} t={t} a={0} b={end} from={1.08} to={1.14} dark={0.62} style={{filter: 'blur(10px)'}} />
      {images.map((src, i) => {
        const e = EMPH(lin(t, land[i] - 0.24, land[i]));
        if (e <= 0.001) return null;
        const dir = i % 2 === 0 ? -1 : 1;
        const g = gap * (1 - mk);
        return (
          <div key={i} style={{position: 'absolute', inset: 0, transform: `translateY(${(1 - e) * dir * H * 0.6}px)`, opacity: clamp01(e * 2)}}>
            <Slice src={mk > 0.5 ? full : src} x={i * sw + g / 2} w={sw - g} scale={mk > 0.5 ? push : 1.0} centre={mk <= 0.5} />
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

/** StripWipe — image B replaces A in n vertical strips, one after another (staggered), sliding down/up */
export const StripWipe: React.FC<{t: number; a: number; dur: number; n?: number; A: React.ReactNode; B: React.ReactNode}> = ({t, a, dur, n = 5, A, B}) => {
  if (t < a) return <>{A}</>;
  if (t >= a + dur) return <>{B}</>;
  const sw = W / n;
  const each = dur * 0.55;
  return (
    <AbsoluteFill>
      {A}
      {Array.from({length: n}, (_, i) => {
        const e = EMPH(lin(t, a + (i * (dur - each)) / (n - 1), a + (i * (dur - each)) / (n - 1) + each));
        if (e <= 0.001) return null;
        const dir = i % 2 === 0 ? -1 : 1;
        return (
          <div key={i} style={{position: 'absolute', left: i * sw, top: 0, width: Math.ceil(sw) + 1, height: H, overflow: 'hidden', clipPath: dir < 0 ? `inset(0 0 ${(1 - e) * 100}% 0)` : `inset(${(1 - e) * 100}% 0 0 0)`}}>
            <div style={{position: 'absolute', left: -i * sw, top: 0, width: W, height: H}}>{B}</div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

/** BandParallax — a still cut into horizontal bands that drift apart from the centre (layers floating) */
export const BandParallax: React.FC<{src: string; t: number; a: number; b: number; bands?: number; spread?: number}> = ({src, t, a, b, bands = 6, spread = 70}) => {
  const k = EMPH(lin(t, a, b));
  const bh = H / bands;
  return (
    <AbsoluteFill style={{background: '#000', overflow: 'hidden'}}>
      {Array.from({length: bands}, (_, i) => {
        const c = (i + 0.5) / bands - 0.5; // −0.5 … 0.5
        const dy = c * spread * 2 * k;
        const sc = 1.06 + 0.04 * k + Math.abs(c) * 0.02 * k;
        return (
          <div key={i} style={{position: 'absolute', left: 0, top: i * bh, width: W, height: bh + 1, overflow: 'hidden', transform: `translateY(${dy}px)`}}>
            <Img src={staticFile(src)} style={{position: 'absolute', left: 0, top: -i * bh, width: W, height: H, objectFit: 'cover', transform: `scale(${sc}) translateX(${c * 18 * k}px)`, transformOrigin: `50% ${(i + 0.5) * bh}px`}} />
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

// ── time ──
export type RampSeg = {a: number; b: number; rate: number; kick?: number; kickDur?: number};
/**
 * speedRamp — the scene time at real time t: integral of a piecewise rate (1 = real time).
 * Each segment can start with a `kick` (e.g. 2.4× easing down to its rate over kickDur s): the classic
 * speed-ramp into a shot. Segments not covered run at 1×.
 */
export const speedRamp = (t: number, segs: RampSeg[], fps = 30) => {
  const rateAt = (x: number) => {
    for (const s of segs) {
      if (x >= s.a && x < s.b) {
        if (s.kick) {
          const k = 1 - EMPH(lin(x, s.a, s.a + (s.kickDur ?? 0.4)));
          return s.rate + (s.kick - s.rate) * k;
        }
        return s.rate;
      }
    }
    return 1;
  };
  let tau = 0;
  const dt = 1 / fps / 2;
  for (let x = 0; x < t - 1e-9; x += dt) tau += rateAt(x) * Math.min(dt, t - x);
  return tau;
};

// ── impact ──
/** impact at time `at`: punch (scale), shake (px, decaying), glow (0..1 pulse). Use on any element. */
export const impact = (t: number, at: number, {punch = 0.16, shake = 6, glowFor = 1.6} = {}) => {
  if (t < at) return {scale: 1, x: 0, y: 0, glow: 0};
  const u = t - at;
  const pk = 1 - EMPH(clamp01(u / 0.45));
  const decay = Math.exp(-u * 7);
  const f = Math.round(t * 30);
  return {
    scale: 1 + punch * pk,
    x: (random(`sx${f}`) * 2 - 1) * shake * decay,
    y: (random(`sy${f}`) * 2 - 1) * shake * decay,
    glow: clamp01(1 - u / glowFor) * (0.6 + 0.4 * Math.cos(u * 9)),
  };
};

/** Flash — a short light flash (colour) at a hit */
export const Flash: React.FC<{t: number; at: number; color: string; dur?: number; max?: number}> = ({t, at, color, dur = 0.3, max = 0.35}) =>
  t < at || t > at + dur ? null : <AbsoluteFill style={{background: color, opacity: max * (1 - lin(t, at, at + dur)), mixBlendMode: 'screen'}} />;

// ── counter ──
/** fixed-width digits: each digit in its own box, so a counter never jitters */
export const Digits: React.FC<{text: string}> = ({text}) => (
  <>
    {text.split('').map((ch, i) => (
      <span key={i} style={{display: 'inline-block', width: /\d/.test(ch) ? '0.64em' : ch === ',' || ch === '.' ? '0.28em' : 'auto', textAlign: 'center'}}>
        {ch}
      </span>
    ))}
  </>
);
/**
 * counterValue — from `from` to `to` over [a, b] (ease-out), with `decimals`; until b the value is floored
 * (to the shown precision), so the final number only appears on its landing frame.
 */
export const counterValue = (t: number, a: number, b: number, from: number, to: number, decimals = 0) => {
  if (t >= b) return to;
  const k = 1 - Math.pow(1 - lin(t, a, b), 3);
  const p = Math.pow(10, decimals);
  return Math.min(Math.floor((from + (to - from) * k) * p + 1e-6) / p, to - 1 / p);
};
export const fmtNum = (v: number, d = 0) => v.toLocaleString('en-US', {minimumFractionDigits: d, maximumFractionDigits: d});

// ── layout ──
/** SplitScreen — `top` above, `bottom` below a divider at y (px) that slides in over [a, a+0.3] */
export const SplitScreen: React.FC<{t: number; a: number; y?: number; top: React.ReactNode; bottom: React.ReactNode; line: string}> = ({t, a, y = H / 2, top, bottom, line}) => {
  const e = EMPH(lin(t, a, a + 0.3));
  const yy = H - (H - y) * e;
  return (
    <AbsoluteFill>
      <div style={{position: 'absolute', left: 0, top: 0, width: W, height: yy, overflow: 'hidden'}}>{top}</div>
      <div style={{position: 'absolute', left: 0, top: yy, width: W, height: H - yy, overflow: 'hidden'}}>
        <div style={{position: 'absolute', left: 0, top: -(H - (H - yy)) / 2 - 120, width: W, height: H}}>{bottom}</div>
      </div>
      <div style={{position: 'absolute', left: 0, top: yy - 3, width: W, height: 6, background: line, boxShadow: `0 0 24px ${line}`}} />
    </AbsoluteFill>
  );
};

// ── look ──
/**
 * Grade — the series look over the picture (under the text): teal/green colour grade (soft-light tint),
 * lifted contrast, film grain (animated noise) and a soft vignette.
 */
export const Grade: React.FC<{t: number; tint?: string; grain?: number; vignette?: number}> = ({t, tint = '#0f6e5a', grain = 0.09, vignette = 0.55}) => {
  const seed = Math.round(t * 30) % 97;
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <AbsoluteFill style={{background: tint, mixBlendMode: 'soft-light', opacity: 0.55}} />
      <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(0,40,30,0.18), rgba(0,0,0,0) 40%, rgba(255,140,40,0.06))', mixBlendMode: 'overlay'}} />
      <svg width={W} height={H} style={{position: 'absolute', inset: 0, opacity: grain, mixBlendMode: 'overlay'}}>
        <filter id={`g${seed}`}>
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={2} seed={seed} stitchTiles="stitch" />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width={W} height={H} filter={`url(#g${seed})`} />
      </svg>
      <AbsoluteFill style={{background: `radial-gradient(ellipse 75% 62% at 50% 46%, rgba(0,0,0,0) 55%, rgba(0,0,0,${vignette}) 100%)`}} />
    </AbsoluteFill>
  );
};
