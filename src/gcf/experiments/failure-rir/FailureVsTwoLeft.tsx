import React from 'react';
import {AbsoluteFill, Audio, continueRender, delayRender, Easing, Img, staticFile, useCurrentFrame} from 'remotion';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/barlow-condensed/800.css';
import {Logo} from '../../../reels/kit';
import {BRAND} from '../../brand';
import {Captions} from '../../mograph';
import VO from './vo.json';
import SETS from './sets.json';

/**
 * GoalCrush Fit "Failure vs 2 reps left" (science reel, 25 s, 1080×1920, 30 fps), on the heavy-medium-light V3 template
 * (background, fonts, tags, counters, captions, cards, voice, export, nearest-frame retiming, no frame blending).
 *
 * Two copies of the MoveKit "Barbell Squat" clip (public/gcf/movekit/barbell-squat/, unmodified): LEFT red "TO FAILURE",
 * RIGHT green "2 REPS LEFT". Both are mid-set at frame 0 with the counters at 4; each rep plays one real squat of the
 * clip (0 → 74 bottom → 100 standing), 0.8 s or slower, picking the nearest clip frame only. RIGHT stops at 10 (STOP),
 * LEFT grinds to 12 (FAILURE) with a slight shake. Schedule: sets.json (scripts/gcf/failure/build-audio-failure.py),
 * voice: vo.json (build-vo-failure.py).
 *
 * Claims: Refalo et al. 2024, J Sports Sci 42(1):85-101: 18 resistance-trained adults, 8 weeks, failure vs 1-2 reps in
 * reserve; quadriceps thickness +0.181 cm vs +0.182 cm; more repetition and velocity loss (acute fatigue) to failure.
 * The fatigue bars are schematic ("Bars not to scale").
 */

const FPS = 30;
export const FAILURE_SECONDS = 25;
const COND = '"Barlow Condensed", "Outfit", sans-serif';
const RED = '#FF3B3B';
const GREEN = '#8CF24A';
const SHADOW = '0 6px 30px rgba(0,0,0,0.85)';

type W = {text: string; start: number; end: number};
type Ph = {id: string; text: string; start: number; end: number; words: W[]};
const PH = (VO as unknown as {phrases: Ph[]}).phrases;
const KEYS = new Set(['really', 'failure', 'all', 'way', 'stops', 'two', 'reps', 'short', 'trained', 'eight', 'weeks', 'muscle', 'identical', 'more', 'fatigue', 'push', 'hard', 'one', 'tank', 'team', 'left']);
const CAP_WORDS = PH.flatMap((p, line) => p.words.map((w, i) => ({
  text: p.text.split(/\s+/)[i] ?? w.text, start: w.start, end: PH[line + 1] ? Math.min(w.end, PH[line + 1].start - 0.08 - 0.45 - 0.02) : w.end, line,
  key: KEYS.has(w.text.toLowerCase().replace(/[^a-z]/g, '')),
})));
type Rep = {n: number; start: number; end: number; grind: boolean};
type Side = {reps: Rep[]; stop: number; final: number};
const D = SETS as unknown as {sides: Record<'left' | 'right', Side>; cues: {reps: number; study: number; muscle: number; fatigue: number; advice: number; cta: number}; startCount: number};
const C = D.cues;

// ── helpers
const cl = (v: number) => Math.min(1, Math.max(0, v));
const k01 = (t: number, a: number, b: number, e = Easing.out(Easing.cubic)) => e(cl((t - a) / (b - a)));
const win = (t: number, a: number, b: number, d = 0.2) => Math.min(k01(t, a, a + d), 1 - k01(t, b - d, b, Easing.in(Easing.cubic)));

// ── the two lifters (same placement as the rest-time reel)
type Lift = {id: 'left' | 'right'; color: string; tag: string; pill: string; left: number; cx: number};
const MS = 0.86;
const IMG_TOP = 470 - 16 * MS; // head at y 470 when standing
const LIFTS: Lift[] = [
  {id: 'left', color: RED, tag: 'TO FAILURE', pill: 'FAILURE', left: 10 - 18 * MS, cx: 248},
  {id: 'right', color: GREEN, tag: '2 REPS LEFT', pill: 'STOP', left: 555 - 18 * MS, cx: 793},
];
const FEET = IMG_TOP + 1048 * MS;
const TAG_Y = 384;
const COUNTER_Y = 1376;

