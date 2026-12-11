/**
 * GoalCrush Math · E03 — cinematic Darija cut (35 s, 1080×1920, 30 fps).
 * Driven by the Moroccan Darija voice-over (vo.json): every reveal lands on the word that says it.
 *
 *  0.0–3.0   hook      burger cut-out in depth (blurred photo behind = depth of field), slow yaw + push-in, light sweep
 *  3.0–6.3   kcal      sauce macro, pull-out with DOF; energy bar fills, then "580 kcal" lands (final value only)
 *  6.3–13.8  run       the series runner, one continuous tracking move (front → side → behind); km ruler fills
 *  13.8–18.8 distance  crane up + pull-back in slow-mo, km posts rise; ruler stops at 8.3; ≈ 8.3 km, ≈ 1h 02min
 *  18.8–24.4 items     burger → fries → Coke, each on a lit stage with a slow 3D turn, then parked in a row
 *  24.4–32.4 compare   full meal vs burger alone: bars grow, values per column, "وفّر 590 kcal"
 *  32.4–35.0 brand     logo + Darija follow CTA + source line
 * Numbers (the user's list, never counted up): 580 · 320 · 270 · 1,170 kcal · 8.3 km ≈ 1h 02min · 16.7 km ≈ 2h 05min ·
 * 70 kg runner ≈ 70 kcal/km, easy jog ~7.5 min/km (estimates).
 * Safe zone: nothing important below y 1536 or right of x 950. Darija subtitles in the band at y ≈ 1390.
 */
import React from 'react';
import {AbsoluteFill, Audio, Img, Sequence, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Logo} from '../../kit';
import {ACC, C, clamp01, EMPH, INOUT, lerp, lin} from '../../reel10v2/story';
import {B as B29} from '../episodes';
import {Flash, Grade, impact} from '../fx';
import {Track3D} from '../Track3D';
import vo from './vo.json';
import voEn from './vo-en.json';

/** length per language: English has the long end card (NEXT → FOLLOW → source, each held ≥ 1.5 s) */
export const E03C_SECONDS = 36.5;
export const E03C_SECONDS_AR = 37;
const A = '#8CF24A';
const AR = '"Poppins", "IBM Plex Sans Arabic", "Cairo", sans-serif';
const SH = '0 4px 26px rgba(0,0,0,0.92), 0 0 2px rgba(0,0,0,0.9)';
const IMG = (n: number) => `goalcrush-math/e03/burger-${n}.jpg`;
const CUT = (n: number) => `goalcrush-math/e03/cut/burger-${n}.png`;

type Line = {id: string; file: string; cap: string; start: number; duration: number; words: {text: string; start: number}[]};
export type Lang = 'ar' | 'en';
let LANG: Lang = 'ar';
let EN = false;
let VO = vo as Line[];
const line = (id: string) => VO.find((l) => l.id === id)!;
/** time the word containing `sub` is spoken in line `id` (n-th match) */
const wt = (id: string, sub: string, n = 0) => {
  const l = line(id);
  const w = l.words.filter((x) => x.text.includes(sub))[n];
  return l.start + (w ? w.start : 0);
};

// scene bounds (s), per language (they follow each language's voice-over)
const S_AR = {kcal: 3.0, run: 6.3, dist: 13.8, items: 18.8, cmp: 24.4, brand: 32.5, end: E03C_SECONDS_AR};
const S_EN = {kcal: 3.0, run: 5.8, dist: 12.2, items: 17.2, cmp: 22.5, brand: 31.3, end: E03C_SECONDS};
let S = S_AR;
/** every new on-screen text is held ≥ GAP s before the next one appears */
const GAP = 1.5;
const after = (word: number, prev: number) => Math.max(word, prev + GAP);
// reveal times, on the words
// reveal keywords per language (the spoken word that carries each number)
const KEYS = {
  ar: {kcal: 'خمسمية', w70: 'سبعين', k70: 'سبعين', km: 'تمنية', time: 'ساعة', fries: 'تلتمية', coke: 'ميتين', m1170: 'ألف', m167: 'سطاش', save: 'خمسمية', follow: 'تابعنا'},
  en: {kcal: 'five', w70: 'seventy', k70: 'seventy', km: 'eight', time: 'hour', fries: 'three', coke: 'two', m1170: 'eleven', m167: 'Sixteen', save: 'five', follow: 'Follow'},
};
const reveals = () => {
  const K = KEYS[LANG];
  return {
  kcal: wt('kcal', K.kcal),
  w70: wt('run1', K.w70, 0),
  k70: wt('run1', K.k70, 1),
  est: line('run2').start,
  km: wt('km', K.km),
  time: wt('km', K.time),
  burger: S.items - 0.35,
  fries: line('fries').start,
  fries320: wt('fries', K.fries),
  coke: line('coke').start,
  coke270: wt('coke', K.coke),
  meal: line('meal').start,
  meal1170: wt('meal', K.m1170),
  meal167: wt('meal', K.m167),
  alone: line('save').start,
  save: wt('save', K.save),
  follow: line('follow').start,
  followWord: wt('follow', K.follow),
  };
};
/** when each on-screen text appears: on its spoken word, pushed later where needed to keep the ≥ 1.5 s hold */
const textTimes = () => {
  const w70 = R.w70 - 0.15;
  const k70 = after(R.k70 - 0.15, w70);
  const est = after(R.est, k70);
  const km = R.km;
  const time = after(R.time - 0.1, km);
  const itemsHead = S.items + 0.25; // "AND THE FULL MEAL?" + BIG MAC label + its 580 in the row, together
  const fries = after(R.fries320 - 0.1, itemsHead);
  const coke = after(R.coke270 - 0.1, fries);
  const cmpHead = S.cmp + 0.1;
  const m1170 = after(R.meal1170, cmpHead);
  const m167 = after(R.meal167, m1170);
  const alone = after(R.alone + 0.3, m167);
  const save = after(R.save, alone);
  const next = S.brand + 0.1;
  const follow = after(R.followWord - 0.1, next);
  const source = follow + GAP;
  return {w70, k70, est, km, time, itemsHead, fries, coke, cmpHead, m1170, m167, alone, save, next, follow, source};
};
let R = reveals();
let TT = textTimes();
const setLang = (l: Lang) => {
  if (l === LANG) return;
  LANG = l;
  EN = l === 'en';
  VO = (EN ? voEn : vo) as Line[];
  S = EN ? S_EN : S_AR;
  R = reveals();
  TT = textTimes();
};

