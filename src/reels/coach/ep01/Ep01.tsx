/**
 * GoalCrush Fit — Episode 01: WHY YOUR MUSCLES GROW WHEN YOU REST (35.0 s, 1050 frames, 1080×1920, 30 fps).
 * English VO by default (vo-en.json, en-US-AndrewNeural); lang='ar' = Moroccan Darija (vo.json) · English keywords · built on the coach rig + x-ray anatomy.
 *
 * Scenes (s)                                    VO line (start–end)
 *   01 HOOK        0.0–3.0   curl → punch-in, x-ray reveal          l01 0.15–2.10
 *   02 INSIDE      3.0–7.0   biceps close-up, MECHANICAL TENSION    l02 3.10–6.37
 *   03 STIMULUS    7.0–12.0  reps + x-ray lens, TRAINING = STIMULUS l03 7.20–11.38
 *   04 RECOVERY   12.0–17.0  home, night → morning                  l04 12.20–15.86
 *   05 PROTEIN    17.0–23.0  amino acids → ribosome → new protein   l05 17.20–22.41
 *   06 ADAPT      23.0–29.0  train/recover cycles, fiber CSA ↑      l06 23.20–28.82
 *   07 PAYOFF     29.0–32.0  confident curl                         l07 28.97–31.85
 *   08 CTA        32.0–35.0  brand + question                       l08 32.00–33.37 · l09 33.52–34.41
 * (CTA starts at 32.0, 1 s before the brief's 33.0, so the question card lands on the spoken question.)
 */
import React from 'react';
import {AbsoluteFill, Audio, Easing, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Coach, CoachPose, bodyPoint} from '../Coach';
import {SetShapes} from '../CurlTest';
import {BedroomSet, Duvet, HomeLight} from '../sets';
import {FiberBundle, ProteinSynthesis, aminoAnchor, psArrivals, psChainTip, PS} from '../micro';
import {anatomyGeo, HL, FIB} from '../Anatomy';
import {BrandBug, Card, FONT, Keyword, LIME, NAVY, Tag, vis} from '../ui';
import {V, add, armGeom, lerpV, mul} from '../rig';
import {StripWipe} from '../../goalcrush-math/fx';
import {Logo} from '../../kit';
import voAr from './vo.json';
import voEn from './vo-en.json';

export const EP01_FRAMES = 1050;
const cl = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const io = Easing.inOut(Easing.cubic);
const sm = (x: number) => {
  const c = Math.max(0, Math.min(1, x));
  return c * c * (3 - 2 * c);
};
const r01 = (t: number, a: number, b: number) => Math.max(0, Math.min(1, (t - a) / (b - a)));

// ── reps: [up0, up1 (top), down0, down1] ──
const REPS: [number, number, number, number][] = [
  [-0.25, 1.1, 1.5, 2.7],
  [3.4, 4.6, 5.8, 6.9],
  [7.4, 8.4, 8.8, 9.8],
  [10.0, 11.0, 11.3, 12.2],
  [29.35, 30.35, 30.85, 31.85],
];
const liftAt = (t: number) => Math.max(0, ...REPS.map((r) => interpolate(t, r, [0, 1, 1, 0], {...cl, easing: io})));
const actAt = (t: number) =>
  Math.max(
    0,
    ...REPS.map(([u0, , d0, d1]) => (t < u0 || t > d1 + 0.3 ? 0 : t < d0 ? r01(t, u0, u0 + 0.35) : interpolate(t, [d0, d0 + 0.3, d1, d1 + 0.3], [1, 0.65, 0.65, 0], cl))),
  );
const blinkAt = (t: number, at: number[]) =>
  Math.max(
    0,
    ...at.map((b) => {
      const u = (t - b) / 0.12;
      return u < 0 || u > 2 ? 0 : u < 1 ? u : 2 - u;
    }),
  );

