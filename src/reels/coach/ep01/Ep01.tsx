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
import {Coach, CoachPose} from '../Coach';
import {SetShapes} from '../CurlTest';
import {BedroomSet, Duvet, HomeLight} from '../sets';
import {FiberBundle, ProteinSynthesis, aminoAnchor, psChainTip, PS} from '../micro';
import {anatomyGeo, HL, FIB} from '../Anatomy';
import {BrandBug, Card, FONT, Keyword, LIME, NAVY, Tag, vis} from '../ui';
import {V, add, armGeom, lerpV, mul} from '../rig';
import {StripWipe} from '../../goalcrush-math/fx';
import {Logo} from '../../kit';
import voAr from './vo.json';
import voEn from './vo-en.json';
import curlRef from './curl-ref.json';

export const EP01_FRAMES = 1050;
const cl = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const io = Easing.inOut(Easing.cubic);
const sm = (x: number) => {
  const c = Math.max(0, Math.min(1, x));
  return c * c * (3 - 2 * c);
};
const r01 = (t: number, a: number, b: number) => Math.max(0, Math.min(1, (t - a) / (b - a)));

// ── reps: [up0, up1 (top), down0, down1] (hook, inside, payoff — timed to the VO) ──
const REPS: [number, number, number, number][] = [
  [-0.25, 1.1, 1.5, 2.7],
  [3.4, 4.6, 5.8, 6.9],
  [29.35, 30.35, 30.85, 31.85],
];
const liftKey = (t: number) => Math.max(0, ...REPS.map((r) => interpolate(t, r, [0, 1, 1, 0], {...cl, easing: io})));
const actKey = (t: number) =>
  Math.max(
    0,
    ...REPS.map(([u0, , d0, d1]) => (t < u0 || t > d1 + 0.3 ? 0 : t < d0 ? r01(t, u0, u0 + 0.35) : interpolate(t, [d0, d0 + 0.3, d1, d1 + 0.3], [1, 0.65, 0.65, 0], cl))),
  );