// ── text ──
const Txt: React.FC<{t: number; at: number; until: number; y: number; size: number; color?: string; weight?: number; x?: number; w?: number; align?: 'right' | 'center' | 'left'; scale?: number; glow?: number; dir?: 'rtl' | 'ltr'; children: React.ReactNode}> = ({t, at, until, y, size, color = C.white, weight = 800, x = 70, w = 880, align, scale = 1, glow = 0, dir, children}) => {
  align = align ?? (EN ? 'left' : 'right');
  dir = dir ?? (EN ? 'ltr' : 'rtl');
  if (t >= until || (at >= 0 && t < at)) return null;
  const e = at < 0 ? 1 : EMPH(lin(t, at, at + 0.35));
  const o = Math.min(e, 1 - ACC(lin(t, until - 0.25, until)));
  return (
    <div
      dir={dir}
      style={{
        position: 'absolute',
        left: x,
        top: y,
        width: w,
        textAlign: align,
        opacity: o,
        transform: `translateY(${(1 - e) * 30}px) scale(${scale})`,
        transformOrigin: align === 'center' ? '50% 50%' : align === 'right' ? '100% 50%' : '0% 50%',
        color,
        font: `${weight} ${size}px/1.25 ${AR}`,
        whiteSpace: 'nowrap',
        filter: e < 1 ? `blur(${(1 - e) * 6}px)` : undefined,
        textShadow: glow > 0 ? `${SH}, 0 0 ${16 + 46 * glow}px ${A}` : SH,
      }}
    >
      {children}
    </div>
  );
};
const Ltr: React.FC<{children: React.ReactNode}> = ({children}) => <span dir="ltr" style={{unicodeBidi: 'isolate', display: 'inline-block'}}>{children}</span>;

const Chip: React.FC<{t: number; at: number; until: number; x: number; y: number; size: number; solid?: boolean; children: React.ReactNode}> = ({t, at, until, x, y, size, solid, children}) => {
  if (t >= until || (at >= 0 && t < at)) return null;
  const e = at < 0 ? 1 : EMPH(lin(t, at, at + 0.3));
  const o = Math.min(e, 1 - ACC(lin(t, until - 0.25, until)));
  const pulse = 0.5 - 0.5 * Math.cos((2 * Math.PI * t) / 1.2);
  return (
    <div dir={EN ? 'ltr' : 'rtl'} style={{position: 'absolute', left: x, top: y, transform: `translate(-50%, -50%) scale(${(0.8 + 0.2 * e) * (1 + 0.03 * pulse)})`, opacity: o, padding: '16px 36px 18px', borderRadius: 24, border: `5px solid ${A}`, background: solid ? A : 'rgba(8,9,10,0.84)', color: solid ? '#0b0c0d' : A, font: `800 ${size}px/1.05 ${AR}`, whiteSpace: 'nowrap', boxShadow: `0 0 40px ${A}55`}}>
      {children}
    </div>
  );
};

