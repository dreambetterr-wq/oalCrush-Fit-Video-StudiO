import React from 'react';
import {AbsoluteFill, Audio, continueRender, delayRender, Easing, Img, staticFile, useCurrentFrame} from 'remotion';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/barlow-condensed/800.css';
import {Logo} from '../../../reels/kit';
import {BRAND} from '../../brand';
import {Captions} from '../../mograph';
import VO from './vo-v2.json';
import SETS from './sets-v2.json';

/**
 * V2 of RestOneVsThree.tsx (unchanged): 2 squats per set at 0.78 s each, both lifters in sync; no live count, the
 * set result pops under the feet when each set ends (10/8/6 vs 10/10/9, example reps); 1.5 s rests with big timers
 * (220 px) between the tags and the heads, counting up to 1:00 and 3:00 and ending together; tags always visible;
 * "LESS REST / FEWER REPS" title from 3 s to 8 s; the result rows on "strength" (11.0 s) and "muscle" (12.2 s), both on
 * screen until 15.2 s, the next cards after. The mannequins are smaller (about 740 px tall) to make room for the
 * timers above the heads. Voice vo-v2.json, schedule sets-v2.json, sound gcf/rest-v2/mix.wav.
 *
 * V1: GoalCrush Fit "Rest 1 min vs 3 min" (science reel, 20 s, 1080×1920, 30 fps), on the heavy-medium-light V3 template
 * (background, fonts, tags, counters, captions, cards, voice, export, nearest-frame retiming, no frame blending).
 *
 * Two copies of the MoveKit "Barbell Squat" clip (public/gcf/movekit/barbell-squat/, the keyed frames of the
 * deep-vs-half-squat reels, unmodified): LEFT red "1 MIN REST", RIGHT green "3 MIN REST". Both squat from frame 0;
 * three sets in fast motion with sped-up rest countdowns (1:00 / 3:00) above the heads; example reps 10/8/6 vs
 * 10/10/9. Each rep plays one real squat of the clip (frame 0 → 74 at the bottom → 100 standing), re-timed by picking
 * the nearest clip frame only; the counter ticks when the lifter is back up. Schedule: sets.json
 * (scripts/gcf/rest/build-audio-rest.py), voice: build-vo-rest.py.
 *
 * Claims: Schoenfeld et al. 2016, J Strength Cond Res: 21 resistance-trained men, 8 weeks, 3 min rest gave more
 * strength and more muscle (anterior thigh) than 1 min. The bars are schematic ("Bars not to scale"), with a small
 * muscle gap.
 */

const FPS = 30;
export const REST_V2_SECONDS = 20.8;
const COND = '"Barlow Condensed", "Outfit", sans-serif';
const RED = '#FF3B3B';
const GREEN = '#8CF24A';
const SHADOW = '0 6px 30px rgba(0,0,0,0.85)';

// ── timing
type Ph = {id: string; text: string; start: number; end: number; words: {text: string; start: number; end: number}[]};
const PH = (VO as unknown as {phrases: Ph[]}).phrases;
const P = (id: string) => PH.find((p) => p.id === id)!;
const KEYS = new Set(['one', 'minute', 'three', 'rest', 'gains', 'little', 'lose', 'reps', 'trained', 'eight', 'weeks', 'won', 'strength', 'muscle', 'big', 'two', 'minutes', 'follow', 'study']);
const CAP_WORDS = PH.flatMap((p, line) => p.words.map((w, i) => ({
  text: p.text.split(/\s+/)[i] ?? w.text, start: w.start, end: PH[line + 1] ? Math.min(w.end, PH[line + 1].start - 0.08 - 0.45 - 0.02) : w.end, line,
  key: KEYS.has(w.text.toLowerCase().replace(/[^a-z]/g, '')),
})));
type Rep = {start: number; end: number};
type Side = {sets: {start: number; end: number; reps: Rep[]; result: number}[]; rests: {start: number; end: number; seconds: number}[]};
const D = SETS as unknown as {sides: Record<'left' | 'right', Side>; cues: {study: number; result: number; rowStrength: number; rowMuscle: number; resultEnd: number; advice: number; advice2: number; cta: number}};
const C = D.cues;

// ── helpers
const cl = (v: number) => Math.min(1, Math.max(0, v));
const k01 = (t: number, a: number, b: number, e = Easing.out(Easing.cubic)) => e(cl((t - a) / (b - a)));
const win = (t: number, a: number, b: number, d = 0.2) => Math.min(k01(t, a, a + d), 1 - k01(t, b - d, b, Easing.in(Easing.cubic)));

