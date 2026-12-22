import React from 'react';
import {AbsoluteFill, Audio, continueRender, delayRender, Easing, Img, staticFile, useCurrentFrame} from 'remotion';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/barlow-condensed/800.css';
import {Logo} from '../../../reels/kit';
import {BRAND} from '../../brand';
import {Captions} from '../../mograph';
import VO from './vo.json';
import REPS from './reps-v4.json';

/**
 * V4 of HeavyMediumLightV3.tsx (unchanged): HEAVY curls slower. Its 8 reps run on through its spotlight (about
 * 1.0-1.5 s a rep instead of 0.5-0.75 s) and it reaches failure as the LIGHT spotlight starts, briefly lit for its
 * FAILURE pill. Rep schedule reps-v4.json and sound gcf/loads-v4/mix.wav (build-audio-loads.py --v4); MEDIUM and LIGHT
 * as in V3.
 *
 * V3 of HeavyMediumLightV2.tsx (which stays as it was): no frame blending (each output frame shows the one nearest
 * clip frame), and the hook / "to failure" titles back to V1's two big lines. Everything else is V2's.
 *
 * GoalCrush Fit "Heavy vs medium vs light" V2 (~21.6 s, 1080×1920, 30 fps): V1 (HeavyMediumLight.tsx, unchanged) with
 * the neon stick figures replaced by three copies of the MoveKit "Dumbbell Curl" mannequin (the clean-keyed frames
 * public/gcf/movekit/dumbbell-curl-clean/, unmodified; no faces; no new movements).
 *
 * Script, voice, captions, timing, rep schedule (reps.json), sound (gcf/loads/mix.wav), colours, tags, counters,
 * FAILURE pills, bars, goal cards, CTA and source line are V1's; only the figures and the layout change.
 *
 * The clip holds one real curl per 119-frame loop: bottom (frame 117) → top (frame 46) → bottom (frame 90), then a
 * bottom pause (90-117). Each rep of the schedule plays that cycle once, re-timed (red slowest, green fastest), with
 * the top of the clip (frame 46) exactly on the rep's tick, the bottom pause skipped between reps. The failed attempt
 * plays the clip's own frames: up to the half-way frame (25), a 2-3 px shake while stuck, then down through the clip's
 * lowering frames from the same height (61 → 90). (V2 blended 4 sub-frames; V3 does not.)
 * The colour is a rim glow (drop-shadow of the keyed silhouette); the mannequin's material is untouched.
 */

const FPS = 30;
export const HML_V4_SECONDS = 21.6;
const COND = '"Barlow Condensed", "Outfit", sans-serif';
const RED = '#FF3B3B';
const YELLOW = '#FFD23F';
const GREEN = '#8CF24A';
const SHADOW = '0 6px 30px rgba(0,0,0,0.85)';

// ── timing
type Ph = {id: string; text: string; start: number; end: number; words: {text: string; start: number; end: number}[]};
const PH = (VO as unknown as {phrases: Ph[]}).phrases;
const P = (id: string) => PH.find((p) => p.id === id)!;
const W = (id: string, w: string) => P(id).words.find((x) => x.text.toLowerCase().replace(/[^a-z0-9-]/g, '').startsWith(w))!.start;
const KEYS = new Set(['heavy', 'light', 'weights', 'failure', 'eight', 'medium', 'nine', 'fifteen', 'muscle', 'growth', 'same', 'strength', 'wins', 'heavier', 'lift']);
const CAP_WORDS = PH.flatMap((p, line) => p.words.map((w, i) => ({
  text: p.text.split(/\s+/)[i] ?? w.text, start: w.start, end: PH[line + 1] ? Math.min(w.end, PH[line + 1].start - 0.08 - 0.45 - 0.02) : w.end, line,
  key: KEYS.has(w.text.toLowerCase().replace(/[^a-z]/g, '')),
})));
type Rep = {start: number; top: number; end: number};
type FigSched = {reps: Rep[]; fail: {start: number; pill: number; end: number}};
const R = REPS as unknown as {figs: Record<string, FigSched>; cues: {spot: number[]; muscleBars: number; same: number; strengthBars: number; wins: number; goal1: number; goal2: number; cta: number; barStagger: number}};
const C = R.cues;
const T = {
  failure: P('failure').start,
  spot: C.spot,
  res: C.muscleBars - 0.3, // results on
  strength: P('strength').start - 0.1,
  take: C.goal1 - 0.15,
  cta: C.cta,
};