/** clip frame at time t: one real squat per rep (0 → 74 bottom → 100 standing); grinding reps rise slower */
const frameAt = (sd: Side, t: number): number => {
  for (const r of sd.reps) {
    if (t >= r.start && t < r.end) {
      const u = (t - r.start) / (r.end - r.start);
      const down = r.grind ? 0.38 : 0.5;
      return u < down ? 74 * (u / down) : 74 + 26 * ((u - down) / (1 - down));
    }
  }
  return Math.min(131, 100 + (t - sd.stop) * 30); // standing after the set: the clip's own standing pause, held
};
const countAt = (sd: Side, t: number) => sd.reps.filter((r) => r.end <= t).pop()?.n ?? D.startCount;
const lastTick = (sd: Side, t: number) => sd.reps.filter((r) => r.end <= t).pop()?.end ?? -10;
/** slight shake on the grinding reps (failure side only), strongest on the way up */
const shakeAt = (sd: Side, t: number) => {
  const r = sd.reps.find((x) => x.grind && t >= x.start && t < x.end);
  if (!r) return 0;
  const u = (t - r.start) / (r.end - r.start);
  const f = Math.round(t * FPS);
  return (r.n === sd.final ? 4 : 2.5) * k01(u, 0.3, 0.55) * (1 - k01(u, 0.92, 1)) * (f % 2 ? 1 : -1);
};

