/**
 * GoalCrush Math — "MathCut" template (from E03 on): beat-cut edit of the user's food stills + the series
 * runner, 1080×1920, 30 fps. Everything an episode changes lives in episodes/E0X.json (texts, numbers,
 * images, beat timeline, cameras, music); the effects live in fx.tsx. See reels/goalcrush-math/TEMPLATE.md.
 *
 * Scenes: hook (strips → hero; question + "? KM" below it at frame 0) · kcal (fixed number) · bridge (layers
 * parallax → strip wipe → food on the track) · run (beat-cut angles, speed-ramp; "? KM" + the assumptions) ·
 * impact (slow-mo pull-back, ≈ km + time) · breakdown (3 photos: item kcal + … = total) · meal (split-screen
 * → full meal; ≈ km + time) · solution end card (the swap, FOLLOW, logo, source).
 * Rules: every number appears at its final value (no counters); no emoji; text ≥ 42 px (source 30 px);
 * nothing important below y 1536 or right of x 950.
 */
import React from 'react';
import {AbsoluteFill, Audio, Img, staticFile, useCurrentFrame} from 'remotion';
import {Logo} from '../kit';
import {C, clamp01, EMPH, lin} from '../reel10v2/story';
import {B as B29} from './episodes';
import {BandParallax, type BeatSpec, beatTime, Flash, Grade, impact, KenBurns, speedRamp, SplitScreen, StripReveal, StripWipe, W} from './fx';
import {type Cam, Track3D} from './Track3D';
import E03 from './episodes/E03.json';

export type CutConfig = typeof E03;
export const CUT_EPISODES: Record<string, CutConfig> = {E03};
export const cutSeconds = (id: string) => CUT_EPISODES[id].seconds;

const SHADOW = '0 4px 24px rgba(0,0,0,0.9), 0 0 2px rgba(0,0,0,0.9)';

/** text block: rises / fades in over 0.2 s from `at` (at < 0 = on screen at frame 0), optional slide from the right */
const T: React.FC<{t: number; at: number; until: number; y: number; size: number; color?: string; weight?: number; x?: number; w?: number; align?: 'left' | 'center'; fromRight?: boolean; scale?: number; glow?: number; accent?: string; upper?: boolean; children: React.ReactNode}> = ({t, at, until, y, size, color = C.white, weight = 800, x = 70, w = 860, align = 'left', fromRight, scale = 1, glow = 0, accent = C.lime, upper, children}) => {
  if (t >= until || (at >= 0 && t < at)) return null;
  const e = at < 0 ? 1 : EMPH(lin(t, at, at + 0.2));
  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        width: w,
        textAlign: align,
        opacity: e,
        transform: `${fromRight ? `translateX(${(1 - e) * 420}px)` : `translateY(${(1 - e) * 26}px)`} scale(${scale})`,
        transformOrigin: align === 'center' ? '50% 50%' : '0% 50%',
        color,
        font: `${weight} ${size}px/1.06 ${C.font}`,
        letterSpacing: size > 80 ? -1 : 0,
        textTransform: upper ? 'uppercase' : 'none',
        whiteSpace: 'nowrap',
        textShadow: glow > 0 ? `${SHADOW}, 0 0 ${18 + 50 * glow}px ${accent}` : SHADOW,
      }}
    >
      {children}
    </div>
  );
};

const Chip: React.FC<{t: number; at: number; until: number; x: number; y: number; size: number; accent: string; solid?: boolean; children: React.ReactNode}> = ({t, at, until, x, y, size, accent, solid, children}) => {
  if (t >= until || (at >= 0 && t < at)) return null;
  const e = at < 0 ? 1 : EMPH(lin(t, at, at + 0.22));
  const pulse = 0.5 - 0.5 * Math.cos((2 * Math.PI * t) / 0.96);
  return (
    <div style={{position: 'absolute', left: x, top: y, transform: `translate(-50%, -50%) scale(${(0.75 + 0.25 * e) * (1 + 0.04 * pulse)})`, opacity: e, padding: '16px 34px', borderRadius: 22, border: `5px solid ${accent}`, background: solid ? accent : 'rgba(8,9,10,0.82)', color: solid ? '#0b0c0d' : accent, font: `800 ${size}px/1 ${C.font}`, whiteSpace: 'nowrap', boxShadow: `0 0 34px ${accent}55`}}>
      {children}
    </div>
  );
};