// ── helpers
const cl = (v: number) => Math.min(1, Math.max(0, v));
const k01 = (t: number, a: number, b: number, e = Easing.out(Easing.cubic)) => e(cl((t - a) / (b - a)));
const win = (t: number, a: number, b: number, d = 0.2) => Math.min(k01(t, a, a + d), 1 - k01(t, b - d, b, Easing.in(Easing.cubic)));

// ── the three athletes
type Fig = {id: 'heavy' | 'medium' | 'light'; color: string; tag: string; range: string; plate: number; cx: number};
const FIGS: Fig[] = [
  {id: 'heavy', color: RED, tag: 'HEAVY', range: '8 REPS OR LESS', plate: 40, cx: 205},
  {id: 'medium', color: YELLOW, tag: 'MEDIUM', range: '9–15 REPS', plate: 29, cx: 540},
  {id: 'light', color: GREEN, tag: 'LIGHT', range: '15+ REPS', plate: 19, cx: 875},
];
const FEET = 1357; // the mannequins' soles (800 px tall, y 560 → 1360)
const TAG_Y = 418;
const COUNTER_Y = 1378;

const LOOP = 119;
const TOP = 46; // the clip's frame at the top of the curl
const MS = 0.8; // 996 px of clip (head 16 → soles 1012) → ~800 px
const IMG_TOP = 560 - 16 * MS;
const BODY_CX = 250; // clip x of the body's centre line
/** clip frame (unwrapped; -2 = frame 117) and whether the figure is stuck on its failed rep */
const clipAt = (s: FigSched, t: number): {idx: number; stuck: boolean} => {
  for (const r of s.reps) {
    if (t >= r.start && t < r.end) {
      const u = (t - r.start) / (r.end - r.start);
      return {idx: u < 0.5 ? -2 + (TOP + 2) * (u / 0.5) : TOP + 44 * ((u - 0.5) / 0.5), stuck: false};
    }
  }
  const f = s.fail;
  if (t >= f.start && t < f.end) {
    const u = t - f.start;
    if (u < 0.45) return {idx: -2 + 27 * Easing.out(Easing.quad)(u / 0.45), stuck: false};
    if (u < 0.85) return {idx: 25, stuck: true};
    return {idx: 61 + 29 * Easing.inOut(Easing.cubic)(cl((u - 0.85) / 0.4)), stuck: false};
  }
  if (t < s.reps[0].start) return {idx: Math.max(90, 117 - (s.reps[0].start - t) * 30), stuck: false};
  return {idx: Math.min(117, 90 + (t - f.end) * 30), stuck: false};
};
const frameId = (idx: number) => String((((Math.round(idx) % LOOP) + LOOP) % LOOP)).padStart(3, '0');
const countAt = (s: FigSched, t: number) => s.reps.filter((r) => r.top <= t).length;
const lastTop = (s: FigSched, t: number) => s.reps.filter((r) => r.top <= t).pop()?.top ?? -10;

const Mannequin: React.FC<{f: Fig; t: number; glow: number}> = ({f, t, glow}) => {
  const s = R.figs[f.id];
  // one clip frame per output frame: the nearest one (no blending, no motion blur)
  const id = frameId(clipAt(s, t).idx);
  const shake = clipAt(s, t).stuck ? 2.5 * Math.sin(t * 2 * Math.PI * 19) : 0;
  return (
    <div style={{position: 'absolute', left: f.cx - BODY_CX * MS + shake, top: IMG_TOP, width: 404 * MS, height: 1028 * MS, filter: `drop-shadow(0 0 ${3 + 2 * glow}px ${f.color}) drop-shadow(0 0 ${10 + 10 * glow}px ${f.color}${glow > 0.5 ? 'bb' : '77'})`}}>
      <Img src={staticFile(`gcf/movekit/dumbbell-curl-clean/f${id}.webp`)} style={{position: 'absolute', inset: 0, width: '100%', height: '100%'}} />
    </div>
  );
};

