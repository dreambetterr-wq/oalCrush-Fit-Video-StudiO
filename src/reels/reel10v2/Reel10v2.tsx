/**
 * Reel #10 v2 — "HOW FAR TO RUN TO BURN 1 KG OF FAT?" (≈43 s, 1080×1920, 30 fps). Story: THE ROAD (see
 * story.ts). One scene = one layer group, unmounted once its exit is done; inside a scene each beat exits
 * before the next one enters. Text ≥ 44 px, inside x < 950 and y < 1536 (app UI safe zone).
 */
import React from 'react';
import {AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Captions, Logo} from '../kit';
import {Road3D} from './Road3D';
import {ACC, backOut, bez, C, clamp01, E, EMPH, IN, landPop, lin, OUT, outQuart, S, sceneAt, type SceneId, SECONDS, smooth, STAGGER, T, w} from './story';

const W = 1080;
const fmt = (v: number, d = 0) => Math.max(0, v).toLocaleString('en-US', {minimumFractionDigits: d, maximumFractionDigits: d});
/**
 * Motion system (motion-design skill), the same everywhere: entrances decelerate (MD3 emphasized) over 8
 * frames, exits accelerate over 6 frames and end before the next beat enters, supporting elements follow
 * the hero 0.1 s later, counters run fast → slow (quartic out), land with a small pop and then hold
 * ≥ 0.5 s before the voice says the number. Nothing on screen moves linearly.
 */
/** beat envelope: eased in over IN, eased out over OUT, 0 outside [a, b] (→ unmounted) */
const beat = (t: number, a: number, b: number) => (t < a || t >= b ? 0 : Math.min(EMPH(lin(t, a, a + IN)), 1 - ACC(lin(t, b - OUT, b))));
/** counter value: 0 → `to` over [a, b] (fast start, slow end), exact at b */
const count = (t: number, a: number, b: number, to: number) => (t >= b ? to : to * outQuart(lin(t, a, b)));
/** settle with a small overshoot (cans dropping in, posts rising) */
const BOUNCE = bez(0.175, 0.885, 0.32, 1.275);
/** every counter lands this long before its number is spoken */
const HOLD = 0.5;

// ── building blocks ──
/** headline: its lines enter one after the other (STAGGER), all leave together */
const Head: React.FC<{t: number; a: number; b: number; lines: React.ReactNode[]; top?: number; size?: number}> = ({t, a, b, lines, top = 170, size = 84}) =>
  beat(t, a, b) <= 0 ? null : (
    <div style={{position: 'absolute', left: 70, right: 140, top, font: `800 ${size}px/1.04 ${C.font}`, letterSpacing: -1, textTransform: 'uppercase', color: C.white}}>
      {lines.map((l, i) => {
        const k = beat(t, a + i * STAGGER, b);
        return (
          <div key={i} style={{opacity: k, transform: `translateY(${(1 - k) * 28}px)`}}>
            {l}
          </div>
        );
      })}
    </div>
  );
/** static headline (cover) */
const HeadStill: React.FC<{lines: React.ReactNode[]; top?: number; size?: number}> = ({lines, top = 170, size = 84}) => (
  <div style={{position: 'absolute', left: 70, right: 140, top, font: `800 ${size}px/1.04 ${C.font}`, letterSpacing: -1, textTransform: 'uppercase', color: C.white}}>
    {lines.map((l, i) => (
      <div key={i}>{l}</div>
    ))}
  </div>
);
const Lime: React.FC<{children: React.ReactNode}> = ({children}) => <span style={{color: C.lime}}>{children}</span>;
const Line: React.FC<{k: number; y: number; children: React.ReactNode; size?: number; color?: string; x?: number; pop?: number}> = ({k, y, children, size = 56, color = C.white, x = W * 0.44, pop = 0}) =>
  k <= 0 ? null : (
    <div style={{position: 'absolute', left: x, top: y, transform: `translate(-50%, -50%) translateY(${(1 - k) * 18}px) scale(${(0.92 + 0.08 * k) * (1 + pop)})`, opacity: k, whiteSpace: 'nowrap', color, font: `800 ${size}px/1 ${C.font}`, letterSpacing: -0.5, textShadow: '0 4px 20px rgba(0,0,0,0.85)'}}>
      {children}
    </div>
  );