// ── cameras ──
type Cam = {s: number; f: V; a: V};
const camLerp = (A: Cam, B: Cam, k: number): Cam => ({s: A.s + (B.s - A.s) * k, f: lerpV(A.f, B.f, k), a: lerpV(A.a, B.a, k)});
const keyCam = (t: number, keys: {t: number; c: Cam; e?: (x: number) => number}[]): Cam => {
  if (t <= keys[0].t) return keys[0].c;
  for (let i = 1; i < keys.length; i++) {
    if (t <= keys[i].t) return camLerp(keys[i - 1].c, keys[i].c, (keys[i].e ?? io)(r01(t, keys[i - 1].t, keys[i].t)));
  }
  return keys[keys.length - 1].c;
};
const toScreen = (c: Cam, p: V): V => add(c.a, mul({x: p.x - c.f.x, y: p.y - c.f.y}, c.s));
const camT = (c: Cam) => `translate(${c.a.x} ${c.a.y}) scale(${c.s}) translate(${-c.f.x} ${-c.f.y})`;
const M: Cam = {s: 1, f: {x: 540, y: 960}, a: {x: 540, y: 960}};
const CAM_A = [
  {t: 0, c: {s: 2.85, f: {x: 668, y: 830}, a: {x: 610, y: 650}}},
  {t: 2.7, c: {s: 3.0, f: {x: 670, y: 825}, a: {x: 605, y: 660}}, e: (x: number) => x},
  {t: 3.7, c: {s: 3.2, f: {x: 672, y: 800}, a: {x: 600, y: 650}}},
  {t: 6.75, c: {s: 3.35, f: {x: 672, y: 800}, a: {x: 600, y: 650}}, e: (x: number) => x},
  {t: 7.7, c: {s: 1.12, f: {x: 500, y: 980}, a: {x: 540, y: 1010}}},
  {t: 12.4, c: {s: 1.17, f: {x: 500, y: 975}, a: {x: 540, y: 1010}}, e: (x: number) => x},
];
const CAM_H = [
  {t: 11.9, c: {s: 1.0, f: {x: 540, y: 1000}, a: {x: 540, y: 1000}}},
  {t: 16.6, c: {s: 1.07, f: {x: 540, y: 990}, a: {x: 540, y: 1000}}, e: (x: number) => x},
  {t: 17.3, c: {s: 2.6, f: {x: 650, y: 800}, a: {x: 560, y: 900}}, e: Easing.in(Easing.cubic)},
];
const CAM_P = [
  {t: 28.8, c: {s: 1.0, f: {x: 540, y: 960}, a: {x: 540, y: 960}}},
  {t: 32.4, c: {s: 1.13, f: {x: 600, y: 880}, a: {x: 540, y: 900}}, e: Easing.inOut(Easing.sin)},
];
const LENS = {c: {x: 250, y: 560}, r: 190, cam: {s: 2.2, f: {x: 660, y: 830}, a: {x: 250, y: 560}} as Cam};

// ── poses ──
const poseA = (t: number, uid = 'c'): CoachPose => {
  const lift = liftAt(t);
  const act = actAt(t);
  const top = REPS.find((r) => t > r[1] && t < r[2]);
  const squeeze = top ? 3 * Math.sin(r01(t, top[1], top[2]) * Math.PI) : 0;
  return {
    elbow: 172 - 122 * lift - squeeze,
    shoulder: 5 * lift,
    blink: blinkAt(t, [2.0, 5.1, 9.0, 11.6]),
    tilt: 1.5 * Math.sin((2 * Math.PI * t) / 5) + 0.7 * Math.sin((2 * Math.PI * t) / 1.7 + 1) - 1.5 * act,
    lean: -1.2 * lift + 0.4 * Math.sin((2 * Math.PI * t) / 4.3),
    bob: 3 * Math.sin((2 * Math.PI * t) / 2.5),
    effort: Math.min(act, sm(lift * 1.4)),
    breath: 0.5 + 0.5 * Math.sin((2 * Math.PI * t) / 2.5),
    act,
    time: t,
    uid,
  };
};
const xrayA = (t: number) => interpolate(t, [0.15, 0.7, 6.8, 7.6], [0, 1, 1, 0], {...cl, easing: io});
/** hook: training stress (hot) until "rest" (1.43 s), then a recovery wave cools the muscle */
const heatA = (t: number) => Math.min(sm(r01(t, 0.3, 0.9)), 1 - sm(r01(t, 1.43, 1.9)));
const coolA = (t: number) => Math.min(r01(t, 1.43, 2.4), 1 - sm(r01(t, 2.9, 3.4)));

// ═════════ scene renderers ═════════
const ParkWorld: React.FC<{cam: Cam; pose: CoachPose; children?: React.ReactNode}> = ({cam, pose, children}) => (
  <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
    <g transform={camT(cam)}>
      <SetShapes />
      <Coach pose={pose} />
      {children}
    </g>
  </svg>
);

