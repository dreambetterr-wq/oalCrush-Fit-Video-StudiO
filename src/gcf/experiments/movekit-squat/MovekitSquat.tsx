import React from 'react';
import {AbsoluteFill, Audio, Easing, Img, interpolate, staticFile, useCurrentFrame} from 'remotion';
import {Logo} from '../../../reels/kit';
import {BRAND} from '../../brand';
import META from '../../../../public/gcf/movekit/barbell-squat/meta.json';

/**
 * EXPERIMENT · GoalCrush Fit × MoveKit — DEEP SQUAT vs HALF SQUAT (24 s, 1080×1920, 30 fps).
 *
 * The character is the original MoveKit barbell-squat render (assets/movekit/barbell-squat_2.mp4: pre-rendered video,
 * no rig), keyed off its studio background by scripts/gcf/movekit/key-frames.py. No pixel of the figure is moved,
 * warped or interpolated:
 *  - TEAM DEEP plays the real rep (source frames 2 → 101: down to the bottom, about parallel, and back up).
 *  - TEAM HALF plays the same real frames down to half depth (source 2 → 26), holds that frame for 2 frames, then
 *    continues on the real ascent from the same depth (source 92 → 101). Frames 26 and 92 are the closest image pair
 *    at half depth (thigh ≈ 42–44° from horizontal, mean pixel difference 3/255).
 * The camera is 2D (push / pan on the whole stage): the source is a fixed side view.
 */
const FPS = 30;
export const MK_SECONDS = 24;
const C = META.crop as {w: number; h: number};
const DEPTH = META.depth as number[];
const ANCH = META.anchors as {quads: ([number, number] | null)[]; glutes: ([number, number] | null)[]};

const GREEN = BRAND.green;
const RED = BRAND.red;
type Team = 'deep' | 'half';
const TEAM = {deep: {name: 'TEAM DEEP', color: GREEN}, half: {name: 'TEAM HALF', color: RED}} as const;

// ── rep schedules (composition frame → source frame), all real source frames
const DEEP_REP = Array.from({length: 100}, (_, i) => 2 + i); // 2..101
const HALF_REP = [...Array.from({length: 25}, (_, i) => 2 + i), 26, 26, ...Array.from({length: 10}, (_, i) => 92 + i)]; // 37 frames
const cycle = (rep: number[], len: number, start: number) => (f: number) => {
  if (f < start) return rep[0];
  const k = (f - start) % len;
  return k < rep.length ? rep[k] : rep[rep.length - 1];
};
const SRC: Record<Team, (f: number) => number> = {
  deep: cycle(DEEP_REP, 110, 8),
  half: cycle(HALF_REP, 55, 8),
};

// ── layout: both figures stand on one floor line; S = figure scale on the stage
const S = 0.86;
const FLOOR = 1500; // stage y of the feet
const FEET = 1030 - 8; // feet y in the crop (source y ≈ 1030)
const SLOT: Record<Team, number> = {deep: 40, half: 560}; // stage x of each crop's left edge
const figAt = (t: Team, p: [number, number]) => ({x: SLOT[t] + p[0] * S, y: FLOOR - (FEET - p[1]) * S});

