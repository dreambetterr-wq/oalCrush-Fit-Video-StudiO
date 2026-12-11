/**
 * GoalCrush Math — "MathCut" template (from E03 on): beat-cut edit of the user's food stills + the series
 * runner, 1080×1920, 30 fps, ~21 s, no music (the trending sound is added in-app).
 * Everything an episode changes lives in episodes/E0X.json (texts, numbers, images, beat timeline, cameras);
 * the effects live in fx.tsx. See reels/goalcrush-math/TEMPLATE.md for making the next episode.
 *
 * Scenes: hook (strips → hero, question at frame 0) · kcal counter · bridge (layers parallax → strip wipe →
 * burger on the track) · run (beat-cut angles, speed-ramp, KM counter) · impact (slow-mo, ≈ km) ·
 * twist (quick cuts → split-screen → full meal, kcal + km) · end card (next episode, FOLLOW, logo, source).
 * Text ≥ 42 px (source line 30 px), nothing important below y 1536 or right of x 950.
 */
import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {Logo} from '../kit';
import {C, EMPH, lin} from '../reel10v2/story';
import {B as B29} from './episodes';
import {BandParallax, type BeatSpec, beatTime, counterValue, Digits, Flash, fmtNum, Grade, impact, KenBurns, speedRamp, SplitScreen, StripReveal, StripWipe, W} from './fx';
import {type Cam, Track3D} from './Track3D';
import E03 from './episodes/E03.json';

export type CutConfig = typeof E03;
export const CUT_EPISODES: Record<string, CutConfig> = {E03};
export const cutSeconds = (id: string) => CUT_EPISODES[id].seconds;

const EMOJI = '"Noto Color Emoji"';
const Emo: React.FC<{children: string}> = ({children}) => <span style={{fontFamily: EMOJI, fontWeight: 400, letterSpacing: 0}}>{children}</span>;
const SHADOW = '0 4px 24px rgba(0,0,0,0.9), 0 0 2px rgba(0,0,0,0.9)';

/** text block: rises / fades in over 0.2 s from `at` (at < 0 = on screen at frame 0), optional slide from the right */
const T: React.FC<{t: number; at: number; until: number; y: number; size: number; color?: string; weight?: number; x?: number; w?: number; align?: 'left' | 'center'; fromRight?: boolean; scale?: number; glow?: number; accent?: string; children: React.ReactNode}> = ({t, at, until, y, size, color = C.white, weight = 800, x = 70, w = 860, align = 'left', fromRight, scale = 1, glow = 0, accent = C.lime, children}) => {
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
  const pulse = at < 0 ? 0.5 - 0.5 * Math.cos((2 * Math.PI * t) / 0.96) : 0;
  return (
    <div style={{position: 'absolute', left: x, top: y, transform: `translate(-50%, -50%) scale(${(0.75 + 0.25 * e) * (1 + 0.05 * pulse)})`, opacity: e, padding: '16px 34px', borderRadius: 22, border: `5px solid ${accent}`, background: solid ? accent : 'rgba(8,9,10,0.82)', color: solid ? '#0b0c0d' : accent, font: `800 ${size}px/1 ${C.font}`, whiteSpace: 'nowrap', boxShadow: `0 0 34px ${accent}55`}}>
      {children}
    </div>
  );
};

/** dark band behind top text, so it reads over any photo */
const TopShade: React.FC<{h?: number; k?: number}> = ({h = 820, k = 0.85}) => <div style={{position: 'absolute', left: 0, right: 0, top: 0, height: h, background: `linear-gradient(180deg, rgba(0,0,0,${k}) 0%, rgba(0,0,0,${k * 0.7}) 45%, rgba(0,0,0,0) 100%)`}} />;