/** dark band behind top text, so it reads over any photo */
const TopShade: React.FC<{h?: number; k?: number}> = ({h = 820, k = 0.85}) => <div style={{position: 'absolute', left: 0, right: 0, top: 0, height: h, background: `linear-gradient(180deg, rgba(0,0,0,${k}) 0%, rgba(0,0,0,${k * 0.7}) 45%, rgba(0,0,0,0) 100%)`}} />;

/** a photo card (breakdown): the still cropped around its focus point, drops in from above */
const Card: React.FC<{t: number; at: number; until: number; x: number; y: number; w: number; h: number; src: string; focus: number[]; zoom: number; accent: string}> = ({t, at, until, x, y, w, h, src, focus, zoom, accent}) => {
  if (t < at || t >= until) return null;
  const e = EMPH(lin(t, at, at + 0.25));
  // cover the card, then zoom in around the focus point (stills are 1152×2048)
  const iw = Math.max(w, (h * 1152) / 2048) * zoom;
  const ih = iw * (2048 / 1152);
  return (
    <div style={{position: 'absolute', left: x, top: y, width: w, height: h, borderRadius: 22, overflow: 'hidden', border: `4px solid ${accent}`, boxShadow: `0 12px 40px rgba(0,0,0,0.7), 0 0 26px ${accent}44`, opacity: clamp01(e * 1.6), transform: `translateY(${(1 - e) * -70}px) scale(${0.85 + 0.15 * e})`, background: '#000'}}>
      <Img src={staticFile(src)} style={{position: 'absolute', width: iw, height: ih, left: w / 2 - focus[0] * iw, top: h / 2 - focus[1] * ih}} />
    </div>
  );
};

const RUN_BG = `radial-gradient(ellipse at 50% 30%, ${C.bg2} 0%, ${C.bg} 60%, #0c0d0e 100%)`;

