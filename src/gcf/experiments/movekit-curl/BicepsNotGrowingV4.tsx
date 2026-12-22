import React from 'react';
import {AbsoluteFill, Audio, Easing, Img, staticFile, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import * as THREE from 'three';
import {Logo} from '../../../reels/kit';
import {BRAND} from '../../brand';
import {Captions} from '../../mograph';
import {AnatomicalArm, anchors, ARM_COL, ArmLook, ArmPose, forearmM, L as AL, makeCam, OrbitCam, OrbitRig, project} from '../../science/AnatomicalArm';
import META from '../../../../public/gcf/movekit/dumbbell-curl/meta.json';
import VO from './vo-v4.json';

/**
 * V4 (19.8 s, targeted fixes) of BicepsNotGrowingV3.tsx, which stays as it was. Changes from V3: the shorter
 * voice-over (vo-v4.json, same voice, same meaning, natural pace) and everything retimed to it; consistent section
 * headers "1 · KNOW YOUR MUSCLES", "2 · TRAIN THEM EFFECTIVELY", "3 · PROGRESS OVER TIME" (same font, size and
 * position, lime number); every label ≥ 42 px and nothing but captions below y = 1100; the payoff beat and the
 * repeated "control every rep" title removed; a short CTA with the logo above the captions zone; the cleaner key of
 * the MoveKit clip (dumbbell-curl-clean/: no pink background haze around the arms).
 *
 * V3 (final polish, 28.7 s) of BicepsNotGrowingV2.tsx, which stays as it was. Changes from V2: a voice line names the
 * other elbow flexors ("But the brachialis and brachioradialis bend your elbow too."), and each of them lights and is
 * labelled on its own word; the anatomy hands back to the mannequin as "To train them effectively" starts; continuous
 * camera moves replace three hard cuts (wide → elbow push-in, dumbbell close-up → full range pull-back, payoff → CTA);
 * a smaller figure under the CTA so the logo sits clear of it; the logo builds on "Comment below".
 *
 * V2 (refined cut, 27.5 s) of BicepsNotGrowing.tsx, which stays as it was. Same assets, scenes and science; changes:
 * the whole hook line readable from frame 0, varied framing per shot (extreme close-up, wide lateral truck, elbow
 * close-up, a close-up that follows the dumbbell, medium three-quarter push), larger anatomy labels and arrows,
 * stronger muscle highlights, a palm-down → palm-up indicator for supination, the tighter voice-over (vo-v2.json:
 * same words, faster delivery, shorter pauses) and a large CTA.
 *
 * GoalCrush Fit · "WHY ARE YOUR BICEPS NOT GROWING?" (1080×1920, 30 fps).
 *
 * Mannequin: the licensed MoveKit dumbbell curl (assets/movekit/dumbbell-curl.mp4), keyed frame by frame
 * (scripts/gcf/movekit/key-curl.py) and looped on its own matching frames (0 → 118, frame 119 ≈ frame 0). Its pixels are
 * never moved, warped or retimed; the camera is a 2D camera on the whole plate. Its baked biceps highlight pulses with
 * the curl through masks of that same highlight (curl-masks.py).
 * Science: a procedural anatomical arm (src/gcf/science/AnatomicalArm.tsx) shows the two heads, elbow flexion,
 * supination (radius rotating over the ulna, biceps tendon unwinding) and the other elbow flexors.
 * Everything explaining is timed from the voice-over's word timings (vo.json, build-vo-biceps.py).
 * Statements (no study, no numbers): biceps = elbow flexion + forearm supination; brachialis flexes the elbow in any
 * grip; brachioradialis flexes it, most in the thumb-up grip; swinging lets momentum lift part of the weight;
 * progressive overload = gradually more reps or resistance (illustration only).
 */
const FPS = 30;
export const BICEPS_V4_SECONDS = 19.7;
const BICEPS_SECONDS = BICEPS_V4_SECONDS;
const W0 = 1080;
const H0 = 1920;
const GREEN = BRAND.green;
const RED = BRAND.red;
const SHADOW = '0 6px 34px rgba(0,0,0,0.85)';

// ── voice timing helpers
type Ph = {id: string; text: string; start: number; end: number; words: {text: string; start: number; end: number}[]};
const PH = (VO as unknown as {phrases: Ph[]}).phrases;
const P = (id: string) => PH.find((p) => p.id === id)!;
const W = (id: string, w: string | number) => {
  const ws = P(id).words;
  return typeof w === 'number' ? ws[w].start : ws.find((x) => x.text.toLowerCase().replace(/[^a-z0-9]/g, '').startsWith(w))!.start;
};
const KEYS = new Set(['biceps', 'growing', 'form', 'heads', 'elbow', 'palm', 'brachialis', 'brachioradialis', 'control', 'rep', 'full', 'range', 'motion', 'swing', 'reps', 'resistance', 'comment']);
// a caption line is held 0.45 s past its last word (shared Captions): with V3's short pauses that would overlap the next
// line, so each line's word ends are capped to leave the next line on screen from its first word
const CAP_WORDS = PH.flatMap((p, line) => p.words.map((w, i) => ({
  text: p.text.split(/\s+/)[i] ?? w.text, start: w.start, end: PH[line + 1] ? Math.min(w.end, PH[line + 1].start - 0.08 - 0.45 - 0.02) : w.end, line,
  key: KEYS.has(w.text.toLowerCase().replace(/[^a-z]/g, '')),
})));

// key times
const T = {
  sci: P('heads').start - 0.2, // x-ray scan starts
  back: P('control').start - 0.1, // scan back to the mannequin
  biceps: W('heads', 'biceps'),
  two: W('heads', 'two'),
  bend: W('bend', 'bends'),
  rotate: W('bend', 'turns'),
  others: P('flexors').start,
  brachialis: W('flexors', 'brachialis'),
  brachiorad: W('flexors', 'brachioradialis'),
  control: W('control', 'control'),
  rom: W('control', 'full'),
  swing: P('swing').start,
  over: P('overload').start,
  reps: W('overload', 'reps'),
  resist: W('overload', 'resistance'),
  time: W('overload', 'time'),
  cta: P('cta').start,
  bicepsQ: W('cta', 'biceps'),
  comment: W('cta', 'comment'),
  end: P('cta').end,
};

// ── easing helpers
const cl = (v: number) => Math.min(1, Math.max(0, v));
const k01 = (t: number, a: number, b: number, e = Easing.out(Easing.cubic)) => e(cl((t - a) / (b - a)));
const win = (t: number, a: number, b: number, d = 0.25) => Math.min(k01(t, a, a + d), 1 - k01(t, b - d, b, Easing.in(Easing.cubic)));
const io = Easing.inOut(Easing.cubic);
/** keyed values: eased (stop-start) between keys */
const eased = <V extends number[]>(keys: [number, ...V][], t: number): V => {
  if (t <= keys[0][0]) return keys[0].slice(1) as V;
  for (let i = 1; i < keys.length; i++) {
    if (t <= keys[i][0]) {
      const a = keys[i - 1];
      const b = keys[i];
      const k = io(cl((t - a[0]) / (b[0] - a[0])));
      return a.slice(1).map((v, j) => v + (b[j + 1] - v) * k) as V;
    }
  }
  return keys[keys.length - 1].slice(1) as V;
};
/** keyed values: Catmull-Rom (continuous velocity through the keys: no stop at each key) */
const smooth = <V extends number[]>(keys: [number, ...V][], t: number): V => {
  const n = keys.length;
  if (t <= keys[0][0]) return keys[0].slice(1) as V;
  if (t >= keys[n - 1][0]) return keys[n - 1].slice(1) as V;
  let i = 1;
  while (keys[i][0] < t) i++;
  const p1 = keys[i - 1];
  const p2 = keys[i];
  const p0 = keys[Math.max(0, i - 2)];
  const p3 = keys[Math.min(n - 1, i + 1)];
  const h = p2[0] - p1[0];
  const u = (t - p1[0]) / h;
  const u2 = u * u;
  const u3 = u2 * u;
  return p1.slice(1).map((_, j) => {
    const m1 = i - 2 >= 0 ? ((p2[j + 1] - p0[j + 1]) / (p2[0] - p0[0])) * h : 0;
    const m2 = i + 1 < n ? ((p3[j + 1] - p1[j + 1]) / (p3[0] - p1[0])) * h : 0;
    return (2 * u3 - 3 * u2 + 1) * p1[j + 1] + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * p2[j + 1] + (u3 - u2) * m2;
  }) as V;
};

// ── the MoveKit plate
const C = META.crop as {w: number; h: number};
const LOOP = META.loop as number;
const OFFSET = 8;
const PHASE = META.phase as number[];
const TIP = META.tip as number[][];
const clipIdx = (f: number) => (((f + OFFSET) % LOOP) + LOOP) % LOOP;
const FEET_Y = 1012; // crop y of the soles
const CX0 = 212; // crop x of the figure's centre line

type Cam2 = {s: number; cx: number; cy: number; r: number};
type Shot = {from: number; to: number; keys: [number, number, number, number, number][]; follow?: number; followFade?: [number, number]; stop?: boolean};
const HOOK_END = P('how').start - 0.08;
const ROM_CUT = W('control', 'use') - 0.3;
const OVER_CUT = P('overload').start - 0.1;
const SHOTS: Shot[] = [
  // HOOK: extreme close-up on the biceps and dumbbell, push in with a slow roll
  {from: 0, to: HOOK_END, keys: [[0, 2.45, 282, 432, -1.0], [HOOK_END, 2.75, 296, 405, 0.4]]},
  // CHECK YOUR FORM: medium three-quarter, pushing in to the elbow (into the x-ray)
  {from: HOOK_END, to: T.sci + 0.45, keys: [[HOOK_END, 1.55, 220, 470, 0.5], [T.sci + 0.45, 2.9, 300, 385, -0.2]]},
  // (science: 3D)
  // CONTROL → FULL ROM: one continuous move: a close-up that follows the dumbbell, then a pull-back to the whole arc
  {from: T.back, to: T.swing - 0.08, keys: [[T.back, 2.1, 116, 462, -0.4], [ROM_CUT - 0.2, 2.25, 124, 456, 0.2], [ROM_CUT + 0.8, 1.5, 236, 472, 0], [T.swing - 0.08, 1.4, 206, 486, 0.3]], follow: 0.35, followFade: [ROM_CUT - 0.3, ROM_CUT + 0.5]},
  // STOP SWINGING: dimmed behind the diagram
  {from: T.swing - 0.08, to: OVER_CUT, keys: [[T.swing - 0.08, 1.2, 212, 520, 0], [OVER_CUT, 1.16, 212, 524, 0]]},
  // OVERLOAD → CTA: one continuous move: figure small under the chart, then lower still under the question and logo
  {from: OVER_CUT, to: BICEPS_SECONDS, keys: [[OVER_CUT, 0.55, 240, 78, 0], [T.cta - 0.1, 0.62, 190, 96, 0], [T.cta + 0.8, 0.6, 212, -115, 0], [BICEPS_SECONDS, 0.6, 212, -120, 0]], stop: true},
];
const TIPS = TIP.slice(0, LOOP);
const TIP_MEAN = [TIPS.reduce((a, p) => a + p[0], 0) / LOOP, TIPS.reduce((a, p) => a + p[1], 0) / LOOP];
/** dumbbell tip at clip frame i, averaged over ±5 frames (camera follow, not jitter) */
const tipSmooth = (i: number) => {
  let x = 0;
  let y = 0;
  for (let d = -5; d <= 5; d++) {
    const p = TIP[(((i + d) % LOOP) + LOOP) % LOOP];
    x += p[0];
    y += p[1];
  }
  return [x / 11, y / 11];
};
const cam2At = (t: number): Cam2 => {
  const sh = SHOTS.find((s) => t >= s.from && t < s.to) ?? SHOTS[SHOTS.length - 1];
  const [s, cx, cy, r] = sh.keys.length > 2 && !sh.stop ? smooth(sh.keys, t) : eased(sh.keys, t);
  let fx = 0;
  let fy = 0;
  if (sh.follow) {
    const [x, y] = tipSmooth(clipIdx(Math.round(t * FPS)));
    const w = sh.follow * (sh.followFade ? 1 - k01(t, sh.followFade[0], sh.followFade[1], io) : 1);
    fx = (x - TIP_MEAN[0]) * w;
    fy = (y - TIP_MEAN[1]) * w;
  }
  return {s, cx: cx + fx + 1.5 * Math.sin(t * 0.9), cy: cy + fy + 1.2 * Math.sin(t * 0.7 + 1), r};
};
const CUTS = SHOTS.map((s) => s.from).filter((x) => x > 0);
const toScr = (c: Cam2, x: number, y: number) => {
  const dx = (x - c.cx) * c.s;
  const dy = (y - c.cy) * c.s;
  const a = (c.r * Math.PI) / 180;
  return {x: 540 + dx * Math.cos(a) - dy * Math.sin(a), y: 960 + dx * Math.sin(a) + dy * Math.cos(a)};
};
const plateTf = (c: Cam2, par = 1) => {
  const s = 1 + (c.s - 1) * par;
  return `translate(540px, 960px) rotate(${c.r * par}deg) scale(${s}) translate(${-(CX0 + (c.cx - CX0) * par)}px, ${-(FEET_Y - 470 + (c.cy - FEET_Y + 470) * par)}px)`;
};

// ── environment: one continuous dark gym (screen-space gradients only: no element edges can show)
const BOKEH = [
  [-260, 120, 120, '255,214,160', 0.1], [80, 40, 80, '200,220,255', 0.08], [520, 160, 140, '255,214,160', 0.08], [690, 520, 90, '140,242,74', 0.09],
  [-420, 560, 100, '229,50,45', 0.08], [-120, 760, 70, '200,220,255', 0.06], [760, 880, 110, '255,214,160', 0.06], [320, -80, 90, '200,220,255', 0.07],
] as const;
const Gym: React.FC<{c: Cam2; t: number; accent: number}> = ({c, t, accent}) => {
  const fig = toScr(c, CX0, 520);
  const far = {x: 540 + (fig.x - 540) * 0.3, y: 960 + (fig.y - 960) * 0.3};
  const floor = toScr(c, CX0, FEET_Y);
  const fy = Math.min(2400, Math.max(-200, floor.y));
  const zoom = 0.6 + 0.4 * Math.min(2.2, c.s);
  return (
    <AbsoluteFill style={{background: '#04060b', overflow: 'hidden'}}>
      <AbsoluteFill style={{background: `radial-gradient(ellipse ${760 * zoom}px ${1100 * zoom}px at ${far.x}px ${far.y}px, rgba(120,140,190,0.16) 0%, rgba(60,72,110,0.07) 45%, rgba(0,0,0,0) 75%)`}} />
      <AbsoluteFill style={{background: `radial-gradient(ellipse ${520 * zoom}px ${1300 * zoom}px at ${far.x - 470 * zoom}px ${far.y + 60}px, rgba(140,242,74,${0.13 + 0.07 * accent}) 0%, rgba(140,242,74,0.04) 45%, rgba(0,0,0,0) 72%)`}} />
      <AbsoluteFill style={{background: `radial-gradient(ellipse ${520 * zoom}px ${1300 * zoom}px at ${far.x + 470 * zoom}px ${far.y + 60}px, rgba(229,50,45,${0.11 + 0.07 * accent}) 0%, rgba(229,50,45,0.035) 45%, rgba(0,0,0,0) 72%)`}} />
      {BOKEH.map(([x, y, r, col, a], i) => {
        const p = {x: 540 + (fig.x - 540) * 0.25 + x * (0.8 + 0.2 * zoom), y: 960 + (fig.y - 960) * 0.25 + y - 520 + 12 * Math.sin(t * 0.3 + i)};
        const rr = r * (0.8 + 0.5 * zoom);
        return <AbsoluteFill key={i} style={{background: `radial-gradient(circle ${rr}px at ${p.x}px ${p.y}px, rgba(${col},${a}) 0%, rgba(${col},${a * 0.6}) 55%, rgba(${col},0) 100%)`}} />;
      })}
      {/* floor: a soft horizon and a faint sheen under the figure */}
      <AbsoluteFill style={{background: `linear-gradient(180deg, rgba(0,0,0,0) ${fy - 260}px, rgba(14,18,30,0.75) ${fy - 30}px, rgba(9,11,20,0.95) ${fy + 40}px, #05060b ${fy + 700}px)`}} />
      <AbsoluteFill style={{background: `radial-gradient(ellipse ${300 * c.s}px ${46 * c.s}px at ${floor.x}px ${fy}px, rgba(0,0,0,0.7) 0%, rgba(0,0,0,0.3) 55%, rgba(0,0,0,0) 100%)`}} />
      <AbsoluteFill style={{background: `radial-gradient(ellipse ${560 * c.s}px ${120 * c.s}px at ${floor.x}px ${fy + 10}px, rgba(170,190,255,0.07) 0%, rgba(0,0,0,0) 100%)`}} />
    </AbsoluteFill>
  );
};
const rnd = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const Dust: React.FC<{t: number; n?: number}> = ({t, n = 26}) => (
  <AbsoluteFill style={{pointerEvents: 'none'}}>
    {Array.from({length: n}, (_, i) => {
      const x = rnd(i) * 1080 + 18 * Math.sin(t * 0.4 + i);
      const y = ((rnd(i + 7) * 2100 - t * (10 + rnd(i + 3) * 18)) % 2100 + 2100) % 2100 - 90;
      const r = 1.4 + rnd(i + 5) * 2.4;
      return <div key={i} style={{position: 'absolute', left: x, top: y, width: r * 2, height: r * 2, borderRadius: r, background: '#e6ecff', opacity: 0.1 + 0.18 * rnd(i + 9)}} />;
    })}
  </AbsoluteFill>
);

/** the keyed MoveKit figure; `act` = strength of the activation pulse on its own baked biceps highlight */
const Figure: React.FC<{c: Cam2; f: number; act: number; dim: number}> = ({c, f, act, dim}) => {
  const i = clipIdx(f);
  const id = String(i).padStart(3, '0');
  const ph = PHASE[i];
  const box: React.CSSProperties = {position: 'absolute', left: 0, top: 0, width: C.w, height: C.h};
  const mask = staticFile(`gcf/movekit/dumbbell-curl/mr_${id}.webp`);
  const mk: React.CSSProperties = {WebkitMaskImage: `url(${mask})`, maskImage: `url(${mask})`, WebkitMaskSize: '100% 100%', maskSize: '100% 100%'};
  const glow = act * (0.12 + 0.38 * ph);
  return (
    <AbsoluteFill style={{transform: plateTf(c), transformOrigin: '0 0', filter: dim > 0 ? `brightness(${1 - 0.65 * dim}) saturate(${1 - 0.5 * dim})` : undefined}}>
      <Img src={staticFile(`gcf/movekit/dumbbell-curl-clean/f${id}.webp`)} style={{...box, filter: 'drop-shadow(-3px 0 10px rgba(140,242,74,0.22)) drop-shadow(3px 0 10px rgba(229,50,45,0.2)) contrast(1.07) brightness(0.97)'}} />
      <Img src={mask} style={{position: 'absolute', width: 1, height: 1, opacity: 0}} />
      {glow > 0.01 ? <div style={{...box, ...mk, background: '#ff5530', mixBlendMode: 'screen', opacity: glow}} /> : null}
    </AbsoluteFill>
  );
};

// ── typography
const pop = (t: number, at: number) => (t < at ? 0 : k01(t, at, at + 0.16, Easing.out(Easing.back(2.2))));
const Wd: React.FC<{t: number; at: number; color?: string; poster?: boolean; children: React.ReactNode}> = ({t, at, color, poster, children}) => {
  const k = poster ? 1 : pop(t, at);
  if (k <= 0) return null;
  return <span style={{display: 'inline-block', color, transform: `scale(${1.3 - 0.3 * k})`, opacity: poster ? 1 : cl((t - at) / 0.06)}}>{children}</span>;
};
const Head: React.FC<{t: number; from: number; until: number; size?: number; top?: number; children: React.ReactNode; instant?: boolean}> = ({t, from, until, size = 96, top = 175, children, instant}) => {
  if (t < from - 0.02 || t > until + 0.02) return null;
  const o = (instant ? 1 : k01(t, from - 0.02, from + 0.08)) * (1 - k01(t, until - 0.2, until));
  return <div style={{position: 'absolute', left: 40, right: 40, top, textAlign: 'center', fontFamily: BRAND.title, fontWeight: 800, color: '#fff', fontSize: size, lineHeight: 1.03, letterSpacing: '-0.01em', textShadow: SHADOW, opacity: o}}>{children}</div>;
};

// ── science overlays (screen space, from the 3D camera)
const Label: React.FC<{at: {x: number; y: number}; side: 'l' | 'r'; y: number; name: string; sub?: string; color: string; k: number}> = ({at, side, y, name, sub, color, k}) => {
  if (k <= 0.01) return null;
  const x = side === 'l' ? 60 : 1020;
  const ex = side === 'l' ? 420 : 660;
  const lx = ex + (at.x - ex) * k;
  const ly = y + 30 + (at.y - y - 30) * k;
  return (
    <>
      <svg width={W0} height={H0} style={{position: 'absolute', inset: 0, overflow: 'visible', opacity: k}}>
        <polyline points={`${ex},${y + 30} ${lx},${ly}`} fill="none" stroke="#05070d" strokeWidth={9} strokeLinecap="round" opacity={0.7} />
        <polyline points={`${ex},${y + 30} ${lx},${ly}`} fill="none" stroke={color} strokeWidth={5} strokeLinecap="round" />
        <circle cx={at.x} cy={at.y} r={13 * k} fill={color} stroke="#05070d" strokeWidth={4} />
      </svg>
      <div style={{position: 'absolute', top: y - 20, [side === 'l' ? 'left' : 'right']: side === 'l' ? x : W0 - x, width: 440, textAlign: side === 'l' ? 'left' : 'right', opacity: k, transform: `translateY(${(1 - k) * 14}px)`}}>
        <div style={{display: 'inline-block', padding: '10px 16px 12px', margin: '-10px -16px', borderRadius: 18, background: 'rgba(4,6,12,0.62)'}}>
        <div style={{fontFamily: BRAND.title, fontWeight: 800, fontSize: 66, color, lineHeight: 0.98, textShadow: SHADOW}}>{name}</div>
        {sub ? <div style={{fontFamily: BRAND.body, fontWeight: 700, fontSize: 46, color: '#fff', lineHeight: 1.12, marginTop: 6, textShadow: SHADOW}}>{sub}</div> : null}
        </div>
      </div>
    </>
  );
};
const arrowPath = (pts: {x: number; y: number}[]) => pts.map((p, i) => `${i ? 'L' : 'M'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
const ArrowHead: React.FC<{a: {x: number; y: number}; b: {x: number; y: number}; color: string; size?: number}> = ({a, b, color, size = 30}) => {
  const ang = Math.atan2(b.y - a.y, b.x - a.x);
  const p = (d: number, s: number) => `${(b.x + Math.cos(ang + s) * d).toFixed(1)},${(b.y + Math.sin(ang + s) * d).toFixed(1)}`;
  return <polygon points={`${b.x + Math.cos(ang) * size * 0.35},${b.y + Math.sin(ang) * size * 0.35} ${p(size, Math.PI - 0.5)} ${p(size, Math.PI + 0.5)}`} fill={color} />;
};

const SCI_FROM = T.sci;
const SCI_TO = T.back + 0.4;
// camera (smooth through keys) · pose (eased) · look (eased)
const CAMK: [number, number, number, number, number, number, number][] = [
  // t, az, el, dist, tx, ty, tz: a continuous orbit from the front of the biceps round to the lateral side
  [SCI_FROM, -40, 4, 66, 0.5, -12, 3],
  [T.biceps + 0.8, 6, 6, 80, 0, -14.5, 3],
  [T.bend + 0.15, 52, 8, 116, 0, -27, 8],
  [T.rotate - 0.45, 58, 10, 118, 0, -29, 10],
  [T.rotate + 0.05, 22, 30, 96, 0, -31, 14],
  [T.others - 0.05, 14, 26, 90, 0, -31, 15],
  [T.others + 0.6, 76, 8, 168, 0, -27, 13],
  [SCI_TO, 90, 5, 172, 0, -27, 13],
];
const POSEK: [number, number, number][] = [
  [SCI_FROM, 12, 0], [T.bend - 0.05, 12, 0], [T.bend + 0.5, 126, 0], [T.rotate - 0.5, 126, 0], [T.rotate - 0.1, 90, 150], [T.rotate + 0.05, 90, 150],
  [T.others - 0.05, 90, 0], [T.others + 0.15, 90, 0], [T.others + 0.7, 52, 75], [T.others + 1.3, 108, 75], [T.others + 1.9, 52, 75], [T.others + 2.5, 108, 75], [SCI_TO, 80, 75],
];
const LOOKK: [number, number, number, number, number, number, number, number][] = [
  // t, biceps, heads, brachialis, brachioradialis, bicepsOpacity, context, palm
  [SCI_FROM, 0.2, 0, 0, 0, 1, 0.85, 0],
  [T.biceps - 0.05, 0.2, 0, 0, 0, 1, 0.85, 0],
  [T.biceps + 0.3, 1, 0, 0, 0, 1, 0.85, 0],
  [T.two - 0.1, 1, 0, 0, 0, 1, 0.85, 0],
  [T.two + 0.35, 1, 1, 0, 0, 1, 0.85, 0],
  [T.rotate - 0.5, 1, 1, 0, 0, 1, 0.85, 0],
  [T.rotate - 0.15, 1, 0.3, 0, 0, 1, 0.22, 0],
  [T.rotate + 0.45, 1, 0.3, 0, 0, 1, 0.22, 0],
  [T.rotate + 0.8, 1, 0.3, 0, 0, 1, 0.22, 1],
  [T.others + 0.02, 1, 0.3, 0, 0, 1, 0.22, 1],
  [T.brachialis + 0.08, 1, 0, 0, 0, 0.32, 0.55, 0],
  [T.brachialis + 0.32, 1, 0, 1, 0, 0.32, 0.55, 0],
  [T.brachiorad - 0.08, 1, 0, 1, 0, 0.32, 0.55, 0],
  [T.brachiorad + 0.22, 1, 0, 1, 1, 0.32, 0.55, 0],
  [SCI_TO, 1, 0, 1, 1, 0.32, 0.55, 0],
];

const Science: React.FC<{t: number; o: number}> = ({t, o}) => {
  const [az, el, dist, tx, ty, tz] = smooth(CAMK, t);
  const cam: OrbitCam = {az, el, dist, target: [tx, ty, tz], fov: 30};
  const [flex, pron] = eased(POSEK, t);
  const pose: ArmPose = {flex, pron};
  const [biceps, heads, brachialis, brachioradialis, bicepsOpacity, context, palm] = eased(LOOKK, t);
  const look: ArmLook = {biceps, heads, brachialis, brachioradialis, bicepsOpacity, context, palm, glow: 1.9};
  const jc = makeCam(cam, W0 / H0);
  const pr = (v: THREE.Vector3) => project(jc, v, W0, H0);
  const A = anchors(pose);

  // elbow-flexion arc (sagittal plane, on the lateral side), drawn up to the current angle
  const flexK = win(t, T.bend - 0.1, T.rotate - 0.15, 0.2);
  const arc = Array.from({length: 33}, (_, i) => {
    const a = 12 + ((flex - 12) * i) / 32;
    return pr(new THREE.Vector3(4.5, 0, 0).add(AL.elbow).add(new THREE.Vector3(0, -11, 0).applyAxisAngle(new THREE.Vector3(1, 0, 0), (-a * Math.PI) / 180)));
  });
  // supination ring: around the forearm axis near the wrist, as far as the forearm has turned
  const supK = win(t, T.rotate - 0.1, T.others + 0.05, 0.2);
  const fm = forearmM(flex);
  const axA = AL.radHead.clone().applyMatrix4(fm);
  const axB = AL.ulnHead.clone().applyMatrix4(fm);
  const ax = axB.clone().sub(axA).normalize();
  const ctr = axA.clone().lerp(axB, 0.78);
  const ref = new THREE.Vector3(0, 1, 0).applyMatrix4(new THREE.Matrix4().extractRotation(fm)).cross(ax).normalize();
  const turned = 150 - pron; // degrees already supinated
  const ring = Array.from({length: 33}, (_, i) => {
    const a = (-(150 - 30) + ((Math.max(8, turned)) * i) / 32) * (Math.PI / 180);
    return pr(ctr.clone().add(ref.clone().applyAxisAngle(ax, -a).multiplyScalar(7.6)));
  });

  const kHeads = win(t, T.two, T.bend - 0.1, 0.2);
  const kBi = win(t, T.biceps + 0.15, T.bend - 0.15, 0.2);
  const kOthers = (d: number) => win(t, T.others + d, SCI_TO - 0.25, 0.25);
  return (
    <AbsoluteFill style={{opacity: o}}>
      <AbsoluteFill style={{background: 'radial-gradient(ellipse 900px 1300px at 50% 48%, #121a2e 0%, #070a13 60%, #03040a 100%)'}} />
      {/* faint lab grid, full-bleed */}
      <AbsoluteFill style={{backgroundImage: 'linear-gradient(rgba(140,170,255,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(140,170,255,0.05) 1px, transparent 1px)', backgroundSize: '60px 60px', backgroundPosition: `${(-az * 4) % 60}px ${(el * 4) % 60}px`}} />
      <ThreeCanvas width={W0} height={H0} style={{position: 'absolute', inset: 0}} gl={{antialias: true, alpha: true, toneMapping: THREE.ACESFilmicToneMapping, preserveDrawingBuffer: true}}>
        <OrbitRig cam={cam} />
        <ambientLight intensity={0.3} />
        <hemisphereLight args={['#e6ecff', '#140f0c', 0.55]} />
        <directionalLight position={[50, 70, 90]} intensity={2.3} />
        <directionalLight position={[-70, 20, -50]} intensity={1.3} color={GREEN} />
        <directionalLight position={[70, -10, -60]} intensity={1.1} color={RED} />
        <AnatomicalArm pose={pose} look={look} />
      </ThreeCanvas>

      {/* ── the two heads */}
      <Label at={pr(A.longBelly)} side="r" y={720} name="LONG HEAD" sub="outer side" color={ARM_COL.long} k={kHeads} />
      <Label at={pr(A.shortBelly)} side="l" y={860} name="SHORT HEAD" sub="inner side" color={ARM_COL.short} k={win(t, W('heads', 'heads'), T.bend - 0.1, 0.2)} />
      <Head t={t} from={T.biceps} until={T.bend - 0.12} size={92} top={250}>
        <Wd t={t} at={T.biceps}>BICEPS</Wd> <Wd t={t} at={T.biceps + 0.2} color={ARM_COL.biceps}>BRACHII</Wd>
        <div style={{fontFamily: BRAND.body, fontWeight: 700, fontSize: 44, color: BRAND.labelHi, marginTop: 10, opacity: kBi}}>2 heads · 1 tendon to the forearm</div>
      </Head>

      {/* ── elbow flexion */}
      <Head t={t} from={T.bend} until={T.rotate - 0.15} size={100} top={250}>
        <Wd t={t} at={T.bend} color={GREEN}>ELBOW FLEXION</Wd>
        <div style={{fontFamily: BRAND.body, fontWeight: 700, fontSize: 46, color: '#fff', marginTop: 12, opacity: k01(t, T.bend + 0.2, T.bend + 0.45)}}>the biceps bends the elbow</div>
      </Head>
      {flexK > 0.01 && flex > 16 ? (
        <svg width={W0} height={H0} style={{position: 'absolute', inset: 0, opacity: flexK}}>
          <path d={arrowPath(arc)} fill="none" stroke="#05070d" strokeWidth={22} strokeLinecap="round" opacity={0.65} />
          <path d={arrowPath(arc)} fill="none" stroke={GREEN} strokeWidth={14} strokeLinecap="round" />
          <ArrowHead a={arc[arc.length - 3]} b={arc[arc.length - 1]} color={GREEN} size={56} />
        </svg>
      ) : null}

      {/* ── supination */}
      <Head t={t} from={T.rotate - 0.05} until={T.others + 0.05} size={92} top={250}>
        <Wd t={t} at={T.rotate - 0.05} color={GREEN}>FOREARM</Wd> <Wd t={t} at={T.rotate + 0.15} color={GREEN}>SUPINATION</Wd>
        <div style={{fontFamily: BRAND.body, fontWeight: 700, fontSize: 46, color: '#fff', marginTop: 12, opacity: k01(t, T.rotate + 0.3, T.rotate + 0.55)}}>the biceps turns the palm up</div>
      </Head>
      {supK > 0.01 && turned > 8 ? (
        <svg width={W0} height={H0} style={{position: 'absolute', inset: 0, opacity: supK}}>
          <path d={arrowPath(ring)} fill="none" stroke="#05070d" strokeWidth={22} strokeLinecap="round" opacity={0.65} />
          <path d={arrowPath(ring)} fill="none" stroke={GREEN} strokeWidth={14} strokeLinecap="round" />
          <ArrowHead a={ring[ring.length - 3]} b={ring[ring.length - 1]} color={GREEN} size={56} />
        </svg>
      ) : null}
      {supK > 0.01 ? (
        <div style={{position: 'absolute', left: 0, right: 0, top: 545, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 22, opacity: supK, fontFamily: BRAND.title, fontWeight: 800, fontSize: 52}}>
          <span style={{padding: '10px 26px', borderRadius: 999, background: turned < 75 ? 'rgba(255,255,255,0.92)' : 'rgba(255,255,255,0.14)', color: turned < 75 ? '#0a0f1a' : 'rgba(255,255,255,0.55)'}}>PALM DOWN</span>
          <span style={{color: GREEN, fontSize: 64}}>→</span>
          <span style={{padding: '10px 26px', borderRadius: 999, background: turned >= 75 ? GREEN : 'rgba(140,242,74,0.14)', color: turned >= 75 ? '#0a0f1a' : 'rgba(140,242,74,0.6)'}}>PALM UP</span>
        </div>
      ) : null}
      <Label at={pr(A.insertion)} side="r" y={900} name="TENDON" sub="pulls on the radius" color={ARM_COL.biceps} k={win(t, T.rotate + 0.1, T.others + 0.05, 0.2)} />
      <Label at={pr(A.palm)} side="l" y={980} name="PALM UP" color={GREEN} k={win(t, T.rotate + 0.6, T.others + 0.05, 0.15)} />

      {/* ── the other elbow flexors */}
      <Head t={t} from={T.others} until={SCI_TO - 0.2} size={88} top={250}>
        <Wd t={t} at={T.others}>NOT THE ONLY</Wd>
        <br />
        <Wd t={t} at={T.others + 0.2} color={GREEN}>ELBOW FLEXOR</Wd>
      </Head>
      <Label at={pr(A.brachialis)} side="l" y={470} name="BRACHIALIS" sub="bends the elbow in any grip" color={ARM_COL.brachialis} k={kOthers(T.brachialis - T.others)} />
      <Label at={pr(A.brachioradialis)} side="r" y={850} name="BRACHIO-RADIALIS" sub="strongest with a thumb-up grip" color={ARM_COL.brachioradialis} k={kOthers(T.brachiorad - T.others)} />
    </AbsoluteFill>
  );
};

/** section header: same font, size and position for 1 · 2 · 3; lime number, white title */
const Section: React.FC<{t: number; from: number; until: number; n: number; title: string}> = ({t, from, until, n, title}) => {
  if (t < from || t > until) return null;
  const o = k01(t, from, from + 0.15) * (1 - k01(t, until - 0.15, until));
  return (
    <div style={{position: 'absolute', left: 40, right: 40, top: 150, textAlign: 'center', fontFamily: BRAND.title, fontWeight: 800, fontSize: 62, lineHeight: 1, color: '#fff', textShadow: SHADOW, opacity: o, whiteSpace: 'nowrap'}}>
      <span style={{color: GREEN}}>{n}</span> · {title}
    </div>
  );
};

// ── mannequin-scene graphics
const Chip: React.FC<{n: number; text: string; k: number; active: boolean}> = ({n, text, k, active}) =>
  k <= 0.01 ? null : (
    <div style={{display: 'flex', alignItems: 'center', gap: 18, padding: '14px 26px 14px 16px', borderRadius: 22, background: active ? 'rgba(12,22,14,0.82)' : 'rgba(8,12,26,0.72)', border: `2px solid ${active ? GREEN : 'rgba(150,175,255,0.25)'}`, opacity: k, transform: `translateX(${(1 - k) * -40}px)`, boxShadow: '0 14px 40px rgba(0,0,0,0.45)'}}>
      <div style={{width: 64, height: 64, borderRadius: 32, background: active ? GREEN : 'rgba(150,175,255,0.25)', color: '#0a0f1a', fontFamily: BRAND.title, fontWeight: 800, fontSize: 42, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>{n}</div>
      <div style={{fontFamily: BRAND.title, fontWeight: 800, fontSize: 52, color: '#fff', whiteSpace: 'nowrap'}}>{text}</div>
    </div>
  );

/** schematic side-view lifter: a diagram, not the purchased animation */
const Stick: React.FC<{x: number; y: number; lean: number; arm: number; color: string; path: string; momentum?: boolean; k: number}> = ({x, y, lean, arm, color, path, momentum, k}) => {
  const rad = (d: number) => (d * Math.PI) / 180;
  const hip = {x, y};
  const sh = {x: hip.x + Math.sin(rad(-lean)) * 170, y: hip.y - Math.cos(rad(-lean)) * 170};
  const head = {x: sh.x + Math.sin(rad(-lean)) * 62, y: sh.y - Math.cos(rad(-lean)) * 62};
  const el = {x: sh.x + Math.sin(rad(-lean + (momentum ? -22 : 0))) * 100, y: sh.y + Math.cos(rad(-lean + (momentum ? -22 : 0))) * 100};
  const hand = {x: el.x + Math.sin(rad(arm)) * 92, y: el.y + Math.cos(rad(arm)) * 92};
  const knee = {x: hip.x + (momentum ? 28 : 6), y: hip.y + 110};
  const foot = {x: hip.x, y: hip.y + 220};
  return (
    <g opacity={k} stroke="#e8edf8" strokeWidth={12} strokeLinecap="round" strokeLinejoin="round" fill="none">
      <path d={path} stroke={color} strokeWidth={6} strokeDasharray="14 12" />
      <polyline points={`${foot.x},${foot.y} ${knee.x},${knee.y} ${hip.x},${hip.y} ${sh.x},${sh.y}`} />
      <polyline points={`${sh.x},${sh.y} ${el.x},${el.y} ${hand.x},${hand.y}`} />
      <circle cx={head.x} cy={head.y} r={34} fill="#e8edf8" stroke="none" />
      <rect x={hand.x - 36} y={hand.y - 12} width={72} height={24} rx={8} fill="#9aa3b5" stroke="none" />
      {momentum ? (
        <>
          <path d={`M ${hip.x + 70} ${hip.y - 10} q 40 -60 0 -130`} stroke={RED} strokeWidth={9} />
          <polygon points={`${hip.x + 70},${hip.y - 150} ${hip.x + 50},${hip.y - 118} ${hip.x + 90},${hip.y - 118}`} fill={RED} stroke="none" />
        </>
      ) : (
        <circle cx={el.x} cy={el.y} r={16} fill={GREEN} stroke="none" />
      )}
    </g>
  );
};
const SwingCard: React.FC<{t: number; k: number}> = ({t, k}) => {
  if (k <= 0.01) return null;
  const a = (Math.sin(t * 4.2) + 1) / 2;
  return (
    <div style={{position: 'absolute', left: 60, right: 60, top: 430, height: 650, borderRadius: 30, background: 'rgba(8,11,24,0.88)', border: '2px solid rgba(150,175,255,0.22)', opacity: k, transform: `scale(${0.96 + 0.04 * k})`, boxShadow: '0 30px 80px rgba(0,0,0,0.6)'}}>
      <svg width={960} height={480} viewBox="100 40 760 520" style={{position: 'absolute', left: 0, top: 84}}>
        <Stick x={250} y={330} lean={-20 - 8 * a} arm={150 + 30 * a} color={RED} momentum path="M 330 300 Q 420 150 300 90" k={1} />
        <Stick x={710} y={330} lean={0} arm={60 + 100 * a} color={GREEN} path="M 760 300 A 92 92 0 0 0 712 170" k={1} />
        <line x1={480} y1={50} x2={480} y2={560} stroke="rgba(150,175,255,0.2)" strokeWidth={2} />
      </svg>
      <div style={{position: 'absolute', left: 0, width: 480, top: 572, textAlign: 'center', fontFamily: BRAND.title, fontWeight: 800, fontSize: 48, color: RED}}>✕ SWINGING</div>
      <div style={{position: 'absolute', right: 0, width: 480, top: 572, textAlign: 'center', fontFamily: BRAND.title, fontWeight: 800, fontSize: 48, color: GREEN}}>✓ CONTROLLED</div>
      <div style={{position: 'absolute', left: 0, right: 0, top: 24, textAlign: 'center', fontFamily: BRAND.body, fontWeight: 700, fontSize: 42, color: BRAND.labelHi}}>momentum lifts part of the weight</div>
    </div>
  );
};
/** progressive overload: an illustrative staircase (no data, no numbers) */
const Overload: React.FC<{t: number; k: number}> = ({t, k}) => {
  if (k <= 0.01) return null;
  const x0 = 110;
  const y0 = 430;
  const steps = [0, 1, 2, 3, 4];
  const sw = 150;
  const sh = 62;
  const at = (i: number) => T.over + 0.15 + i * ((T.time - T.over - 0.15) / 4);
  const pts: string[] = [];
  steps.forEach((i) => {
    const kk = k01(t, at(i), at(i) + ((T.time - T.over - 0.15) / 4) * 0.92, io); // each step draws over its whole interval
    if (kk <= 0) return;
    const x = x0 + i * sw;
    const y = y0 - i * sh;
    pts.push(`${x},${y}`, `${x + sw * kk},${y}`);
    if (i < 4 && kk >= 1 && t >= at(i + 1)) pts.push(`${x + sw},${y - sh}`);
  });
  const tag = (txt: string, x: number, y: number, a: number, col: string) =>
    a <= 0 ? null : <div style={{position: 'absolute', left: x, top: y, padding: '8px 20px', borderRadius: 999, background: col, color: '#0a0f1a', fontFamily: BRAND.title, fontWeight: 800, fontSize: 44, opacity: a, transform: `scale(${0.8 + 0.2 * a})`}}>{txt}</div>;
  return (
    <div style={{position: 'absolute', left: 60, right: 60, top: 260, height: 560, borderRadius: 30, background: 'rgba(8,11,24,0.86)', border: '2px solid rgba(150,175,255,0.22)', opacity: k, boxShadow: '0 30px 80px rgba(0,0,0,0.6)'}}>
      <svg width={960} height={560}>
        <line x1={x0 - 20} y1={y0 + 40} x2={900} y2={y0 + 40} stroke="rgba(200,215,255,0.5)" strokeWidth={3} />
        <line x1={x0 - 20} y1={y0 + 40} x2={x0 - 20} y2={90} stroke="rgba(200,215,255,0.5)" strokeWidth={3} />
        <polyline points={pts.join(' ')} fill="none" stroke={GREEN} strokeWidth={12} strokeLinejoin="round" strokeLinecap="round" />
      </svg>
      <div style={{position: 'absolute', right: 40, top: y0 + 54, fontFamily: BRAND.body, fontWeight: 700, fontSize: 42, color: BRAND.labelHi}}>WEEKS →</div>
      <div style={{position: 'absolute', left: 30, top: 34, fontFamily: BRAND.body, fontWeight: 700, fontSize: 42, color: BRAND.labelHi}}>CHALLENGE</div>
      {tag('+ REPS', 330, 250, k01(t, T.reps, T.reps + 0.25), GREEN)}
      {tag('+ RESISTANCE', 520, 110, k01(t, T.resist, T.resist + 0.25), '#fff')}
    </div>
  );
};

export const BicepsNotGrowingV4: React.FC = () => {
  const f = useCurrentFrame();
  const t = f / FPS;
  const c = cam2At(t);
  const sciO = Math.min(k01(t, SCI_FROM, SCI_FROM + 0.4, io), 1 - k01(t, SCI_TO - 0.4, SCI_TO, io));
  const inSci = t >= SCI_FROM && t < SCI_TO;
  const plateO = inSci ? 1 - sciO : 1;
  const scan = t >= SCI_FROM && t < SCI_FROM + 0.45 ? (t - SCI_FROM) / 0.45 : t >= SCI_TO - 0.45 && t < SCI_TO ? 1 - (t - (SCI_TO - 0.45)) / 0.45 : -1;
  const act = t < HOOK_END ? 0.8 : 0.45;
  const dim = win(t, T.swing - 0.05, P('overload').start - 0.05, 0.25) * 0.85;
  const cut = CUTS.map((at) => (t >= at && t < at + 0.12 ? 1 - (t - at) / 0.12 : 0)).reduce((a, b) => Math.max(a, b), 0);
  const i = clipIdx(f);
  // dumbbell tip on screen (crop → screen)
  const tipAt = (j: number) => toScr(c, TIP[j][0], TIP[j][1]);
  const trailK = win(t, T.control - 0.2, ROM_CUT + 0.1, 0.3);
  const romK = win(t, T.rom - 0.15, T.swing - 0.05, 0.2);
  const trail = Array.from({length: 22}, (_, n) => tipAt((((i - 21 + n) % LOOP) + LOOP) % LOOP));
  const fullArc = Array.from({length: 50}, (_, n) => n).map((n) => tipAt(Math.round(12 + n)));
  const ctaK = k01(t, T.cta, T.cta + 0.3);

  return (
    <AbsoluteFill style={{background: '#04060b', overflow: 'hidden'}}>
      {plateO > 0.001 ? (
        <AbsoluteFill style={{opacity: plateO}}>
          <Gym c={c} t={t} accent={ctaK} />
          <Figure c={c} f={f} act={act} dim={dim} />
          <Dust t={t} />
          {/* control: the real dumbbell path (tracked from the clip), last 0.7 s */}
          {trailK > 0.01 ? (
            <svg width={W0} height={H0} style={{position: 'absolute', inset: 0, opacity: trailK}}>
              {trail.slice(1).map((p, n) => <line key={n} x1={trail[n].x} y1={trail[n].y} x2={p.x} y2={p.y} stroke={GREEN} strokeWidth={4 + n * 0.45} strokeLinecap="round" opacity={(n + 1) / trail.length} />)}
              <circle cx={trail[trail.length - 1].x} cy={trail[trail.length - 1].y} r={12} fill={GREEN} />
            </svg>
          ) : null}
          {/* ROM: the whole tracked arc, bottom → top */}
          {romK > 0.01 ? (
            <svg width={W0} height={H0} style={{position: 'absolute', inset: 0, opacity: romK}}>
              <path d={arrowPath(fullArc)} fill="none" stroke={GREEN} strokeWidth={7} strokeDasharray="16 12" strokeLinecap="round" />
              <ArrowHead a={fullArc[fullArc.length - 4]} b={fullArc[fullArc.length - 1]} color={GREEN} size={34} />
              <circle cx={fullArc[0].x} cy={fullArc[0].y} r={13} fill={GREEN} />
              <circle cx={tipAt(i).x} cy={tipAt(i).y} r={11} fill="#fff" />
            </svg>
          ) : null}
        </AbsoluteFill>
      ) : null}
      {inSci ? <Science t={t} o={sciO} /> : null}
      {scan >= 0 ? (
        <AbsoluteFill style={{background: `linear-gradient(180deg, rgba(140,242,74,0) ${scan * 112 - 14}%, rgba(200,255,170,0.55) ${scan * 112 - 1}%, rgba(255,255,255,0.9) ${scan * 112}%, rgba(140,242,74,0) ${scan * 112 + 3}%)`, mixBlendMode: 'screen', pointerEvents: 'none'}} />
      ) : null}
      <AbsoluteFill style={{background: 'radial-gradient(ellipse 85% 70% at 50% 50%, rgba(0,0,0,0) 55%, rgba(2,3,8,0.6) 100%)', pointerEvents: 'none'}} />
      <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(2,3,8,0.7) 0%, rgba(2,3,8,0) 22%, rgba(2,3,8,0) 70%, rgba(2,3,8,0.75) 100%)', pointerEvents: 'none'}} />

      {/* ── HOOK: the whole question is on screen from the first frame */}
      {t < HOOK_END + 0.02 ? (
        <div style={{position: 'absolute', left: 30, right: 30, top: 150, textAlign: 'center', fontFamily: BRAND.title, fontWeight: 800, color: '#fff', lineHeight: 0.96, letterSpacing: '-0.01em', textShadow: SHADOW, opacity: 1 - k01(t, HOOK_END - 0.15, HOOK_END), transform: `scale(${1.04 - 0.04 * k01(t, 0, 0.5)})`, transformOrigin: '50% 0'}}>
          <div style={{fontSize: 112}}>YOUR BICEPS</div>
          <div style={{fontSize: 142}}>STILL NOT</div>
          <div style={{fontSize: 156, color: GREEN, transform: `scale(${1 + 0.07 * (1 - k01(t, W('hook', 'not'), W('hook', 'not') + 0.3)) * (t >= W('hook', 'not') ? 1 : 0)})`}}>GROWING?</div>
        </div>
      ) : null}
      {/* ── PROBLEM */}
      <Head t={t} from={P('how').start - 0.05} until={T.sci + 0.2} size={124}>
        <Wd t={t} at={P('how').start - 0.05}>CHECK</Wd>
        <br />
        <Wd t={t} at={W('how', 'your')} color={GREEN}>YOUR FORM.</Wd>
      </Head>

      {/* ── section headers: same component, font, size and position */}
      <Section t={t} from={T.sci + 0.25} until={SCI_TO - 0.25} n={1} title="KNOW YOUR MUSCLES" />
      <Section t={t} from={T.back + 0.15} until={OVER_CUT} n={2} title="TRAIN THEM EFFECTIVELY" />
      <Section t={t} from={OVER_CUT + 0.05} until={T.cta - 0.1} n={3} title="PROGRESS OVER TIME" />

      {/* ── 2: control + full ROM */}
      {t >= T.back && t < T.swing ? (
        <div style={{position: 'absolute', left: 60, top: 250, display: 'flex', flexDirection: 'column', gap: 18, opacity: 1 - k01(t, T.swing - 0.2, T.swing)}}>
          <Chip n={1} text="CONTROL EVERY REP" k={k01(t, T.control, T.control + 0.25)} active={t < T.rom} />
          <Chip n={2} text="USE A FULL RANGE OF MOTION" k={k01(t, T.rom - 0.1, T.rom + 0.15)} active={t >= T.rom - 0.1} />
        </div>
      ) : null}
      {/* ── 2: the mistake */}
      <Head t={t} from={T.swing} until={OVER_CUT} size={84} top={250}>
        <Wd t={t} at={T.swing} color={RED}>⚠ STOP SWINGING</Wd>
        <br />
        <Wd t={t} at={W('swing', 'weight')} color={RED}>THE WEIGHT.</Wd>
      </Head>
      <SwingCard t={t} k={win(t, T.swing + 0.05, OVER_CUT, 0.2)} />
      {/* ── 3: progressive overload */}
      <Overload t={t} k={win(t, OVER_CUT + 0.05, T.cta - 0.1, 0.2)} />
      {/* ── CTA: the whole question at once, comment pill, logo above the captions zone */}
      {t >= T.cta - 0.02 ? (
        <div style={{position: 'absolute', left: 30, right: 30, top: 150, textAlign: 'center', fontFamily: BRAND.title, fontWeight: 800, color: '#fff', lineHeight: 0.96, letterSpacing: '-0.01em', textShadow: SHADOW, opacity: k01(t, T.cta - 0.02, T.cta + 0.1), transform: `scale(${1.05 - 0.05 * k01(t, T.cta, T.cta + 0.35)})`, transformOrigin: '50% 0'}}>
          <div style={{fontSize: 128}}>HOW OFTEN</div>
          <div style={{fontSize: 128}}>DO YOU TRAIN</div>
          <div style={{fontSize: 196, color: GREEN}}>BICEPS?</div>
          <div style={{marginTop: 22, opacity: k01(t, T.comment - 0.05, T.comment + 0.15), transform: `scale(${0.85 + 0.15 * k01(t, T.comment - 0.05, T.comment + 0.25, Easing.out(Easing.back(2.4)))})`}}>
            <span style={{display: 'inline-block', padding: '16px 48px', borderRadius: 999, background: '#fff', color: '#0a0f1a', fontSize: 66, textShadow: 'none'}}>COMMENT BELOW 👇</span>
          </div>
        </div>
      ) : null}
      {t >= T.cta + 0.3 ? <Logo x={540} y={905} k={k01(t, T.cta + 0.3, T.cta + 0.9, (x) => x)} scale={0.6} /> : null}

      {t < T.end + 0.25 ? <Captions words={CAP_WORDS} t={t} y={1390} /> : null}
      <AbsoluteFill style={{background: '#000', opacity: 0.55 * cut, pointerEvents: 'none'}} />
      <Audio src={staticFile('gcf/movekit/biceps-v4/mix.wav')} />
    </AbsoluteFill>
  );
};