const Unit: React.FC<{children: string; size: number}> = ({children, size}) => <span style={{fontSize: Math.max(44, size * 0.36), color: C.white, marginLeft: 12, letterSpacing: 0}}>{children}</span>;
const Chip: React.FC<{k: number; x: number; y: number; children: React.ReactNode; size?: number; solid?: boolean; pulse?: number}> = ({k, x, y, children, size = 52, solid, pulse = 0}) =>
  k <= 0 ? null : (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        transform: `translate(-50%, -50%) scale(${(0.7 + 0.3 * backOut(clamp01(k), 2)) * (1 + 0.06 * pulse)})`,
        opacity: clamp01(k * 1.5),
        padding: '14px 28px',
        borderRadius: 18,
        border: `4px solid ${C.lime}`,
        background: solid ? C.lime : 'rgba(18,19,21,0.88)',
        color: solid ? '#0f1011' : C.lime,
        font: `800 ${size}px/1 ${C.font}`,
        whiteSpace: 'nowrap',
      }}
    >
      {children}
    </div>
  );

/** sweet-drink can with a straw (the only food in the reel) */
/** `enter` 0→1 = raw drop-in progress (falls from above, settles with a small bounce); `alpha` = exit envelope */
const Can: React.FC<{x: number; y: number; s?: number; enter?: number; alpha?: number; crossed?: number}> = ({x, y, s = 1, enter = 1, alpha = 1, crossed = 0}) => {
  const o = Math.min(EMPH(clamp01(enter * 3)), alpha);
  if (o <= 0) return null;
  const e = BOUNCE(enter);
  return (
    <svg style={{position: 'absolute', left: x - 80 * s, top: y - 140 * s, opacity: o, transform: `translateY(${(1 - e) * -90 * s}px) scale(${0.9 + 0.1 * e})`, transformOrigin: '50% 100%'}} width={160 * s} height={280 * s} viewBox="0 0 160 280">
      <line x1={98} y1={60} x2={124} y2={4} stroke={C.lime} strokeWidth={10} strokeLinecap="round" />
      <rect x={22} y={50} width={116} height={222} rx={22} fill="#e04a3f" />
      <ellipse cx={80} cy={56} rx={56} ry={14} fill="#f2f2f2" />
      <ellipse cx={80} cy={56} rx={40} ry={8} fill="#cfcfcf" />
      <rect x={22} y={120} width={116} height={64} fill="#ffffff" opacity={0.92} />
      <path d="M38 152 q 21 -18 42 0 t 42 0" fill="none" stroke="#e04a3f" strokeWidth={8} strokeLinecap="round" />
      <rect x={40} y={78} width={14} height={30} rx={7} fill="#ffffff" opacity={0.35} />
      {crossed > 0 ? (
        <g stroke={C.lime} strokeWidth={14} strokeLinecap="round">
          <line x1={10} y1={40} x2={10 + 140 * Math.min(1, crossed * 2)} y2={40 + 230 * Math.min(1, crossed * 2)} />
          {crossed > 0.5 ? <line x1={150} y1={40} x2={150 - 140 * Math.min(1, (crossed - 0.5) * 2)} y2={40 + 230 * Math.min(1, (crossed - 0.5) * 2)} /> : null}
        </g>
      ) : null}
    </svg>
  );
};

/** a lime block of fat with its label */
const FatBlock: React.FC<{k: number; x: number; y: number}> = ({k, x, y}) =>
  k <= 0 ? null : (
    <div style={{position: 'absolute', left: x, top: y, transform: `translate(-50%, -50%) translateY(${(1 - k) * -60}px)`, opacity: k}}>
      <svg width={210} height={180} viewBox="0 0 210 180">
        <path d="M20 60 L105 20 L190 60 L105 100 Z" fill="#d8ff8a" />
        <path d="M20 60 L105 100 L105 170 L20 130 Z" fill={C.lime} />
        <path d="M190 60 L105 100 L105 170 L190 130 Z" fill="#8fd12a" />
      </svg>
      <div style={{textAlign: 'center', marginTop: 8, color: C.white, font: `800 46px/1 ${C.font}`}}>1 KG FAT</div>
    </div>
  );