// ── scene 03 curl = Youssef's real curl (refs/youssef/IMG_4777.mov, MediaPipe Pose elbow angle, scripts/curl-curve.py) ──
// the reference plays at its real speed; its first rep top lands at REF_TOP_AT
const REF_TOP_AT = 8.0;
const REF_OFF = curlRef.tops[0] - REF_TOP_AT;
const REF_A = 6.8; // blend in from the scene-02 rep
const REF_B = 12.5;
const ELB_DOWN = 172;
const ELB_TOP = 50;
const refAngle = (rt: number) => {
  const x = Math.max(0, Math.min(curlRef.angle.length - 1.001, rt * curlRef.fps));
  const i = Math.floor(x);
  return curlRef.angle[i] + (curlRef.angle[i + 1] - curlRef.angle[i]) * (x - i);
};
/** scene times of the reference rep tops / lift starts */
const REF_TOPS = curlRef.tops.map((x) => x - REF_OFF).filter((x) => x > REF_A && x < REF_B);
const REF_STARTS = curlRef.starts.map((x) => x - REF_OFF).filter((x) => x > REF_A - 0.5 && x < REF_B);
const refLift = (t: number) => Math.max(0, Math.min(1, (ELB_DOWN - Math.max(ELB_TOP, Math.min(ELB_DOWN, refAngle(t + REF_OFF)))) / (ELB_DOWN - ELB_TOP)));
const refAct = (t: number) => {
  const l = refLift(t);
  const rising = refLift(t + 0.05) >= l - 0.002;
  return Math.min(1, rising ? sm(l * 1.6) : 0.65 * sm(l * 1.6) + 0.35 * l);
};
const refK = (t: number) => sm(r01(t, REF_A, REF_A + 0.35)) * (1 - sm(r01(t, REF_B - 0.2, REF_B)));
const liftAt = (t: number) => {
  const k = refK(t);
  return k <= 0 ? liftKey(t) : (1 - k) * liftKey(t) + k * refLift(t);
};
const actAt = (t: number) => {
  const k = refK(t);
  return k <= 0 ? actKey(t) : (1 - k) * actKey(t) + k * refAct(t);
};
const topNear = (t: number) => REPS.find((r) => t > r[1] && t < r[2]);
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
  {t: 0, c: M},
  {t: 0.45, c: {...M, s: 1.04}},
  {t: 1.0, c: {s: 2.6, f: {x: 680, y: 830}, a: {x: 640, y: 780}}, e: Easing.out(Easing.exp)},
  {t: 3.0, c: {s: 2.75, f: {x: 680, y: 830}, a: {x: 640, y: 780}}, e: (x: number) => x},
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
  const top = refK(t) > 0.5 ? undefined : topNear(t);
  const squeeze = top ? 3 * Math.sin(r01(t, top[1], top[2]) * Math.PI) : 0;
  return {
    look: 'youssef',
    elbow: ELB_DOWN - (ELB_DOWN - ELB_TOP) * lift - squeeze,
    shoulder: 5 * lift,
    blink: blinkAt(t, [2.0, 5.1, 9.0, 11.6]),
    tilt: 1.5 * Math.sin((2 * Math.PI * t) / 5) - 1.5 * act,
    bob: 3 * Math.sin((2 * Math.PI * t) / 2.5),
    effort: Math.min(act, sm(lift * 1.4)),
    breath: 0.5 + 0.5 * Math.sin((2 * Math.PI * t) / 2.5),
    act,
    time: t,
    uid,
  };
};
const xrayA = (t: number) => interpolate(t, [0.55, 1.15, 6.8, 7.6], [0, 1, 1, 0], {...cl, easing: io});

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
  const pose = {...poseA(t), xray: xr, dim: 0.5 * xr};
  const g = armGeom(-6 + (pose.shoulder ?? 0), 180 - pose.elbow);
  const geo = anatomyGeo(g, pose.act ?? 0);
  const bicMid = add(lerpV(geo.bic.A, geo.bic.B, 0.5), mul(geo.bic.nrm, geo.bic.hA * 0.9));
  const fibPt = add(lerpV(geo.bic.A, geo.bic.B, 0.38), mul(geo.bic.nrm, -geo.bic.hP * 0.2));
  const tenPt = lerpV(geo.bic.B, geo.bicI, 0.5);
  const flash = Math.max(0, 1 - Math.abs(t - 0.98) / 0.12);
  // lens (scene 03)
  const lensK = Math.min(interpolate(t, [8.0, 8.45], [0, 1], {...cl, easing: Easing.out(Easing.back(1.4))}), interpolate(t, [11.55, 11.85], [1, 0], cl));
  const lensPose = {...poseA(t, 'lens'), xray: 1, dim: 0.5};
  const rings: React.ReactNode[] = [];
  REF_TOPS.forEach((top, i) => {
    for (let k = 0; k < 2; k++) {
      const u = r01(t, top - 0.35 + k * 0.3, top + 0.75 + k * 0.3);
      if (u > 0 && u < 1) rings.push(<circle key={`${i}${k}`} cx={bicMid.x} cy={bicMid.y} r={24 + 120 * u} fill="none" stroke={LIME} strokeWidth={6} opacity={1 - u} />);
    }
  });
  const armScreen = toScreen(cam, bicMid);
  const reps = REF_TOPS.filter((x) => t >= x).length;
  const repPop = 1 + 0.25 * Math.max(0, 1 - Math.min(...REF_TOPS.map((x) => Math.abs(t - x))) / 0.3);
  return (
    <AbsoluteFill style={{background: '#DCF1F9'}}>
      <ParkWorld cam={cam} pose={pose} />
      {flash > 0 ? <AbsoluteFill style={{background: '#EFFFE0', opacity: 0.45 * flash}} /> : null}
      {/* ── 01 hook ── */}
      <Keyword t={t} a={0.1} b={2.95} y={150} size={70} lines={[{text: 'YOUR MUSCLES GROW'}, {text: 'WHEN YOU REST?', color: LIME}]} />
      {/* ── 02 inside the muscle ── */}
      <Card t={t} a={3.15} b={6.85} x={60} y={1110} w={860} title="BICEPS BRACHII" sub="SHORTENS + THICKENS" color={HL} lane={96} to={toScreen(cam, bicMid)} />
      <Card t={t} a={3.75} b={6.85} x={60} y={1254} w={860} title="MUSCLE FIBERS" sub="CONTRACT" color={FIB} lane={124} to={toScreen(cam, fibPt)} />
      <Card t={t} a={4.25} b={6.85} x={60} y={1398} w={860} title="TENDON" sub="PULLS THE FOREARM" color="#F1EBDD" lane={152} to={toScreen(cam, tenPt)} />
      <Keyword t={t} a={5.3} b={6.85} y={150} size={64} lines={[{text: 'MECHANICAL TENSION', color: HL}]} />
      {t > 5.3 && t < 7.05 ? (
        <div style={{position: 'absolute', left: 190, top: 268, width: 700, height: 22, borderRadius: 11, background: 'rgba(12,24,34,0.85)', border: `3px solid ${HL}`, overflow: 'hidden', opacity: vis(t, 5.3, 6.85)}}>
          <div style={{width: `${100 * Math.min(pose.act ?? 0, r01(t, 5.35, 5.9))}%`, height: '100%', background: `linear-gradient(90deg, ${LIME}, ${HL})`}} />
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
      <Keyword t={t} a={8.2} b={12.3} y={150} size={60} lines={[{text: 'TRAINING = STIMULUS', color: '#fff'}]} />
      <Tag t={t} a={10.55} b={12.3} x={240} y={1420} w={600} text="NOT GROWTH… YET" color={HL} />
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
    look: 'youssef',
  };
  pose.underArms = <Duvet day={day} breath={pose.breath} />;
  const g = armGeom(-6, 180 - pose.elbow);
  const bic = lerpV(g.U(80, -26), g.U(130, -26), 0.5);
  const repair = vis(t, 12.6, 16.9);
  const zs = [0, 1, 2].map((i) => {
    const u = ((t - 12.2) * 0.45 + i / 3) % 1;
    return {x: 680 + 60 * u + 12 * Math.sin(u * 7), y: 440 - 140 * u, o: Math.sin(Math.PI * u) * (1 - awake), sz: 40 + 26 * u};
  });
  return (
    <AbsoluteFill style={{background: '#2A3556'}}>
      <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        <g transform={camT(cam)}>
          <BedroomSet day={day} hours={hours} time={t} zellige />
          <Coach pose={pose} />
          <HomeLight day={day} />
          {/* repair keeps going for hours after training (glow on the trained biceps) */}
          {repair > 0 ? (
            <g opacity={repair}>
              <ellipse cx={bic.x} cy={bic.y} rx={44} ry={70} fill={LIME} opacity={0.14 + 0.1 * Math.sin(t * 3)} />
              {[0, 1, 2, 3].map((i) => {
                const u = ((t - 12.6) * 0.7 + i / 4) % 1;
                return <circle key={i} cx={bic.x - 20 + i * 14} cy={bic.y + 40 - 90 * u} r={5} fill={LIME} opacity={Math.sin(Math.PI * u) * 0.9} />;
              })}
            </g>
          ) : null}
          {zs.map((z, i) => (
            <text key={i} x={z.x} y={z.y} fill="#fff" opacity={z.o} style={{font: `900 ${z.sz}px ${FONT}`}}>
              Z
            </text>
          ))}
        </g>
      </svg>
      <Keyword t={t} a={12.35} b={17.2} y={150} size={64} lines={[{text: 'RECOVERY MATTERS', color: LIME}]} />
      <Tag t={t} a={13.7} b={17.0} x={90} y={1420} w={700} text="REBUILDS FOR 24–48 H" color={LIME} to={toScreen(cam, bic)} from="top" />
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
      <Tag t={t} a={AMINO_AT + 0.05} b={20.6} x={560} y={620} w={380} text="AMINO ACID" color={LIME} to={am} from="left" />
      <Card t={t} a={19.75} b={23.2} x={60} y={1250} w={860} title="MUSCLE PROTEIN" sub="SYNTHESIS (MPS)" color="#B9AEFF" lane={96} to={{x: PS.ribosome.x - 92, y: PS.ribosome.y - 20}} />
      <Tag t={t} a={20.6} b={23.2} x={560} y={620} w={380} text="NEW PROTEIN" color="#E9F7FF" to={psChainTip(lt)} from="bottom" />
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
      <Keyword t={t} a={23.1} b={29.4} y={110} size={58} lines={[{text: 'RECOVER.', at: 23.75}, {text: 'ADAPT.', at: 25.1}, {text: 'GROW.', color: LIME, at: 26.55}]} />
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
      <Keyword t={t} a={29.1} b={32.45} y={1300} size={62} lines={[{text: 'TRAIN SMARTER.'}, {text: 'BUILD STRONGER.', color: LIME, at: 30.3}]} />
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
    look: 'youssef',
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
  [0.02, 'clink', 0.45],
  [0.42, 'whoosh', 0.5],
  [0.55, 'swish', 0.35],
  [0.92, 'hit', 0.5],
  [2.68, 'clink', 0.3],
  [3.05, 'swish', 0.35],
  [3.4, 'clink', 0.3],
  [5.3, 'hit', 0.3],
  [6.75, 'whoosh', 0.35],
  [8.0, 'swish', 0.4],
  ...REF_TOPS.map((x) => [x, 'tick', 0.5] as [number, string, number]),
  ...REF_STARTS.map((x) => [x, 'clink', 0.3] as [number, string, number]),
  [11.85, 'whoosh', 0.5],
  [13.7, 'tick', 0.35],
  [15.9, 'riser', 0.25],
  [16.75, 'whoosh', 0.5],
  [18.1, 'tick', 0.35],
  [19.75, 'tick', 0.35],
  [22.95, 'whoosh', 0.45],
  [23.2, 'tick', 0.45],
  [23.78, 'tick', 0.45],
  [24.42, 'tick', 0.45],
  [25.12, 'tick', 0.45],
  [25.95, 'tick', 0.3],
  [26.31, 'tick', 0.3],
  [26.67, 'tick', 0.3],
  [27.0, 'swish', 0.4],
  [28.8, 'whoosh', 0.45],
  [29.35, 'clink', 0.4],
  [31.85, 'clink', 0.3],
  [31.95, 'whoosh', 0.45],
  [32.25, 'sting', 0.4],
  [33.35, 'tick', 0.5],
  [33.6, 'tick', 0.5],
];
const sfxSrc = (n: string) => (n === 'clink' ? 'audio/coach-ep01/clink.wav' : `audio/reel-1230/${n}.wav`);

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
      {t < 32.0 ? <BrandBug light={light} o={t < 0.35 || t > 1.25 ? 1 : Math.max(0, 1 - Math.min(t - 0.35, 1.25 - t) / 0.12)} /> : null}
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