// ── background: near-black, soft colour light, a perspective grid floor
const HORIZON = 1100;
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
const Title: React.FC<{lines: [React.ReactNode, string, number][]; o: number; top?: number; lh?: number}> = ({lines, o, top = 250, lh = 0.95}) =>
  o <= 0.01 ? null : (
    <div style={{position: 'absolute', left: 30, right: 30, top, textAlign: 'center', fontFamily: COND, fontWeight: 800, lineHeight: lh, color: '#fff', textShadow: SHADOW, opacity: o, transform: `translateY(${(1 - o) * 16}px)`, textTransform: 'uppercase'}}>
      {lines.map(([txt, col, size], i) => <div key={i} style={{fontSize: size, color: col, whiteSpace: 'nowrap'}}>{txt}</div>)}
    </div>
  );

const Card: React.FC<{top: number; height: number; border: string; o: number; children: React.ReactNode}> = ({top, height, border, o, children}) =>
  o <= 0.01 ? null : (
    <div style={{position: 'absolute', left: 90, right: 90, top, height, borderRadius: 30, background: 'rgba(8,10,20,0.92)', border: `3px solid ${border}`, opacity: o, transform: `scale(${0.96 + 0.04 * o})`, boxShadow: '0 30px 80px rgba(0,0,0,0.6)', overflow: 'hidden'}}>
      {children}
    </div>
  );

const Bars: React.FC<{t: number; at: number; values: number[]; header: string; o: number}> = ({t, at, values, header, o}) => (
  <Card top={700} height={560} border="rgba(160,185,255,0.25)" o={o}>
    <div style={{position: 'absolute', left: 50, top: 34, fontFamily: COND, fontWeight: 700, fontSize: 58, letterSpacing: '0.05em', color: 'rgba(222,230,255,0.92)'}}>{header}</div>
    {FIGS.map((f, i) => {
      const k = k01(t, at + i * C.barStagger, at + i * C.barStagger + 0.7, Easing.out(Easing.cubic));
      const y = 150 + i * 130;
      return (
        <React.Fragment key={f.id}>
          <div style={{position: 'absolute', left: 50, top: y, fontFamily: COND, fontWeight: 800, fontSize: 66, lineHeight: 1.1, color: f.color}}>{f.tag}</div>
          <div style={{position: 'absolute', left: 300, right: 50, top: y + 6, height: 66, borderRadius: 14, background: 'rgba(255,255,255,0.07)'}} />
          <div style={{position: 'absolute', left: 300, top: y + 6, height: 66, width: 544 * values[i] * k, borderRadius: 14, background: f.color, boxShadow: `0 0 26px ${f.color}99`}} />
        </React.Fragment>
      );
    })}
  </Card>
);

let fontHandle: number | null = null;
if (typeof document !== 'undefined') {
  fontHandle = delayRender('Barlow Condensed');
  Promise.all([document.fonts.load(`800 60px "Barlow Condensed"`), document.fonts.load(`700 60px "Barlow Condensed"`)])
    .then(() => continueRender(fontHandle!))
    .catch(() => continueRender(fontHandle!));
}