// ── scenes ──
const Hook: React.FC<{t: number}> = ({t}) => {
  const end = S(2) - 0.1;
  const flip = 1.8;
  // the "searching" counter: races up fast and keeps slowing (quartic out); it never lands, it exits into "? KM"
  const km = 999.9 * outQuart(lin(t, 0, 4));
  return (
    <>
      <Head t={t} a={-1} b={end} lines={['How far to run', 'to burn 1 kg', <Lime key="l">of fat?</Lime>]} />
      {t < flip ? (
        <Line k={beat(t, -1, flip)} y={530} x={280} size={96} color={C.lime}>
          {fmt(km, 1)}
          <Unit size={96}>km</Unit>
        </Line>
      ) : (
        <Chip k={beat(t, flip, end)} x={250} y={530} size={72}>
          ? KM
        </Chip>
      )}
    </>
  );
};

const Loop: React.FC<{t: number}> = ({t}) => {
  const a = S(2) - 0.1, b = S(3) - 0.1, c = S(4) - 0.15;
  return (
    <>
      <Head t={t} a={a} b={b - 0.05} lines={['The answer', <Lime key="l">will surprise you</Lime>]} />
      <Head t={t} a={b} b={c} lines={['Stay for', <Lime key="l">the easy way 👇</Lime>]} />
    </>
  );
};

const STEP = 0.36; // one footfall of the run
const Math_: React.FC<{t: number}> = ({t}) => {
  const a = S(4) - 0.15;
  const b = S(5) - 0.1; // 70 kcal/km
  const c = E(5) + 0.05; // zoom-out: 110 km
  const d = S(7) - 0.1;
  const kcalEnd = w(4, '7,700') - HOLD - 0.05;
  const kmEnd = w(6, '110') - HOLD - 0.05; // lands with the camera, then holds
  const step = ((t - b) % STEP) / STEP;
  return (
    <>
      {/* A: 1 kg of fat = 7,700 kcal — block first, counter 0.1 s later */}
      {(() => {
        if (beat(t, a, b - 0.05) <= 0) return null;
        return (
          <>
            <FatBlock k={beat(t, a, b - 0.05)} x={W * 0.44} y={440} />
            <Line k={beat(t, a + STAGGER, b - 0.05)} y={680} size={104} color={C.lime} pop={landPop(t, kcalEnd, 0.08)}>
              {fmt(count(t, a + 0.35, kcalEnd, 7700))}
              <Unit size={104}>kcal</Unit>
            </Line>
          </>
        );
      })()}
      {/* B: 70 kcal per km (70 kg runner), the chip pulses on every footfall */}
      {(() => {
        if (beat(t, b, c) <= 0) return null;
        return (
          <>
            <Chip k={beat(t, b, c)} x={W * 0.44} y={460} size={76} pulse={1 - smooth(clamp01(step * 3))}>
              70 kcal / km
            </Chip>
            <Line k={beat(t, b + STAGGER, c)} y={590} size={48} color={C.dim}>
              70 kg runner
            </Line>
          </>
        );
      })()}
      {/* C: the zoom-out, km counter → 110 */}
      {(() => {
        if (beat(t, c + 0.05, d) <= 0) return null;
        return (
          <>
            <Line k={beat(t, c + 0.05, d)} y={300} size={60}>
              7,700 ÷ 70 =
            </Line>
            <Line k={beat(t, c + 0.05 + STAGGER, d)} y={450} size={150} color={C.lime} pop={landPop(t, kmEnd, 0.08)}>
              {fmt(count(t, c + 0.15, kmEnd, 110))}
              <Unit size={150}>km</Unit>
            </Line>
          </>
        );
      })()}
    </>
  );
};

const Drink: React.FC<{t: number}> = ({t}) => {
  const a = S(7) - 0.1;
  const b = S(8) - 0.08;
  const c = E(8) + 0.05; // the 2.9 km road stretch
  const d = S(10) - 0.1;
  const kcalEnd = w(8, '200') - HOLD - 0.02;
  const kmEnd = w(9, '2.9') - HOLD - 0.01;
  const canIn = b + 2 * STAGGER;
  return (
    <>
      <Head t={t} a={a} b={b - 0.02} lines={["But here's", <Lime key="l">the twist</Lime>]} />
      {t >= b && t < d ? <Can x={820} y={980} enter={lin(t, canIn, canIn + 0.45)} alpha={1 - ACC(lin(t, d - OUT, d))} /> : null}
      {(() => {
        if (beat(t, b, c) <= 0) return null;
        return (
          <>
            <Line k={beat(t, b, c)} y={300} size={64}>
              1 sweet drink
            </Line>
            <Line k={beat(t, b + STAGGER, c)} y={440} size={130} color={C.lime} pop={landPop(t, kcalEnd, 0.08)}>
              {fmt(count(t, b + 0.1, kcalEnd, 200))}
              <Unit size={130}>kcal</Unit>
            </Line>
          </>
        );
      })()}
      {(() => {
        if (beat(t, c + 0.05, d) <= 0) return null;
        return (
          <>
            <Line k={beat(t, c + 0.05, d)} y={300} size={64}>
              = running
            </Line>
            <Line k={beat(t, c + 0.05 + 0.05, d)} y={440} size={130} color={C.lime} pop={landPop(t, kmEnd, 0.08)}>
              {fmt(count(t, c + 0.06, kmEnd, 2.9), 1)}
              <Unit size={130}>km</Unit>
            </Line>
          </>
        );
      })()}
    </>
  );
};

