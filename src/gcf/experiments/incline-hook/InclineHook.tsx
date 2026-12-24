import React from 'react';
import {AbsoluteFill, Audio, continueRender, delayRender, Easing, Img, staticFile, useCurrentFrame} from 'remotion';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/barlow-condensed/800.css';
import {BRAND} from '../../brand';
import VO from './vo.json';
import CUES from './cues.json';
import FLAT from '../../../../public/gcf/movekit/bench-flat-short-big/meta.json';
import INCLINE from '../../../../public/gcf/movekit/bench-incline-short-big/meta.json';

/**
 * GoalCrush Fit "incline-hook-v1" (21.5 s, 1080×1920, 30 fps). Same brand style, narrator and mannequins (in shorts) as
 * "Flat, incline or both?" V2, which is left untouched.
 *
 * One large mannequin at a time (a rounded card on its own studio background, ~80 % of the width), a split screen only
 * for the results. Hard cuts or zoom changes every 2–3 s, no fades, no logo intro. No running captions: at most 6 words
 * on screen at once, plus the small source line. All text ≥ 90 px from the sides and ≥ 250 px from the top; nothing
 * below y 1500 but the source line; no text at x > 940 below y 950.
 *
 * Scenes (cuts from cues.json, which follow the voice; scripts/gcf/hook/build-vo-hook.py, build-audio-hook.py):
 *   1 0–3.3     incline, upper chest glowing; "ABOUT 2× UPPER CHEST GROWTH" (2× punches on "twice"); zoom cut 1.6 s
 *   2 3.3–5.6   flat + red X on "flat"; slam cut to incline + green check on "Incline"
 *   3 5.6–9.5   week counter 1 → 8 (flat, then incline), "SAME SETS" on "same"
 *   4 9.5–13.2  split screen, bars to scale: FLAT +4 mm, INCLINE +9 mm; small "AVERAGE CHANGE, ONE UPPER SITE"
 *   5 13.2–16.2 split screen, "REST OF THE CHEST?" then "NO CLEAR DIFFERENCE"
 *   6 16.2–21.5 incline: "UPPER CHEST LAGGING?", "SWAP 1 FLAT SET → INCLINE", "SAVE FOR CHEST DAY"
 *
 * Claims: Chaves et al. 2020, Int J Exerc Sci 13(6):859-872: untrained men, 8 weeks, same number of sets; upper-chest
 * (2nd intercostal) thickness, average change: flat +3.8 mm, incline +9.4 mm (shown +4 / +9 mm, about 2×); other
 * chest sites: no clear difference. 30 of the 47 men scanned.
 */

const FPS = 30;
export const HOOK_SECONDS = 21.5;
const COND = '"Barlow Condensed", "Outfit", sans-serif';
const RED = '#FF3B3B';
const YELLOW = '#FFD23F';
const GREEN = '#8CF24A';
const SHADOW = '0 6px 30px rgba(0,0,0,0.85)';
const C = CUES as {
  twice: number; zoom1: number; flatCut: number; x: number; check: number; weeks: number; weekRun: number[]; same: number;
  weekCut: number; results: number; fill: number[]; value: number[]; rest: number; noDiff: number; swapScene: number;
  swap: number; save: number; rep: number; duration: number;
};
void VO;

const cl = (v: number) => Math.min(1, Math.max(0, v));
const k01 = (t: number, a: number, b: number, e = Easing.out(Easing.cubic)) => e(cl((t - a) / (b - a)));
const pop = (t: number, a: number, d = 0.22) => (t < a ? 0 : k01(t, a, a + d, Easing.out(Easing.back(2.4))));

// ── clips: one real rep each, every 1.5 s in sync, nearest frame only (no blending)
type Meta = {phase: number[]; chest: number[]};
type Clip = {dir: string; bottom: number; top: number; chest: number[]};
const clip = (dir: string, meta: Meta): Clip => {
  const p = meta.phase;
  const half = Math.floor(p.length * 0.7);
  let bottom = 0;
  for (let i = 0; i < half; i++) if (p[i] > p[bottom]) bottom = i;
  let top = bottom;
  for (let i = bottom; i < Math.min(p.length, bottom + 60); i++) if (p[i] < p[top]) top = i;
  return {dir, bottom, top, chest: meta.chest};
};
const FLAT_CLIP = clip('bench-flat-short-big', FLAT as Meta); // mirrored: head to the right
const INC_CLIP = clip('bench-incline-short-big', INCLINE as Meta);
const DOWN = 0.6;
const frameOf = (c: Clip, t: number) => {
  const u = (t / C.rep) % 1;
  return Math.round(u < DOWN ? c.bottom * (u / DOWN) : c.bottom + (c.top - c.bottom) * ((u - DOWN) / (1 - DOWN)));
};
const IMG_AR = 934 / 1080;