// ── 2D camera: shots with a start and end framing (zoom s about stage point (cx, cy)); hard cuts between shots
type Cam = {s: number; cx: number; cy: number};
type Shot = {from: number; to: number; a: Cam; b: Cam};
const WIDE: Cam = {s: 1, cx: 540, cy: 960};
const SHOTS: Shot[] = [
  {from: 0, to: 3, a: {s: 1.08, cx: 540, cy: 1020}, b: WIDE},
  {from: 3, to: 5.5, a: {s: 1.45, cx: 300, cy: 1080}, b: {s: 1.6, cx: 300, cy: 1120}},
  {from: 5.5, to: 8, a: {s: 1.45, cx: 820, cy: 1080}, b: {s: 1.6, cx: 820, cy: 1120}},
  {from: 8, to: 11, a: {s: 1.4, cx: 300, cy: 1110}, b: {s: 1.5, cx: 300, cy: 1130}},
  {from: 11, to: 13.5, a: {s: 0.98, cx: 540, cy: 760}, b: {s: 1.02, cx: 540, cy: 780}},
  {from: 13.5, to: 16, a: {s: 0.98, cx: 540, cy: 750}, b: {s: 1.0, cx: 540, cy: 760}},
  {from: 16, to: 21, a: {s: 1.04, cx: 540, cy: 760}, b: {s: 0.98, cx: 540, cy: 740}},
  {from: 21, to: MK_SECONDS, a: {s: 1.0, cx: 540, cy: 960}, b: {s: 0.94, cx: 540, cy: 930}},
];
const camAt = (t: number): Cam => {
  const sh = SHOTS.find((s) => t >= s.from && t < s.to) ?? SHOTS[SHOTS.length - 1];
  const k = Easing.inOut(Easing.cubic)(Math.min(1, Math.max(0, (t - sh.from) / (sh.to - sh.from))));
  return {s: sh.a.s + (sh.b.s - sh.a.s) * k, cx: sh.a.cx + (sh.b.cx - sh.a.cx) * k, cy: sh.a.cy + (sh.b.cy - sh.a.cy) * k};
};
/** stage point → screen point under the camera */
const toScreen = (cam: Cam, p: {x: number; y: number}) => ({x: 540 + (p.x - cam.cx) * cam.s, y: 960 + (p.y - cam.cy) * cam.s});

const k01 = (t: number, a: number, b: number) => interpolate(t, [a, b], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)});
const inOut = (t: number, from: number, to: number, d = 0.3) => Math.min(k01(t, from, from + d), 1 - k01(t, to - d, to));
const pad3 = (n: number) => String(n).padStart(3, '0');

