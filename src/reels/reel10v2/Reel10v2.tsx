/**
 * Reel #10 v2 — "HOW FAR TO RUN TO BURN 1 KG OF FAT?" (≈43 s, 1080×1920, 30 fps). Story: THE ROAD (see
 * story.ts). One scene = one layer group, unmounted once its exit is done; inside a scene each beat exits
 * before the next one enters. Text ≥ 44 px, inside x < 950 and y < 1536 (app UI safe zone).
 */
import React from 'react';
import {AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Captions, Logo} from '../kit';
import {Road3D} from './Road3D';
import {type Lang, STR, type Strings} from './strings';
import {ACC, backOut, bez, C, clamp01, E, EMPH, IN, landPop, lin, OUT, outQuart, S, sceneAt, type SceneId, SECONDS, smooth, STAGGER, T, w} from './story';

const W = 1080;
/** current cut's strings (set once per render by Reel10v2; one composition per browser tab) */
let L: Strings = STR.en;
let AR = false;
/** Latin + digits from Poppins, Arabic glyphs from IBM Plex Sans Arabic */
const AR_FONT = '"Poppins", "IBM Plex Sans Arabic", "Cairo", sans-serif';
const font = () => (AR ? AR_FONT : C.font);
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
    <div dir={AR ? 'rtl' : 'ltr'} style={{position: 'absolute', left: 70, right: 140, top, font: `800 ${size}px/${AR ? 1.3 : 1.04} ${font()}`, letterSpacing: AR ? 0 : -1, textTransform: 'uppercase', color: C.white}}>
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
  <div dir={AR ? 'rtl' : 'ltr'} style={{position: 'absolute', left: 70, right: 140, top, font: `800 ${size}px/${AR ? 1.3 : 1.04} ${font()}`, letterSpacing: AR ? 0 : -1, textTransform: 'uppercase', color: C.white}}>
    {lines.map((l, i) => (
      <div key={i}>{l}</div>
    ))}
  </div>
);
const Lime: React.FC<{children: React.ReactNode}> = ({children}) => <span style={{color: C.lime}}>{children}</span>;
const Line: React.FC<{k: number; y: number; children: React.ReactNode; size?: number; color?: string; x?: number; pop?: number}> = ({k, y, children, size = 56, color = C.white, x = W * 0.44, pop = 0}) =>
  k <= 0 ? null : (
    <div dir="auto" style={{position: 'absolute', left: x, top: y, transform: `translate(-50%, -50%) translateY(${(1 - k) * 18}px) scale(${(0.92 + 0.08 * k) * (1 + pop)})`, opacity: k, whiteSpace: 'nowrap', color, font: `800 ${size}px/1 ${font()}`, letterSpacing: -0.5, textShadow: '0 4px 20px rgba(0,0,0,0.85)'}}>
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
        font: `800 ${size}px/1 ${font()}`,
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
      <div style={{textAlign: 'center', marginTop: 8, color: C.white, font: `800 46px/1 ${font()}`}}>{L.fat}</div>
    </div>
  );

// ── scenes ──
const Hook: React.FC<{t: number}> = ({t}) => {
  const end = S(2) - 0.1;
  // no counter in the hook (110 is the surprise): "? KM" is on screen from frame 0 and pulses gently
  const pulse = 0.5 - 0.5 * Math.cos((2 * Math.PI * t) / 0.9);
  return (
    <>
      <Head t={t} a={-1} b={end} lines={[L.hook[0], L.hook[1], <Lime key="l">{L.hook[2]}</Lime>]} />
      <Chip k={beat(t, -1, end)} x={250} y={530} size={72} pulse={pulse}>
        ? KM
      </Chip>
    </>
  );
};

const Loop: React.FC<{t: number}> = ({t}) => {
  const a = S(2) - 0.1, b = S(3) - 0.1, c = S(4) - 0.15;
  return (
    <>
      <Head t={t} a={a} b={b - 0.05} lines={[L.loop1[0], <Lime key="l">{L.loop1[1]}</Lime>]} />
      <Head t={t} a={b} b={c} lines={[L.loop2[0], <Lime key="l">{L.loop2[1]}</Lime>]} />
    </>
  );
};