/** a mannequin card: full crop (plates and feet never cut), optional zoom toward the upper chest, red chest glow */
const Card: React.FC<{c: Clip; t: number; x: number; y: number; w: number; color: string; zoom?: number; glow?: number; dim?: number}> = ({c, t, x, y, w, color, zoom = 1, glow = 0, dim = 0}) => {
  const h = w * IMG_AR;
  const id = String(frameOf(c, t)).padStart(3, '0');
  const [cx, cy] = c.chest;
  const pulse = 0.75 + 0.25 * Math.sin(t * Math.PI * 2 * 1.2);
  return (
    <div style={{position: 'absolute', left: x, top: y, width: w, height: h, borderRadius: 28, overflow: 'hidden', border: `5px solid ${color}`, boxSizing: 'border-box', boxShadow: `0 0 40px ${color}55`, background: '#0b0d14'}}>
      <div style={{position: 'absolute', left: -5, top: -5, width: w, height: h, transform: `scale(${zoom})`, transformOrigin: `${cx * 100}% ${cy * 100}%`}}>
        <Img src={staticFile(`gcf/movekit/${c.dir}/f${id}.webp`)} style={{position: 'absolute', inset: 0, width: w, height: h, filter: `brightness(${0.86 * (1 - 0.6 * dim)}) contrast(1.04)`}} />
        {glow > 0 ? (
          <div style={{position: 'absolute', left: cx * w - 0.16 * w, top: cy * h - 0.13 * w, width: 0.32 * w, height: 0.26 * w, borderRadius: '50%', background: 'radial-gradient(ellipse at center, rgba(255,40,40,0.95), rgba(255,40,40,0.35) 45%, rgba(255,40,40,0) 72%)', mixBlendMode: 'multiply', opacity: glow * pulse}} />
        ) : null}
      </div>
    </div>
  );
};

// ── background: the brand's near-black, soft colour light and perspective grid floor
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
          <linearGradient id="hfloorfade" x1="0" y1={HORIZON} x2="0" y2={1920} gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#fff" stopOpacity={0} />
            <stop offset="0.25" stopColor="#fff" stopOpacity={0.6} />
            <stop offset="1" stopColor="#fff" stopOpacity={1} />
          </linearGradient>
          <mask id="hfloormask">
            <rect x={0} y={HORIZON} width={1080} height={920} fill="url(#hfloorfade)" />
          </mask>
        </defs>
        <g mask="url(#hfloormask)" stroke="rgba(160,185,255,0.2)" strokeWidth={2}>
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
      </svg>
    </AbsoluteFill>
  );
};

/** title block: lines centred between x 90 and 990, from y `top` (≥ 250) */
const Title: React.FC<{lines: [React.ReactNode, string, number][]; top?: number; k?: number}> = ({lines, top = 258, k = 1}) => (
  <div style={{position: 'absolute', left: 90, width: 900, top, textAlign: 'center', fontFamily: COND, fontWeight: 800, lineHeight: 0.95, color: '#fff', textShadow: SHADOW, transform: `scale(${0.9 + 0.1 * k})`, transformOrigin: '50% 0%'}}>
    {lines.map(([txt, col, size], i) => <div key={i} style={{fontSize: size, color: col, whiteSpace: 'nowrap'}}>{txt}</div>)}
  </div>
);

const Pill: React.FC<{text: string; color: string; x: number; y: number}> = ({text, color, x, y}) => (
  <div style={{position: 'absolute', left: x, top: y, padding: '4px 18px 2px', borderRadius: 12, background: color, color: '#0a0c14', fontFamily: COND, fontWeight: 800, fontSize: 50, lineHeight: 1.1, whiteSpace: 'nowrap', boxShadow: `0 0 24px ${color}55`}}>{text}</div>
);

const Mark: React.FC<{ok: boolean; k: number; cx: number; cy: number}> = ({ok, k, cx, cy}) => {
  const s = 320;
  const col = ok ? GREEN : RED;
  return k <= 0 ? null : (
    <svg width={s} height={s} viewBox="0 0 100 100" style={{position: 'absolute', left: cx - s / 2, top: cy - s / 2, transform: `scale(${1.6 - 0.6 * k})`, opacity: cl(k * 1.5), filter: `drop-shadow(0 0 18px ${col}) drop-shadow(0 6px 14px rgba(0,0,0,0.6))`}}>
      <circle cx={50} cy={50} r={44} fill="rgba(8,10,18,0.72)" stroke={col} strokeWidth={6} />
      {ok ? <path d="M28 52 L44 67 L73 35" fill="none" stroke={col} strokeWidth={11} strokeLinecap="round" strokeLinejoin="round" />
          : <path d="M32 32 L68 68 M68 32 L32 68" fill="none" stroke={col} strokeWidth={11} strokeLinecap="round" />}
    </svg>
  );
};