export const MathCut: React.FC<{ep: string}> = ({ep: id}) => {
  const ep = CUT_EPISODES[id];
  const frame = useCurrentFrame();
  const t = frame / 30;
  const spec = ep.beat as BeatSpec;
  const b = (n: number) => beatTime(spec, n);
  const L = ep.timeline;
  const A = ep.accent;
  const N = ep.numbers;
  const X = ep.text;
  const I = ep.images;

  // ── runner time: speed-ramp into every run shot, slow-mo in the impact, real time in the twist split ──
  const cuts = L.run.cuts.map(b);
  const ramp = [
    ...cuts.map((c, i) => ({a: c, b: i + 1 < cuts.length ? cuts[i + 1] : b(L.run.end), rate: 1, kick: 2.4, kickDur: 0.42})),
    {a: b(L.impact.start), b: b(L.impact.end), rate: 0.16},
  ];
  const tau = speedRamp(t, ramp);
  const track = (cam: Cam, postT?: number, reveal = 1e3) => (
    <Track3D t={tau} km={N.km} cam={cam} accent={A} postT={postT} B={{...B29, reveal, twist: 1e4, tease: 1e4}} S={1e4} />
  );

  // ── picture ──
  let pic: React.ReactNode = null;
  let blur = 0;
  if (t < b(L.hook.end)) {
    pic = <StripReveal t={t} images={I.strips} full={I.hero} land={L.hook.lands.map(b)} merge={b(L.hook.merge)} end={b(L.hook.end)} />;
  } else if (t < b(L.kcal.end)) {
    const land = b(L.kcal.land);
    const im = impact(t, land, {punch: 0.035, shake: 7});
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
    pic = <AbsoluteFill style={{background: `radial-gradient(ellipse at 50% 30%, ${C.bg2} 0%, ${C.bg} 60%, #0c0d0e 100%)`}}>{track(cam)}</AbsoluteFill>;
  } else if (t < b(L.impact.end)) {
    const a = b(L.impact.start);
    const e = EMPH(lin(t, a, a + 1.3));
    const c = ep.cameras.impact;
    const cam = {d: Math.exp(Math.log(c.from) + (Math.log(c.to) - Math.log(c.from)) * e), a: c.a, h: 0.3 + (c.h - 0.3) * e};
    pic = <AbsoluteFill style={{background: `radial-gradient(ellipse at 50% 30%, ${C.bg2} 0%, ${C.bg} 60%, #0c0d0e 100%)`}}>{track(cam, t, a + 0.1)}</AbsoluteFill>;
  } else if (t < b(L.twist.end)) {
    const s = b(L.twist.start);
    const q = I.quick;
    const qi = Math.floor((t - s) / (b(L.twist.quickEvery) - b(0)));
    const meal = <KenBurns src={I.meal} t={t} a={b(L.twist.split)} b={b(L.twist.end)} from={1.02} to={1.12} origin="50% 65%" />;
    if (t < b(L.twist.split) && qi < q.length) {
      const at = s + qi * (b(L.twist.quickEvery) - b(0));
      // each quick cut slides in from the right
      const e = EMPH(lin(t, at, at + 0.16));
      pic = (
        <AbsoluteFill style={{background: '#000'}}>
          <div style={{position: 'absolute', inset: 0, transform: `translateX(${(1 - e) * W * 0.35}px)`}}>
            <KenBurns src={q[qi]} t={t} a={at} b={at + 0.48} from={1.12} to={1.0} />
          </div>
        </AbsoluteFill>
      );
    } else if (t < b(L.twist.full)) {
      const sc = ep.cameras.split;
      pic = (
        <SplitScreen
          t={t}
          a={b(L.twist.split)}
          y={1000}
          line={A}
          top={<div style={{position: 'absolute', inset: 0, transform: 'translateY(-170px)'}}>{meal}</div>}
          bottom={<AbsoluteFill style={{background: C.bg}}>{track(sc)}</AbsoluteFill>}
        />
      );
    } else {
      const e = EMPH(lin(t, b(L.twist.full), b(L.twist.full) + 0.25));
      pic = <div style={{position: 'absolute', inset: 0, transform: `scale(${1.06 - 0.06 * e})`}}>{meal}</div>;
    }
  } else {
    const a = b(L.end.start);
    const fade = EMPH(lin(t, a, a + 0.6));
    pic = (
      <AbsoluteFill style={{background: '#000'}}>
        <div style={{position: 'absolute', inset: 0, opacity: fade}}>
          <KenBurns src={I.end} t={t} a={a} b={ep.seconds} from={1.0} to={1.1} dark={0.5} />
        </div>
      </AbsoluteFill>
    );
  }

  // ── text ──
  const kLand = b(L.kcal.land);
  const kImp = impact(t, kLand, {punch: 0.12, shake: 6});
  const rEnd = b(L.run.end);
  const km = counterValue(t, b(L.run.countFrom), rEnd, 0, N.km, 1);
  const iA = b(L.impact.start);
  const iImp = impact(t, iA, {punch: 0.22, shake: 6, glowFor: 2.2});
  const tw = b(L.twist.start);
  const twKcal = counterValue(t, b(L.twist.countFrom), b(L.twist.countTo), N.kcal, N.twistKcal, 0);
  const twKmAt = b(L.twist.km);
  const twImp = impact(t, twKmAt, {punch: 0.18, shake: 6});
  const eA = b(L.end.start);
  const pops = L.end.pops.map(b);
  const endAt = ep.seconds + 1;

  const tagK = EMPH(lin(t, ep.tagFrom, ep.tagFrom + 0.25));
  return (
    <AbsoluteFill style={{background: '#000', overflow: 'hidden'}}>
      <AbsoluteFill style={{filter: blur > 0 ? `blur(${blur}px)` : undefined, transform: blur > 0 ? `scale(${1 + blur * 0.006})` : undefined}}>{pic}</AbsoluteFill>
      <Grade t={t} />
      {/* readability shade under the top text (not in the run shots: the 3D background is already dark) */}
      {t < b(L.bridge.start) || (t >= tw && t < eA) ? <TopShade /> : null}
      {t >= eA ? <TopShade h={700} k={0.6} /> : null}

      {/* hook — on screen at frame 0, no fade */}
      <T t={t} at={-1} until={b(L.hook.end)} y={150} size={70}>
        <span style={{textTransform: 'uppercase'}}>{X.q1}</span>
      </T>
      <T t={t} at={-1} until={b(L.hook.end)} y={325} size={100} color={A} glow={0.4} accent={A}>
        {X.q2}
      </T>
      <Chip t={t} at={-1} until={b(L.hook.end)} x={250} y={540} size={84} accent={A}>
        ? KM
      </Chip>

      {/* kcal counter */}
      <T t={t} at={b(L.kcal.start)} until={b(L.kcal.end)} y={170} size={74}>
        {X.kcalLabel}
      </T>
      <T t={t} at={b(L.kcal.start) + 0.05} until={b(L.kcal.end)} y={265} size={200} color={A} scale={kImp.scale} glow={kImp.glow * 0.8} accent={A}>
        <span style={{display: 'inline-block', transform: `translate(${kImp.x}px, ${kImp.y}px)`}}>
          <Digits text={fmtNum(counterValue(t, b(L.kcal.countFrom), kLand, 0, N.kcal))} />
          <span style={{fontSize: 76, color: C.white, marginLeft: 18, letterSpacing: 0}}>kcal</span>
        </span>
      </T>
      <Flash t={t} at={kLand} color={A} max={0.3} />

      {/* run: KM counter */}
      <T t={t} at={b(L.run.start) + 0.1} until={rEnd} y={150} size={190} color={A} accent={A}>
        <Digits text={km.toFixed(1)} />
        <span style={{fontSize: 76, color: C.white, marginLeft: 18, letterSpacing: 0}}>KM</span>
      </T>
      <T t={t} at={b(L.run.start) + 0.5} until={rEnd} y={370} size={48} weight={700}>
        {X.runLine}
      </T>

      {/* impact: ≈ km, centre */}
      {t >= iA && t < b(L.impact.end) ? (
        <div style={{position: 'absolute', inset: 0, transform: `translate(${iImp.x}px, ${iImp.y}px)`}}>
          {/* dark backing: the 3D km posts must never sit behind the number (a post behind "." reads as ":") */}
          <div style={{position: 'absolute', left: 0, top: 470, width: W, height: 520, opacity: EMPH(lin(t, iA, iA + 0.2)), background: 'radial-gradient(ellipse 52% 50% at 47% 50%, rgba(6,7,8,0.92) 0%, rgba(6,7,8,0.75) 55%, rgba(6,7,8,0) 100%)'}} />
          <T t={t} at={iA} until={b(L.impact.end)} x={60} w={880} y={560} size={250} color={A} align="center" scale={iImp.scale} glow={0.35 + 0.65 * iImp.glow} accent={A}>
            ≈ <Digits text={N.km.toFixed(1)} />
            <span style={{fontSize: 110, color: C.white, letterSpacing: 0}}> KM</span>
          </T>
          <T t={t} at={iA + 0.3} until={b(L.impact.end)} x={60} w={880} y={860} size={60} weight={700} align="center">
            <span style={{textTransform: 'uppercase'}}>{X.revealSub}</span>
          </T>
        </div>
      ) : null}
      <Flash t={t} at={iA} color={A} max={0.4} dur={0.4} />

      {/* twist: full meal */}
      <T t={t} at={tw} until={b(L.twist.end)} y={160} size={104} fromRight>
        {X.twist1}
      </T>
      <T t={t} at={tw + 0.12} until={b(L.twist.end)} y={280} size={64} color={A} weight={700} fromRight accent={A}>
        {X.twist2}
      </T>
      <T t={t} at={b(L.twist.countFrom)} until={b(L.twist.end)} y={390} size={104} fromRight>
        ≈ <Digits text={fmtNum(twKcal)} />
        <span style={{fontSize: 60, marginLeft: 14, letterSpacing: 0}}>kcal</span>
      </T>
      {t >= twKmAt && t < b(L.twist.end) ? (
        <div style={{position: 'absolute', inset: 0, transform: `translate(${twImp.x}px, ${twImp.y}px)`}}>
          <T t={t} at={twKmAt} until={b(L.twist.end)} y={520} size={150} color={A} scale={twImp.scale} glow={0.3 + 0.7 * twImp.glow} accent={A}>
            = <Digits text={N.twistKm.toFixed(1)} />
            <span style={{fontSize: 80, color: C.white, letterSpacing: 0}}> KM </span>
            <Emo>{X.twistEmoji}</Emo>
          </T>
        </div>
      ) : null}
      <Flash t={t} at={twKmAt} color={A} max={0.3} />

      {/* end card */}
      {t >= pops[2] ? <Logo x={W * 0.44} y={250} k={lin(t, pops[2], pops[2] + 0.9)} scale={0.36} wordmark={false} /> : null}
      <T t={t} at={pops[0]} until={endAt} y={380} size={70} align="center" x={40} w={880}>
        {X.next1}
      </T>
      <T t={t} at={pops[0] + 0.1} until={endAt} y={465} size={82} color={A} align="center" x={40} w={880} accent={A}>
        {X.next2} <Emo>{X.nextEmoji}</Emo>
      </T>
      <Chip t={t} at={pops[1]} until={endAt} x={475} y={1230} size={72} accent={A} solid>
        {X.follow}
      </Chip>
      <T t={t} at={pops[1] + 0.12} until={endAt} y={1310} size={50} weight={700} align="center" x={40} w={880}>
        {X.followSub}
      </T>
      {t >= pops[3] ? (
        <div style={{position: 'absolute', left: 45, width: 860, top: 1440, opacity: EMPH(lin(t, pops[3], pops[3] + 0.3)), color: 'rgba(255,255,255,0.7)', font: `500 30px/1.25 ${C.font}`, textAlign: 'center', padding: '10px 16px', borderRadius: 14, background: 'rgba(0,0,0,0.75)', boxSizing: 'border-box'}}>
          {X.source}
        </div>
      ) : null}

      {/* series tag, top-left, from tagFrom (never on frame 0) */}
      {tagK > 0.001 && t < eA ? (
        <div style={{position: 'absolute', left: 70, top: 70, opacity: tagK, transform: `translateX(${(1 - tagK) * -24}px)`, padding: '8px 18px 10px', borderRadius: 12, background: 'rgba(0,0,0,0.55)', border: `3px solid ${A}`, color: A, font: `700 42px/1 ${C.font}`, whiteSpace: 'nowrap'}}>
          GoalCrush Math · {ep.id}
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
