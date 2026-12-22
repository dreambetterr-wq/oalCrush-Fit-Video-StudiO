import React from 'react';
import {AbsoluteFill, Audio, continueRender, delayRender, Easing, staticFile, useCurrentFrame} from 'remotion';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/barlow-condensed/800.css';
import {Logo} from '../../../reels/kit';
import {BRAND} from '../../brand';
import {Captions} from '../../mograph';
import VO from './vo.json';
import REPS from './reps.json';

/**
 * GoalCrush Fit "Heavy vs medium vs light" (science reel, ~21.6 s, 1080×1920, 30 fps).
 *
 * Three neon stick-figure athletes curl at the same time with three loads (red heavy ≤ 8 reps, yellow medium 9-15,
 * green light 15+), all to failure; then the results of Lopez et al. 2021 (Med Sci Sports Exerc; 28 studies, 747
 * adults): muscle growth the same across loads, strength greater with heavier loads; the takeaway; the CTA.
 *
 * Everything is procedural (SVG); the curls are an elbow hinge only (upper arm still). The rep schedule comes from
 * reps.json, written by scripts/gcf/loads/build-audio-loads.py from the voice timings, which also places the rep ticks,
 * so the counters, the arms and the sound share the same times. Voice: scripts/gcf/loads/build-vo-loads.py.
 * The bars are schematic (no numbers): equal for growth; heavy > medium > light for strength, heavy only slightly
 * ahead of medium.
 */

const FPS = 30;
export const HML_SECONDS = 21.6;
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
  {id: 'heavy', color: RED, tag: 'HEAVY', range: '8 REPS OR LESS', plate: 40, cx: 190},
  {id: 'medium', color: YELLOW, tag: 'MEDIUM', range: '9–15 REPS', plate: 29, cx: 540},
  {id: 'light', color: GREEN, tag: 'LIGHT', range: '15+ REPS', plate: 19, cx: 890},
];
const FEET = 1240;
const TAG_Y = 590;

/** elbow angle (deg from straight down, towards the front) and the shake, from the rep schedule */
const armAt = (s: FigSched, t: number): {th: number; shake: number} => {
  for (const r of s.reps) {
    if (t >= r.start && t < r.end) {
      const u = (t - r.start) / (r.end - r.start);
      return {th: 8 + 132 * (1 - Math.cos(2 * Math.PI * u)) / 2, shake: 0};
    }
  }
  const f = s.fail;
  if (t >= f.start && t < f.end) {
    const u = t - f.start;
    if (u < 0.45) return {th: 8 + 64 * Easing.out(Easing.quad)(u / 0.45), shake: 0};
    if (u < 0.85) return {th: 72 + 3 * Math.sin(u * 2 * Math.PI * 17), shake: 1};
    return {th: 8 + 64 * (1 - Easing.inOut(Easing.cubic)(cl((u - 0.85) / 0.4))), shake: 0};
  }
  return {th: 8 + 1.5 * Math.sin(t * 2.2), shake: 0};
};
const countAt = (s: FigSched, t: number) => s.reps.filter((r) => r.top <= t).length;
const lastTop = (s: FigSched, t: number) => s.reps.filter((r) => r.top <= t).pop()?.top ?? -10;