const STEP = 0.36; // one footfall of the run
const Math_: React.FC<{t: number}> = ({t}) => {
  const a = S(4) - 0.15;
  const b = S(5) - 0.1; // 70 kcal/km
  const c = E(5) + 0.05; // zoom-out: 110 km
  const d = S(7) - 0.1;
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
            <Line k={beat(t, a + STAGGER, b - 0.05)} y={680} size={104} color={C.lime} pop={landPop(t, a + STAGGER + IN, 0.06)}>
              7,700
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
              {L.runner}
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
              {fmt(count(t, kmEnd - 1.0, kmEnd, 110))}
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
  const canIn = b + 2 * STAGGER;
  return (
    <>
      <Head t={t} a={a} b={b - 0.02} lines={[L.twist[0], <Lime key="l">{L.twist[1]}</Lime>]} />
      {t >= b && t < d ? <Can x={820} y={980} enter={lin(t, canIn, canIn + 0.45)} alpha={1 - ACC(lin(t, d - OUT, d))} /> : null}
      {(() => {
        if (beat(t, b, c) <= 0) return null;
        return (
          <>
            <Line k={beat(t, b, c)} y={300} size={64}>
              {L.drink}
            </Line>
            <Line k={beat(t, b + STAGGER, c)} y={440} size={130} color={C.lime} pop={landPop(t, b + STAGGER + IN, 0.06)}>
              200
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
              {L.running}
            </Line>
            <Line k={beat(t, c + 0.05 + 0.05, d)} y={440} size={130} color={C.lime} pop={landPop(t, c + 0.1 + IN, 0.06)}>
              2.9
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
            {L.days}
          </Line>
          <Line k={beat(t, crossA, b)} y={1235} size={84} color={C.lime} pop={landPop(t, crossA + IN, 0.06)}>
            = 6,000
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
              {L.without}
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
  const tile = (k: number, y: number, l: string, r: string) =>
    k <= 0 ? null : (
      <div style={{position: 'absolute', left: 70, width: 800, top: y, opacity: k, transform: `translateX(${(1 - k) * -80}px)`, direction: AR ? 'rtl' : 'ltr', display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '18px 30px', borderRadius: 20, border: `4px solid ${C.lime}`, background: 'rgba(18,19,21,0.9)', boxSizing: 'border-box'}}>
        <span style={{color: C.white, font: `800 48px/1 ${font()}`}}>{l}</span>
        <span dir="ltr" style={{color: C.lime, font: `800 52px/1 ${font()}`}}>{r}</span>
      </div>
    );
  return (
    <>
      <Head t={t} a={a} b={b - 0.02} lines={[L.outrun[0], <Lime key="l">{L.outrun[1]}</Lime>]} />
      <Head t={t} a={b} b={c} lines={[L.moving[0], <Lime key="l">{L.moving[1]}</Lime>]} />
      {tile(beat(t, walk, tilesOut), 420, L.walk, '+150 kcal')}
      {tile(beat(t, skip, tilesOut), 545, L.skip, '+200 kcal')}
      {(() => {
        const k = beat(t, sumIn, c);
        if (k <= 0) return null;
        return (
          <Line k={k} y={530} size={130} color={C.lime} pop={landPop(t, sumIn + IN, 0.06)}>
            350
            <Unit size={130}>{L.perDay}</Unit>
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
      <Head t={t} a={a} b={SECONDS + 1} lines={[L.small[0], <Lime key="l">{L.small[1]}</Lime>]} />
      <Line k={beat(t, q, SECONDS + 1)} y={430} x={70 + 400} size={54}>
        {L.question} <span style={{fontFamily: '"Noto Color Emoji"'}}>👇</span>
      </Line>
      <Logo x={W * 0.44} y={640} k={lin(t, q + STAGGER, q + STAGGER + 1.1)} scale={0.5} />
      {t >= src ? (
        <div style={{position: 'absolute', left: 60, width: 880, top: 1290, padding: '16px 22px', borderRadius: 16, background: 'rgba(10,11,12,0.82)', opacity: srcK, transform: `translateY(${(1 - srcK) * 20}px)`, color: C.dim, font: `600 44px/1.2 ${font()}`, boxSizing: 'border-box'}}>
          Sources: Meerman &amp; Brown, BMJ 2014 · Margaria et al., 1963 · 7,700 kcal/kg: common estimate
        </div>
      ) : null}
    </>
  );
};

const SCENE_EL: Record<SceneId, React.FC<{t: number}>> = {hook: Hook, loop: Loop, math: Math_, drink: Drink, grid: Grid, answer: Answer, end: End};

/** Darija captions (no voice): one whole line at a time on the English line timeline; a line holding a
 * number only appears once that number is already on screen */
const capStart = (i: number) => {
  const l = T.lines[i];
  const after: Record<number, number> = {4: S(4) + 0.35, 5: S(5) + 0.25, 8: S(8) + 0.3, 12: S(12) + 0.05, 15: w(15, 'walk')};
  return Math.max(l.start - 0.08, after[l.id] ?? 0);
};
const ArCaption: React.FC<{t: number}> = ({t}) => {
  let i = -1;
  for (let j = 0; j < T.lines.length; j++) if (t >= capStart(j)) i = j;
  if (i < 0) return null;
  const a = capStart(i);
  const b = i + 1 < T.lines.length ? capStart(i + 1) - 0.02 : T.speechEnd + 0.1; // the last one makes room for the sources
  const k = beat(t, a, b);
  if (k <= 0) return null;
  const text = STR.ary.captions[i];
  return (
    <div dir="rtl" style={{position: 'absolute', left: 60, width: 890, top: 1335, textAlign: 'center', opacity: k, transform: `translateY(${(1 - k) * 12}px)`, font: `700 54px/1.35 ${AR_FONT}`, color: C.white, textShadow: '0 3px 18px rgba(0,0,0,0.9), 0 0 2px rgba(0,0,0,0.8)'}}>
      {text.split(' ').map((wd, j) => (
        <React.Fragment key={j}>
          {j ? ' ' : ''}
          <span style={{color: /\d/.test(wd) ? C.lime : C.white}}>{wd}</span>
        </React.Fragment>
      ))}
    </div>
  );
};

export const Reel10v2: React.FC<{voice?: boolean; music?: boolean; cover?: boolean; lang?: Lang}> = ({voice = true, music = true, cover = false, lang = 'en'}) => {
  L = STR[lang];
  AR = lang === 'ary';
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = cover ? 1.12 : frame / fps;
  if (cover)
    return (
      <AbsoluteFill style={{background: `radial-gradient(ellipse at 50% 30%, ${C.bg2} 0%, ${C.bg} 60%, #0c0d0e 100%)`, overflow: 'hidden'}}>
        <Road3D t={t} />
        <HeadStill size={112} lines={[L.cover[0], L.cover[1], L.cover[2], <Lime key="l">{L.cover[3]}</Lime>]} />
        <Chip k={1} x={250} y={AR ? 880 : 760} size={72}>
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
      {AR ? <ArCaption t={t} /> : null}
      {!AR && (() => {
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
      {music && AR ? <Audio src={staticFile('audio/reel-10-v2-darija/music.wav')} volume={0.75} /> : null}
      {music && !AR ? <Audio src={staticFile('audio/reel-10-v2/music.wav')} volume={(f) => musicVol(f / fps)} /> : null}
    </AbsoluteFill>
  );
};
/** the bed sits ~-20 dB under the voice, a little higher when nobody speaks */
const musicVol = (t: number) => {
  const speaking = T.lines.some((l) => t > l.start - 0.15 && t < l.end + 0.1);
  return speaking ? 0.09 : 0.16;
};
export const REEL10V2_SECONDS = SECONDS;
/** Moroccan Darija cut: Darija text + captions, no voice, its own music */
export const Reel10v2Darija: React.FC<{cover?: boolean}> = ({cover = false}) => <Reel10v2 lang="ary" voice={false} cover={cover} />;
export {smooth};