// ── the two lifters
type Lift = {id: 'left' | 'right'; color: string; tag: string; left: number; cx: number};
const MS = 0.718; // smaller than V1 (0.86) so the rest timers fit between the tags and the heads
const HEAD_Y = 669;
const IMG_TOP = HEAD_Y - 16 * MS;
const LIFTS: Lift[] = [
  {id: 'left', color: RED, tag: '1 MIN REST', left: 270 - 295 * MS, cx: 270},
  {id: 'right', color: GREEN, tag: '3 MIN REST', left: 810 - 295 * MS, cx: 810},
];
const FEET = IMG_TOP + 1048 * MS;
const TAG_Y = 349;
const TIMER_Y = 429;
const TIMER = 220;
const RESULT_Y = 1424;
const CARD_IN = C.rowStrength - 0.15;

/** clip frame for a side at time t: one real squat per rep (0 → 74 bottom → 100 standing), standing otherwise */
const frameAt = (sd: Side, t: number): number => {
  for (const st of sd.sets) {
    for (const r of st.reps) {
      if (t >= r.start && t < r.end) {
        const u = (t - r.start) / (r.end - r.start);
        return u < 0.6 ? 74 * (u / 0.6) : 74 + 26 * ((u - 0.6) / 0.4);
      }
    }
  }
  // standing between sets and after the last set: the clip's own standing pause (100 → 131), held at its end
  const lastEnd = [...sd.sets].reverse().find((s) => s.end <= t)?.end ?? 0;
  return Math.min(131, 100 + (t - lastEnd) * 30);
};
const Lifter: React.FC<{l: Lift; t: number}> = ({l, t}) => {
  const id = String(Math.round(frameAt(D.sides[l.id], t))).padStart(3, '0');
  return (
    <div style={{position: 'absolute', left: l.left, top: IMG_TOP, width: 589 * MS, height: 1064 * MS, filter: `drop-shadow(0 0 4px ${l.color}) drop-shadow(0 0 16px ${l.color}99)`}}>
      <Img src={staticFile(`gcf/movekit/barbell-squat/f${id}.webp`)} style={{position: 'absolute', inset: 0, width: '100%', height: '100%'}} />
    </div>
  );
};