// ── picture helpers ──
/** a full photo, out of focus (the depth-of-field background) */
const Soft: React.FC<{src: string; scale: number; blur: number; dark: number; origin?: string}> = ({src, scale, blur, dark, origin = '50% 50%'}) => (
  <AbsoluteFill style={{overflow: 'hidden'}}>
    <Img src={staticFile(src)} style={{position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${scale})`, transformOrigin: origin, filter: `blur(${blur}px)`}} />
    <AbsoluteFill style={{background: `rgba(0,0,0,${dark})`}} />
  </AbsoluteFill>
);

/**
 * Obj — a cut-out food object in 3D space: perspective yaw/pitch, push (scale), a soft contact shadow, and a
 * light sweep clipped to the object's own shape (mask = the same PNG). Reads as a real object turning in light.
 */
const Obj: React.FC<{src: string; cx: number; cy: number; h: number; yaw: number; pitch?: number; sweep?: number; opacity?: number; blur?: number; shadow?: boolean; aspect: number}> = ({src, cx, cy, h, yaw, pitch = 0, sweep = -1, opacity = 1, blur = 0, shadow = true, aspect}) => {
  const w = h * aspect;
  const url = `url(${staticFile(src)})`;
  return (
    <div style={{position: 'absolute', left: cx - w / 2, top: cy - h / 2, width: w, height: h, perspective: 1400, opacity, filter: blur > 0 ? `blur(${blur}px)` : undefined}}>
      {shadow ? <div style={{position: 'absolute', left: w * 0.12, width: w * 0.76, top: h * 0.92, height: h * 0.1, borderRadius: '50%', background: 'radial-gradient(ellipse, rgba(0,0,0,0.75) 0%, rgba(0,0,0,0) 70%)', filter: 'blur(8px)'}} /> : null}
      <div style={{position: 'absolute', inset: 0, transform: `rotateY(${yaw}deg) rotateX(${pitch}deg)`, transformStyle: 'preserve-3d'}}>
        <Img src={staticFile(src)} style={{position: 'absolute', inset: 0, width: '100%', height: '100%', filter: `drop-shadow(0 30px 40px rgba(0,0,0,0.6)) brightness(${1 + 0.06 * Math.sin((yaw * Math.PI) / 60)})`}} />
        {sweep >= 0 && sweep <= 1 ? (
          <div style={{position: 'absolute', inset: 0, WebkitMaskImage: url, maskImage: url, WebkitMaskSize: '100% 100%', maskSize: '100% 100%', background: `linear-gradient(105deg, rgba(255,255,255,0) ${sweep * 140 - 30}%, rgba(255,250,235,0.32) ${sweep * 140 - 15}%, rgba(255,255,255,0) ${sweep * 140}%)`, mixBlendMode: 'screen'}} />
        ) : null}
        {/* lime rim light on the edge facing the turn */}
        <div style={{position: 'absolute', inset: 0, WebkitMaskImage: url, maskImage: url, WebkitMaskSize: '100% 100%', maskSize: '100% 100%', background: `linear-gradient(${yaw > 0 ? 90 : 270}deg, rgba(140,242,74,0) 70%, rgba(140,242,74,0.28) 100%)`, mixBlendMode: 'screen'}} />
      </div>
    </div>
  );
};
const ASPECT: Record<number, number> = {1: 1132 / 1681, 8: 1073 / 2028, 9: 1110 / 1882, 4: 1132 / 1170};

/** floating dust / embers in two depth layers (near = big + blurred, far = small + sharp) */
const Dust: React.FC<{t: number; n?: number; seed?: number; opacity?: number}> = ({t, n = 26, seed = 1, opacity = 1}) => (
  <AbsoluteFill style={{pointerEvents: 'none', opacity}}>
    {Array.from({length: n}, (_, i) => {
      const r = (k: number) => {
        const x = Math.sin((i + 1) * 12.9898 * (k + seed) + seed * 78.233) * 43758.5453;
        return x - Math.floor(x);
      };
      const near = i % 4 === 0;
      const sp = 18 + r(1) * 40;
      const y = (((r(2) * 2200 - t * sp) % 2200) + 2200) % 2200 - 140;
      const x = r(3) * 1080 + Math.sin(t * 0.6 + i) * 20;
      const s = near ? 10 + r(4) * 10 : 3 + r(4) * 4;
      return <div key={i} style={{position: 'absolute', left: x, top: y, width: s, height: s, borderRadius: '50%', background: i % 3 === 0 ? A : '#ffe8c4', opacity: near ? 0.22 : 0.45, filter: near ? 'blur(4px)' : 'blur(0.6px)'}} />;
    })}
  </AbsoluteFill>
);

/** burger-11 (exploded burger) cut into its ingredient layers (source px rows, 2048 tall) */
const CUTS = [0, 345, 482, 785, 965, 1125, 1365, 1592, 1722, 2048];
const F = 28; // feather (px): soft layer edges, no hard seams
const mask = (a: number, b: number) => `linear-gradient(180deg, transparent ${a - F}px, #000 ${a + F}px, #000 ${b - F}px, transparent ${b + F}px)`;
const Layers: React.FC<{t: number; k: number; burst: number}> = ({t, k, burst}) => {
  const sc = 1080 / 1152;
  const zoom = 1.16 - 0.12 * k;
  return (
    <AbsoluteFill style={{background: '#000', overflow: 'hidden', transform: `scale(${zoom})`, transformOrigin: '50% 52%'}}>
      {CUTS.slice(0, -1).map((y0, i) => {
        const y1 = CUTS[i + 1];
        const c = (y0 + y1) / 2 / 2048 - 0.5;
        const dy = c * (40 + 150 * burst) + Math.sin(t * 1.3 + i) * 4;
        const dx = Math.sin(i * 2.1) * 10 * burst;
        const rot = Math.sin(i * 1.7) * 1.6 * burst;
        return (
          <div key={i} style={{position: 'absolute', inset: 0, transform: `translate(${dx}px, ${dy}px) rotate(${rot}deg)`, transformOrigin: `50% ${((y0 + y1) / 2) * sc}px`, WebkitMaskImage: mask(y0 * sc, y1 * sc), maskImage: mask(y0 * sc, y1 * sc)}}>
            <Img src={staticFile(IMG(11))} style={{position: 'absolute', left: 0, top: 0, width: 1080, height: 1920}} />
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

/**
 * Cover — the episode cover (question already printed on it) full screen 0–1.5 s with a slow push-in 1.00 → 1.06
 * (centred: the logo on the mannequin's chest stays well inside the frame), then it leaves in vertical strips,
 * alternately up and down, revealing the burger hook shot underneath.
 */
const COVER_HOLD = 1.5;
const COVER_WIPE = 0.55;
const Cover: React.FC<{t: number}> = ({t}) => {
  if (t >= COVER_HOLD + COVER_WIPE) return null;
  const zoom = 1 + 0.06 * Math.min(1, t / COVER_HOLD) + 0.02 * EMPH(lin(t, COVER_HOLD, COVER_HOLD + COVER_WIPE));
  const img = <Img src={staticFile(`goalcrush-math/e03/cover-${EN ? 'english' : 'darija'}.jpg`)} style={{position: 'absolute', inset: 0, width: 1080, height: 1920, transform: `scale(${zoom})`, transformOrigin: '50% 50%'}} />;
  if (t < COVER_HOLD) return <AbsoluteFill style={{background: '#000'}}>{img}</AbsoluteFill>;
  const n = 6;
  const sw = 1080 / n;
  const each = COVER_WIPE * 0.6;
  return (
    <AbsoluteFill>
      {Array.from({length: n}, (_, i) => {
        const a = COVER_HOLD + (i * (COVER_WIPE - each)) / (n - 1);
        const e = EMPH(lin(t, a, a + each));
        if (e >= 0.999) return null;
        const up = i % 2 === 0;
        return (
          <div key={i} style={{position: 'absolute', left: i * sw, top: 0, width: Math.ceil(sw) + 1, height: 1920, overflow: 'hidden', clipPath: up ? `inset(0 0 ${e * 100}% 0)` : `inset(${e * 100}% 0 0 0)`, background: '#000'}}>
            <div style={{position: 'absolute', left: -i * sw, top: 0, width: 1080, height: 1920}}>{img}</div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

const STAGE = `radial-gradient(ellipse 70% 45% at 50% 58%, #22262a 0%, #121416 55%, #070809 100%)`;

/** the km ruler (moving distance marker): 0…9 km, lime fill + head. Labels are the scale, not results. */
const Ruler: React.FC<{t: number; at: number; until: number; p: number; hit: number}> = ({t, at, until, p, hit}) => {
  if (t < at || t >= until) return null;
  const o = Math.min(EMPH(lin(t, at, at + 0.4)), 1 - ACC(lin(t, until - 0.3, until)));
  const x0 = 70;
  const w = 780;
  const km = 9;
  const hx = x0 + (p / km) * w;
  const hk = impact(t, hit, {punch: 0.3, shake: 0});
  return (
    <div style={{position: 'absolute', left: 0, top: 1235, width: 1080, height: 120, opacity: o}}>
      <div style={{position: 'absolute', left: x0, top: 40, width: w, height: 10, borderRadius: 5, background: 'rgba(255,255,255,0.16)'}} />
      <div style={{position: 'absolute', left: x0, top: 40, width: hx - x0, height: 10, borderRadius: 5, background: A, boxShadow: `0 0 18px ${A}`}} />
      {Array.from({length: km + 1}, (_, i) => (
        <React.Fragment key={i}>
          <div style={{position: 'absolute', left: x0 + (i / km) * w - 2, top: 30, width: 4, height: 30, background: i / km <= p / km ? A : 'rgba(255,255,255,0.45)'}} />
          <div style={{position: 'absolute', left: x0 + (i / km) * w - 30, width: 60, top: 68, textAlign: 'center', color: 'rgba(255,255,255,0.7)', font: `600 30px/1 ${C.font}`}}>{i}</div>
        </React.Fragment>
      ))}
      <div style={{position: 'absolute', left: hx - 16, top: 29, width: 32, height: 32, borderRadius: 16, background: '#fff', border: `5px solid ${A}`, boxShadow: `0 0 ${20 + 30 * hk.glow}px ${A}`, transform: `scale(${hk.scale})`}} />
      <div style={{position: 'absolute', left: x0 + w + 14, top: 26, color: C.white, font: `700 34px/1 ${C.font}`}}>km</div>
    </div>
  );
};

/** Darija subtitles: each line split at its commas/colons, each chunk shown for its share of the spoken line */
const Subs: React.FC<{t: number; hideFrom: number}> = ({t, hideFrom}) => {
  for (const l of VO) {
    if (l.id === 'q') continue; // the question is printed on the cover
    if (t < l.start - 0.05 || t > l.start + l.duration + 0.25 || t >= hideFrom) continue;
    const raw = l.cap.split(EN ? /(?<=[,:.?])\s+/ : /(?<=[،:؟])\s+/);
    const total = raw.reduce((n, p) => n + p.length, 0);
    const dur = (p: string) => (p.length / total) * l.duration;
    // merge short chunks forward so every subtitle is held ≥ GAP s
    const parts: string[] = [];
    let buf = '';
    for (const p of raw) {
      buf = buf ? `${buf} ${p}` : p;
      if (dur(buf) >= GAP) {
        parts.push(buf);
        buf = '';
      }
    }
    if (buf) {
      if (parts.length) parts[parts.length - 1] += ` ${buf}`;
      else parts.push(buf);
    }
    let acc = 0;
    let cur = parts[0];
    for (const p of parts) {
      if (t >= l.start + (acc / total) * l.duration - 0.05) cur = p;
      acc += p.length + 1;
    }
    const e = EMPH(lin(t, l.start - 0.05, l.start + 0.15));
    return (
      <div dir={EN ? 'ltr' : 'rtl'} style={{position: 'absolute', left: 40, width: 870, top: 1395, display: 'flex', justifyContent: 'center', opacity: e}}>
        <div style={{padding: '12px 26px 16px', borderRadius: 18, background: 'rgba(0,0,0,0.72)', color: C.white, font: `700 46px/1.3 ${AR}`, textAlign: 'center', maxWidth: 870, boxSizing: 'border-box'}}>{cur}</div>
      </div>
    );
  }
  return null;
};

export const E03Cinema: React.FC<{sound?: boolean; lang?: Lang}> = ({sound = true, lang = 'en'}) => {
  setLang(lang);
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;

  // runner time: real time, slow-mo (0.35×) through the distance reveal
  const tau = t < S.dist ? t : S.dist + (Math.min(t, S.items) - S.dist) * 0.35 + Math.max(0, t - S.items);

  let pic: React.ReactNode = null;
  // ── 1 · hook ──
  if (t < S.kcal + 0.45) {
    const k = lin(t, 0, S.kcal);
    const out = EMPH(lin(t, S.kcal - 0.1, S.kcal + 0.45)); // push through the burger into the next shot
    pic = (
      <AbsoluteFill style={{background: '#000'}}>
        <Soft src={IMG(1)} scale={1.3 + 0.06 * k} blur={16} dark={0.55} />
        <Dust t={t} />
        <Obj src={CUT(1)} aspect={ASPECT[1]} cx={540} cy={1060 - 40 * k} h={(820 + 90 * k) * (1 + 1.4 * out)} yaw={-12 + 16 * INOUT(k)} pitch={4} sweep={lin(t, 0.4, 2.6)} opacity={1 - out} blur={out * 10} />
      </AbsoluteFill>
    );
  }
  // ── 2 · kcal ──
  if (t >= S.kcal && t < S.run + 0.4) {
    const k = lin(t, S.kcal, S.run + 0.4);
    const inK = EMPH(lin(t, S.kcal, S.kcal + 0.45));
    const out = EMPH(lin(t, S.run - 0.1, S.run + 0.4));
    const im = impact(t, R.kcal, {punch: 0.025, shake: 5});
    pic = (
      <>
        {pic}
        <AbsoluteFill style={{opacity: inK * (1 - out), transform: `translate(${im.x}px, ${im.y}px) scale(${im.scale})`}}>
          {/* the exploded burger: each ingredient layer drifts apart, wider when 580 lands; slow pull-out */}
          <Layers t={t} k={k} burst={EMPH(lin(t, R.kcal - 0.2, R.kcal + 0.6))} />
          <Dust t={t} seed={2} opacity={0.7} />
        </AbsoluteFill>
      </>
    );
  }
  // ── 3+4 · run + distance (the 3D scene) ──
  if (t >= S.run && t < S.items + 0.5) {
    let cam;
    if (t < S.dist) {
      // one continuous tracking move: front-low → his side → behind him
      const k = lin(t, S.run, S.dist);
      const a = k < 0.5 ? lerp(-28, 82, INOUT(k / 0.5)) : lerp(82, 150, INOUT((k - 0.5) / 0.5));
      const d = k < 0.5 ? lerp(6.4, 7.6, INOUT(k / 0.5)) : lerp(7.6, 10.5, INOUT((k - 0.5) / 0.5));
      const h = k < 0.5 ? lerp(0.1, 0.06, k / 0.5) : lerp(0.06, 0.3, INOUT((k - 0.5) / 0.5));
      cam = {d, a, h};
    } else {
      // crane up + pull back for the reveal
      const e = INOUT(lin(t, S.dist, S.dist + 2.2));
      cam = {d: Math.exp(lerp(Math.log(10.5), Math.log(42), e)), a: lerp(150, 14, e), h: lerp(0.3, 0.55, e)};
    }
    const fadeIn = EMPH(lin(t, S.run, S.run + 0.4));
    const fadeOut = EMPH(lin(t, S.items - 0.1, S.items + 0.5));
    pic = (
      <>
        {pic}
        <AbsoluteFill style={{opacity: fadeIn * (1 - fadeOut), background: `radial-gradient(ellipse at 50% 30%, ${C.bg2} 0%, ${C.bg} 60%, #0c0d0e 100%)`}}>
          <Track3D t={tau} km={8.3} cam={cam} accent={A} postT={t} B={{...B29, reveal: S.dist + 0.3, twist: 1e4, tease: 1e4}} S={1e4} />
          {/* depth haze: far road softens into the dark */}
          <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(10,11,12,0.55) 0%, rgba(10,11,12,0) 38%)'}} />
        </AbsoluteFill>
      </>
    );
  }
  // ── 5 · items ──
  if (t >= S.items && t < S.cmp + 0.5) {
    const inK = EMPH(lin(t, S.items, S.items + 0.5));
    const out = EMPH(lin(t, S.cmp - 0.1, S.cmp + 0.5));
    // each item: hero (centre, turning) → parked in the top row
    const items = [
      {n: 1, at: R.burger, park: R.burger, slot: 0},
      {n: 8, at: R.fries, park: TT.coke - 0.55, slot: 1},
      {n: 9, at: R.coke, park: 1e4, slot: 2},
    ];
    pic = (
      <>
        {pic}
        <AbsoluteFill style={{opacity: inK * (1 - out), background: STAGE}}>
          {/* spotlight cone */}
          <AbsoluteFill style={{background: 'radial-gradient(ellipse 38% 55% at 50% 46%, rgba(255,245,225,0.10) 0%, rgba(0,0,0,0) 70%)'}} />
          <div style={{position: 'absolute', left: 140, width: 800, top: 1190, height: 60, borderRadius: '50%', background: `radial-gradient(ellipse, ${A}33 0%, rgba(0,0,0,0) 70%)`}} />
          <Dust t={t} seed={3} opacity={0.6} />
          {items.map((it) => {
            if (t < it.at) return null;
            const e = EMPH(lin(t, it.at, it.at + 0.6));
            const p = INOUT(lin(t, it.park, it.park + 0.55));
            const heroH = it.n === 1 ? 640 : 700;
            const slotX = [210, 475, 740][it.slot];
            const cx = lerp(540 + (1 - e) * 500, slotX, p);
            const cy = lerp(880, 400, p);
            const h = lerp(heroH * (0.85 + 0.15 * e), 210, p);
            const yaw = lerp(-24 + 36 * INOUT(lin(t, it.at, it.park)), 0, p);
            return <Obj key={it.n} src={CUT(it.n)} aspect={ASPECT[it.n]} cx={cx} cy={cy} h={h} yaw={yaw} pitch={3} sweep={lin(t, it.at + 0.3, it.park)} opacity={clamp01(e * 1.5)} />;
          })}
        </AbsoluteFill>
      </>
    );
  }
  // ── 6 · compare ──
  if (t >= S.cmp && t < S.brand + 0.5) {
    const k = lin(t, S.cmp, S.brand);
    const inK = EMPH(lin(t, S.cmp, S.cmp + 0.5));
    const out = EMPH(lin(t, S.brand - 0.1, S.brand + 0.5));
    pic = (
      <>
        {pic}
        <AbsoluteFill style={{opacity: inK * (1 - out), background: '#000'}}>
          <Soft src={IMG(4)} scale={1.25 + 0.08 * k} blur={18} dark={0.72} origin="50% 70%" />
          <Dust t={t} seed={4} opacity={0.5} />
        </AbsoluteFill>
      </>
    );
  }
  // ── 7 · brand ──
  if (t >= S.brand) {
    const inK = EMPH(lin(t, S.brand, S.brand + 0.5));
    pic = (
      <>
        {pic}
        <AbsoluteFill style={{opacity: inK, background: STAGE}}>
          <Dust t={t} seed={5} />
        </AbsoluteFill>
      </>
    );
  }

  // ── overlays ──
  const kImp = impact(t, R.kcal, {punch: 0.16, shake: 6});
  const kmImp = impact(t, R.km, {punch: 0.22, shake: 6, glowFor: 2.4});
  const saveImp = impact(t, TT.save, {punch: 0.18, shake: 5});
  // ruler: fills slowly through the run (never past 7), then to 8.3 on the reveal word
  const rp = t < R.km ? 7 * Math.pow(lin(t, S.run + 0.6, R.km), 1.2) : lerp(7, 8.3, EMPH(lin(t, R.km - 0.25, R.km)));
  const rpFinal = t >= R.km ? 8.3 : rp;

  // compare bars (height ∝ km)
  const barMax = 560;
  const base = 1190;
  const mealH = barMax * EMPH(lin(t, TT.m1170 - 0.6, TT.m167));
  const burgH = barMax * (8.3 / 16.7) * EMPH(lin(t, TT.alone - 0.7, TT.alone + 0.2));
  const mealX = 690;
  const burgX = 270;

  const tagK = EMPH(lin(t, 3, 3.3)) * (1 - EMPH(lin(t, S.brand - 0.2, S.brand + 0.2)));

  return (
    <AbsoluteFill style={{background: '#000', overflow: 'hidden'}}>
      {pic}
      <Grade t={t} grain={0.07} vignette={0.5} />
      {/* top shade for readability on photo scenes */}
      {t < S.run + 0.3 || (t >= S.cmp && t < S.brand) ? <div style={{position: 'absolute', left: 0, right: 0, top: 0, height: 760, background: 'linear-gradient(180deg, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.55) 50%, rgba(0,0,0,0) 100%)'}} /> : null}

      {/* 1 · hook: the question is on the cover (0–1.5 s), no title repeated here */}

      {/* 2 · kcal: the bar fills (no number), then 580 lands at its final value */}
      <Txt t={t} at={R.kcal} until={S.run} y={170} size={EN ? 62 : 72}>
        {EN ? 'ONE BIG MAC HAS ABOUT' : 'بيگ ماك واحد فيه تقريبا'}
      </Txt>
      {t >= S.kcal + 0.2 && t < S.run ? (
        <div style={{position: 'absolute', left: EN ? 70 : 130, width: 820, top: 300, height: 16, borderRadius: 8, background: 'rgba(255,255,255,0.15)', opacity: 1 - ACC(lin(t, S.run - 0.25, S.run))}}>
          <div style={{position: 'absolute', [EN ? 'left' : 'right']: 0, top: 0, height: 16, borderRadius: 8, width: `${100 * EMPH(lin(t, S.kcal + 0.3, R.kcal))}%`, background: A, boxShadow: `0 0 22px ${A}`}} />
        </div>
      ) : null}
      <Txt t={t} at={R.kcal} until={S.run} y={330} size={230} color={A} scale={kImp.scale} glow={0.3 + 0.7 * kImp.glow} align={EN ? 'left' : 'right'} dir="ltr" x={60} w={890}>
        <span style={{display: 'inline-block', transform: `translate(${kImp.x}px, ${kImp.y}px)`}}>
          580<span style={{fontSize: 84, color: C.white, marginLeft: 18}}>kcal</span>
        </span>
      </Txt>
      <Flash t={t} at={R.kcal} color={A} max={0.18} />

      {/* 3 · run: the assumptions (estimates) */}
      <Txt t={t} at={TT.w70} until={S.dist} y={150} size={64}>
        {EN ? 'IF YOU WEIGH 70 kg' : <>إلا كان وزنك <Ltr>70 kg</Ltr></>}
      </Txt>
      <Txt t={t} at={TT.k70} until={S.dist} y={245} size={76} color={A} glow={0.25}>
        {EN ? '≈ 70 kcal PER KM' : <><Ltr>≈ 70 kcal</Ltr> فكل كيلومتر</>}
      </Txt>
      <Txt t={t} at={TT.est} until={S.dist} y={355} size={EN ? 44 : 48} weight={700} color="rgba(255,255,255,0.82)">
        {EN ? 'Estimate · varies with weight and pace' : 'تقدير · كيتبدل حسب الوزن والسرعة'}
      </Txt>
      <Ruler t={t} at={S.run + 0.5} until={S.items} p={rpFinal} hit={R.km} />

      {/* 4 · distance */}
      {t >= R.km && t < S.items ? (
        <div style={{position: 'absolute', inset: 0, transform: `translate(${kmImp.x}px, ${kmImp.y}px)`}}>
          <div style={{position: 'absolute', left: 0, top: 380, width: 1080, height: 760, opacity: EMPH(lin(t, R.km, R.km + 0.3)), background: 'radial-gradient(ellipse 50% 50% at 47% 50%, rgba(6,7,8,0.9) 0%, rgba(6,7,8,0.7) 55%, rgba(6,7,8,0) 100%)'}} />
          <Txt t={t} at={R.km} until={S.items} y={480} size={240} color={A} align="center" dir="ltr" x={40} w={870} scale={kmImp.scale} glow={0.35 + 0.65 * kmImp.glow}>
            ≈ 8.3<span style={{fontSize: 104, color: C.white}}> km</span>
          </Txt>
          <Txt t={t} at={TT.time} until={S.items} y={790} size={96} align="center" dir="ltr" x={40} w={870}>
            ≈ 1h 02min
          </Txt>
          <Txt t={t} at={TT.time} until={S.items} y={915} size={52} weight={700} align="center" x={40} w={870} color={A}>
            {EN ? 'easy jog · ~7.5 min/km · estimate' : <>جري خفيف · <Ltr>~7.5 min/km</Ltr> · تقدير</>}
          </Txt>
        </div>
      ) : null}
      <Flash t={t} at={R.km} color={A} max={0.3} dur={0.4} />

      {/* 5 · items: hero label, then the running row of numbers */}
      <Txt t={t} at={TT.itemsHead} until={TT.fries} y={1180} size={64} align="center" x={40} w={870}>
        {EN ? 'BIG MAC' : 'البرگر'} · <Ltr><span style={{color: A}}>580 kcal</span></Ltr>
      </Txt>
      <Txt t={t} at={TT.fries} until={TT.coke} y={1180} size={64} align="center" x={40} w={870}>
        {EN ? 'MEDIUM FRIES' : 'الفريت المتوسطة'} · <Ltr><span style={{color: A}}>+320 kcal</span></Ltr>
      </Txt>
      <Txt t={t} at={TT.coke} until={S.cmp} y={1180} size={64} align="center" x={40} w={870}>
        {EN ? 'MEDIUM COKE' : 'الكوكا المتوسطة'} · <Ltr><span style={{color: A}}>+270 kcal</span></Ltr>
      </Txt>
      {[
        {at: TT.itemsHead, x: 210, v: '580'},
        {at: TT.coke, x: 475, v: '320'},
      ].map((s) =>
        t >= s.at && t < S.cmp ? (
          <div key={s.x} style={{position: 'absolute', left: s.x - 120, width: 240, top: 520, textAlign: 'center', opacity: EMPH(lin(t, s.at, s.at + 0.3)) * (1 - ACC(lin(t, S.cmp - 0.25, S.cmp))), color: A, font: `800 58px/1 ${C.font}`, textShadow: SH}}>
            {s.v}
          </div>
        ) : null,
      )}
      {t >= TT.fries && t < S.cmp ? <div style={{position: 'absolute', left: 318, top: 360, color: C.white, font: `800 64px/1 ${C.font}`, opacity: 1 - ACC(lin(t, S.cmp - 0.25, S.cmp))}}>+</div> : null}
      {t >= TT.coke && t < S.cmp ? <div style={{position: 'absolute', left: 585, top: 360, color: C.white, font: `800 64px/1 ${C.font}`, opacity: 1 - ACC(lin(t, S.cmp - 0.25, S.cmp))}}>+</div> : null}
      <Txt t={t} at={TT.itemsHead} until={S.cmp} y={150} size={70}>
        {EN ? 'AND THE FULL MEAL?' : 'والوجبة كاملة؟'}
      </Txt>

      {/* 6 · compare: full meal vs burger alone */}
      <Txt t={t} at={TT.cmpHead} until={S.brand} y={150} size={EN ? 54 : 70}>
        {EN ? 'FULL MEAL OR BURGER ALONE?' : 'الوجبة كاملة ولا البرگر بوحدو؟'}
      </Txt>
      {t >= S.cmp && t < S.brand ? (
        <>
          {[
            {x: mealX, h: mealH, label: EN ? 'Full meal' : 'الوجبة كاملة', kcal: '1,170 kcal', km: '≈ 16.7 km', time: '≈ 2h 05min', a: TT.m1170, b: TT.m167, dim: false},
            {x: burgX, h: burgH, label: EN ? 'Burger alone' : 'البرگر بوحدو', kcal: '580 kcal', km: '≈ 8.3 km', time: '≈ 1h 02min', a: TT.alone, b: TT.alone, dim: false},
          ].map((c) => {
            const o = 1 - ACC(lin(t, S.brand - 0.3, S.brand));
            const top = base - c.h;
            return (
              <React.Fragment key={c.label}>
                <div style={{position: 'absolute', left: c.x - 100, width: 200, top, height: c.h, borderRadius: '18px 18px 4px 4px', background: `linear-gradient(180deg, ${A} 0%, #4f9a22 100%)`, boxShadow: `0 0 40px ${A}55`, opacity: o}} />
                {t >= c.a ? <div style={{position: 'absolute', left: c.x - 170, width: 340, top: top - 200, textAlign: 'center', opacity: o * EMPH(lin(t, c.a, c.a + 0.3)), color: C.white, font: `800 64px/1.1 ${C.font}`, textShadow: SH}}>{c.kcal}</div> : null}
                {t >= c.b ? (
                  <div style={{position: 'absolute', left: c.x - 170, width: 340, top: top - 125, textAlign: 'center', opacity: o * EMPH(lin(t, c.b, c.b + 0.3)), font: `800 56px/1.1 ${C.font}`, textShadow: SH}}>
                    <div style={{color: A}}>{c.km}</div>
                    <div style={{color: C.white, fontSize: 44, fontWeight: 600}}>{c.time}</div>
                  </div>
                ) : null}
                <div dir={EN ? 'ltr' : 'rtl'} style={{position: 'absolute', left: c.x - 190, width: 380, top: base + 18, textAlign: 'center', opacity: o * (c.h > 4 ? 1 : 0), color: C.white, font: `700 50px/1.2 ${AR}`, textShadow: SH}}>{c.label}</div>
              </React.Fragment>
            );
          })}
          <div style={{position: 'absolute', left: 80, width: 800, top: base, height: 4, background: 'rgba(255,255,255,0.4)', opacity: 1 - ACC(lin(t, S.brand - 0.3, S.brand))}} />
        </>
      ) : null}
      {t >= TT.save && t < S.brand ? (
        <div style={{position: 'absolute', inset: 0, transform: `translate(${saveImp.x}px, ${saveImp.y}px)`}}>
          <Chip t={t} at={TT.save} until={S.brand} x={EN ? 265 : 290} y={420} size={EN ? 52 : 66} solid>
            {EN ? 'SAVE 590 kcal' : <>وفّر <Ltr>590 kcal</Ltr></>}
          </Chip>
        </div>
      ) : null}
      <Flash t={t} at={TT.save} color={A} max={0.18} />

      {/* 7 · brand */}
      {t >= S.brand ? <Logo x={475} y={300} k={lin(t, S.brand, S.brand + 1.6)} scale={0.62} /> : null}
      {/* end card, one by one, nothing fades out before the last frame: NEXT → FOLLOW → source */}
      <Txt t={t} at={TT.next} until={S.end + 1} y={520} size={60} align="center" x={40} w={870}>
        {EN ? 'NEXT:' : 'الحلقة الجاية:'}
      </Txt>
      <Txt t={t} at={TT.next} until={S.end + 1} y={600} size={84} align="center" x={40} w={870} color={A} glow={0.4}>
        {EN ? 'ONE CAN OF COKE' : 'كانيطة كوكا وحدة'}
      </Txt>
      <Txt t={t} at={TT.follow} until={S.end + 1} y={860} size={EN ? 56 : 66} align="center" x={40} w={870}>
        {EN ? "FOLLOW so you don't miss E04" : <>تابعنا باش ما تفوتكش <Ltr>E04</Ltr></>}
      </Txt>
      <Chip t={t} at={TT.follow} until={S.end + 1} x={475} y={1040} size={74} solid>
        <Ltr>FOLLOW</Ltr>
      </Chip>
      {t >= TT.source ? (
        <div dir={EN ? 'ltr' : 'rtl'} style={{position: 'absolute', left: 45, width: 860, top: 1400, opacity: EMPH(lin(t, TT.source, TT.source + 0.35)), color: 'rgba(255,255,255,0.72)', font: `600 30px/1.35 ${AR}`, textAlign: 'center', padding: '10px 16px', borderRadius: 14, background: 'rgba(0,0,0,0.6)', boxSizing: 'border-box'}}>
          {EN ? "Source: McDonald's USA nutrition · running figures are estimates: 70 kg runner, ~7.5 min/km" : <>المصدر: <Ltr>McDonald&apos;s USA</Ltr> · أرقام الجري تقديرية: عدّاء <Ltr>70 kg</Ltr>، <Ltr>~7.5 min/km</Ltr></>}
        </div>
      ) : null}

      {/* series tag */}
      {tagK > 0.001 ? (
        <div style={{position: 'absolute', left: 70, top: 66, opacity: tagK, padding: '8px 18px 10px', borderRadius: 12, background: 'rgba(0,0,0,0.55)', border: `3px solid ${A}`, color: A, font: `700 42px/1 ${C.font}`, whiteSpace: 'nowrap'}}>GoalCrush Math · E03</div>
      ) : null}

      <Subs t={t} hideFrom={S.brand} />

      <Cover t={t} />

      {sound ? <Sound /> : null}
    </AbsoluteFill>
  );
};

/** voice (dominant) + soft cinematic SFX + music bed ducked under the voice */
const Sound: React.FC = () => {
  const {fps} = useVideoConfig();
  const sfx = (s: number, file: string, vol: number, key: string) => (
    <Sequence key={key} from={Math.max(0, Math.round(s * fps))} durationInFrames={Math.round(3 * fps)}>
      <Audio src={staticFile(`audio/reel-1230/${file}.wav`)} volume={vol} />
    </Sequence>
  );
  const musicVol = (f: number) => {
    const s = f / fps;
    let d = 9;
    for (const l of VO) d = Math.min(d, s < l.start ? l.start - s : s > l.start + l.duration ? s - l.start - l.duration : 0);
    const duck = 0.07 + (0.2 - 0.07) * clamp01(d / 0.3);
    return duck * clamp01(s / 0.4) * clamp01((S.end - s) / 1.5);
  };
  return (
    <>
      {VO.map((l) => (
        <Sequence key={l.id} from={Math.round(l.start * fps)} durationInFrames={Math.ceil((l.duration + 0.3) * fps)}>
          <Audio src={staticFile(l.file)} volume={1} />
        </Sequence>
      ))}
      {[S.kcal, S.run, S.items, R.fries, R.coke, S.cmp, S.brand].map((s, i) => sfx(s - 0.15, 'whoosh', 0.22, `w${i}`))}
      {sfx(R.kcal, 'hit', 0.3, 'hk')}
      {sfx(R.km - 1.4, 'riser', 0.25, 'r')}
      {sfx(R.km, 'hit', 0.45, 'h')}
      {sfx(R.km + 0.02, 'sting', 0.25, 's')}
      {[R.fries320, R.coke270, R.meal1170, R.meal167].map((s, i) => sfx(s, 'tick', 0.25, `t${i}`))}
      {sfx(TT.save, 'hit', 0.32, 'hs')}
      {sfx(TT.next, 'hit', 0.3, 'hn')}
      <Audio src={staticFile('audio/goalcrush-math/e03c/music.wav')} volume={musicVol} />
    </>
  );
};