const Grid: React.FC<{t: number}> = ({t}) => {
  const a = S(10) - 0.1 + 0.25; // after the runner has fully left
  const b = S(12) - 0.3; // grid exits, 0.8 kg comes in
  const c = S(13) - 0.1;
  const ROW = 0.13, COL = 0.035, DROP = 0.3; // cans drop in one by one, row by row
  const filled = a + 4 * ROW + 5 * COL + DROP;
  const crossA = filled + 0.05, crossB = crossA + 0.75;
  const kcalEnd = w(11, '6,000') - HOLD - 0.02;
  const out = 1 - ACC(lin(t, b - OUT, b));
  return (
    <>
      {t >= a && t < b ? (
        <>
          {Array.from({length: 30}, (_, i) => {
            const row = Math.floor(i / 6), col = i % 6;
            const cx = 155 + col * 128, cy = 420 + row * 132;
            const at = a + row * ROW + col * COL;
            const x = crossA + ((crossB - crossA) * i) / 29;
            return <Can key={i} x={cx} y={cy} s={0.42} enter={lin(t, at, at + DROP)} alpha={out} crossed={EMPH(lin(t, x, x + 0.16))} />;
          })}
          <Line k={beat(t, filled - 0.15, b)} y={1120} size={56}>
            200 kcal × 30 days
          </Line>
          <Line k={beat(t, crossA, b)} y={1235} size={84} color={C.lime} pop={landPop(t, kcalEnd, 0.1)}>
            = {fmt(count(t, crossA, kcalEnd, 6000))}
            <Unit size={84}>kcal</Unit>
          </Line>
        </>
      ) : null}
      {(() => {
        if (beat(t, b + 0.02, c) <= 0) return null;
        return (
          <>
            <Line k={beat(t, b + 0.02, c)} y={640} size={180} color={C.lime}>
              ≈ 0.8<Unit size={180}>kg</Unit>
            </Line>
            <Line k={beat(t, w(12, 'without') - 0.2, c)} y={830} size={64}>
              without running
            </Line>
          </>
        );
      })()}
    </>
  );
};

const Answer: React.FC<{t: number}> = ({t}) => {
  const a = S(13) - 0.1;
  const b = S(14) - 0.1;
  const c = S(17) - 0.1;
  const walk = w(15, 'walk') - 0.3;
  const skip = w(15, 'skip') - 0.3;
  const tilesOut = E(15) + 0.05;
  const sumIn = tilesOut + 0.02;
  const sumEnd = w(16, '350') - HOLD - 0.02;
  const tile = (k: number, y: number, l: string, r: string) =>
    k <= 0 ? null : (
      <div style={{position: 'absolute', left: 70, width: 800, top: y, opacity: k, transform: `translateX(${(1 - k) * -80}px)`, display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '18px 30px', borderRadius: 20, border: `4px solid ${C.lime}`, background: 'rgba(18,19,21,0.9)', boxSizing: 'border-box'}}>
        <span style={{color: C.white, font: `800 48px/1 ${C.font}`}}>{l}</span>
        <span style={{color: C.lime, font: `800 52px/1 ${C.font}`}}>{r}</span>
      </div>
    );
  return (
    <>
      <Head t={t} a={a} b={b - 0.02} lines={["You can't outrun", <Lime key="l">a bad diet.</Lime>]} />
      <Head t={t} a={b} b={c} lines={['But moving', <Lime key="l">still helps.</Lime>]} />
      {tile(beat(t, walk, tilesOut), 420, 'WALK 30 MIN', '+150 kcal')}
      {tile(beat(t, skip, tilesOut), 545, 'SKIP THE DRINK', '+200 kcal')}
      {(() => {
        const k = beat(t, sumIn, c);
        if (k <= 0) return null;
        return (
          <Line k={k} y={530} size={130} color={C.lime} pop={landPop(t, sumEnd, 0.08)}>
            {fmt(count(t, sumIn + 0.02, sumEnd, 350))}
            <Unit size={130}>kcal / day</Unit>
          </Line>
        );
      })()}
    </>
  );
};