// ── stage
const Studio: React.FC<{cam: Cam; t: number}> = ({cam, t}) => {
  // the backdrop moves at half the camera's push (depth)
  const s = 1 + (cam.s - 1) * 0.5;
  const ox = (540 - cam.cx) * 0.5 * s;
  const oy = (960 - cam.cy) * 0.5 * s;
  const flick = 0.96 + 0.04 * Math.sin(t * 0.7);
  return (
    <AbsoluteFill style={{background: '#06080f', overflow: 'hidden'}}>
      <AbsoluteFill style={{transform: `translate(${ox}px, ${oy}px) scale(${s})`, transformOrigin: '540px 960px'}}>
        {/* two coloured key lights from above, one per team */}
        <div style={{position: 'absolute', left: -260, top: 260, width: 900, height: 1500, background: `radial-gradient(ellipse at 50% 30%, ${GREEN}26 0%, ${GREEN}0d 35%, transparent 65%)`, opacity: flick}} />
        <div style={{position: 'absolute', left: 440, top: 260, width: 900, height: 1500, background: `radial-gradient(ellipse at 50% 30%, ${RED}2b 0%, ${RED}0e 35%, transparent 65%)`, opacity: flick}} />
        {/* back wall: soft vertical haze + horizon glow */}
        <div style={{position: 'absolute', left: -200, right: -200, top: 1320, height: 260, background: 'linear-gradient(180deg, transparent, rgba(120,150,255,0.10) 60%, transparent)'}} />
        {/* floor with a perspective grid */}
        <svg width={1600} height={900} viewBox="0 0 1600 900" style={{position: 'absolute', left: -260, top: 1440}}>
          <defs>
            <linearGradient id="fl" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#0d1222" />
              <stop offset="1" stopColor="#05070d" />
            </linearGradient>
            <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#7f9cff" stopOpacity="0.32" />
              <stop offset="1" stopColor="#7f9cff" stopOpacity="0" />
            </linearGradient>
          </defs>
          <rect width={1600} height={900} fill="url(#fl)" />
          {Array.from({length: 17}, (_, i) => {
            const x = (i / 16) * 1600;
            return <line key={`v${i}`} x1={800 + (x - 800) * 0.25} y1={0} x2={800 + (x - 800) * 2.2} y2={900} stroke="url(#fade)" strokeWidth={1.4} />;
          })}
          {Array.from({length: 9}, (_, i) => {
            const y = Math.pow(i / 8, 1.8) * 900;
            return <line key={`h${i}`} x1={0} y1={y} x2={1600} y2={y} stroke="#7f9cff" strokeOpacity={0.22 * (1 - i / 9)} strokeWidth={1.2} />;
          })}
        </svg>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const Figure: React.FC<{team: Team; src: number; dim: number}> = ({team, src, dim}) => {
  const c = TEAM[team].color;
  const feet = figAt(team, [300, FEET]);
  return (
    <div style={{opacity: 1 - 0.85 * dim}}>
      {/* contact shadow on the floor */}
      <div style={{position: 'absolute', left: feet.x - 190, top: FLOOR - 26, width: 380, height: 52, borderRadius: '50%', background: 'radial-gradient(ellipse, rgba(0,0,0,0.75) 0%, rgba(0,0,0,0.35) 45%, transparent 72%)'}} />
      {/* team-colour floor bounce */}
      <div style={{position: 'absolute', left: feet.x - 260, top: FLOOR - 60, width: 520, height: 120, borderRadius: '50%', background: `radial-gradient(ellipse, ${c}30 0%, transparent 70%)`}} />
      <Img
        src={staticFile(`gcf/movekit/barbell-squat/f${pad3(src)}.webp`)}
        style={{position: 'absolute', left: SLOT[team], top: FLOOR - FEET * S, width: C.w * S, height: C.h * S, filter: `drop-shadow(0 0 1.5px ${c}) drop-shadow(0 0 22px ${c}66) brightness(0.9) contrast(1.12)`}}
      />
    </div>
  );
};

/** depth gauge beside a figure: the real hip depth of the frame on screen (0 standing … 1 deepest), HALF / DEEP marks */
const DepthGauge: React.FC<{team: Team; depth: number; x: number; y: number; k: number}> = ({team, depth, x, y, k}) => {
  if (k <= 0) return null;
  const c = TEAM[team].color;
  const Hh = 420;
  return (
    <div style={{position: 'absolute', left: x, top: y, width: 14, height: Hh, opacity: k}}>
      <div style={{position: 'absolute', inset: 0, borderRadius: 7, background: 'rgba(150,175,255,0.14)'}} />
      <div style={{position: 'absolute', left: 0, right: 0, top: 0, height: Hh * depth, borderRadius: 7, background: `linear-gradient(180deg, ${c}55, ${c})`, boxShadow: `0 0 16px ${c}`}} />
      {[{d: 0.32, l: 'HALF'}, {d: 0.97, l: 'DEEP'}].map((m) => (
        <div key={m.l} style={{position: 'absolute', left: -10, top: Hh * m.d - 1, width: 34, height: 3, background: '#fff', opacity: 0.8}}>
          <div style={{position: 'absolute', left: 44, top: -24, fontFamily: BRAND.body, fontWeight: 800, fontSize: 42, letterSpacing: '0.06em', color: '#fff', whiteSpace: 'nowrap'}}>{m.l}</div>
        </div>
      ))}
    </div>
  );
};

const Tag: React.FC<{team: Team; x: number; y: number; k: number; big?: boolean}> = ({team, x, y, k, big}) =>
  k <= 0 ? null : (
    <div style={{position: 'absolute', left: x, top: y, transform: `translate(-50%, -100%) scale(${0.85 + 0.15 * k})`, opacity: k, display: 'flex', alignItems: 'center', gap: 14, padding: '12px 26px', borderRadius: 14, background: 'rgba(6,9,20,0.78)', border: `2px solid ${TEAM[team].color}`, boxShadow: `0 0 28px ${TEAM[team].color}55`, whiteSpace: 'nowrap'}}>
      <div style={{width: 20, height: 20, borderRadius: 5, background: TEAM[team].color, boxShadow: `0 0 14px ${TEAM[team].color}`}} />
      <div style={{fontFamily: BRAND.title, fontWeight: 800, fontSize: big ? 56 : 46, color: '#fff', letterSpacing: '0.02em'}}>{TEAM[team].name}</div>
    </div>
  );

/** leader label: a ring on the muscle, a line, a white pill (≥ 42 px) */
const Leader: React.FC<{at: {x: number; y: number}; dx: number; dy: number; text: string; color: string; k: number}> = ({at, dx, dy, text, color, k}) => {
  if (k <= 0) return null;
  const to = {x: at.x + dx * k, y: at.y + dy * k};
  return (
    <>
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        <line x1={at.x} y1={at.y} x2={to.x} y2={to.y} stroke="#fff" strokeWidth={3.5} opacity={0.9 * k} />
        <circle cx={at.x} cy={at.y} r={13 * k} fill="none" stroke="#fff" strokeWidth={3.5} />
      </svg>
      <div style={{position: 'absolute', left: to.x, top: to.y, transform: `translate(${dx > 0 ? '0' : '-100%'}, -50%)`, opacity: k, padding: '10px 26px', borderRadius: 999, background: '#fff', color: '#0a0f24', fontFamily: BRAND.body, fontWeight: 800, fontSize: 44, letterSpacing: '0.05em', whiteSpace: 'nowrap', boxShadow: `0 0 30px ${color}`}}>{text}</div>
    </>
  );
};

const Card: React.FC<{top: number; k: number; children: React.ReactNode}> = ({top, k, children}) =>
  k <= 0 ? null : (
    <div style={{position: 'absolute', left: 60, right: 60, top, opacity: k, transform: `translateY(${(1 - k) * -24}px)`, background: 'rgba(8,12,30,0.8)', border: '1.5px solid rgba(150,175,255,0.22)', borderRadius: 28, boxShadow: '0 24px 70px rgba(0,0,0,0.55)', padding: '34px 40px 38px', boxSizing: 'border-box'}}>{children}</div>
  );

const H1: React.CSSProperties = {fontFamily: BRAND.title, fontWeight: 800, color: '#fff', letterSpacing: '-0.01em', textShadow: '0 6px 30px rgba(0,0,0,0.75)', lineHeight: 1.02};
const SMALL: React.CSSProperties = {fontFamily: BRAND.body, fontWeight: 600, fontSize: 42, color: BRAND.labelHi, lineHeight: 1.25};

/** a pair of bars: deep vs half for one muscle (values in %, from the study) */
const BarPair: React.FC<{label: string; deep: number; half: number; t: number; at: number}> = ({label, deep, half, t, at}) => {
  const max = 7;
  const W = 560;
  const rows: [Team, number][] = [['deep', deep], ['half', half]];
  return (
    <div style={{marginTop: 26}}>
      <div style={{fontFamily: BRAND.title, fontWeight: 800, fontSize: 52, color: '#fff', marginBottom: 10}}>{label}</div>
      {rows.map(([tm, v], i) => {
        const k = k01(t, at + i * 0.25, at + i * 0.25 + 0.8);
        return (
          <div key={tm} style={{display: 'flex', alignItems: 'center', gap: 18, marginTop: 8}}>
            <div style={{width: 150, fontFamily: BRAND.body, fontWeight: 800, fontSize: 42, color: TEAM[tm].color}}>{tm === 'deep' ? 'DEEP' : 'HALF'}</div>
            <div style={{width: W * (v / max) * k, height: 40, borderRadius: 10, background: `linear-gradient(90deg, ${TEAM[tm].color}66, ${TEAM[tm].color})`, boxShadow: `0 0 18px ${TEAM[tm].color}88`}} />
            <div style={{fontFamily: BRAND.title, fontWeight: 800, fontSize: 46, color: '#fff', opacity: k}}>+{v.toFixed(1)}%</div>
          </div>
        );
      })}
    </div>
  );
};

export const MovekitSquat: React.FC = () => {
  const f = useCurrentFrame();
  const t = f / FPS;
  const cam = camAt(t);
  const src = {deep: SRC.deep(f), half: SRC.half(f)};
  const anchor = (tm: Team, kind: 'quads' | 'glutes') => {
    const a = ANCH[kind][src[tm]] ?? ANCH[kind][0]!;
    return toScreen(cam, figAt(tm, a));
  };
  const head = (tm: Team) => toScreen(cam, {x: SLOT[tm] + 330 * S, y: FLOOR - (FEET - 60) * S});
  // dim the figure that is not the subject of a single-team shot
  const solo: Team | null = t >= 3 && t < 5.5 ? 'deep' : t >= 5.5 && t < 8 ? 'half' : t >= 8 && t < 11 ? 'deep' : null;
  const dimOf = (tm: Team) => (solo && solo !== tm ? 1 : 0);
  // white flash on the hook impact and on the CTA hit
  const flash = Math.max(f === 0 ? 0 : 1 - k01(t, 0, 0.25), (t >= 21 ? 1 - k01(t, 21, 21.3) : 0)) * 0.55;

  return (
    <AbsoluteFill style={{background: '#06080f', overflow: 'hidden'}}>
      <Studio cam={cam} t={t} />
      <AbsoluteFill style={{transform: `translate(${540 - cam.cx * cam.s}px, ${960 - cam.cy * cam.s}px) scale(${cam.s})`, transformOrigin: '0 0'}}>
        <Figure team="deep" src={src.deep} dim={dimOf('deep')} />
        <Figure team="half" src={src.half} dim={dimOf('half')} />
      </AbsoluteFill>
      {/* cinematic vignette + top/bottom grade */}
      <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 55%, transparent 45%, rgba(0,0,0,0.65) 100%)'}} />
      <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(3,5,12,0.75) 0%, transparent 22%, transparent 78%, rgba(3,5,12,0.8) 100%)'}} />

      {/* HOOK 0–3 */}
      {t < 3.1 ? (
        <div style={{position: 'absolute', left: 40, right: 40, top: 200, textAlign: 'center', opacity: 1 - k01(t, 2.8, 3.05)}}>
          <div style={{...H1, fontSize: 118, transform: `scale(${1.08 - 0.08 * k01(t, 0, 0.35)})`}}>
            <span style={{color: GREEN}}>DEEP SQUAT</span>
            <br />
            OR <span style={{color: RED}}>HALF SQUAT?</span>
          </div>
        </div>
      ) : null}
      {t > 0.6 && t < 3.0 ? (['deep', 'half'] as Team[]).map((tm) => <Tag key={tm} team={tm} x={head(tm).x} y={head(tm).y - 30} k={inOut(t, 0.6 + (tm === 'half' ? 0.2 : 0), 3.0, 0.3)} />) : null}

      {/* CONFLICT 3–8: one team at a time, its real depth on a gauge */}
      {t >= 3 && t < 5.5 ? (
        <>
          <Tag team="deep" x={540} y={330} k={inOut(t, 3.05, 5.5, 0.25)} big />
          <DepthGauge team="deep" depth={DEPTH[src.deep]} x={900} y={760} k={inOut(t, 3.2, 5.5, 0.3)} />
        </>
      ) : null}
      {t >= 5.5 && t < 8 ? (
        <>
          <Tag team="half" x={540} y={330} k={inOut(t, 5.55, 8, 0.25)} big />
          <DepthGauge team="half" depth={DEPTH[src.half]} x={120} y={760} k={inOut(t, 5.7, 8, 0.3)} />
        </>
      ) : null}

      {/* SCIENCE 8–16 */}
      {t >= 8 && t < 11 ? (
        <>
          <div style={{position: 'absolute', left: 60, right: 60, top: 250, textAlign: 'center', opacity: inOut(t, 8.05, 11, 0.3)}}>
            <div style={{...H1, fontSize: 76}}>Deep squats stretch</div>
            <div style={{...H1, fontSize: 76, color: GREEN}}>the glutes further</div>
          </div>
          <Leader at={anchor('deep', 'glutes')} dx={-170} dy={230} text="GLUTES" color={GREEN} k={k01(t, 8.5, 8.85) * (1 - k01(t, 10.7, 11))} />
          <Leader at={anchor('deep', 'quads')} dx={180} dy={250} text="QUADS" color={GREEN} k={k01(t, 9.2, 9.55) * (1 - k01(t, 10.7, 11))} />
        </>
      ) : null}
      {t >= 11 && t < 16 ? (
        <Card top={200} k={inOut(t, 11.05, 16, 0.35)}>
          <div style={{...SMALL, fontSize: 40, letterSpacing: '0.12em', textTransform: 'uppercase'}}>Muscle growth · 10 weeks</div>
          <BarPair label="Glutes" deep={6.7} half={2.2} t={t} at={11.5} />
          <BarPair label="Inner thigh" deep={6.2} half={2.7} t={t} at={12.4} />
          {t >= 13.5 ? <BarPair label="Quads" deep={4.9} half={4.6} t={t} at={13.6} /> : null}
          <div style={{...SMALL, marginTop: 24, opacity: k01(t, 14.4, 14.8)}}>Kubo 2019 · 17 men · small study</div>
        </Card>
      ) : null}

      {/* PAYOFF 16–21 */}
      {t >= 16 && t < 21 ? (
        <div style={{position: 'absolute', left: 50, right: 50, top: 210, textAlign: 'center', opacity: inOut(t, 16.05, 21, 0.35)}}>
          <div style={{...H1, fontSize: 104, color: GREEN, transform: `scale(${0.94 + 0.06 * k01(t, 16.05, 16.5)})`}}>DEEPER =<br />MORE GLUTES</div>
          <div style={{...H1, fontSize: 58, marginTop: 26, opacity: k01(t, 17.2, 17.6)}}>Both depths built the quads</div>
          <div style={{display: 'inline-block', marginTop: 22, padding: '16px 30px', borderRadius: 22, background: BRAND.glass, border: `1.5px solid ${BRAND.glassLine}`, ...SMALL, opacity: k01(t, 18.2, 18.6)}}>A 2nd study: deep grew the front thigh more.<br />Evidence on quads is mixed.</div>
        </div>
      ) : null}

      {/* ENGAGEMENT 21–24 */}
      {t >= 21 ? (
        <div style={{position: 'absolute', left: 40, right: 40, top: 230, textAlign: 'center'}}>
          <div style={{...H1, fontSize: 116, transform: `scale(${1.1 - 0.1 * k01(t, 21, 21.35)})`}}>
            <span style={{color: GREEN}}>TEAM DEEP</span>
            <br />
            OR <span style={{color: RED}}>TEAM HALF?</span>
          </div>
          <div style={{display: 'inline-block', marginTop: 34, padding: '16px 40px', borderRadius: 999, background: '#fff', color: '#0a0f24', fontFamily: BRAND.title, fontWeight: 800, fontSize: 60, opacity: k01(t, 21.6, 21.95), transform: `translateY(${(1 - k01(t, 21.6, 21.95)) * 20}px)`}}>COMMENT BELOW! 👇</div>
        </div>
      ) : null}
      {t >= 21.4 ? <Logo x={540} y={1460} k={k01(t, 21.4, 21.8)} scale={0.9} /> : null}
      <AbsoluteFill style={{background: '#fff', opacity: flash, pointerEvents: 'none'}} />
      <Audio src={staticFile('gcf/movekit/deep-vs-half-sfx.wav')} />
    </AbsoluteFill>
  );
};