const Figure: React.FC<{f: Fig; t: number; glow: number}> = ({f, t, glow}) => {
  const s = R.figs[f.id];
  const {th, shake} = armAt(s, t);
  const jx = shake ? 3 * Math.sin(t * 2 * Math.PI * 19) : 0;
  const breathe = 2 * Math.sin(t * 2.2 + f.cx);
  const ox = f.cx - 40 + jx;
  const P2 = (x: number, y: number): [number, number] => [ox + x, FEET + y];
  const head = P2(4, -395 + breathe * 0.5);
  const neck = P2(2, -356 + breathe * 0.5);
  const sh = P2(0, -342 + breathe * 0.5);
  const hip = P2(-4, -190);
  const knA = P2(10, -96);
  const anA = P2(2, 0);
  const knB = P2(-6, -96);
  const anB = P2(-20, 0);
  const elbow: [number, number] = [sh[0] + 12, sh[1] + 122];
  const a = (th * Math.PI) / 180;
  const hand: [number, number] = [elbow[0] + 118 * Math.sin(a), elbow[1] + 118 * Math.cos(a)];
  const off = (p: [number, number]): [number, number] => [p[0] - 16, p[1] + 2];
  const line = (p: [number, number], q: [number, number], o = 1, w = 9) => (
    <line x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} stroke={f.color} strokeWidth={w} strokeLinecap="round" opacity={o} />
  );
  const dot = (p: [number, number], r = 8, o = 1) => <circle cx={p[0]} cy={p[1]} r={r} fill="#05060a" stroke={f.color} strokeWidth={4} opacity={o} />;
  const bell = (p: [number, number], o = 1) => (
    <g opacity={o}>
      <circle cx={p[0]} cy={p[1]} r={f.plate} fill="rgba(5,6,10,0.85)" stroke={f.color} strokeWidth={7} />
      <circle cx={p[0]} cy={p[1]} r={f.plate * 0.42} fill="none" stroke={f.color} strokeWidth={4} />
    </g>
  );
  const g = 0.55 + 0.45 * glow;
  return (
    <g style={{filter: `drop-shadow(0 0 ${6 + 6 * glow}px ${f.color}) drop-shadow(0 0 ${18 + 16 * glow}px ${f.color}${glow > 0.5 ? 'cc' : '88'})`}} opacity={g}>
      {/* far arm and leg first, dimmer */}
      {line(off(sh), off(elbow), 0.4)}
      {line(off(elbow), off(hand), 0.4)}
      {bell(off(hand), 0.4)}
      {line(hip, knB, 0.5)}
      {line(knB, anB, 0.5)}
      {/* body */}
      {line(neck, hip)}
      {line(hip, knA)}
      {line(knA, anA)}
      {line(anA, [anA[0] + 34, anA[1]], 1, 8)}
      {line(anB, [anB[0] + 30, anB[1]], 0.5, 8)}
      <circle cx={head[0]} cy={head[1]} r={32} fill="#05060a" stroke={f.color} strokeWidth={8} />
      {/* near arm: the upper arm stays still, the elbow hinges */}
      {line(sh, elbow)}
      {line(elbow, hand)}
      {bell(hand)}
      {[neck, sh, elbow, hand, hip, knA, anA].map((p, i) => <React.Fragment key={i}>{dot(p, i === 3 ? 7 : 8)}</React.Fragment>)}
    </g>
  );
};

// ── background: near-black, soft colour light, a perspective grid floor
const HORIZON = 1000;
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
const Title: React.FC<{lines: [string, string, number][]; o: number; top?: number}> = ({lines, o, top = 260}) =>
  o <= 0.01 ? null : (
    <div style={{position: 'absolute', left: 30, right: 30, top, textAlign: 'center', fontFamily: COND, fontWeight: 800, lineHeight: 0.95, color: '#fff', textShadow: SHADOW, opacity: o, transform: `translateY(${(1 - o) * 16}px)`, textTransform: 'uppercase'}}>
      {lines.map(([txt, col, size], i) => <div key={i} style={{fontSize: size, color: col}}>{txt}</div>)}
    </div>
  );

const Card: React.FC<{top: number; height: number; border: string; o: number; children: React.ReactNode}> = ({top, height, border, o, children}) =>
  o <= 0.01 ? null : (
    <div style={{position: 'absolute', left: 60, right: 60, top, height, borderRadius: 30, background: 'rgba(8,10,20,0.92)', border: `3px solid ${border}`, opacity: o, transform: `scale(${0.96 + 0.04 * o})`, boxShadow: '0 30px 80px rgba(0,0,0,0.6)', overflow: 'hidden'}}>
      {children}
    </div>
  );