const End: React.FC<{t: number}> = ({t}) => {
  const a = S(17) - 0.1;
  const q = S(18) - 0.15;
  const src = T.speechEnd + 0.1;
  const srcK = EMPH(lin(t, src, src + IN));
  return (
    <>
      <Head t={t} a={a} b={SECONDS + 1} lines={['Small changes,', <Lime key="l">every day.</Lime>]} />
      <Line k={beat(t, q, SECONDS + 1)} y={430} x={70 + 400} size={54}>
        What would you skip first? <span style={{fontFamily: '"Noto Color Emoji"'}}>👇</span>
      </Line>
      <Logo x={W * 0.44} y={640} k={lin(t, q + STAGGER, q + STAGGER + 1.1)} scale={0.5} />
      {t >= src ? (
        <div style={{position: 'absolute', left: 60, width: 880, top: 1290, padding: '16px 22px', borderRadius: 16, background: 'rgba(10,11,12,0.82)', opacity: srcK, transform: `translateY(${(1 - srcK) * 20}px)`, color: C.dim, font: `600 44px/1.2 ${C.font}`, boxSizing: 'border-box'}}>
          Sources: Meerman &amp; Brown, BMJ 2014 · Margaria et al., 1963 · 7,700 kcal/kg: common estimate
        </div>
      ) : null}
    </>
  );
};

const SCENE_EL: Record<SceneId, React.FC<{t: number}>> = {hook: Hook, loop: Loop, math: Math_, drink: Drink, grid: Grid, answer: Answer, end: End};

export const Reel10v2: React.FC<{voice?: boolean; music?: boolean; cover?: boolean}> = ({voice = true, music = true, cover = false}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = cover ? 1.12 : frame / fps;
  if (cover)
    return (
      <AbsoluteFill style={{background: `radial-gradient(ellipse at 50% 30%, ${C.bg2} 0%, ${C.bg} 60%, #0c0d0e 100%)`, overflow: 'hidden'}}>
        <Road3D t={t} />
        <HeadStill size={112} lines={['How far', 'to run to', 'burn 1 kg', <Lime key="l">of fat?</Lime>]} />
        <Chip k={1} x={250} y={760} size={72}>
          ? KM
        </Chip>
      </AbsoluteFill>
    );
  const cur = sceneAt(t);
  const El = SCENE_EL[cur.id];
  return (
    <AbsoluteFill style={{background: `radial-gradient(ellipse at 50% 30%, ${C.bg2} 0%, ${C.bg} 60%, #0c0d0e 100%)`, overflow: 'hidden'}}>
      <Road3D t={t} />
      <El key={cur.id} t={t} />
      {(() => {
        // one caption line at a time: the line being spoken (or just finished), never two at once
        const l = [...T.lines].reverse().find((x) => t >= x.start - 0.08);
        return l && t < l.end + 0.3 ? <Captions key={l.id} words={l.words} t={t} y={1365} hideAfter={0.3} /> : null;
      })()}
      {voice
        ? T.lines.map((l) => (
            <Sequence key={l.id} from={Math.round(l.start * fps)} durationInFrames={Math.ceil((l.end - l.start + 0.3) * fps)}>
              <Audio src={staticFile(l.file)} />
            </Sequence>
          ))
        : null}
      {music ? <Audio src={staticFile('audio/reel-10-v2/music.wav')} volume={(f) => musicVol(f / fps)} /> : null}
    </AbsoluteFill>
  );
};
/** the bed sits ~-20 dB under the voice, a little higher when nobody speaks */
const musicVol = (t: number) => {
  const speaking = T.lines.some((l) => t > l.start - 0.15 && t < l.end + 0.1);
  return speaking ? 0.09 : 0.16;
};
export const REEL10V2_SECONDS = SECONDS;
export {smooth};