let fontHandle: number | null = null;
if (typeof document !== 'undefined') {
  fontHandle = delayRender('Barlow Condensed');
  Promise.all([document.fonts.load(`800 60px "Barlow Condensed"`), document.fonts.load(`700 60px "Barlow Condensed"`)])
    .then(() => continueRender(fontHandle!))
    .catch(() => continueRender(fontHandle!));
}

// big single-card geometry: 960 wide (the mannequin ~75–85 % of the frame width), below a two-line title
const BIG = {x: 60, y: 490, w: 960};
// split-screen geometry: two cards stacked on the left, labels / bars / results in the column x 690–940
const SPLIT = {x: 60, w: 600, y: [345, 905]};
const BAR = {x: 690, w: 250}; // 9 mm = full width: bars to true scale

export const InclineHook: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  const slow = (a: number, b: number, z0: number, z1: number) => z0 + (z1 - z0) * cl((t - a) / (b - a));
  let scene: React.ReactNode = null;

  if (t < C.flatCut) {
    // 1 — incline, upper chest glowing; zoom cut toward the chest at zoom1
    const zoom = t < C.zoom1 ? slow(0, C.zoom1, 1, 1.04) : slow(C.zoom1, C.flatCut, 1.28, 1.34);
    const p = pop(t, C.twice, 0.3);
    const bump = t >= C.twice ? 1 + 0.22 * Math.sin(Math.PI * cl((t - C.twice) / 0.35)) : 1;
    scene = (
      <>
        <Card c={INC_CLIP} t={t} {...BIG} color={GREEN} zoom={zoom} glow={1} />
        <Title lines={[[<>ABOUT <span style={{color: GREEN, display: 'inline-block', transform: `scale(${bump})`, textShadow: `0 0 ${30 * p}px ${GREEN}`}}>2×</span></>, '#fff', 120], ['UPPER CHEST GROWTH', '#fff', 92]]} />
      </>
    );
  } else if (t < C.weeks) {
    // 2 — flat + red X, slam cut to incline + green check
    const inc = t >= C.check;
    const cx = BIG.x + BIG.w / 2;
    const cy = BIG.y + (BIG.w * IMG_AR) / 2;
    const shake = inc ? Math.sin(t * 90) * 10 * (1 - k01(t, C.check, C.check + 0.25)) : Math.sin(t * 90) * 8 * (t >= C.x ? 1 - k01(t, C.x, C.x + 0.25) : 0);
    scene = (
      <>
        <div style={{position: 'absolute', inset: 0, transform: `translateX(${shake}px)`}}>
          {inc ? <Card c={INC_CLIP} t={t} {...BIG} color={GREEN} zoom={slow(C.check, C.weeks, 1.14, 1.2)} glow={1} />
               : <Card c={FLAT_CLIP} t={t} {...BIG} color={RED} zoom={slow(C.flatCut, C.check, 1, 1.05)} dim={t >= C.x ? 0.25 : 0} />}
          <Mark ok={false} k={!inc ? pop(t, C.x, 0.18) : 0} cx={cx} cy={cy} />
          <Mark ok k={inc ? pop(t, C.check, 0.18) : 0} cx={cx} cy={cy} />
        </div>
        {inc ? <Title lines={[['INCLINE.', GREEN, 150]]} top={290} k={pop(t, C.check, 0.2)} />
             : <Title lines={[[<>NOT <span style={{color: RED}}>FLAT.</span></>, '#fff', 150]]} top={290} />}
      </>
    );
  } else if (t < C.results) {
    // 3 — week counter 1 → 8; flat, then a cut to incline
    const k = cl((t - C.weekRun[0]) / (C.weekRun[1] - C.weekRun[0]));
    const week = Math.min(8, 1 + Math.floor(k * 7 + 1e-6));
    const inc = t >= C.weekCut;
    scene = (
      <>
        {inc ? <Card c={INC_CLIP} t={t} {...BIG} color={GREEN} zoom={slow(C.weekCut, C.results, 1.08, 1.12)} />
             : <Card c={FLAT_CLIP} t={t} {...BIG} color={RED} zoom={slow(C.weeks, C.weekCut, 1, 1.04)} />}
        <Title lines={[[<>WEEK <span style={{color: GREEN}}>{week}</span><span style={{color: 'rgba(222,230,255,0.6)', fontSize: 72}}> / 8</span></>, '#fff', 120], ...(t >= C.same - 0.05 ? [['SAME SETS', YELLOW, 84] as [string, string, number]] : [])]} />
      </>
    );
  } else if (t < C.rest) {
    // 4 — split screen, bars to true scale; zoom change on the incline card when it is named
    const focus = k01(t, C.fill[1] - 0.15, C.fill[1] + 0.2);
    scene = (
      <>
        <div style={{position: 'absolute', left: 90, width: 900, top: 262, textAlign: 'center', fontFamily: COND, fontWeight: 700, fontSize: 44, color: 'rgba(222,230,255,0.85)', letterSpacing: '0.03em'}}>AVERAGE CHANGE, ONE UPPER SITE</div>
        {[{c: FLAT_CLIP, col: RED, label: 'FLAT', mm: 4, v: '+4 mm'}, {c: INC_CLIP, col: GREEN, label: 'INCLINE', mm: 9, v: '+9 mm'}].map((r, i) => {
          const y = SPLIT.y[i];
          const fill = k01(t, C.fill[i], C.value[i], Easing.inOut(Easing.cubic));
          const vk = pop(t, C.value[i], 0.25);
          return (
            <React.Fragment key={r.label}>
              <Card c={r.c} t={t} x={SPLIT.x} y={y} w={SPLIT.w} color={r.col} zoom={i === 1 ? 1 + 0.1 * focus : 1} glow={i === 1 ? focus : 0} dim={i === 0 ? 0.35 * focus : 0} />
              <Pill text={r.label} color={r.col} x={BAR.x} y={y + 40} />
              <div style={{position: 'absolute', left: BAR.x, top: y + 150, width: BAR.w, height: 58, borderRadius: 14, background: 'rgba(255,255,255,0.08)', border: '2px solid rgba(255,255,255,0.14)', boxSizing: 'border-box'}}>
                <div style={{position: 'absolute', left: 0, top: 0, bottom: 0, width: (BAR.w - 4) * (r.mm / 9) * fill, borderRadius: 12, background: r.col, boxShadow: `0 0 26px ${r.col}aa`}} />
              </div>
              {vk > 0.01 ? <div style={{position: 'absolute', left: BAR.x, top: y + 232, fontFamily: COND, fontWeight: 800, fontSize: 100, lineHeight: 1, color: r.col, whiteSpace: 'nowrap', textShadow: `0 0 24px ${r.col}88, ${SHADOW}`, transformOrigin: 'left center', transform: `scale(${vk})`}}>{r.v}</div> : null}
            </React.Fragment>
          );
        })}
      </>
    );
  } else if (t < C.swapScene) {
    // 5 — the rest of the chest: split screen, zoom change on "no clear difference"
    const nd = t >= C.noDiff;
    const z = nd ? slow(C.noDiff, C.swapScene, 1.12, 1.16) : slow(C.rest, C.noDiff, 1, 1.04);
    scene = (
      <>
        <Card c={FLAT_CLIP} t={t} x={240} y={375} w={600} color={RED} zoom={z} />
        <Card c={INC_CLIP} t={t} x={240} y={925} w={600} color={GREEN} zoom={z} />
        {nd ? <Title lines={[['NO CLEAR DIFFERENCE', YELLOW, 92]]} top={262} k={pop(t, C.noDiff, 0.2)} />
            : <Title lines={[['REST OF THE CHEST?', '#fff', 92]]} top={262} />}
      </>
    );
  } else {
    // 6 — incline: lagging? → swap → save
    const sw = t >= C.swap;
    const sv = t >= C.save;
    const zoom = sv ? slow(C.save, C.duration, 1.0, 1.03) : sw ? slow(C.swap, C.save, 1.2, 1.26) : slow(C.swapScene, C.swap, 1, 1.05);
    scene = (
      <>
        <Card c={INC_CLIP} t={t} {...BIG} color={GREEN} zoom={zoom} glow={sv ? 0.5 : 1} />
        {sv ? <Title lines={[['SAVE FOR', '#fff', 120], ['CHEST DAY', GREEN, 120]]} k={pop(t, C.save, 0.2)} />
            : sw ? <Title lines={[['SWAP 1 FLAT SET', '#fff', 112], ['→ INCLINE', GREEN, 112]]} k={pop(t, C.swap, 0.2)} />
                 : <Title lines={[['UPPER CHEST', '#fff', 120], ['LAGGING?', YELLOW, 120]]} />}
      </>
    );
  }

  return (
    <AbsoluteFill style={{background: '#05060a', overflow: 'hidden'}}>
      <Background t={t} />
      {scene}
      <div style={{position: 'absolute', left: 90, width: 900, top: 1452, textAlign: 'center', fontFamily: BRAND.body, fontWeight: 600, fontSize: 32, lineHeight: 1.1, color: 'rgba(222,230,255,0.88)', textShadow: SHADOW}}>
        Chaves et al., 2020 · untrained men · 30 scanned
      </div>
      <Audio src={staticFile('gcf/incline-hook/mix.wav')} />
    </AbsoluteFill>
  );
};