const Bars: React.FC<{t: number; at: number; values: number[]; header: string; o: number}> = ({t, at, values, header, o}) => (
  <Card top={610} height={500} border="rgba(160,185,255,0.25)" o={o}>
    <div style={{position: 'absolute', left: 44, top: 30, fontFamily: COND, fontWeight: 700, fontSize: 46, letterSpacing: '0.06em', color: 'rgba(222,230,255,0.9)'}}>{header}</div>
    {FIGS.map((f, i) => {
      const k = k01(t, at + i * C.barStagger, at + i * C.barStagger + 0.7, Easing.out(Easing.cubic));
      const y = 130 + i * 118;
      return (
        <React.Fragment key={f.id}>
          <div style={{position: 'absolute', left: 44, top: y + 4, fontFamily: COND, fontWeight: 800, fontSize: 56, color: f.color}}>{f.tag}</div>
          <div style={{position: 'absolute', left: 270, right: 44, top: y + 6, height: 62, borderRadius: 14, background: 'rgba(255,255,255,0.07)'}} />
          <div style={{position: 'absolute', left: 270, top: y + 6, height: 62, width: 646 * values[i] * k, borderRadius: 14, background: f.color, boxShadow: `0 0 26px ${f.color}99`}} />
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

export const HeavyMediumLight: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  // phases
  const spotIdx = t >= T.spot[0] && t < T.spot[3] ? (t < T.spot[1] ? 0 : t < T.spot[2] ? 1 : 2) : -1;
  const kTake = win(t, T.take, T.cta, 0.18);
  const kCta = k01(t, T.cta, T.cta + 0.3);
  const hideFigUi = k01(t, T.res, T.res + 0.25); // tags, pills and counters stay hidden from the results to the end
  const figDim = 0.8 * hideFigUi * (1 - kCta); // figures dim behind the cards, back for the CTA
  const spotK = (i: number) => (spotIdx < 0 ? 1 : spotIdx === i ? 1 : 0.22);
  const spotEase = win(t, T.spot[0] - 0.1, T.spot[3], 0.2);

  return (
    <AbsoluteFill style={{background: '#05060a', overflow: 'hidden'}}>
      <Background t={t} />
      {/* floor glows */}
      {FIGS.map((f, i) => (
        <div key={f.id} style={{position: 'absolute', left: f.cx - 170, top: FEET - 40, width: 300, height: 80, borderRadius: '50%', background: `radial-gradient(ellipse, ${f.color}55, ${f.color}00 70%)`, opacity: (1 - figDim) * (1 - spotEase + spotEase * spotK(i))}} />
      ))}
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, opacity: 1 - figDim}}>
        {FIGS.map((f, i) => {
          const sk = 1 - spotEase + spotEase * spotK(i);
          const isSpot = spotIdx === i;
          return (
            <g key={f.id} opacity={sk}>
              <Figure f={f} t={t} glow={isSpot ? 1 : 0.35} />
            </g>
          );
        })}
      </svg>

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
                <div style={{marginTop: 8, fontFamily: COND, fontWeight: 700, fontSize: 44, color: '#fff', textShadow: SHADOW, whiteSpace: 'nowrap'}}>{f.range}</div>
                <div style={{height: 64, marginTop: 8}}>
                  {pillK > 0.01 ? (
                    <span style={{display: 'inline-block', padding: '2px 20px', borderRadius: 999, background: 'rgba(5,6,10,0.85)', border: `3px solid ${f.color}`, color: '#fff', fontFamily: COND, fontWeight: 800, fontSize: 44, letterSpacing: '0.06em', opacity: cl(pillK), transform: `scale(${pillK})`}}>FAILURE</span>
                  ) : null}
                </div>
                <div style={{position: 'absolute', left: 0, right: 0, top: FEET - TAG_Y + 12, fontFamily: COND, fontWeight: 800, color: f.color, textShadow: `0 0 24px ${f.color}88, ${SHADOW}`, lineHeight: 1}}>
                  <span style={{display: 'inline-block', fontSize: 104, transform: `scale(${bump})`}}>{n}</span>
                  <span style={{fontSize: 44, marginLeft: 10, color: '#fff'}}>REPS</span>
                </div>
              </div>
            );
          })
        : null}

      {/* ── HOOK: fully on screen from frame 0 */}
      <Title o={1 - k01(t, T.failure - 0.2, T.failure)} lines={[['HEAVY OR LIGHT', '#fff', 124], ['WEIGHTS?', GREEN, 124], ['28 STUDIES · 747 PEOPLE', '#fff', 60]]} />
      {/* ── all to failure */}
      <Title o={win(t, T.failure, T.spot[0] - 0.05, 0.18)} lines={[['ALL 3 TRAINED', '#fff', 124], ['TO FAILURE', RED, 124]]} />
      {/* ── spotlights */}
      {FIGS.map((f, i) => (
        <Title key={f.id} o={win(t, T.spot[i], T.spot[i + 1] - 0.02, 0.15)} lines={[[f.tag, f.color, 150], [f.range, '#fff', 66]]} />
      ))}
      {/* ── results */}
      <Title o={win(t, T.res, T.strength, 0.2)} lines={[['MUSCLE GROWTH:', '#fff', 108], ['SAME ✅', GREEN, 132]]} />
      <Title o={win(t, T.strength, T.take, 0.15)} lines={[['STRENGTH:', '#fff', 108], ['HEAVY WINS 🏆', RED, 132]]} />
      <Bars t={t} at={C.muscleBars} values={[0.9, 0.9, 0.9]} header="RESULT 1 · MUSCLE SIZE" o={win(t, T.res, T.strength, 0.2)} />
      <Bars t={t} at={C.strengthBars} values={[0.94, 0.87, 0.6]} header="RESULT 2 · STRENGTH" o={win(t, T.strength, T.take, 0.15)} />
      {/* ── takeaway */}
      <Card top={300} height={400} border={GREEN} o={kTake}>
        <div style={{position: 'absolute', left: 0, right: 0, top: 50, textAlign: 'center', fontFamily: COND, fontWeight: 800, lineHeight: 1.02}}>
          <div style={{fontSize: 92, color: '#fff'}}>GOAL = <span style={{color: GREEN}}>MUSCLE</span></div>
          <div style={{fontSize: 70, color: '#fff', marginTop: 24}}>→ ANY WEIGHT,</div>
          <div style={{fontSize: 70, color: '#fff'}}>CLOSE TO FAILURE</div>
        </div>
      </Card>
      <Card top={740} height={330} border={RED} o={kTake * k01(t, C.goal2, C.goal2 + 0.25)}>
        <div style={{position: 'absolute', left: 0, right: 0, top: 54, textAlign: 'center', fontFamily: COND, fontWeight: 800, lineHeight: 1.02}}>
          <div style={{fontSize: 92, color: '#fff'}}>GOAL = <span style={{color: RED}}>STRENGTH</span></div>
          <div style={{fontSize: 70, color: '#fff', marginTop: 24}}>→ GO HEAVIER</div>
        </div>
      </Card>
      {/* ── CTA */}
      <Title o={kCta} top={270} lines={[['HEAVY OR LIGHT —', '#fff', 112], ['WHAT DO YOU LIFT? 👇', GREEN, 112]]} />
      {t >= T.cta + 0.25 ? <Logo x={540} y={640} k={k01(t, T.cta + 0.25, T.cta + 0.85, (x) => x)} scale={0.55} /> : null}

      {/* captions + source line */}
      <Captions words={CAP_WORDS} t={t} y={1385} />
      <div style={{position: 'absolute', left: 40, right: 40, top: 1576, textAlign: 'center', fontFamily: BRAND.body, fontWeight: 600, fontSize: 32, lineHeight: 1.15, color: 'rgba(222,230,255,0.82)', textShadow: SHADOW}}>
        Lopez et al., 2021 · Med Sci Sports Exerc
        <br />
        28 studies, 747 adults
      </div>
      <Audio src={staticFile('gcf/loads/mix.wav')} />
    </AbsoluteFill>
  );
};