/** big rest timer between the tag and the head: counts up to 1:00 (left) or 3:00 (right), sped up */
const Timer: React.FC<{l: Lift; t: number}> = ({l, t}) => {
  const r = D.sides[l.id].rests.find((x) => t >= x.start - 0.1 && t < x.end + 0.15);
  if (!r) return null;
  const u = cl((t - r.start) / (r.end - r.start));
  const sec = Math.floor(r.seconds * u + 1e-6);
  const txt = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  const o = k01(t, r.start - 0.1, r.start + 0.05) * (1 - k01(t, r.end + 0.02, r.end + 0.15));
  const R0 = 96;
  const circ = 2 * Math.PI * R0;
  return (
    <div style={{position: 'absolute', left: l.cx - TIMER / 2, top: TIMER_Y, width: TIMER, height: TIMER, opacity: o, transform: `scale(${0.9 + 0.1 * o})`}}>
      <svg width={TIMER} height={TIMER} style={{position: 'absolute', inset: 0}}>
        <circle cx={110} cy={110} r={R0} fill="rgba(5,6,10,0.88)" stroke="rgba(255,255,255,0.14)" strokeWidth={16} />
        <circle cx={110} cy={110} r={R0} fill="none" stroke={l.color} strokeWidth={16} strokeLinecap="round" strokeDasharray={`${circ * u} ${circ}`} transform="rotate(-90 110 110)" style={{filter: `drop-shadow(0 0 10px ${l.color})`}} />
      </svg>
      <div style={{position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', fontFamily: COND, fontWeight: 800, color: '#fff', lineHeight: 1}}>
        <div style={{fontSize: 76}}>{txt}</div>
        <div style={{fontSize: 30, color: 'rgba(222,230,255,0.8)', marginTop: 4, letterSpacing: '0.08em'}}>REST</div>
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

const Row: React.FC<{t: number; at: number; title: React.ReactNode; red: number; green: number; top: number}> = ({t, at, title, red, green, top}) => {
  const o = k01(t, at - 0.05, at + 0.2);
  if (o <= 0.01) return null;
  const kr = k01(t, at, at + 0.7);
  const kg = k01(t, at + 0.12, at + 0.82);
  const bar = (label: string, col: string, v: number, k: number, y: number) => (
    <>
      <div style={{position: 'absolute', left: 50, top: y, fontFamily: COND, fontWeight: 800, fontSize: 56, lineHeight: 1.1, color: col}}>{label}</div>
      <div style={{position: 'absolute', left: 250, right: 50, top: y + 4, height: 58, borderRadius: 14, background: 'rgba(255,255,255,0.07)'}} />
      <div style={{position: 'absolute', left: 250, top: y + 4, height: 58, width: 600 * v * k, borderRadius: 14, background: col, boxShadow: `0 0 26px ${col}99`}} />
    </>
  );
  return (
    <div style={{position: 'absolute', left: 0, right: 0, top, height: 250, opacity: o}}>
      <div style={{position: 'absolute', left: 50, top: 0, fontFamily: COND, fontWeight: 800, fontSize: 66, color: '#fff', whiteSpace: 'nowrap'}}>{title}</div>
      {bar('1 MIN', RED, red, kr, 92)}
      {bar('3 MIN', GREEN, green, kg, 170)}
    </div>
  );
};

let fontHandle: number | null = null;
if (typeof document !== 'undefined') {
  fontHandle = delayRender('Barlow Condensed');
  Promise.all([document.fonts.load(`800 60px "Barlow Condensed"`), document.fonts.load(`700 60px "Barlow Condensed"`)])
    .then(() => continueRender(fontHandle!))
    .catch(() => continueRender(fontHandle!));
}

export const RestOneVsThreeV2: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  const kRes = win(t, CARD_IN, C.resultEnd, 0.18);
  const kAdv = win(t, C.advice, C.cta, 0.18);
  const kCta = k01(t, C.cta, C.cta + 0.3);
  const hideUi = k01(t, CARD_IN - 0.1, CARD_IN + 0.1); // tags (always visible) and set results until the result card
  const figDim = 0.75 * Math.max(kRes, kAdv, kCta); // mannequins at 25 % behind the cards and the CTA
  const hookO = 1 - k01(t, 2.85, 3.0);

  return (
    <AbsoluteFill style={{background: '#05060a', overflow: 'hidden'}}>
      <Background t={t} />
      {LIFTS.map((l) => (
        <div key={l.id} style={{position: 'absolute', left: l.cx - 200, top: FEET - 50, width: 400, height: 100, borderRadius: '50%', background: `radial-gradient(ellipse, ${l.color}55, ${l.color}00 70%)`, opacity: 1 - figDim}} />
      ))}
      <div style={{position: 'absolute', inset: 0, opacity: 1 - figDim}}>
        {LIFTS.map((l) => <Lifter key={l.id} l={l} t={t} />)}
      </div>

      {/* tags (always visible), set results under the feet (no live count), rest timers */}
      {hideUi < 0.99
        ? LIFTS.map((l) => {
            const sd = D.sides[l.id];
            const done = sd.sets.filter((x) => x.end <= t);
            const last = done[done.length - 1];
            const pop = last ? k01(t, last.end, last.end + 0.25, Easing.out(Easing.back(2.4))) : 0;
            return (
              <div key={l.id} style={{position: 'absolute', left: l.cx - 260, width: 520, top: 0, opacity: 1 - hideUi}}>
                <div style={{position: 'absolute', left: 0, right: 0, top: TAG_Y, textAlign: 'center'}}>
                  <span style={{display: 'inline-block', padding: '4px 26px 2px', borderRadius: 14, background: l.color, color: '#0a0c14', fontFamily: COND, fontWeight: 800, fontSize: 56, lineHeight: 1.1, boxShadow: `0 0 30px ${l.color}66`}}>{l.tag}</span>
                </div>
                {last ? (
                  <div style={{position: 'absolute', left: 0, right: 0, top: RESULT_Y, textAlign: 'center', fontFamily: COND, fontWeight: 800, lineHeight: 1, whiteSpace: 'nowrap', transform: `scale(${pop})`, opacity: cl(pop)}}>
                    <span style={{fontSize: 46, color: '#fff', marginRight: 14}}>SET {done.length}</span>
                    <span style={{fontSize: 92, color: l.color, textShadow: `0 0 24px ${l.color}88, ${SHADOW}`}}>{last.result} REPS</span>
                  </div>
                ) : null}
              </div>
            );
          })
        : null}
      {LIFTS.map((l) => <Timer key={l.id} l={l} t={t} />)}
      {hideUi < 0.99 ? (
        <div style={{position: 'absolute', left: 0, right: 0, top: 1356, textAlign: 'center', fontFamily: COND, fontWeight: 700, fontSize: 42, color: 'rgba(222,230,255,0.85)', textShadow: SHADOW, opacity: 1 - hideUi}}>EXAMPLE REPS</div>
      ) : null}

      {/* ── HOOK: fully on screen from frame 0 */}
      <Title top={150} lh={0.88} o={hookO} lines={[['REST 1 MIN', '#fff', 96], ['OR 3 MIN?', GREEN, 96]]} />
      {/* ── sets */}
      <Title top={150} lh={0.88} o={win(t, 3.0, 8.0, 0.15)} lines={[['LESS REST', '#fff', 96], ['FEWER REPS', RED, 96]]} />
      {/* ── the study */}
      <Title top={150} lh={0.88} o={win(t, 8.0, CARD_IN, 0.15)} lines={[['21 TRAINED MEN', '#fff', 96], ['8 WEEKS', GREEN, 96]]} />
      {/* ── results */}
      <Card top={600} height={680} border="rgba(160,185,255,0.25)" o={kRes}>
        <Row t={t} at={C.rowStrength} title={<>STRENGTH: <span style={{color: GREEN}}>3 MIN WINS 🏆</span></>} red={0.66} green={0.95} top={40} />
        <Row t={t} at={C.rowMuscle} title={<>MUSCLE: <span style={{color: GREEN}}>3 MIN WINS 💪</span></>} red={0.84} green={0.93} top={330} />
        <div style={{position: 'absolute', left: 0, right: 0, bottom: 24, textAlign: 'center', fontFamily: COND, fontWeight: 700, fontSize: 42, color: 'rgba(222,230,255,0.7)'}}>BARS NOT TO SCALE</div>
      </Card>
      <Title top={150} lh={0.88} o={kRes} lines={[['THE RESULT', '#fff', 96]]} />
      {/* ── advice */}
      <Card top={640} height={560} border={GREEN} o={kAdv}>
        <div style={{position: 'absolute', left: 0, right: 0, top: 70, textAlign: 'center', fontFamily: COND, fontWeight: 800, lineHeight: 1.05}}>
          <div style={{fontSize: 92, color: '#fff'}}>BIG LIFTS</div>
          <div style={{fontSize: 92, color: GREEN}}>→ 2–3 MIN</div>
          <div style={{opacity: k01(t, C.advice2, C.advice2 + 0.25), marginTop: 50}}>
            <div style={{fontSize: 70, color: '#fff'}}>SHORT ON TIME?</div>
            <div style={{fontSize: 70, color: RED}}>→ OVER 1 MIN</div>
          </div>
        </div>
      </Card>
      {/* ── CTA */}
      <Title top={150} lh={0.88} o={kCta} lines={[['HOW LONG', '#fff', 96], ['DO YOU REST? 👇', GREEN, 96]]} />
      {t >= C.cta + 0.25 ? <Logo x={540} y={760} k={k01(t, C.cta + 0.25, C.cta + 0.85, (x) => x)} scale={0.8} /> : null}
      {kCta > 0.01 ? (
        <div style={{position: 'absolute', left: 0, right: 0, top: 1040, textAlign: 'center', opacity: k01(t, C.cta + 0.4, C.cta + 0.7)}}>
          <span style={{display: 'inline-block', padding: '12px 40px', borderRadius: 999, background: '#fff', color: '#0a0c14', fontFamily: COND, fontWeight: 800, fontSize: 64}}>FOLLOW FOR 1 STUDY A DAY</span>
        </div>
      ) : null}

      {/* captions + source line */}
      <Captions words={CAP_WORDS} t={t} y={1530} />
      <div style={{position: 'absolute', left: 40, right: 40, top: 1644, textAlign: 'center', fontFamily: BRAND.body, fontWeight: 600, fontSize: 30, color: 'rgba(222,230,255,0.82)', textShadow: SHADOW}}>
        Schoenfeld et al., 2016 · J Strength Cond Res
      </div>
      <Audio src={staticFile('gcf/rest-v2/mix.wav')} />
    </AbsoluteFill>
  );
};