export const MathCut: React.FC<{ep: string; sound?: boolean}> = ({ep: id, sound = true}) => {
  const ep = CUT_EPISODES[id];
  const frame = useCurrentFrame();
  const t = frame / 30;
  const spec = ep.beat as BeatSpec;
  const b = (n: number) => beatTime(spec, n);
  const L = ep.timeline;
  const A = ep.accent;
  const X = ep.text;
  const I = ep.images;
  const END = ep.seconds + 1;

  // ── runner time: speed-ramp into every run shot, slow-mo in the impact ──
  const cuts = L.run.cuts.map(b);
  const ramp = [
    ...cuts.map((c, i) => ({a: c, b: i + 1 < cuts.length ? cuts[i + 1] : b(L.run.end), rate: 1, kick: 2.4, kickDur: 0.42})),
    {a: b(L.impact.start), b: b(L.impact.end), rate: 0.16},
  ];
  const tau = speedRamp(t, ramp);
  const track = (cam: Cam, postT?: number, reveal = 1e3) => (
    <Track3D t={tau} km={Number(X.km)} cam={cam} accent={A} postT={postT} B={{...B29, reveal, twist: 1e4, tease: 1e4}} S={1e4} />
  );

  // ── picture ──
  let pic: React.ReactNode = null;
  let blur = 0;
  if (t < b(L.hook.end)) {
    pic = <StripReveal t={t} images={I.strips} full={I.hero} land={L.hook.lands.map(b)} merge={b(L.hook.merge)} end={b(L.hook.end)} />;
  } else if (t < b(L.kcal.end)) {
    const im = impact(t, b(L.kcal.land), {punch: 0.035, shake: 7});
    pic = (
      <AbsoluteFill style={{transform: `translate(${im.x}px, ${im.y}px) scale(${im.scale})`}}>
        <KenBurns src={I.kcal} t={t} a={b(L.kcal.start)} b={b(L.kcal.end)} from={1.04} to={1.16} origin="50% 60%" />
      </AbsoluteFill>
    );
  } else if (t < b(L.bridge.end)) {
    const w = b(L.bridge.wipe);
    pic = (
      <StripWipe
        t={t}
        a={w}
        dur={b(L.bridge.wipe + L.bridge.wipeBeats) - w}
        A={<BandParallax src={I.layers} t={t} a={b(L.bridge.start)} b={w + 0.4} />}
        B={<KenBurns src={I.track} t={t} a={w} b={b(L.bridge.end)} from={1.0} to={1.1} origin="50% 75%" />}
      />
    );
  } else if (t < b(L.run.end)) {
    const i = cuts.filter((c) => t >= c).length - 1;
    const shot = ep.cameras.shots[Math.min(i, ep.cameras.shots.length - 1)];
    const end = i + 1 < cuts.length ? cuts[i + 1] : b(L.run.end);
    const k = lin(t, cuts[i], end);
    const cam = {d: shot.d * (1 - 0.1 * k), a: shot.a + shot.drift * k, h: shot.h};
    // motion blur on the cut: 2 frames each side
    const near = Math.min(...cuts.slice(1).map((c) => Math.abs(t - c)), Math.abs(t - b(L.run.end)));
    blur = near < 0.07 ? 7 * (1 - near / 0.07) : 0;
    pic = <AbsoluteFill style={{background: RUN_BG}}>{track(cam)}</AbsoluteFill>;
  } else if (t < b(L.impact.end)) {
    const a = b(L.impact.start);
    const e = EMPH(lin(t, a, a + 1.3));
    const c = ep.cameras.impact;
    const cam = {d: Math.exp(Math.log(c.from) + (Math.log(c.to) - Math.log(c.from)) * e), a: c.a, h: 0.3 + (c.h - 0.3) * e};
    pic = <AbsoluteFill style={{background: RUN_BG}}>{track(cam, t, a + 0.1)}</AbsoluteFill>;
  } else if (t < b(L.breakdown.end)) {
    // the runner keeps going, dimmed, behind the cards
    pic = (
      <AbsoluteFill style={{background: RUN_BG}}>
        <div style={{position: 'absolute', inset: 0, opacity: 0.35}}>{track({d: 10, a: 0, h: 0.3})}</div>
      </AbsoluteFill>
    );
  } else if (t < b(L.solution.start)) {
    const meal = <KenBurns src={I.meal} t={t} a={b(L.meal.start)} b={b(L.solution.start)} from={1.02} to={1.12} origin="50% 65%" />;
    if (t < b(L.meal.full)) {
      pic = (
        <SplitScreen
          t={t}
          a={b(L.meal.start)}
          y={1000}
          line={A}
          top={<div style={{position: 'absolute', inset: 0, transform: 'translateY(-170px)'}}>{meal}</div>}
          bottom={<AbsoluteFill style={{background: C.bg}}>{track(ep.cameras.split)}</AbsoluteFill>}
        />
      );
    } else {
      const e = EMPH(lin(t, b(L.meal.full), b(L.meal.full) + 0.25));
      pic = <div style={{position: 'absolute', inset: 0, transform: `scale(${1.06 - 0.06 * e})`}}>{meal}</div>;
    }
  } else {
    const a = b(L.solution.start);
    pic = (
      <AbsoluteFill style={{background: '#000'}}>
        <div style={{position: 'absolute', inset: 0, opacity: EMPH(lin(t, a, a + 0.5))}}>
          <KenBurns src={I.solution} t={t} a={a} b={ep.seconds} from={1.0} to={1.1} dark={0.45} origin="50% 60%" />
        </div>
      </AbsoluteFill>
    );
  }

  // ── text ──
  const kLand = b(L.kcal.land);
  const kImp = impact(t, kLand, {punch: 0.12, shake: 6});
  const rEnd = b(L.run.end);
  const iA = b(L.impact.start);
  const iImp = impact(t, iA, {punch: 0.22, shake: 6, glowFor: 2.2});
  const bA = b(L.breakdown.start);
  const bEnd = b(L.breakdown.end);
  const totAt = b(L.breakdown.total);
  const totImp = impact(t, totAt, {punch: 0.14, shake: 5});
  const mA = b(L.meal.start);
  const mKm = b(L.meal.km);
  const mImp = impact(t, mKm, {punch: 0.18, shake: 6});
  const sA = b(L.solution.start);
  const pops = L.solution.pops.map(b);
  const saveImp = impact(t, pops[2], {punch: 0.16, shake: 5});
  const tagK = EMPH(lin(t, ep.tagFrom, ep.tagFrom + 0.25));

  // breakdown layout: 3 cards with "+" between, the total below
  const CW = 250;
  const CH = 360;
  const PLUS = 58;
  const rowX = (950 - (3 * CW + 2 * PLUS)) / 2;
  const cx = (i: number) => rowX + i * (CW + PLUS);

  const musicVol = (f: number) => {
    const s = f / 30;
    return 0.42 * clamp01(s / 0.15) * clamp01((ep.seconds - s) / 1.2);
  };

  return (
    <AbsoluteFill style={{background: '#000', overflow: 'hidden'}}>
      <AbsoluteFill style={{filter: blur > 0 ? `blur(${blur}px)` : undefined, transform: blur > 0 ? `scale(${1 + blur * 0.006})` : undefined}}>{pic}</AbsoluteFill>
      <Grade t={t} />
      {/* readability shade under the top text (not on the dark 3D shots) */}
      {t < b(L.bridge.start) || (t >= mA && t < sA) ? <TopShade /> : null}
      {t >= sA ? <TopShade h={900} k={0.7} /> : null}

      {/* hook — on screen at frame 0, no fade; the "? KM" box sits BELOW the title */}
      <T t={t} at={-1} until={b(L.hook.end)} y={150} size={68} upper>
        {X.q1.split(' to run ')[0]}
        <br />
        to run {X.q1.split(' to run ')[1]}
      </T>
      <T t={t} at={-1} until={b(L.hook.end)} y={318} size={104} color={A} glow={0.4} accent={A}>
        {X.q2}
      </T>
      <Chip t={t} at={-1} until={b(L.hook.end)} x={250} y={530} size={84} accent={A}>
        ? KM
      </Chip>

      {/* kcal: fixed number, lands with a hit */}
      <T t={t} at={b(L.kcal.start)} until={b(L.kcal.end)} y={170} size={74}>
        {X.kcalLabel}
      </T>
      <T t={t} at={kLand} until={b(L.kcal.end)} y={265} size={210} color={A} scale={kImp.scale} glow={kImp.glow * 0.8} accent={A}>
        <span style={{display: 'inline-block', transform: `translate(${kImp.x}px, ${kImp.y}px)`}}>
          {X.kcal}
          <span style={{fontSize: 80, color: C.white, marginLeft: 18, letterSpacing: 0}}>kcal</span>
        </span>
      </T>
      <Flash t={t} at={kLand} color={A} max={0.25} />

      {/* run: the question stays open ("? KM") + the assumptions */}
      <Chip t={t} at={b(L.run.start) + 0.1} until={rEnd} x={300} y={250} size={130} accent={A}>
        ? KM
      </Chip>
      <T t={t} at={b(L.run.start) + 0.5} until={rEnd} y={400} size={50} weight={700}>
        {X.runLines[0]}
      </T>
      <T t={t} at={b(L.run.start) + 1.0} until={rEnd} y={470} size={50} weight={700} color={A} accent={A}>
        {X.runLines[1]}
      </T>

      {/* impact: ≈ km + time, centre */}
      {t >= iA && t < b(L.impact.end) ? (
        <div style={{position: 'absolute', inset: 0, transform: `translate(${iImp.x}px, ${iImp.y}px)`}}>
          {/* dark backing: the 3D km posts must never sit behind the number */}
          <div style={{position: 'absolute', left: 0, top: 440, width: W, height: 700, opacity: EMPH(lin(t, iA, iA + 0.2)), background: 'radial-gradient(ellipse 52% 50% at 47% 50%, rgba(6,7,8,0.92) 0%, rgba(6,7,8,0.75) 55%, rgba(6,7,8,0) 100%)'}} />
          <T t={t} at={iA} until={b(L.impact.end)} x={60} w={830} y={540} size={250} color={A} align="center" scale={iImp.scale} glow={0.35 + 0.65 * iImp.glow} accent={A}>
            ≈ {X.km}
            <span style={{fontSize: 110, color: C.white, letterSpacing: 0}}> KM</span>
          </T>
          <T t={t} at={b(L.impact.time)} until={b(L.impact.end)} x={60} w={830} y={830} size={96} align="center">
            ≈ {X.time}
          </T>
          <T t={t} at={iA + 0.3} until={b(L.impact.end)} x={60} w={830} y={960} size={52} weight={700} align="center" color={A} accent={A} upper>
            {X.kmSub}
          </T>
        </div>
      ) : null}
      <Flash t={t} at={iA} color={A} max={0.35} dur={0.4} />

      {/* breakdown: burger + fries + Coke = total (the user's photos) */}
      <T t={t} at={bA} until={bEnd} y={190} size={100} x={40} w={880} align="center">
        {X.breakdownHead}
      </T>
      {X.items.map((it, i) => {
        const at = b(L.breakdown.items[i]);
        if (t < at || t >= bEnd) return null;
        const e = EMPH(lin(t, at, at + 0.25));
        return (
          <React.Fragment key={it.name}>
            <Card t={t} at={at} until={bEnd} x={cx(i)} y={420} w={CW} h={CH} src={it.img} focus={it.focus} zoom={it.zoom} accent={A} />
            <div style={{position: 'absolute', left: cx(i) - 20, width: CW + 40, top: 805, textAlign: 'center', opacity: e, color: A, font: `800 76px/1 ${C.font}`, textShadow: SHADOW}}>{it.kcal}</div>
            <div style={{position: 'absolute', left: cx(i) - 30, width: CW + 60, top: 892, textAlign: 'center', opacity: e, color: C.white, font: `700 42px/1.08 ${C.font}`, textShadow: SHADOW}}>{it.name.split('\n').map((w, j) => <div key={j}>{w}</div>)}</div>
            {i > 0 ? <div style={{position: 'absolute', left: cx(i) - PLUS, width: PLUS, top: 560, textAlign: 'center', opacity: e, color: C.white, font: `800 80px/1 ${C.font}`}}>+</div> : null}
          </React.Fragment>
        );
      })}
      {t >= totAt && t < bEnd ? (
        <div style={{position: 'absolute', inset: 0, transform: `translate(${totImp.x}px, ${totImp.y}px)`}}>
          <T t={t} at={totAt} until={bEnd} y={1060} size={130} x={40} w={880} align="center" scale={totImp.scale} glow={0.3 + 0.7 * totImp.glow} color={A} accent={A}>
            = {X.total}
            <span style={{fontSize: 70, color: C.white, letterSpacing: 0}}> kcal</span>
          </T>
        </div>
      ) : null}
      <Flash t={t} at={totAt} color={A} max={0.22} />

      {/* the full meal: ≈ km + time */}
      <T t={t} at={mA} until={sA} y={160} size={64} upper fromRight>
        {X.mealHead}
      </T>
      {t >= mKm && t < sA ? (
        <div style={{position: 'absolute', inset: 0, transform: `translate(${mImp.x}px, ${mImp.y}px)`}}>
          <T t={t} at={mKm} until={sA} y={250} size={190} color={A} scale={mImp.scale} glow={0.3 + 0.7 * mImp.glow} accent={A}>
            ≈ {X.mealKm}
            <span style={{fontSize: 90, color: C.white, letterSpacing: 0}}> KM</span>
          </T>
        </div>
      ) : null}
      <T t={t} at={b(L.meal.time)} until={sA} y={470} size={90}>
        ≈ {X.mealTime}
      </T>
      <Flash t={t} at={mKm} color={A} max={0.28} />

      {/* solution end card */}
      {t >= sA ? <Logo x={475} y={200} k={lin(t, sA, sA + 0.9)} scale={0.34} wordmark={false} /> : null}
      <T t={t} at={pops[0]} until={END} y={305} size={66} x={40} w={870} align="center" upper>
        {X.sol1}
      </T>
      <T t={t} at={pops[1]} until={END} y={405} size={64} x={40} w={870} align="center" weight={700}>
        {X.sol2}
      </T>
      {t >= pops[2] ? (
        <div style={{position: 'absolute', inset: 0, transform: `translate(${saveImp.x}px, ${saveImp.y}px)`}}>
          <T t={t} at={pops[2]} until={END} y={500} size={120} x={40} w={870} align="center" color={A} scale={saveImp.scale} glow={0.3 + 0.7 * saveImp.glow} accent={A}>
            {X.sol3}
          </T>
        </div>
      ) : null}
      <Flash t={t} at={pops[2]} color={A} max={0.2} />
      <Chip t={t} at={pops[3]} until={END} x={475} y={1240} size={72} accent={A} solid>
        {X.follow}
      </Chip>
      <T t={t} at={pops[3] + 0.12} until={END} y={1320} size={50} weight={700} align="center" x={40} w={870}>
        {X.followSub}
      </T>
      {t >= pops[4] ? (
        <div style={{position: 'absolute', left: 45, width: 860, top: 1440, opacity: EMPH(lin(t, pops[4], pops[4] + 0.3)), color: 'rgba(255,255,255,0.75)', font: `500 30px/1.25 ${C.font}`, textAlign: 'center', padding: '10px 16px', borderRadius: 14, background: 'rgba(0,0,0,0.75)', boxSizing: 'border-box'}}>
          {X.source}
        </div>
      ) : null}

      {/* series tag, top-left, from tagFrom (never on frame 0), off on the end card and the breakdown */}
      {tagK > 0.001 && t < sA && !(t >= bA && t < bEnd) ? (
        <div style={{position: 'absolute', left: 70, top: 70, opacity: tagK, transform: `translateX(${(1 - tagK) * -24}px)`, padding: '8px 18px 10px', borderRadius: 12, background: 'rgba(0,0,0,0.55)', border: `3px solid ${A}`, color: A, font: `700 42px/1 ${C.font}`, whiteSpace: 'nowrap'}}>
          GoalCrush Math · {ep.id}
        </div>
      ) : null}

      {sound && ep.music ? <Audio src={staticFile(ep.music)} volume={musicVol} /> : null}
    </AbsoluteFill>
  );
};