export const HeavyMediumLightV4: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  // phases
  const spotIdx = t >= T.spot[0] && t < T.spot[3] ? (t < T.spot[1] ? 0 : t < T.spot[2] ? 1 : 2) : -1;
  const kTake = win(t, T.take, T.cta, 0.18);
  const kCta = k01(t, T.cta, T.cta + 0.3);
  const hideFigUi = k01(t, T.res, T.res + 0.25); // tags, pills and counters stay hidden from the results to the end
  const figDim = 0.75 * hideFigUi; // mannequins at 25 % behind the cards and the CTA
  const heavyPill = R.figs.heavy.fail.pill;
  const heavyLit = (i0: number) => i0 === 0 ? win(t, heavyPill - 0.5, heavyPill + 1.0, 0.25) : 0; // HEAVY lit for its late FAILURE pill
  const spotK = (i: number) => (spotIdx < 0 ? 1 : spotIdx === i ? 1 : 0.22 + 0.78 * heavyLit(i));
  const spotEase = win(t, T.spot[0] - 0.1, T.spot[3], 0.2);

  return (
    <AbsoluteFill style={{background: '#05060a', overflow: 'hidden'}}>
      <Background t={t} />
      {/* floor glows */}
      {FIGS.map((f, i) => (
        <div key={f.id} style={{position: 'absolute', left: f.cx - 170, top: FEET - 45, width: 340, height: 90, borderRadius: '50%', background: `radial-gradient(ellipse, ${f.color}55, ${f.color}00 70%)`, opacity: (1 - figDim) * (1 - spotEase + spotEase * spotK(i))}} />
      ))}
      <div style={{position: 'absolute', inset: 0, opacity: 1 - figDim}}>
        {FIGS.map((f, i) => (
          <div key={f.id} style={{position: 'absolute', inset: 0, opacity: 1 - spotEase + spotEase * spotK(i)}}>
            <Mannequin f={f} t={t} glow={spotIdx === i ? 1 : 0.4} />
          </div>
        ))}
      </div>

      {/* tags, FAILURE pills, counters */}
      {hideFigUi < 0.99
        ? FIGS.map((f, i) => {
            const s = R.figs[f.id];
            const n = countAt(s, t);
            const bump = 1 + 0.18 * (1 - k01(t, lastTop(s, t), lastTop(s, t) + 0.18));
            const sk = (1 - spotEase + spotEase * spotK(i)) * (1 - hideFigUi);
            const pillK = k01(t, s.fail.pill, s.fail.pill + 0.22, Easing.out(Easing.back(2.6)));
            const isSpot = spotIdx === i;
            return (
              <div key={f.id} style={{position: 'absolute', left: f.cx - 175, width: 350, top: TAG_Y, textAlign: 'center', opacity: sk}}>
                <div style={{display: 'inline-block', padding: '4px 26px 2px', borderRadius: 14, background: f.color, color: '#0a0c14', fontFamily: COND, fontWeight: 800, fontSize: 56, lineHeight: 1.1, transform: `scale(${isSpot ? 1 + 0.12 * k01(t, T.spot[i], T.spot[i] + 0.25) : 1})`, boxShadow: `0 0 30px ${f.color}66`}}>{f.tag}</div>
                <div style={{height: 58, marginTop: 6, position: 'relative'}}>
                  <div style={{fontFamily: COND, fontWeight: 700, fontSize: 44, color: '#fff', textShadow: SHADOW, whiteSpace: 'nowrap', opacity: 1 - cl(pillK)}}>{f.range}</div>
                  {pillK > 0.01 ? (
                    <span style={{display: 'inline-block', position: 'absolute', left: '50%', top: -2, marginLeft: -86, width: 172, boxSizing: 'border-box', padding: '2px 0', borderRadius: 999, background: 'rgba(5,6,10,0.85)', border: `3px solid ${f.color}`, color: '#fff', fontFamily: COND, fontWeight: 800, fontSize: 44, letterSpacing: '0.06em', opacity: cl(pillK), transform: `scale(${pillK})`}}>FAILURE</span>
                  ) : null}
                </div>
                <div style={{position: 'absolute', left: 0, right: 0, top: COUNTER_Y - TAG_Y, fontFamily: COND, fontWeight: 800, color: f.color, textShadow: `0 0 24px ${f.color}88, ${SHADOW}`, lineHeight: 1}}>
                  <span style={{display: 'inline-block', fontSize: 104, transform: `scale(${bump})`}}>{n}</span>
                  <span style={{fontSize: 44, marginLeft: 10, color: '#fff'}}>REPS</span>
                </div>
              </div>
            );
          })
        : null}

      {/* ── HOOK: fully on screen from frame 0 */}
      <Title top={168} lh={0.86} o={1 - k01(t, T.failure - 0.2, T.failure)} lines={[['HEAVY OR LIGHT', '#fff', 116], ['WEIGHTS?', GREEN, 116], ['28 STUDIES · 747 PEOPLE', '#fff', 50]]} />
      {/* ── all to failure */}
      <Title top={168} lh={0.86} o={win(t, T.failure, T.spot[0] - 0.05, 0.18)} lines={[['ALL 3 TRAINED', '#fff', 116], ['TO FAILURE', RED, 116]]} />
      {/* ── spotlights */}
      {FIGS.map((f, i) => (
        <Title key={f.id} o={win(t, T.spot[i], T.spot[i + 1] - 0.02, 0.15)} lines={[[<>{f.tag} <span style={{color: '#fff'}}>· {f.range}</span></>, f.color, 100]]} />
      ))}
      {/* ── results */}
      <Title o={win(t, T.res, T.strength, 0.2)} lines={[[<>MUSCLE GROWTH: <span style={{color: GREEN}}>SAME ✅</span></>, '#fff', 100]]} />
      <Title o={win(t, T.strength, T.take, 0.15)} lines={[[<>STRENGTH: <span style={{color: RED}}>HEAVY WINS 🏆</span></>, '#fff', 90]]} />
      <Bars t={t} at={C.muscleBars} values={[0.9, 0.9, 0.9]} header="RESULT 1 · MUSCLE SIZE" o={win(t, T.res, T.strength, 0.2)} />
      <Bars t={t} at={C.strengthBars} values={[0.94, 0.87, 0.6]} header="RESULT 2 · STRENGTH" o={win(t, T.strength, T.take, 0.15)} />
      {/* ── takeaway */}
      <Card top={640} height={340} border={GREEN} o={kTake}>
        <div style={{position: 'absolute', left: 0, right: 0, top: 46, textAlign: 'center', fontFamily: COND, fontWeight: 800, lineHeight: 1.02}}>
          <div style={{fontSize: 92, color: '#fff'}}>GOAL = <span style={{color: GREEN}}>MUSCLE</span></div>
          <div style={{fontSize: 66, color: '#fff', marginTop: 20}}>→ ANY WEIGHT,</div>
          <div style={{fontSize: 66, color: '#fff'}}>CLOSE TO FAILURE</div>
        </div>
      </Card>
      <Card top={1010} height={260} border={RED} o={kTake * k01(t, C.goal2, C.goal2 + 0.25)}>
        <div style={{position: 'absolute', left: 0, right: 0, top: 40, textAlign: 'center', fontFamily: COND, fontWeight: 800, lineHeight: 1.02}}>
          <div style={{fontSize: 92, color: '#fff'}}>GOAL = <span style={{color: RED}}>STRENGTH</span></div>
          <div style={{fontSize: 66, color: '#fff', marginTop: 20}}>→ GO HEAVIER</div>
        </div>
      </Card>
      {/* ── CTA */}
      <Title o={kCta} lines={[['HEAVY OR LIGHT —', '#fff', 104], ['WHAT DO YOU LIFT? 👇', GREEN, 104]]} />
      {t >= T.cta + 0.25 ? <Logo x={540} y={930} k={k01(t, T.cta + 0.25, T.cta + 0.85, (x) => x)} scale={0.8} /> : null}

      {/* captions + source line */}
      <Captions words={CAP_WORDS} t={t} y={1515} />
      <div style={{position: 'absolute', left: 40, right: 40, top: 1642, textAlign: 'center', fontFamily: BRAND.body, fontWeight: 600, fontSize: 30, lineHeight: 1.15, color: 'rgba(222,230,255,0.82)', textShadow: SHADOW}}>
        Lopez et al., 2021 · Med Sci Sports Exerc
        <br />
        28 studies, 747 adults
      </div>
      <Audio src={staticFile('gcf/loads-v4/mix.wav')} />
    </AbsoluteFill>
  );
};