const Lifter: React.FC<{l: Lift; t: number}> = ({l, t}) => {
  const sd = D.sides[l.id];
  const id = String(Math.round(frameAt(sd, t))).padStart(3, '0');
  return (
    <div style={{position: 'absolute', left: l.left + shakeAt(sd, t), top: IMG_TOP, width: 589 * MS, height: 1064 * MS, filter: `drop-shadow(0 0 4px ${l.color}) drop-shadow(0 0 16px ${l.color}99)`}}>
      <Img src={staticFile(`gcf/movekit/barbell-squat/f${id}.webp`)} style={{position: 'absolute', inset: 0, width: '100%', height: '100%'}} />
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

/** result row: a title, then two labelled bars with an optional value at the end */
const Bars: React.FC<{t: number; at: number; title: React.ReactNode; rows: [string, string, number, string?][]}> = ({t, at, title, rows}) => {
  const o = k01(t, at - 0.05, at + 0.2);
  if (o <= 0.01) return null;
  return (
    <div style={{position: 'absolute', inset: 0, opacity: o}}>
      <div style={{position: 'absolute', left: 0, right: 0, top: 44, textAlign: 'center', fontFamily: COND, fontWeight: 800, fontSize: 64, color: '#fff', whiteSpace: 'nowrap'}}>{title}</div>
      {rows.map(([label, col, v, val], i) => {
        const k = k01(t, at + 0.1 + 0.12 * i, at + 0.8 + 0.12 * i);
        const y = 150 + i * 150;
        return (
          <React.Fragment key={label}>
            <div style={{position: 'absolute', left: 50, top: y, fontFamily: COND, fontWeight: 800, fontSize: 50, lineHeight: 1, color: col}}>{label}</div>
            <div style={{position: 'absolute', left: 50, top: y + 58, width: 560, height: 56, borderRadius: 14, background: 'rgba(255,255,255,0.07)'}} />
            <div style={{position: 'absolute', left: 50, top: y + 58, width: 560 * v * k, height: 56, borderRadius: 14, background: col, boxShadow: `0 0 26px ${col}99`}} />
            {val ? <div style={{position: 'absolute', left: 630, top: y + 56, fontFamily: COND, fontWeight: 800, fontSize: 58, lineHeight: 1, color: '#fff', opacity: k01(t, at + 0.5, at + 0.8)}}>{val}</div> : null}
          </React.Fragment>
        );
      })}
    </div>
  );
};
const Small: React.FC<{children: React.ReactNode}> = ({children}) => (
  <div style={{position: 'absolute', left: 0, right: 0, bottom: 26, textAlign: 'center', fontFamily: COND, fontWeight: 700, fontSize: 42, color: 'rgba(222,230,255,0.75)'}}>{children}</div>
);

let fontHandle: number | null = null;
if (typeof document !== 'undefined') {
  fontHandle = delayRender('Barlow Condensed');
  Promise.all([document.fonts.load(`800 60px "Barlow Condensed"`), document.fonts.load(`700 60px "Barlow Condensed"`)])
    .then(() => continueRender(fontHandle!))
    .catch(() => continueRender(fontHandle!));
}

export const FailureVsTwoLeft: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  const kM = win(t, C.muscle, C.fatigue, 0.18);
  const kF = win(t, C.fatigue, C.advice, 0.18);
  const kAdv = win(t, C.advice, C.cta, 0.18);
  const kCta = k01(t, C.cta, C.cta + 0.3);
  const hideUi = k01(t, C.muscle - 0.1, C.muscle + 0.15); // tags and counters until the first card
  const figDim = 0.75 * Math.max(kM, kF, kAdv, kCta); // mannequins at 25 % behind the cards and the CTA
  const TS = 108;

  return (
    <AbsoluteFill style={{background: '#05060a', overflow: 'hidden'}}>
      <Background t={t} />
      {LIFTS.map((l) => (
        <div key={l.id} style={{position: 'absolute', left: l.cx - 200, top: FEET - 50, width: 400, height: 100, borderRadius: '50%', background: `radial-gradient(ellipse, ${l.color}55, ${l.color}00 70%)`, opacity: 1 - figDim}} />
      ))}
      <div style={{position: 'absolute', inset: 0, opacity: 1 - figDim}}>
        {LIFTS.map((l) => <Lifter key={l.id} l={l} t={t} />)}
      </div>

      {/* tags, counters (+ STOP / FAILURE pill when the set ends) */}
      {hideUi < 0.99
        ? LIFTS.map((l) => {
            const sd = D.sides[l.id];
            const bump = 1 + 0.15 * (1 - k01(t, lastTick(sd, t), lastTick(sd, t) + 0.15));
            const pk = t >= sd.stop ? k01(t, sd.stop, sd.stop + 0.25, Easing.out(Easing.back(2.4))) : 0;
            return (
              <div key={l.id} style={{position: 'absolute', left: l.cx - 260, width: 520, top: 0, opacity: 1 - hideUi}}>
                <div style={{position: 'absolute', left: 0, right: 0, top: TAG_Y, textAlign: 'center'}}>
                  <span style={{display: 'inline-block', padding: '4px 26px 2px', borderRadius: 14, background: l.color, color: '#0a0c14', fontFamily: COND, fontWeight: 800, fontSize: 56, lineHeight: 1.1, boxShadow: `0 0 30px ${l.color}66`}}>{l.tag}</span>
                </div>
                <div style={{position: 'absolute', left: 0, right: 0, top: COUNTER_Y, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 14, fontFamily: COND, fontWeight: 800, color: l.color, textShadow: `0 0 24px ${l.color}88, ${SHADOW}`, lineHeight: 1, whiteSpace: 'nowrap', height: 100}}>
                  <span style={{display: 'inline-block', fontSize: 100, transform: `scale(${bump})`}}>{countAt(sd, t)}</span>
                  <span style={{fontSize: 46, color: '#fff'}}>REPS</span>
                  {pk > 0 ? (
                    <span style={{display: 'inline-block', padding: '6px 20px 3px', borderRadius: 999, background: l.color, color: '#0a0c14', fontSize: 50, textShadow: 'none', boxShadow: `0 0 30px ${l.color}aa`, transform: `scale(${pk})`}}>{l.pill}</span>
                  ) : null}
                </div>
              </div>
            );
          })
        : null}
      {hideUi < 0.99 ? (
        <div style={{position: 'absolute', left: 0, right: 0, top: 1316, textAlign: 'center', fontFamily: COND, fontWeight: 700, fontSize: 42, color: 'rgba(222,230,255,0.85)', textShadow: SHADOW, opacity: 1 - hideUi}}>EXAMPLE REPS</div>
      ) : null}

      {/* ── titles: the top is never empty */}
      <Title top={150} lh={0.88} o={1 - k01(t, C.reps - 0.15, C.reps)} lines={[['STOP TRAINING', '#fff', TS], ['TO FAILURE?', RED, TS]]} />
      <Title top={150} lh={0.88} o={win(t, C.reps, C.study, 0.15)} lines={[['SAME WEIGHT', '#fff', TS], ['DIFFERENT EFFORT', RED, TS]]} />
      <Title top={150} lh={0.88} o={win(t, C.study, C.muscle, 0.15)} lines={[['18 TRAINED LIFTERS', '#fff', TS], ['8 WEEKS', GREEN, TS]]} />
      <Title top={150} lh={0.88} o={win(t, C.muscle, C.advice, 0.15)} lines={[['THE RESULT', '#fff', TS]]} />

      {/* ── result card 1: muscle growth */}
      <Card top={560} height={600} border="rgba(160,185,255,0.25)" o={kM}>
        <Bars t={t} at={C.muscle + 0.25} title={<>MUSCLE GROWTH: <span style={{color: GREEN}}>SAME ✅</span></>} rows={[['FAILURE', RED, 0.97, '0.181 cm'], ['1–2 REPS LEFT', GREEN, 0.97, '0.182 cm']]} />
        <Small>QUAD THICKNESS GAIN</Small>
      </Card>
      {/* ── result card 2: fatigue */}
      <Card top={560} height={600} border="rgba(160,185,255,0.25)" o={kF}>
        <Bars t={t} at={C.fatigue + 0.25} title={<>FATIGUE: <span style={{color: RED}}>FAILURE = MORE 🥵</span></>} rows={[['FAILURE', RED, 0.95], ['1–2 REPS LEFT', GREEN, 0.52]]} />
        <Small>BARS NOT TO SCALE</Small>
      </Card>
      {/* ── advice: the card sits at the top */}
      <Card top={150} height={330} border={GREEN} o={kAdv}>
        <div style={{position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', fontFamily: COND, fontWeight: 800, lineHeight: 1.02}}>
          <div style={{fontSize: 112, color: '#fff'}}>STOP 1–2 REPS</div>
          <div style={{fontSize: 112, color: GREEN}}>BEFORE FAILURE</div>
        </div>
      </Card>
      {/* ── CTA */}
      <Title top={150} lh={0.9} o={kCta} lines={[[<>TEAM <span style={{color: RED}}>FAILURE</span> OR</>, '#fff', 100], ['TEAM 2 REPS LEFT? 👇', GREEN, 100]]} />
      {t >= C.cta + 0.25 ? <Logo x={540} y={760} k={k01(t, C.cta + 0.25, C.cta + 0.85, (x) => x)} scale={0.8} /> : null}
      {kCta > 0.01 ? (
        <div style={{position: 'absolute', left: 0, right: 0, top: 1040, textAlign: 'center', opacity: k01(t, C.cta + 0.4, C.cta + 0.7)}}>
          <span style={{display: 'inline-block', padding: '12px 36px', borderRadius: 999, background: '#fff', color: '#0a0c14', fontFamily: COND, fontWeight: 800, fontSize: 58}}>FOLLOW FOR MORE FITNESS SCIENCE</span>
        </div>
      ) : null}

      {/* captions + source line */}
      <Captions words={CAP_WORDS} t={t} y={1520} />
      <div style={{position: 'absolute', left: 40, right: 40, top: 1640, textAlign: 'center', fontFamily: BRAND.body, fontWeight: 600, fontSize: 30, color: 'rgba(222,230,255,0.82)', textShadow: SHADOW}}>
        Refalo et al., 2024 · J Sports Sci
      </div>
      <Audio src={staticFile('gcf/failure/mix.wav')} />
    </AbsoluteFill>
  );
};