/** scenes 01–03 */
const SceneTrain: React.FC<{t: number}> = ({t}) => {
  const cam = keyCam(t, CAM_A);
  const xr = xrayA(t);
  const pose = {...poseA(t), xray: xr, dim: 0.5 * xr, heat: heatA(t), cool: coolA(t)};
  const g = armGeom(-6 + (pose.shoulder ?? 0), 180 - pose.elbow);
  const geo = anatomyGeo(g, pose.act ?? 0);
  const bicMid = add(lerpV(geo.bic.A, geo.bic.B, 0.5), mul(geo.bic.nrm, geo.bic.hA * 0.9));
  const fibPt = add(lerpV(geo.bic.A, geo.bic.B, 0.38), mul(geo.bic.nrm, -geo.bic.hP * 0.2));
  const tenPt = lerpV(geo.bic.B, geo.bicI, 0.5);
  // lens (scene 03)
  const lensK = Math.min(interpolate(t, [8.0, 8.45], [0, 1], {...cl, easing: Easing.out(Easing.back(1.4))}), interpolate(t, [11.55, 11.85], [1, 0], cl));
  const lensPose = {...poseA(t, 'lens'), xray: 1, dim: 0.5};
  const rings: React.ReactNode[] = [];
  REPS.slice(2, 4).forEach((r, i) => {
    for (let k = 0; k < 2; k++) {
      const u = r01(t, r[1] - 0.35 + k * 0.3, r[1] + 0.75 + k * 0.3);
      if (u > 0 && u < 1) rings.push(<circle key={`${i}${k}`} cx={bicMid.x} cy={bicMid.y} r={24 + 120 * u} fill="none" stroke={LIME} strokeWidth={6} opacity={1 - u} />);
    }
  });
  const armScreen = toScreen(cam, bodyPoint(bicMid, pose));
  const reps = t >= REPS[3][1] ? 2 : t >= REPS[2][1] ? 1 : 0;
  const repPop = 1 + 0.25 * Math.max(0, 1 - Math.min(Math.abs(t - REPS[2][1]), Math.abs(t - REPS[3][1])) / 0.3);
  return (
    <AbsoluteFill style={{background: '#DCF1F9'}}>
      <ParkWorld cam={cam} pose={pose} />
      {/* ── 01 hook ── */}
      <Keyword t={t} a={0.15} b={2.9} y={150} size={96} kicker="YOUR MUSCLES GROW" lines={[{text: 'WHEN YOU', at: 1.2}, {text: 'REST?', color: LIME, at: 1.43}]} />
      {/* ── 02 inside the muscle ── */}
      <Card t={t} a={3.74} b={6.9} x={60} y={1110} w={860} title="BICEPS BRACHII" sub="SHORTENS + THICKENS" color={HL} lane={96} to={toScreen(cam, bodyPoint(bicMid, pose))} />
      <Card t={t} a={4.25} b={6.9} x={60} y={1254} w={860} title="MUSCLE FIBERS" sub="CONTRACT" color={FIB} lane={124} to={toScreen(cam, bodyPoint(fibPt, pose))} />
      <Card t={t} a={4.75} b={6.9} x={60} y={1398} w={860} title="TENDON" sub="PULLS THE FOREARM" color="#F1EBDD" lane={152} to={toScreen(cam, bodyPoint(tenPt, pose))} />
      <Keyword t={t} a={5.55} b={7.1} y={150} size={70} lines={[{text: 'MECHANICAL'}, {text: 'TENSION', color: HL, at: 6.1}]} />
      {t > 5.55 && t < 7.35 ? (
        <div style={{position: 'absolute', left: 190, top: 372, width: 700, height: 22, borderRadius: 11, background: 'rgba(8,16,24,0.85)', border: `2px solid ${HL}`, overflow: 'hidden', opacity: vis(t, 5.55, 7.1)}}>
          <div style={{width: `${100 * Math.min(pose.act ?? 0, r01(t, 5.6, 6.2))}%`, height: '100%', background: `linear-gradient(90deg, ${LIME}, ${HL})`}} />
        </div>
      ) : null}
      {/* ── 03 stimulus: x-ray lens synced to the external reps ── */}
      {lensK > 0 ? (
        <>
          <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
            <line x1={LENS.c.x + LENS.r * lensK * 0.98} y1={LENS.c.y} x2={armScreen.x} y2={armScreen.y} stroke={LIME} strokeWidth={4} strokeDasharray="10 8" opacity={lensK} />
            <circle cx={armScreen.x} cy={armScreen.y} r={44} fill="none" stroke={LIME} strokeWidth={5} opacity={lensK} />
          </svg>
          <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{position: 'absolute', inset: 0, clipPath: `circle(${LENS.r * lensK}px at ${LENS.c.x}px ${LENS.c.y}px)`}}>
            <rect width={1080} height={1920} fill="#0C1822" />
            <g transform={camT(LENS.cam)}>
              <SetShapes />
              <Coach pose={lensPose} />
              {rings}
            </g>
          </svg>
          <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
            <circle cx={LENS.c.x} cy={LENS.c.y} r={LENS.r * lensK} fill="none" stroke={LIME} strokeWidth={8} />
          </svg>
          <Tag t={t} a={8.3} b={11.55} x={LENS.c.x - 150} y={LENS.c.y + LENS.r + 22} w={300} text="X-RAY VIEW" color={LIME} />
        </>
      ) : null}
      <Keyword t={t} a={9.35} b={12.3} y={150} size={66} lines={[{text: 'TRAINING ='}, {text: 'STIMULUS', color: LIME, at: 9.88}]} />
      <Tag t={t} a={10.64} b={12.3} x={240} y={1420} w={600} text="NOT GROWTH… YET" color={HL} />
      {t > 8.3 && t < 12.3 ? (
        <div style={{position: 'absolute', left: 780, top: 300, width: 160, height: 160, borderRadius: 26, background: 'rgba(12,24,34,0.9)', border: `5px solid ${LIME}`, textAlign: 'center', opacity: vis(t, 8.3, 12.3)}}>
          <div style={{font: `800 42px/1 ${FONT}`, color: '#fff', marginTop: 16, letterSpacing: 2}}>REPS</div>
          <div style={{font: `900 80px/1 ${FONT}`, color: LIME, marginTop: 4, transform: `scale(${repPop})`}}>{reps}</div>
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

/** scene 04 */
/** muscle rebuilding after one session (schematic: rises for hours, back to baseline by ~48 h). Night shaded. */
const RebuildChart: React.FC<{t: number; a: number; b: number; hours: number}> = ({t, a, b, hours}) => {
  const o = vis(t, a, b);
  if (o <= 0) return null;
  const X = (h: number) => 40 + (h / 48) * 790;
  const f = (h: number) => (h / 10) * Math.exp(1 - h / 10);
  const Y = (h: number) => 150 - 112 * f(h);
  const draw = sm(r01(t, a, a + 0.6));
  const pts = (to: number) => Array.from({length: 97}, (_, i) => (i / 96) * to).map((h) => `${X(h).toFixed(1)},${Y(h).toFixed(1)}`);
  const now = Math.min(48, hours);
  return (
    <div style={{position: 'absolute', left: 70, top: 1196, width: 870, height: 318, borderRadius: 26, background: 'rgba(8,16,24,0.82)', backdropFilter: 'blur(10px)', opacity: o, boxShadow: '0 16px 44px rgba(0,0,0,0.3)'}}>
      <div style={{position: 'absolute', left: 32, top: 20, font: `900 46px/1 ${FONT}`, color: '#fff', letterSpacing: 0.5}}>MUSCLE REBUILDING</div>
      <div style={{position: 'absolute', right: 32, top: 20, font: `900 46px/1 ${FONT}`, color: LIME}}>24–48 H</div>
      <svg viewBox="0 0 870 240" width={870} height={240} style={{position: 'absolute', left: 0, top: 78}}>
        <rect x={X(4)} y={18} width={X(12) - X(4)} height={132} fill="#1B2A55" opacity={0.85} />
        <path d="M 0 -12 A 12 12 0 1 0 10 8 A 9 9 0 1 1 0 -12 Z" transform={`translate(${(X(4) + X(12)) / 2} 40)`} fill="#E9F3D9" />
        <line x1={40} y1={150} x2={830} y2={150} stroke="rgba(255,255,255,0.5)" strokeWidth={3} />
        <polyline points={pts(48 * draw).join(' ')} fill="none" stroke="rgba(255,255,255,0.4)" strokeWidth={5} strokeLinecap="round" />
        <polygon points={`${X(0)},150 ${pts(now).join(' ')} ${X(now)},150`} fill={LIME} opacity={0.3} />
        <polyline points={pts(now).join(' ')} fill="none" stroke={LIME} strokeWidth={6} strokeLinecap="round" />
        <line x1={X(now)} y1={18} x2={X(now)} y2={150} stroke="#fff" strokeWidth={3} strokeDasharray="6 6" />
        <circle cx={X(now)} cy={Y(now)} r={11} fill={LIME} stroke={NAVY} strokeWidth={4} />
        <text x={40} y={206} fill="#fff" style={{font: `800 42px ${FONT}`}}>0 H</text>
        <text x={435} y={206} fill="#fff" textAnchor="middle" style={{font: `800 42px ${FONT}`}}>24 H</text>
        <text x={830} y={206} fill="#fff" textAnchor="end" style={{font: `800 42px ${FONT}`}}>48 H</text>
      </svg>
    </div>
  );
};

/** scene 04 — asleep in bed (night → morning), wakes at 15.6 */
const SceneRest: React.FC<{t: number}> = ({t}) => {
  const cam = keyCam(t, CAM_H);
  const day = sm(r01(t, 14.9, 16.4));
  const hours = 23 + 8 * sm(r01(t, 12.1, 16.4)) + 0.02 * Math.sin(t);
  const awake = sm(r01(t, 15.55, 15.75));
  const pose: CoachPose = {
    elbow: 158,
    shoulder: 0,
    blink: Math.max(1 - awake, blinkAt(t, [16.5])),
    tilt: 7 * (1 - sm(r01(t, 15.5, 16.0))),
    bob: 1.2 * Math.sin((2 * Math.PI * t) / 3.4),
    breath: 0.5 + 0.5 * Math.sin((2 * Math.PI * t) / (awake > 0.5 ? 2.5 : 3.4)),
    dumbbell: false,
    confident: 0.6 * sm(r01(t, 15.8, 16.3)),
    uid: 'home',
    legs: false,
  };
  pose.underArms = <Duvet day={day} breath={pose.breath} />;
  const g = armGeom(-6, 180 - pose.elbow);
  const bic = lerpV(g.U(80, -26), g.U(130, -26), 0.5);
  const zs = [0, 1, 2].map((i) => {
    const u = ((t - 12.2) * 0.45 + i / 3) % 1;
    return {x: 680 + 60 * u + 12 * Math.sin(u * 7), y: 440 - 140 * u, o: Math.sin(Math.PI * u) * (1 - awake), sz: 40 + 26 * u};
  });
  return (
    <AbsoluteFill style={{background: '#2A3556'}}>
      <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        <g transform={camT(cam)}>
          <BedroomSet day={day} hours={hours} time={t} />
          <Coach pose={pose} />
          <HomeLight day={day} />
          {zs.map((z, i) => (
            <text key={i} x={z.x} y={z.y} fill="#fff" opacity={z.o} style={{font: `900 ${z.sz}px ${FONT}`}}>
              Z
            </text>
          ))}
        </g>
      </svg>
      <Keyword t={t} a={12.2} b={17.2} y={150} size={68} kicker="AFTER TRAINING" lines={[{text: 'RECOVERY MATTERS'}]} />
      <RebuildChart t={t} a={13.41} b={17.0} hours={4 + 8 * sm(r01(t, 12.1, 16.4)) + Math.max(0, t - 16.4)} />
    </AbsoluteFill>
  );
};

/** scene 05 */
/** when "amino acids" is spoken (EN 18.55 · Darija 18.11) */
let AMINO_AT = 18.5;
const SceneProtein: React.FC<{t: number}> = ({t}) => {
  const lt = t - 17.0;
  const z = 1 + 0.035 * r01(t, 17, 23);
  const am = aminoAnchor(lt);
  return (
    <AbsoluteFill style={{background: '#050D16'}}>
      <AbsoluteFill style={{transform: `scale(${z})`, transformOrigin: '540px 900px'}}>
        <ProteinSynthesis lt={lt} />
      </AbsoluteFill>
      <Keyword t={t} a={17.25} b={23.2} y={130} size={60} lines={[{text: 'PROTEIN +'}, {text: 'AMINO ACIDS', color: LIME, at: AMINO_AT}]} />
      <Tag t={t} a={17.35} b={19.5} x={60} y={590} w={420} text="BLOOD VESSEL" color="#E7A0AE" />
      <Tag t={t} a={17.6} b={19.6} x={60} y={986} w={420} text="MUSCLE FIBER" color="#E06A70" />
      <Tag t={t} a={AMINO_AT + 0.05} b={20.35} x={560} y={620} w={380} text="AMINO ACID" color={LIME} to={am} from="left" />
      <Card t={t} a={19.85} b={23.2} x={60} y={1250} w={860} title="MUSCLE PROTEIN" sub="SYNTHESIS (MPS)" color="#B9AEFF" lane={96} to={{x: PS.ribosome.x - 92, y: PS.ribosome.y - 20}} />
      <Tag t={t} a={20.42} b={23.2} x={560} y={620} w={380} text="NEW PROTEIN" color="#E9F7FF" to={psChainTip(lt)} from="bottom" />
      <Tag t={t} a={21.7} b={23.2} x={240} y={1420} w={600} text="SLOW: TAKES HOURS" color={HL} />
    </AbsoluteFill>
  );
};

/** scene 06 */
const CYCLES: [number, 'T' | 'R'][] = [
  [23.2, 'T'],
  [23.78, 'R'],
  [24.42, 'T'],
  [25.12, 'R'],
  ...Array.from({length: 8}, (_, i) => [25.95 + i * 0.12, i % 2 ? 'R' : 'T'] as [number, 'T' | 'R']),
];
const SceneAdapt: React.FC<{t: number}> = ({t}) => {
  const grow = 0.1 * sm(r01(t, 23.8, 24.35)) + 0.1 * sm(r01(t, 25.15, 25.85)) + 0.8 * sm(r01(t, 25.95, 26.95));
  const cur = [...CYCLES].reverse().find((c) => t >= c[0]);
  const phase = cur ? cur[1] : 'T';
  const stress = Math.max(0, ...[23.2, 24.42].map((a) => Math.sin(Math.PI * r01(t, a, a + 0.58))), t > 25.95 && t < 26.95 && phase === 'T' ? 0.6 : 0);
  const week = t < 25.95 ? 1 : Math.min(12, 1 + Math.floor(r01(t, 25.95, 26.95) * 11.999) + (t >= 26.95 ? 0 : 0));
  const split = sm(r01(t, 27.0, 27.6));
  const sc = 1 - 0.38 * split;
  const cxA = 540 + 190 * split;
  const pill = (label: string, on: boolean, x: number, icon: React.ReactNode) => (
    <div style={{position: 'absolute', left: x, top: 400, width: 330, height: 84, borderRadius: 42, boxSizing: 'border-box', border: `4px solid ${on ? LIME : 'rgba(255,255,255,0.35)'}`, background: on ? LIME : 'rgba(12,24,34,0.6)', color: on ? NAVY : 'rgba(255,255,255,0.6)', font: `900 46px/76px ${FONT}`, textAlign: 'center', letterSpacing: 1, transform: `scale(${on ? 1.04 : 1})`}}>
      <span style={{display: 'inline-block', width: 54, verticalAlign: 'middle'}}>{icon}</span>
      {label}
    </div>
  );
  const dbIcon = (c: string) => (
    <svg width={50} height={30} viewBox="0 0 50 30" style={{verticalAlign: 'middle', marginTop: -8}}>
      <rect x={4} y={3} width={10} height={24} rx={3} fill={c} />
      <rect x={36} y={3} width={10} height={24} rx={3} fill={c} />
      <rect x={12} y={12} width={26} height={6} rx={2} fill={c} />
    </svg>
  );
  const moonIcon = (c: string) => (
    <svg width={40} height={40} viewBox="0 0 40 40" style={{verticalAlign: 'middle', marginTop: -8}}>
      <path d="M 26 4 A 16 16 0 1 0 36 28 A 13 13 0 1 1 26 4 Z" fill={c} />
    </svg>
  );
  const on = t >= 23.15;
  return (
    <AbsoluteFill style={{background: 'radial-gradient(circle at 50% 50%, #173A57 0%, #050D16 75%)'}}>
      <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        <FiberBundle cx={cxA} cy={1010} scale={0.92 * sc} grow={grow} stress={stress} ghost={split < 0.5} t={t} />
        {split > 0 ? (
          <g opacity={split}>
            <FiberBundle cx={540 - 250 * split} cy={1010} scale={0.92 * sc} grow={0} t={t} />
          </g>
        ) : null}
      </svg>
      <Keyword t={t} a={23.1} b={29.4} y={110} size={58} lines={[{text: 'RECOVER.', at: 23.75}, {text: 'ADAPT.', at: 25.1}, {text: 'GROW.', color: LIME, at: 27.7}]} />
      {on ? (
        <div style={{opacity: vis(t, 23.15, 26.9)}}>
          {pill('TRAIN', phase === 'T', 120, dbIcon(phase === 'T' ? NAVY : 'rgba(255,255,255,0.6)'))}
          {pill('RECOVER', phase === 'R', 470, moonIcon(phase === 'R' ? NAVY : 'rgba(255,255,255,0.6)'))}
        </div>
      ) : null}
      <div style={{position: 'absolute', left: 0, width: 1010, top: 500, textAlign: 'center', font: `900 56px/1 ${FONT}`, color: '#fff', opacity: vis(t, 23.15, 26.9)}}>
        WEEK <span style={{color: LIME}}>{week}</span>
      </div>
      {/* before / after labels */}
      <div style={{position: 'absolute', left: 60, width: 460, top: 1270, textAlign: 'center', font: `900 50px/1 ${FONT}`, color: '#fff', opacity: vis(t, 27.2, 29.4)}}>WEEK 1</div>
      <div style={{position: 'absolute', left: 500, width: 460, top: 1270, textAlign: 'center', font: `900 50px/1 ${FONT}`, color: LIME, opacity: vis(t, 27.2, 29.4)}}>WEEK 12</div>
      <Tag t={t} a={23.4} b={29.4} x={210} y={1420} w={660} text="FIBER CROSS-SECTION" color="#E8B2AD" />
    </AbsoluteFill>
  );
};

/** scene 07 */
const ScenePayoff: React.FC<{t: number}> = ({t}) => {
  const cam = keyCam(t, CAM_P);
  const base = poseA(t, 'pay');
  const pose: CoachPose = {...base, effort: 0, confident: 1, muscle: 1, tilt: 2 * Math.sin((2 * Math.PI * t) / 4), blink: blinkAt(t, [29.7, 31.3])};
  return (
    <AbsoluteFill style={{background: '#DCF1F9'}}>
      <ParkWorld cam={cam} pose={pose} />
      <Keyword t={t} a={28.97} b={32.45} y={1215} size={62} lines={[{text: 'TRAIN SMARTER.'}, {text: 'RECOVER WELL.', at: 29.98}, {text: 'BUILD STRONGER.', color: LIME, at: 31.0}]} />
    </AbsoluteFill>
  );
};

/** scene 08 — CTA (holds to the last frame, no fade) */
const SceneCTA: React.FC<{t: number}> = ({t}) => {
  const lt = t - 32.0;
  const pose: CoachPose = {
    elbow: 160 + 4 * Math.sin(lt * 2.2),
    shoulder: 0,
    blink: blinkAt(t, [33.9]),
    tilt: 4 * Math.sin(lt * 2),
    bob: 4 * Math.sin(lt * 3),
    breath: 0.5,
    dumbbell: false,
    confident: 1,
    muscle: 1,
    uid: 'cta',
  };
  const rise = Easing.out(Easing.back(1.3))(r01(lt, 0.15, 0.7));
  const chip = (x: number, label: string, icon: React.ReactNode, a: number) => {
    const k = Easing.out(Easing.back(1.8))(r01(t, a, a + 0.35));
    return (
      <div style={{position: 'absolute', left: x, top: 1000, width: 380, height: 104, borderRadius: 52, background: LIME, color: NAVY, font: `900 50px/104px ${FONT}`, textAlign: 'center', transform: `scale(${k})`, opacity: Math.min(1, k * 2), boxShadow: '0 12px 30px rgba(0,0,0,0.35)'}}>
        <span style={{display: 'inline-block', marginRight: 14, verticalAlign: 'middle'}}>{icon}</span>
        {label}
      </div>
    );
  };
  return (
    <AbsoluteFill style={{background: 'radial-gradient(circle at 50% 40%, #183A55 0%, #0C1822 70%)'}}>
      <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        <g transform={`translate(${540 - 540 * 0.8} ${1220 - 480 * 0.8 + (1 - rise) * 500}) scale(0.8)`}>
          <Coach pose={pose} />
        </g>
      </svg>
      <Logo x={540} y={270} k={r01(lt, 0.0, 1.0)} scale={0.62} />
      <div style={{position: 'absolute', left: 70, width: 870, top: 520, textAlign: 'center', font: `900 80px/1.1 ${FONT}`, color: '#fff', letterSpacing: 1, opacity: r01(lt, 0.1, 0.35), transform: `translateY(${(1 - Easing.out(Easing.cubic)(r01(lt, 0.1, 0.5))) * 40}px)`}}>
        DO YOU GIVE
        <br />
        YOUR MUSCLES
        <br />
        <span style={{color: LIME}}>ENOUGH REST?</span>
      </div>
      {chip(
        80,
        'COMMENT',
        <svg width={52} height={46} viewBox="0 0 52 46">
          <path d="M 6 4 H 46 A 4 4 0 0 1 50 8 V 30 A 4 4 0 0 1 46 34 H 22 L 10 44 V 34 H 6 A 4 4 0 0 1 2 30 V 8 A 4 4 0 0 1 6 4 Z" fill={NAVY} />
        </svg>,
        33.35,
      )}
      {chip(
        540,
        'SHARE',
        <svg width={50} height={46} viewBox="0 0 50 46">
          <path d="M 30 4 L 48 20 L 30 36 V 26 C 16 26 8 30 2 42 C 4 26 12 15 30 14 Z" fill={NAVY} />
        </svg>,
        33.6,
      )}
    </AbsoluteFill>
  );
};

// ═════════ timeline ═════════
const Iris: React.FC<{c: V; r: number; children: React.ReactNode}> = ({c, r, children}) => (
  <AbsoluteFill style={{clipPath: `circle(${Math.max(0, r)}px at ${c.x}px ${c.y}px)`}}>{children}</AbsoluteFill>
);

const SFX: [number, string, number][] = [
  // hook: rep under load → x-ray scan → stress peak → recovery wave on "rest"
  [0.02, 'clink', 0.45],
  [0.15, 'swish', 0.4],
  [1.1, 'hit', 0.3],
  [1.43, 'chime', 0.35],
  [2.68, 'clink', 0.3],
  [3.05, 'swish', 0.3],
  [3.4, 'clink', 0.3],
  [5.6, 'hit', 0.28],
  [6.75, 'whoosh', 0.35],
  [7.4, 'clink', 0.35],
  [8.0, 'swish', 0.35],
  [8.4, 'tick', 0.45],
  [9.8, 'clink', 0.3],
  [10.0, 'clink', 0.3],
  [11.0, 'tick', 0.45],
  [11.85, 'whoosh', 0.45],
  // bedroom clock while the hours pass
  ...Array.from({length: 10}, (_, i) => [12.4 + i * 0.5, 'clocktick', 0.16] as [number, string, number]),
  [13.41, 'tick', 0.3],
  [15.55, 'chime', 0.22],
  [16.75, 'whoosh', 0.45],
  // protein: bonds break, each amino acid clicks into the new chain
  [17.75, 'snap', 0.3],
  ...psArrivals().map((a) => [17.0 + a, 'pop', 0.16] as [number, string, number]),
  [19.85, 'tick', 0.3],
  [22.95, 'whoosh', 0.4],
  // adaptation: train = stress tick, recover = growth chime
  [23.2, 'tick', 0.4],
  [23.78, 'chime', 0.25],
  [24.42, 'tick', 0.4],
  [25.12, 'chime', 0.25],
  [25.95, 'tick', 0.25],
  [26.31, 'tick', 0.25],
  [26.67, 'tick', 0.25],
  [27.0, 'swish', 0.35],
  [28.8, 'whoosh', 0.4],
  [29.35, 'clink', 0.4],
  [31.85, 'clink', 0.3],
  [31.95, 'whoosh', 0.4],
  [32.25, 'sting', 0.35],
  [33.35, 'tick', 0.45],
  [33.6, 'tick', 0.45],
];
const OWN = ['clink', 'chime', 'pop', 'snap', 'clocktick'];
const sfxSrc = (n: string) => (OWN.includes(n) ? `audio/coach-ep01/${n}.wav` : `audio/reel-1230/${n}.wav`);

export const Ep01: React.FC<{lang?: 'en' | 'ar'}> = ({lang = 'en'}) => {
  const vo = lang === 'ar' ? voAr : voEn;
  AMINO_AT = lang === 'ar' ? 18.1 : 18.5;
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = f / fps;

  // transitions
  const parkA = <SceneTrain t={t} />;
  const home = <SceneRest t={t} />;
  let body: React.ReactNode;
  if (t < 12.4) {
    body = <StripWipe t={t} a={11.85} dur={0.5} n={6} A={parkA} B={home} />;
  } else if (t < 17.3) {
    const camH = keyCam(t, CAM_H);
    const g = armGeom(-6, 22);
    const c = toScreen(camH, lerpV(g.U(80, -26), g.U(130, -26), 0.5));
    const r = interpolate(t, [16.8, 17.3], [0, 1250], {...cl, easing: Easing.in(Easing.cubic)});
    body = (
      <>
        {home}
        {r > 0 ? (
          <Iris c={c} r={r}>
            <SceneProtein t={t} />
          </Iris>
        ) : null}
      </>
    );
  } else if (t < 23.4) {
    const k = sm(r01(t, 22.95, 23.35));
    body = (
      <>
        <AbsoluteFill style={{transform: `scale(${1 + 0.3 * k})`, opacity: 1 - k}}>
          <SceneProtein t={t} />
        </AbsoluteFill>
        {k > 0 ? (
          <AbsoluteFill style={{transform: `scale(${0.85 + 0.15 * k})`, opacity: k}}>
            <SceneAdapt t={t} />
          </AbsoluteFill>
        ) : null}
      </>
    );
  } else if (t < 29.3) {
    const camP = keyCam(t, CAM_P);
    const pg = armGeom(-6, 8);
    const c = toScreen(camP, lerpV(pg.U(80, -26), pg.U(130, -26), 0.5));
    const r = interpolate(t, [28.8, 29.25], [1250, 0], {...cl, easing: Easing.in(Easing.cubic)});
    body = (
      <>
        {t > 28.75 ? <ScenePayoff t={t} /> : null}
        <Iris c={c} r={r}>
          <SceneAdapt t={t} />
        </Iris>
      </>
    );
  } else {
    body = <StripWipe t={t} a={31.95} dur={0.5} n={6} A={<ScenePayoff t={t} />} B={<SceneCTA t={t} />} />;
  }
  // brand bug colour follows the background: navy on the bright park / morning room, white elsewhere
  const light = t < 11.85 ? xrayA(t) > 0.5 : t < 17.15 ? sm(r01(t, 14.9, 16.4)) < 0.6 : t < 29.2;
  const vol = (fr: number) => {
    const s = fr / fps;
    // gym ambience only where the coach trains
    return 0.5 * Math.max(0, Math.min(1, s / 0.3, (12.2 - s) / 0.5, 1)) + (s > 28.9 && s < 32.2 ? 0.4 * Math.min(1, (s - 28.9) / 0.4, (32.2 - s) / 0.3) : 0);
  };
  return (
    <AbsoluteFill style={{background: NAVY, overflow: 'hidden'}}>
      {body}
      {t < 32.0 ? <BrandBug light={light} o={sm(r01(t, 2.6, 3.0))} /> : null}
      {/* audio */}
      {vo.map((l) => (
        <Sequence key={l.id} from={Math.round(l.start * fps)}>
          <Audio src={staticFile(l.file)} volume={1} />
        </Sequence>
      ))}
      <Audio src={staticFile('audio/coach-ep01/music.wav')} volume={(fr) => (fr / fps > 32 ? 0.22 : 0.12)} />
      <Audio src={staticFile('audio/coach-ep01/ambience.wav')} volume={vol} />
      {SFX.map(([at, n, v], i) => (
        <Sequence key={i} from={Math.round(at * fps)}>
          <Audio src={staticFile(sfxSrc(n))} volume={v} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
