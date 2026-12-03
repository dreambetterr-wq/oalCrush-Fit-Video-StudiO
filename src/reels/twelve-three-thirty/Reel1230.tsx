import React from 'react';
import {AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import * as THREE from 'three';
import {gaitActivation} from '../../coach/Coach';
import {RUN, WALK_3MPH} from '../../coach/gait';
import {Lane} from '../../coach/Lane';
import {gradeToAngle, TM, treadmillAnchor} from '../../coach/Treadmill';
import {useGaitProbe} from '../../coach/useGaitProbe';
import {CameraState} from '../../engine/camera';
import {ease} from '../../engine/timeline';
import {Panel, projectPanel, SplitStage} from '../../engine/SplitStage';
import {Badge, Bar, Captions, Counter, DataText, env, Kicker, Leader, Logo, Pill, pr, reel, Title} from '../kit';
import {buildVoTimeline, freezeClock, kf, VoManifest} from '../voTimeline';
import voAry from './darija/vo-darija.json';
import {ARY, EN, ReelStrings} from './strings';
import vo from './vo.json';

/**
 * GOALCRUSH FIT — Reel #03 "12-3-30 vs RUNNING" (60 s, 1080×1920, 30 fps).
 *
 * One continuous 3D split-screen. LEFT: the coach walks uphill at 12%,
 * 3 mph. RIGHT: the same coach runs on a flat treadmill. Every scene beat is
 * keyed to the real narration timeline (Kokoro am_michael, speed 1.0).
 *
 * Study facts used — primary source: Wong MWH, Davis DW, Perez OR, Weyers B,
 * Green DM, Garcia AV, Navalta JW. "An Exploratory Study Comparing the
 * Metabolic Responses between the 12-3-30 Treadmill Workout and Self-Paced
 * Treadmill Running." Int J Exerc Sci. 2025;18(6):56-64. doi:10.70252/UBIX5911
 * (PMID 39917588, PMC11798546). n = 14. Table 1, means:
 *   12-3-30 (3.0 mph, 12% grade, 30 min): 10.23 kcal/min, 40.56 % fat, 59.98 % CHO
 *   self-paced run (0%, until same kcal):  13.08 kcal/min, 33.12 % fat, 67.47 % CHO
 *   total energy 307.58 vs 309.74 kcal (matched by design), run 23.89 min.
 * On screen: ~10 vs ~13 kcal/min, 41% vs 33% fat, ~60% vs ~67% carbs, same
 * total calories. Nothing else is presented as a study result.
 */
export const REEL_1230_SECONDS = 60;

/** Everything that depends on the narration: timeline, beats and words. */
const makePack = (manifest: VoManifest, s: ReelStrings, opts: Parameters<typeof buildVoTimeline>[1]) => {
  const T = buildVoTimeline(manifest, opts);
  const {S, word: W} = T;
  const FREEZE_AT = W(6, 'Not');
  return {
    T,
    S,
    W,
    s,
    FREEZE_AT,
    RESUME_AT: S(7) + 0.15,
    LOGO_AT: W(10, 'Save') - 0.25, // end card takes over
    CTA: {save: W(10, 'Save'), comment: W(10, 'comment'), walk: W(10, 'walk'), run: W(10, 'run'), follow: W(10, 'follow')},
  };
};
type Pack = ReturnType<typeof makePack>;
export const REEL_1230_PACKS = {
  en: makePack(vo, EN, {start: 0.15, gap: 0.09, pauseAfter: {6: 0.5}}),
  // Darija (ar-MA neural voice): same scenes, beats keyed to the English cue words
  ary: makePack(voAry, ARY, {start: 0.15, gap: 0.06, pauseAfter: {6: 0.35}}),
};
export type ReelLang = keyof typeof REEL_1230_PACKS;
const PackCtx = React.createContext<Pack & {music: boolean}>({...REEL_1230_PACKS.en, music: true});
const usePack = () => React.useContext(PackCtx);


const e = (name: string) => ease(name);
const LANE_WALK: [number, number, number] = [-15, 0, 0];
const LANE_RUN: [number, number, number] = [15, 0, 0];

/** Walk-side and run-side camera rigs: side views with a slight frontal angle. */
const sideCam = (side: 1 | -1, target: THREE.Vector3, dist: number, az: number, lift: number, fov = 26): CameraState => ({
  position: [target.x + side * Math.cos(az) * dist, target.y + lift, target.z + Math.sin(az) * dist],
  target: [target.x, target.y, target.z],
  fov,
});

export const Reel1230: React.FC<{lang?: ReelLang; music?: boolean}> = ({lang = 'en', music = true}) => {
  const pack = REEL_1230_PACKS[lang];
  return (
    <PackCtx.Provider value={{...pack, music}}>
      <ReelBody />
    </PackCtx.Provider>
  );
};

const ReelBody: React.FC = () => {
  const {T, S, W, s, FREEZE_AT, RESUME_AT, LOGO_AT, CTA} = usePack();
  const frame = useCurrentFrame();
  const {fps, width: Wd, height: Hd} = useVideoConfig();
  const t = frame / fps;
  const walkProbe = useGaitProbe();
  const runProbe = useGaitProbe();

  // ── global state over time ─────────────────────────────────────────
  const clock = freezeClock(t, FREEZE_AT, RESUME_AT);
  const grade = kf(t, [
    [0, 0],
    [W(1, 'uphill'), 0],
    [W(1, 'uphill') + 1.6, 0.04, e('power2.inOut')],
    [W(2, '12%') - 0.1, 0.04],
    [W(2, '12%') + 1.1, 0.12, e('power2.inOut')],
    [W(9, 'lower'), 0.12],
    [W(9, 'lower') + 1.3, 0.08, e('power2.inOut')],
  ]);
  const incline = gradeToAngle(grade);
  const splitX = kf(t, [
    [0, 540],
    [S(2) - 0.1, 540],
    [S(2) + 0.7, 740, e('power3.inOut')],
    [S(3) - 0.25, 740],
    [S(3) + 0.45, 540, e('power3.inOut')],
    [S(9) - 0.15, 540],
    [S(9) + 0.65, 760, e('power3.inOut')],
    [S(10) - 0.15, 760],
    [S(10) + 0.55, 540, e('power3.inOut')],
  ]);
  const bandY = kf(t, [
    [S(7) - 0.05, 0],
    [S(7) + 0.75, 150, e('power3.inOut')],
    [S(8) - 0.15, 150],
    [S(8) + 0.6, 0, e('power3.inOut')],
    [LOGO_AT, 0],
    [LOGO_AT + 0.9, 175, e('power3.inOut')],
  ]);
  const bandH = kf(t, [
    [S(7) - 0.05, 1920],
    [S(7) + 0.75, 760, e('power3.inOut')],
    [S(8) - 0.15, 760],
    [S(8) + 0.6, 1920, e('power3.inOut')],
    [LOGO_AT, 1920],
    [LOGO_AT + 0.9, 590, e('power3.inOut')],
  ]);
  const xray = kf(t, [
    [S(5) + 0.15, 0],
    [S(5) + 1.0, 1, e('power2.inOut')],
    [S(6) + 0.1, 1],
    [S(6) + 0.8, 0, e('power2.inOut')],
  ]);
  const light = kf(t, [
    [0, 0.0],
    [1.2, 1, e('power2.out')],
  ]);
  // camera choreography: hook push-in, breathing drift, freeze push to centre
  const push = kf(t, [
    [0, 2.2],
    [3.4, 0, e('power2.out')],
    [FREEZE_AT - 0.1, 0],
    [FREEZE_AT + 1.2, -2.0, e('power3.out')],
    [RESUME_AT, -2.0],
    [RESUME_AT + 0.9, 0, e('power3.inOut')],
  ]);
  const drift = 0.35 * Math.sin((t / 60) * Math.PI * 2 * 3);
  const az = -0.16 + 0.07 * Math.sin((t / 60) * Math.PI * 2 * 2 + 0.6);
  const camDist = 12.6 + push * 1.3 + drift;
  // when the 3D band shrinks, push in so the coaches keep a readable size
  const fovFocus = (open: number) => 26 - 2 * open;
  const focusWalk = kf(t, [
    [S(2) - 0.1, 0],
    [S(2) + 0.8, 1],
    [S(3) - 0.2, 1],
    [S(3) + 0.5, 0],
    [S(9) - 0.1, 0],
    [S(9) + 0.8, 1],
    [S(10) - 0.1, 1],
    [S(10) + 0.6, 0],
  ]);
  // rounds 1–2 stack numbers + bars at the top: lower the coaches in frame
  const roundsLift = kf(t, [
    [S(4) - 0.4, 0],
    [S(4) + 0.4, 0.42, e('power3.inOut')],
    [S(6) - 0.1, 0.42],
    [S(6) + 0.7, 0, e('power3.inOut')],
  ]);
  const walkAnchor = treadmillAnchor(incline);
  const runAnchor = treadmillAnchor(0);
  const walkTarget = walkAnchor.clone().add(new THREE.Vector3(0, 0.92 + roundsLift, 0.1 - 0.45 * focusWalk));
  const runTarget = runAnchor.clone().add(new THREE.Vector3(0, 0.92 + roundsLift, 0.1));
  const bandZoom = 0.52 + 0.48 * (bandH / 1920);
  const camWalk = sideCam(-1, walkTarget, (camDist - 1.2 * focusWalk) * bandZoom, az, 0.55 * bandZoom, fovFocus(focusWalk));
  const camRun = sideCam(1, runTarget, camDist * bandZoom, az, 0.55 * bandZoom);
  const band = {y: bandY, h: bandH};
  const panels: Panel[] = [
    {rect: {x: 0, y: band.y, w: splitX, h: band.h}, camera: camWalk, lane: LANE_WALK},
    {rect: {x: splitX, y: band.y, w: Wd - splitX, h: band.h}, camera: camRun, lane: LANE_RUN},
  ];
  const [PW, PR] = panels;
  const cxW = splitX / 2;
  const cxR = splitX + (Wd - splitX) / 2;

  // ── probes (live joint positions for leader lines) ───────────────────
  const RUN_PHASE = 0.25;
  const wp = walkProbe?.pose(clock, WALK_3MPH, incline);
  const rp = runProbe?.pose(clock, RUN, 0, RUN_PHASE);
  const toLane = (p: THREE.Vector3, a: THREE.Vector3) => p.clone().add(a);
  const deckPoint = (x: number, s: number, inc: number, up = 0) => new THREE.Vector3(x, TM.deckTop + up, s).applyAxisAngle(new THREE.Vector3(1, 0, 0), -inc);
  const pW = (p: THREE.Vector3) => projectPanel(p, PW);
  const pR = (p: THREE.Vector3) => projectPanel(p, PR);

  // ── treadmill consoles ─────────────────────────────────────────────
  const consoleMode = t > W(9, 'lower') - 0.2 && t < S(10) ? 'lower' : 'value';
  const walkConsoleKey = `${(grade * 100).toFixed(1)}|${consoleMode}`;
  const drawWalkConsole = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.font = '600 26px Inter';
    ctx.fillText('INCLINE', 28, 46);
    ctx.fillText('MPH', 300, 46);
    ctx.fillStyle = reel.lime;
    ctx.font = '800 92px Outfit';
    ctx.fillText(consoleMode === 'lower' ? '▼' : `${(grade * 100).toFixed(0)}%`, 24, 150);
    ctx.fillText('3.0', 296, 150);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(280, 24, 2, h - 48);
  };
  const drawRunConsole = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.font = '600 26px Inter';
    ctx.fillText('INCLINE', 28, 46);
    ctx.fillStyle = reel.white;
    ctx.font = '800 92px Outfit';
    ctx.fillText('0%', 24, 150);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(280, 24, 2, h - 48);
  };

  // ── activation: legs work in both; level eases in with the scene ─────────
  const act = 0.55 + 0.45 * xray;
  const walkAct = gaitActivation(clock, WALK_3MPH, grade, act);
  const runAct = gaitActivation(clock, RUN, 0, act, RUN_PHASE);

  // ── overlay helpers ────────────────────────────────────────────────
  const divider = env(t, 0.5, 200, 0.6, 0.1);
  const titleY = 200;

  return (
    <AbsoluteFill style={{background: reel.bg, direction: s.rtl ? 'rtl' : 'ltr'}} className={s.rtl ? 'reel-rtl' : undefined}>
      {/* Arabic is cursive: tracking would break the letter joins */}
      {s.rtl ? <style>{'.reel-rtl *:not(.keep-track){letter-spacing:0 !important}.reel-rtl .reel-title{line-height:1.2 !important}'}</style> : null}
      <SplitStage panels={panels} exposure={0.95}>
        <ambientLight intensity={0.05 * light} />
        <hemisphereLight args={['#ffffff', '#050505', 0.28 * light]} />
        <Lane
          origin={LANE_WALK}
          incline={incline}
          gait={WALK_3MPH}
          time={clock}
          activation={walkAct}
          xray={xray}
          keySide={-1}
          light={light}
          drawConsole={drawWalkConsole}
          consoleKey={walkConsoleKey}
        />
        <Lane origin={LANE_RUN} incline={0} gait={RUN} time={clock} phaseOffset={RUN_PHASE} activation={runAct} xray={xray} keySide={1} light={light} drawConsole={drawRunConsole} consoleKey="run" />
      </SplitStage>

      {/* readability scrims: top for titles, bottom for captions (no colour, no glow) */}
      <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(5,5,5,0.85) 0%, rgba(5,5,5,0) 26%, rgba(5,5,5,0) 68%, rgba(5,5,5,0.9) 86%)', pointerEvents: 'none'}} />
      {/* freeze dim */}
      <AbsoluteFill style={{background: '#050505', opacity: 0.45 * env(t, FREEZE_AT, RESUME_AT + 0.3, 0.5, 0.5)}} />

      {/* split divider */}
      <div style={{position: 'absolute', left: splitX - 1, top: band.y, width: 2, height: band.h, background: 'rgba(255,255,255,0.55)', opacity: divider}} />

      {/* ═══ 1 · HOOK ═══ */}
      {t < S(2) + 0.6 ? (
        <>
          <Title text={s.walk} x={cxW} y={titleY + 60} size={128} width={540} k={env(t, 0.35, S(2) + 0.5, 0.5, 0.4)} />
          <Title text={s.run} x={cxR} y={titleY + 60} size={128} width={540} k={env(t, 0.55, S(2) + 0.5, 0.5, 0.4)} />
          <Kicker text={s.uphill} x={cxW} y={titleY + 200} k={env(t, 1.0, S(2) + 0.4, 0.4, 0.3)} />
          <Kicker text={s.flat} x={cxR} y={titleY + 200} k={env(t, 1.1, S(2) + 0.4, 0.4, 0.3)} />
          <VsChip x={splitX} y={titleY + 112} k={env(t, 0.8, S(2) + 0.3, 0.3, 0.3)} pulse={pr(t, W(1, "Let's"), W(1, "Let's") + 0.5)} />
        </>
      ) : null}

      {/* ═══ 2 · 12-3-30 ═══ */}
      {t > S(2) - 0.2 && t < S(3) + 0.5 && wp ? (
        <>
          <Title text={<DataText>12-3-30</DataText>} x={cxW} y={titleY + 40} size={150} width={740} k={env(t, W(2, '12-3-30'), S(3) + 0.3, 0.45, 0.4)} />
          {(() => {
            const k1 = env(t, W(2, '12%'), S(3) + 0.1, 0.7, 0.35);
            const k2 = env(t, W(2, '3'), S(3) + 0.1, 0.7, 0.35);
            const k3 = env(t, W(2, '30'), S(3) + 0.1, 0.7, 0.35);
            const deckRear = pW(deckPoint(-0.4, 0.55, incline, 0.0));
            const belt = pW(deckPoint(-0.18, TM.beltStart + 0.2, incline, 0.01));
            const consoleP = pW(deckPoint(0, 1.556, incline, 1.236));
            const L = {size: 36, tailLen: 30};
            return (
              <>
                <Leader {...L} from={deckRear} to={{x: 300, y: 1040}} side="left" k={k1} label={<DataText>{s.inclineLabel}</DataText>} sub={s.inclineSub} />
                <Leader {...L} from={belt} to={{x: 300, y: 1190}} side="left" k={k2} label={<DataText>{s.speedLabel}</DataText>} sub={s.speedSub} />
                <Leader {...L} from={consoleP} to={{x: consoleP.x - 40, y: 515}} side="left" k={k3} label={<DataText>{s.timeLabel}</DataText>} />
              </>
            );
          })()}
          <TrendChip x={cxW} y={titleY + 188} k={env(t, W(2, 'It'), S(3) + 0.1, 0.4, 0.3)} t={t - W(2, 'It')} />
        </>
      ) : null}

      {/* ═══ 3 · SAME TOTAL CALORIES ═══ */}
      {t > S(3) - 0.2 && t < S(4) + 0.4 ? (
        <>
          <Kicker text={s.study} x={540} y={titleY + 10} k={env(t, S(3) + 0.1, S(4) + 0.2, 0.4, 0.3)} color={reel.white} />
          <Kicker text="Wong et al. · Int J Exerc Sci · 2025 · n = 14" x={540} y={titleY + 52} size={18} k={env(t, S(3) + 0.3, S(4) + 0.2, 0.4, 0.3)} />
          <Title text={<><DataText>12-3-30</DataText> <span style={{color: reel.dim}}>{s.vs}</span> {s.running}</>} x={540} y={titleY + 110} size={72} k={env(t, S(3) + 0.15, W(3, 'same') - 0.05, 0.4, 0.25)} />
          <SameCalories t={t} start={W(3, 'same')} end={S(4) + 0.2} splitX={splitX} y={titleY + 120} />
        </>
      ) : null}

      {/* ═══ 4 · ROUND ONE: SPEED ═══ */}
      {t > S(4) - 0.2 && t < S(5) + 0.3 ? (
        <>
          <RoundCard n={1} name={s.speed} t={t} start={S(4)} end={S(5) + 0.1} />
          <Kicker text={s.burnRate} x={540} y={titleY + 190} size={22} k={env(t, W(4, 'Running'), S(5) + 0.1, 0.4, 0.3)} />
          <Counter value={13} prefix="~" unit={s.kcalMin} x={cxR} y={titleY + 225} size={120} k={pr(t, W(4, '13') - 0.05, W(4, '13') + 0.4, 'none') * (1 - pr(t, S(5), S(5) + 0.3))} />
          <Counter value={10} prefix="~" unit={s.kcalMin} x={cxW} y={titleY + 225} size={120} k={pr(t, W(4, '10') - 0.05, W(4, '10') + 0.4, 'none') * (1 - pr(t, S(5), S(5) + 0.3))} />
          <Kicker text={s.runningLc} x={cxR} y={titleY + 395} size={22} k={env(t, W(4, '13'), S(5) + 0.1, 0.3, 0.3)} color={reel.white} />
          <Kicker text="12-3-30" x={cxW} y={titleY + 395} size={22} k={env(t, W(4, '10'), S(5) + 0.1, 0.3, 0.3)} color={reel.white} />
          <Bar x={cxR - 190} y={titleY + 436} w={380} value={13 / 13} k={env(t, W(4, '13'), S(5) + 0.1, 0.7, 0.3)} />
          <Bar x={cxW - 190} y={titleY + 436} w={380} value={10 / 13} k={env(t, W(4, '10'), S(5) + 0.1, 0.6, 0.3)} />
          <Badge text={s.runningWins} x={cxR} y={1372} k={env(t, T.lines[3].end - 0.15, S(5) + 0.15, 0.35, 0.3)} />
        </>
      ) : null}

      {/* ═══ 5 · ROUND TWO: FUEL ═══ */}
      {t > S(5) - 0.2 && t < S(6) + 0.6 && wp && rp ? (
        <>
          <RoundCard n={2} name={s.fuel} t={t} start={S(5)} end={S(6) + 0.1} />
          <Kicker text={s.energyFromFat} x={540} y={titleY + 190} size={22} k={env(t, W(5, '41%'), S(6) + 0.3, 0.4, 0.3)} />
          <Counter value={41} unit="%" x={cxW} y={titleY + 225} size={120} k={pr(t, W(5, '41%') - 0.05, W(5, '41%') + 0.4, 'none') * (1 - pr(t, S(6) + 0.2, S(6) + 0.5))} />
          <Counter value={33} unit="%" x={cxR} y={titleY + 225} size={120} k={pr(t, W(5, '33%') - 0.05, W(5, '33%') + 0.4, 'none') * (1 - pr(t, S(6) + 0.2, S(6) + 0.5))} />
          <FuelBar x={cxW - 200} y={titleY + 436} w={400} fat={0.41} carbs={0.6} k={env(t, W(5, '41%'), S(6) + 0.4, 0.8, 0.3)} />
          <FuelBar x={cxR - 200} y={titleY + 436} w={400} fat={0.33} carbs={0.67} k={env(t, W(5, '33%'), S(6) + 0.4, 0.8, 0.3)} />
          <Kicker text="12-3-30" x={cxW} y={titleY + 395} size={22} k={env(t, W(5, '41%'), S(6) + 0.4, 0.3, 0.3)} color={reel.white} />
          <Kicker text={s.runningLc} x={cxR} y={titleY + 395} size={22} k={env(t, W(5, '33%'), S(6) + 0.4, 0.3, 0.3)} color={reel.white} />
          <Kicker text={s.shareOfEnergy} x={540} y={titleY + 522} size={18} k={env(t, W(5, '41%') + 0.4, S(6) + 0.3, 0.4, 0.3)} />
          {(() => {
            const k = env(t, S(5) + 0.9, W(5, '41%') + 0.1, 0.5, 0.35);
            const glute = pW(toLane(wp('Hips', [-0.09, -0.07, -0.13]), walkAnchor));
            const calf = pW(toLane(wp('RightLeg', [-0.03, 0, -0.07], 'RightFoot', 0.3), walkAnchor));
            const quad = pR(toLane(rp('LeftUpLeg', [0.05, 0, 0.08], 'LeftLeg', 0.5), runAnchor));
            const rglute = pR(toLane(rp('Hips', [0.09, -0.07, -0.13]), runAnchor));
            const L = {size: 32, tailLen: 24};
            return (
              <>
                <Leader {...L} from={glute} to={{x: Math.min(glute.x - 40, 200), y: glute.y - 80}} side="left" k={k} label={s.glutes} />
                <Leader {...L} from={calf} to={{x: Math.min(calf.x - 40, 200), y: calf.y + 60}} side="left" k={k} label={s.calves} />
                <Leader {...L} from={quad} to={{x: Math.max(quad.x - 40, splitX + 210), y: quad.y - 90}} side="left" k={k} label={s.quads} />
                <Leader {...L} from={rglute} to={{x: Math.max(rglute.x + 40, 880), y: rglute.y - 70}} side="right" k={k} label={s.glutes} />
              </>
            );
          })()}
          <Kicker text={s.workingMuscles} x={540} y={1330} size={22} color={reel.blue} k={env(t, S(5) + 0.9, W(5, '41%') + 0.1, 0.5, 0.35)} />
        </>
      ) : null}

      <Badge text={s.walkWins} x={cxW} y={1372} k={env(t, T.lines[4].end - 0.2, RESUME_AT, 0.35, 0.3)} strike={pr(t, FREEZE_AT + 0.25, FREEZE_AT + 0.6, 'power3.inOut')} />

      {/* ═══ 6 · TWIST ═══ */}
      {t > S(6) - 0.2 && t < RESUME_AT + 0.6 ? (
        <>
          <Title text={s.soWalkingWins} x={540} y={titleY + 40} size={84} k={env(t, S(6) + 0.1, FREEZE_AT + 0.05, 0.4, 0.2)} />
          <Title text={s.notSoFast} x={540} y={760} size={150} k={env(t, FREEZE_AT + 0.05, RESUME_AT + 0.35, 0.3, 0.35)} />
        </>
      ) : null}

      {/* ═══ 7 · DAILY CALORIE BALANCE ═══ */}
      {t > S(7) - 0.1 && t < S(8) + 0.5 ? <DailyBalance t={t} start={S(7)} ne={W(7, "doesn't")} lose={W(7, 'losing')} part2={W(7, 'What')} scale={W(7, 'total')} end={S(8) + 0.3} /> : null}

      {/* ═══ 8 · FASTER vs EASIER TO KEEP ═══ */}
      {t > S(8) - 0.2 && t < S(9) + 0.4 && wp ? (
        <>
          <Title text={s.runningColon} x={cxR} y={titleY + 70} size={58} width={520} k={env(t, S(8) + 0.25, S(9) + 0.2, 0.4, 0.3)} color={reel.dim} />
          <Title text={s.faster} x={cxR} y={titleY + 130} size={96} width={520} k={env(t, S(8) + 0.35, S(9) + 0.2, 0.4, 0.3)} />
          <Title text={<DataText>12-3-30:</DataText>} x={cxW} y={titleY + 70} size={58} width={520} k={env(t, W(8, '12-3-30'), S(9) + 0.2, 0.4, 0.3)} color={reel.dim} />
          <Title text={s.easierToKeep} x={cxW} y={titleY + 130} size={70} width={520} k={env(t, W(8, 'keep'), S(9) + 0.2, 0.4, 0.3)} />
          {(() => {
            const knee = pW(toLane(wp('RightLeg', [-0.07, 0, 0.03]), walkAnchor));
            return <Leader from={knee} to={{x: Math.min(knee.x - 30, 230), y: knee.y + 150}} side="left" size={34} tailLen={30} k={env(t, W(8, 'joints') - 0.1, S(9) + 0.1, 0.6, 0.3)} label={s.easier} sub={s.onJoints} />;
          })()}
        </>
      ) : null}

      {/* ═══ 9 · GENERAL TIPS ═══ */}
      {t > S(9) - 0.2 && t < S(10) + 0.4 ? (
        <>
          <TipTag x={cxW} y={titleY + 20} k={env(t, S(9) + 0.1, S(10) + 0.2, 0.4, 0.3)} />
          <Title text={s.startLower} x={cxW} y={titleY + 80} size={96} width={760} k={env(t, W(9, 'lower') - 0.1, S(10) + 0.2, 0.45, 0.3)} />
          {(() => {
            const deckRear = pW(deckPoint(-0.4, 0.55, incline, 0.0));
            const consoleP = pW(deckPoint(0, 1.556, incline, 1.236));
            const hand = wp ? pW(toLane(wp('RightHand'), walkAnchor)) : consoleP;
            const L = {size: 36, tailLen: 30};
            return (
              <>
                <Leader {...L} from={deckRear} to={{x: 330, y: 1130}} side="left" k={env(t, W(9, 'lower'), S(10) + 0.1, 0.7, 0.3)} label={s.lowerIncline} />
                <Leader {...L} from={consoleP} to={{x: consoleP.x - 40, y: 520}} side="left" k={env(t, W(9, 'shorter'), S(10) + 0.1, 0.7, 0.3)} label={s.shorterTime} />
                <Leader {...L} from={hand} to={{x: 300, y: 860}} side="left" k={env(t, W(9, 'hold') - 0.15, S(10) + 0.1, 0.7, 0.3)} label={<>{s.dontHold}<br />{s.theRails}</>} />
              </>
            );
          })()}
        </>
      ) : null}

      {/* ═══ 10 · CTA: SAVE THIS → COMMENT WALK OR RUN → FOLLOW FOR MORE ═══ */}
      {t > S(10) - 0.2 ? (
        <>
          <Title text={s.bestIs} x={540} y={titleY + 10} size={80} k={env(t, S(10) + 0.05, LOGO_AT + 0.4, 0.4, 0.35)} />
          <Title text={s.oneYoullDo} x={540} y={titleY + 100} size={80} k={env(t, W(10, 'one', 1) - 0.05, LOGO_AT + 0.4, 0.4, 0.35)} />
          <EndCard t={t} cxW={cxW} cxR={cxR} splitX={splitX} />
        </>
      ) : null}

      {/* captions (2–4 words, word-by-word), hidden while the end card owns the bottom */}
      {T.lines.map((l, i) => {
        // a line's last caption clears before the next line's first one appears
        const next = T.lines[i + 1]?.start ?? Infinity;
        const hold = Math.max(0, Math.min(0.35, next - l.end - 0.12));
        return t > l.start - 0.3 && t < l.end + 0.6 && !(l.id === 10 && t > CTA.save - 0.1) ? <Captions key={l.id} words={l.words} t={t} y={1450} hideAfter={hold} /> : null;
      })}

      <SeriesLabel k={pr(t, 0.25, 0.8)} />

      {/* fade from / to black */}
      <AbsoluteFill style={{background: '#000', opacity: 1 - pr(t, 0, 0.25, 'power1.out') + pr(t, 59.55, 60, 'power1.in'), pointerEvents: 'none'}} />

      <ReelAudio />
    </AbsoluteFill>
  );
};

// ── scene widgets ─────────────────────────────────────────────────────

const VsChip: React.FC<{x: number; y: number; k: number; pulse: number}> = ({x, y, k, pulse}) => {
  if (k <= 0.001) return null;
  const s = 1 + 0.18 * Math.sin(Math.PI * pulse);
  return (
    <div style={{position: 'absolute', left: x, top: y, transform: `translate(-50%, -50%) scale(${(0.7 + 0.3 * ease('back.out(2)')(k)) * s})`, opacity: k}}>
      <div style={{width: 88, height: 88, borderRadius: 44, background: '#050505', border: '2px solid #fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: reel.title, fontWeight: 800, fontSize: 36, color: '#fff'}}>VS</div>
    </div>
  );
};

const TrendChip: React.FC<{x: number; y: number; k: number; t: number}> = ({x, y, k, t}) => {
  const {s} = usePack();
  if (k <= 0.001) return null;
  const d = Math.max(0, Math.min(1, t / 1.2));
  const pts = [
    [0, 40],
    [30, 36],
    [60, 38],
    [90, 28],
    [120, 30],
    [150, 14],
    [180, 4],
  ];
  const path = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0]},${p[1]}`).join(' ');
  return (
    <div style={{position: 'absolute', left: x, top: y, transform: `translate(-50%, 0) translateY(${(1 - k) * 16}px)`, opacity: k, display: 'flex', alignItems: 'center', gap: 18, padding: '14px 26px', border: '1.5px solid rgba(255,255,255,0.6)', borderRadius: 40, background: 'rgba(5,5,5,0.75)'}}>
      <svg width={190} height={46} viewBox="-5 -2 195 46">
        <path d={path} fill="none" stroke="#fff" strokeWidth={3} strokeLinejoin="round" strokeDasharray={260} strokeDashoffset={260 * (1 - d)} />
      </svg>
      <span style={{fontFamily: reel.body, fontWeight: 600, fontSize: 26, letterSpacing: '0.16em', color: '#fff', whiteSpace: 'nowrap'}}>{s.viral}</span>
    </div>
  );
};

const SameCalories: React.FC<{t: number; start: number; end: number; splitX: number; y: number}> = ({t, start, end, splitX, y}) => {
  const {s} = usePack();
  const k = env(t, start - 0.2, end, 0.5, 0.35);
  if (k <= 0.001) return null;
  const fill = pr(t, start, start + 1.1, 'power2.inOut');
  const cxW = splitX / 2;
  const cxR = splitX + (1080 - splitX) / 2;
  const tank = (cx: number, label: string) => (
    <div style={{position: 'absolute', left: cx - 170, top: y + 130, width: 340, textAlign: 'center'}}>
      <div style={{position: 'relative', height: 26, border: '1.5px solid rgba(255,255,255,0.55)', borderRadius: 13}}>
        <div style={{position: 'absolute', left: 4, top: 4, bottom: 4, width: `calc(${fill * 100}% - 8px)`, background: reel.lime, borderRadius: 10}} />
      </div>
      <div style={{marginTop: 14, fontFamily: reel.body, fontWeight: 600, fontSize: 22, letterSpacing: '0.18em', color: '#fff'}}>{label}</div>
    </div>
  );
  return (
    <div style={{position: 'absolute', inset: 0, opacity: k}}>
      <Title text={s.sameTotal} x={540} y={y - 10} size={80} k={k} />
      {tank(cxW, '12-3-30')}
      {tank(cxR, s.running)}
      <div style={{position: 'absolute', left: splitX, top: y + 143, transform: 'translate(-50%,-50%)', width: 64, height: 64, borderRadius: 32, background: '#050505', border: '2px solid #fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: reel.title, fontWeight: 800, fontSize: 44, color: '#fff', opacity: pr(t, start + 0.8, start + 1.2)}}>=</div>
      <Kicker text={s.matched} x={540} y={y + 235} size={20} k={pr(t, start + 0.6, start + 1.0)} />
    </div>
  );
};

const RoundCard: React.FC<{n: number; name: string; t: number; start: number; end: number}> = ({n, name, t, start, end}) => {
  const {s} = usePack();
  const k = env(t, start - 0.05, end, 0.35, 0.3);
  if (k <= 0.001) return null;
  const wipe = pr(t, start - 0.05, start + 0.45, 'power3.inOut');
  return (
    <div style={{position: 'absolute', left: 0, right: 0, top: 200, display: 'flex', flexDirection: 'column', alignItems: 'center', opacity: k}}>
      <div style={{display: 'flex', alignItems: 'center', gap: 22}}>
        <div style={{width: 90 * wipe, height: 2, background: '#fff'}} />
        <div style={{fontFamily: reel.body, fontWeight: 600, fontSize: 28, letterSpacing: '0.3em', color: reel.dim}}>
          {s.round} <span style={{color: reel.lime}}>{n}</span>
        </div>
        <div style={{width: 90 * wipe, height: 2, background: '#fff'}} />
      </div>
      <div style={{fontFamily: reel.title, fontWeight: 800, fontSize: 132, color: '#fff', lineHeight: 1, marginTop: 6, clipPath: `inset(0 ${(1 - wipe) * 50}% 0 ${(1 - wipe) * 50}%)`}}>{name}</div>
    </div>
  );
};

const TipTag: React.FC<{x: number; y: number; k: number}> = ({x, y, k}) => {
  const {s} = usePack();
  if (k <= 0.001) return null;
  return (
    <div style={{position: 'absolute', left: x, top: y, transform: 'translateX(-50%)', opacity: k, padding: '8px 18px', border: '1.5px solid rgba(255,255,255,0.55)', borderRadius: 30, fontFamily: reel.body, fontWeight: 600, fontSize: 22, letterSpacing: '0.2em', color: '#fff', whiteSpace: 'nowrap'}}>
      {s.tip}
    </div>
  );
};

/** Series tag, identical on every frame: small, top-centre, above the titles. */
const SeriesLabel: React.FC<{k: number}> = ({k}) => (
  <div style={{position: 'absolute', left: 0, right: 0, top: 118, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 16, opacity: k}}>
    <div style={{width: 34, height: 1.5, background: 'rgba(255,255,255,0.5)'}} />
    <div className="keep-track" style={{direction: 'ltr', fontFamily: reel.body, fontWeight: 600, fontSize: 24, letterSpacing: '0.26em', color: 'rgba(255,255,255,0.86)', whiteSpace: 'nowrap', textShadow: '0 2px 10px rgba(0,0,0,0.8)'}}>
      BODY EXPLAINED <span style={{color: reel.lime}}>#03</span>
    </div>
    <div style={{width: 34, height: 1.5, background: 'rgba(255,255,255,0.5)'}} />
  </div>
);

/** Fat vs carbohydrate share of workout energy (study Table 1). Lime = fat. */
const FuelBar: React.FC<{x: number; y: number; w: number; fat: number; carbs: number; k: number}> = ({x, y, w, fat, carbs, k}) => {
  const {s} = usePack();
  if (k <= 0.001) return null;
  const h = 34;
  const grow = ease('power3.out')(clamp(k));
  const fw = (w - 6) * fat * grow;
  const cw = (w - 6) * Math.min(carbs, 1 - fat) * ease('power3.out')(clamp(k * 1.4 - 0.4));
  return (
    <div style={{position: 'absolute', left: x, top: y, width: w, opacity: Math.min(1, k * 4)}}>
      <div style={{position: 'relative', height: h, border: '1.5px solid rgba(255,255,255,0.5)', borderRadius: 8}}>
        <div style={{position: 'absolute', left: 3, top: 3, bottom: 3, width: fw, background: reel.lime, borderRadius: 5}} />
        <div style={{position: 'absolute', left: 3 + fw + 3, top: 3, bottom: 3, width: Math.max(0, cw - 3), background: 'repeating-linear-gradient(135deg, rgba(255,255,255,0.32) 0 2px, transparent 2px 9px)', borderRadius: 5}} />
      </div>
      <div style={{display: 'flex', justifyContent: 'space-between', marginTop: 10, fontFamily: reel.body, fontWeight: 600, fontSize: 19, letterSpacing: '0.16em'}}>
        <span style={{color: '#fff'}}>{s.fat}</span>
        <span style={{color: reel.dim, opacity: clamp(k * 1.4 - 0.4)}}>
          {s.carbs} <span style={{color: reel.lime}}>~{Math.round(carbs * 100)}%</span>
        </span>
      </div>
    </div>
  );
};
const clamp = (x: number) => Math.max(0, Math.min(1, x));

/** Choice chip for the comment CTA. */
const Choice: React.FC<{text: string; x: number; y: number; k: number; tap: number}> = ({text, x, y, k, tap}) => {
  if (k <= 0.001) return null;
  const s = ease('back.out(2.4)')(clamp(k));
  const press = 1 - 0.06 * Math.sin(Math.PI * clamp(tap));
  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        transform: `translate(-50%, -50%) scale(${(0.6 + 0.4 * s) * press})`,
        opacity: clamp(k * 3),
        width: 300,
        padding: '20px 0 16px',
        borderRadius: 22,
        border: '3px solid #fff',
        background: tap > 0 && tap < 1 ? 'rgba(255,255,255,0.12)' : 'rgba(5,5,5,0.7)',
        textAlign: 'center',
        fontFamily: reel.title,
        fontWeight: 800,
        fontSize: 84,
        lineHeight: 1,
        color: '#fff',
        letterSpacing: '0.02em',
      }}
    >
      {text}
    </div>
  );
};

/**
 * End card, synced to the last VO sentence: "Save this, comment walk or
 * run, and follow for more." Layout (top→bottom): both coaches in a band,
 * SAVE THIS, COMMENT + WALK/RUN choices under their coach, the question,
 * FOLLOW FOR MORE, logo. Everything sits above the IG bottom UI (y < 1560).
 */
const EndCard: React.FC<{t: number; cxW: number; cxR: number; splitX: number}> = ({t, cxW, cxR, splitX}) => {
  const {s, CTA} = usePack();
  if (t < CTA.save - 0.2) return null;
  const kSave = pr(t, CTA.save - 0.06, CTA.save + 0.35, 'none');
  const kCom = pr(t, CTA.comment - 0.08, CTA.comment + 0.3);
  const kWalk = pr(t, CTA.walk - 0.06, CTA.walk + 0.3, 'none');
  const kOr = pr(t, CTA.walk + 0.08, CTA.walk + 0.3);
  const kRun = pr(t, CTA.run - 0.06, CTA.run + 0.3, 'none');
  const kQ = pr(t, CTA.run + 0.25, CTA.run + 0.75, 'power2.out');
  const kFol = pr(t, CTA.follow - 0.06, CTA.follow + 0.35, 'none');
  // the logo must finish before the 59.55 s fade, whatever the VO pace
  const logoAt = Math.min(CTA.follow + 0.15, 58.2);
  const kLogo = pr(t, logoAt, logoAt + 1.1, 'none');
  // a light "tap" on each choice after both are on screen
  const tapW = (t - (CTA.run + 0.9)) / 0.35;
  const tapR = (t - (CTA.run + 1.35)) / 0.35;
  return (
    <>
      <Pill text={s.saveThis} x={540} y={840} k={kSave} solid icon={<SaveIcon />} />
      <Title text={s.comment} x={540} y={924} size={70} k={kCom} tracking={s.rtl ? 0 : 0.04} />
      <Choice text={s.walk} x={cxW} y={1064} k={kWalk} tap={tapW} />
      <div style={{position: 'absolute', left: splitX, top: 1064, transform: `translate(-50%, -50%) scale(${0.7 + 0.3 * kOr})`, opacity: kOr, fontFamily: reel.title, fontWeight: 800, fontSize: 40, color: reel.dim}}>{s.or}</div>
      <Choice text={s.run} x={cxR} y={1064} k={kRun} tap={tapR} />
      <div
        style={{
          position: 'absolute',
          left: 60,
          right: 60,
          top: 1150,
          textAlign: 'center',
          fontFamily: reel.body,
          fontWeight: 600,
          fontSize: 34,
          letterSpacing: '0.12em',
          color: '#fff',
          opacity: kQ,
          clipPath: `inset(0 ${(1 - kQ) * 100}% 0 0)`,
          whiteSpace: 'nowrap',
        }}
      >
        {s.whichOne}
      </div>
      <Pill text={s.follow} x={540} y={1274} k={kFol} />
      <Logo x={540} y={1452} k={kLogo} scale={0.62} />
    </>
  );
};

const SaveIcon: React.FC = () => (
  <svg width={34} height={40} viewBox="0 0 34 40">
    <path d="M4 3 h26 v34 l-13 -9 l-13 9 z" fill="none" stroke="#050505" strokeWidth={4} strokeLinejoin="round" />
  </svg>
);

/**
 * 31–39 s: fat burned *during* exercise ≠ body fat lost; what decides fat
 * loss is the total calorie balance over the whole day. No numbers are
 * invented: the only figure shown is the 30-minute session inside 24 hours.
 */
const DailyBalance: React.FC<{t: number; start: number; ne: number; lose: number; part2: number; scale: number; end: number}> = ({t, start, ne, lose, part2, scale, end}) => {
  const {s} = usePack();
  const k = env(t, start + 0.3, end, 0.5, 0.35);
  if (k <= 0.001) return null;
  const kA = env(t, start + 0.3, part2 + 0.1, 0.5, 0.35);
  const kNe = pr(t, ne - 0.1, ne + 0.35);
  const kLose = pr(t, lose - 0.1, lose + 0.4);
  const kData = pr(t, start + 1.0, start + 1.5);
  const kArrow = pr(t, scale + 0.05, scale + 0.65, 'power2.inOut');
  const kB = env(t, part2 - 0.1, end, 0.5, 0.35);
  const day = pr(t, part2, part2 + 1.0, 'power2.inOut');
  const kS = pr(t, scale - 0.2, scale + 0.5);
  const tilt = 6 * ease('elastic.out(1, 0.5)')(pr(t, scale + 0.3, scale + 1.6, 'none'));
  const y0 = 950;
  return (
    <div style={{position: 'absolute', inset: 0, opacity: k}}>
      {/* part A: two boxes with ≠ */}
      <div style={{position: 'absolute', left: 60, right: 60, top: y0, height: 380, opacity: kA, transform: `translateY(${(1 - kA) * 20}px)`}}>
        <div style={{position: 'absolute', left: 0, top: 70, width: 400, height: 200, border: '1.5px solid rgba(255,255,255,0.6)', borderRadius: 18, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', textAlign: 'center'}}>
          <div style={{fontFamily: reel.title, fontWeight: 800, fontSize: 46, color: '#fff', lineHeight: 1.05}}>{s.fatUsed}</div>
          <div style={{fontFamily: reel.body, fontWeight: 600, fontSize: 22, color: reel.dim, letterSpacing: '0.16em', marginTop: 10}}>{s.duringExercise}</div>
          <div style={{fontFamily: reel.body, fontWeight: 600, fontSize: 22, color: '#fff', letterSpacing: '0.08em', marginTop: 14, opacity: kData}}>
            <span style={{color: reel.lime}}>41%</span> vs <span style={{color: reel.lime}}>33%</span>
          </div>
        </div>
        <div style={{position: 'absolute', left: 400, width: 160, top: 120, textAlign: 'center', fontFamily: reel.title, fontWeight: 800, fontSize: 110, color: '#fff', lineHeight: 1, opacity: kNe, transform: `scale(${0.6 + 0.4 * ease('back.out(2)')(kNe)})`}}>≠</div>
        <div style={{position: 'absolute', right: 0, top: 70, width: 400, height: 200, border: '1.5px solid rgba(255,255,255,0.6)', borderRadius: 18, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', textAlign: 'center', opacity: kLose, transform: `translateX(${(1 - kLose) * 24}px)`}}>
          <div style={{fontFamily: reel.title, fontWeight: 800, fontSize: 46, color: '#fff', lineHeight: 1.05}}>{s.bodyFat}</div>
          <div style={{fontFamily: reel.body, fontWeight: 600, fontSize: 22, color: reel.dim, letterSpacing: '0.16em', marginTop: 10}}>{s.lostOverTime}</div>
        </div>
      </div>
      {/* part B: 24-hour day with the 30-min session, then the balance */}
      <div style={{position: 'absolute', left: 60, right: 60, top: y0 - 10, height: 520, opacity: kB, transform: `translateY(${(1 - kB) * 20}px)`}}>
        <div style={{fontFamily: reel.body, fontWeight: 600, fontSize: 24, letterSpacing: '0.2em', color: '#fff', textAlign: 'center'}}>{s.dailyBalance}</div>
        {/* day bar */}
        <div style={{position: 'absolute', left: 0, right: 0, top: 92, height: 34}}>
          <div style={{position: 'absolute', left: 0, top: 0, height: 34, width: `${day * 100}%`, border: '1.5px solid rgba(255,255,255,0.55)', borderRadius: 8}} />
          <div style={{position: 'absolute', left: `${(17 / 24) * 100}%`, top: 3, height: 28, width: `${(0.5 / 24) * 100}%`, background: reel.lime, borderRadius: 3, opacity: pr(t, part2 + 0.6, part2 + 0.9)}} />
          {Array.from({length: 5}, (_, i) => (
            <div key={i} style={{position: 'absolute', left: `${(i / 4) * 100}%`, top: 44, transform: 'translateX(-50%)', fontFamily: reel.body, fontWeight: 600, fontSize: 18, color: reel.dim, opacity: day}}>
              {i * 6}{s.hour}
            </div>
          ))}
          <div style={{position: 'absolute', left: `${(17.25 / 24) * 100}%`, top: -32, transform: 'translateX(-50%)', fontFamily: reel.body, fontWeight: 600, fontSize: 20, color: '#fff', whiteSpace: 'nowrap', opacity: pr(t, part2 + 0.7, part2 + 1.0)}}>
            {s.workout}
          </div>
        </div>
        {/* balance */}
        <div style={{position: 'absolute', left: 0, right: 0, top: 170, height: 260, opacity: kS}}>
          <svg width={960} height={260} viewBox="0 0 960 260" style={{position: 'absolute', left: 0, top: 0}}>
            <path d="M480 60 L455 230 L505 230 Z" fill="none" stroke="#fff" strokeWidth={2} />
            <line x1={420} y1={232} x2={540} y2={232} stroke="#fff" strokeWidth={2} />
            <g transform={`rotate(${tilt} 480 60)`}>
              <line x1={170} y1={60} x2={790} y2={60} stroke="#fff" strokeWidth={3} />
              <circle cx={480} cy={60} r={7} fill="#050505" stroke="#fff" strokeWidth={2} />
              <g transform={`rotate(${-tilt} 190 60)`}>
                <line x1={190} y1={60} x2={190} y2={110} stroke="#fff" strokeWidth={1.5} />
                <rect x={75} y={110} width={230} height={64} rx={10} fill="#050505" stroke="#fff" strokeWidth={1.5} />
                <text x={190} y={152} textAnchor="middle" fill="#fff" style={{fontFamily: reel.title, fontWeight: 800, fontSize: 30}}>
                  {s.calIn}
                </text>
              </g>
              <g transform={`rotate(${-tilt} 770 60)`}>
                <line x1={770} y1={60} x2={770} y2={110} stroke="#fff" strokeWidth={1.5} />
                <rect x={655} y={110} width={230} height={64} rx={10} fill="#050505" stroke="#fff" strokeWidth={1.5} />
                <text x={770} y={152} textAnchor="middle" fill="#fff" style={{fontFamily: reel.title, fontWeight: 800, fontSize: 30}}>
                  {s.calOut}
                </text>
              </g>
            </g>
          </svg>
          {/* the workout's calories count toward CALORIES OUT */}
          <svg width={960} height={260} viewBox="0 0 960 260" style={{position: 'absolute', left: 0, top: -44, overflow: 'visible'}}>
            <path d="M 696 0 C 700 50, 716 110, 720 166" fill="none" stroke="#fff" strokeWidth={2.5} strokeDasharray="8 7" pathLength={100} strokeDashoffset={0} style={{clipPath: `inset(0 0 ${(1 - kArrow) * 100}% 0)`}} />
            <path d="M 709 154 L 720 170 L 731 154" fill="none" stroke="#fff" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" opacity={kArrow > 0.95 ? 1 : 0} />
          </svg>
          <div style={{position: 'absolute', left: 0, right: 0, top: 268, textAlign: 'center', fontFamily: reel.body, fontWeight: 600, fontSize: 22, letterSpacing: '0.18em', color: reel.dim, opacity: pr(t, scale + 0.6, scale + 1.0)}}>
            {s.decides}
          </div>
        </div>
      </div>
    </div>
  );
};

// ── audio: VO lines, music bed at -18 dB under narration, synced SFX ────
const ReelAudio: React.FC = () => {
  const {T, S, W, FREEZE_AT, RESUME_AT, CTA, music} = usePack();
  const {fps} = useVideoConfig();
  const f = (s: number) => Math.max(0, Math.round(s * fps));
  const sfx: [string, number, number][] = [
    ['whoosh', 0.3, 0.3],
    ['hit', 0.85, 0.35],
    ['swish', W(1, "Let's"), 0.35],
    ['whoosh', S(2) - 0.15, 0.35],
    ['swish', W(2, '12-3-30'), 0.3],
    ['swish', W(2, '12%'), 0.35],
    ['swish', W(2, '3'), 0.35],
    ['swish', W(2, '30'), 0.35],
    ['swish', W(2, 'It'), 0.3],
    ['whoosh', S(3) - 0.15, 0.3],
    ['swish', W(3, 'same') - 0.1, 0.3],
    ['whoosh', S(4) - 0.1, 0.35],
    ['hit', S(4) + 0.3, 0.3],
    ['tick', W(4, '13'), 0.3],
    ['tick', W(4, '10'), 0.3],
    ['hit', T.lines[3].end - 0.15, 0.42],
    ['whoosh', S(5) - 0.1, 0.35],
    ['hit', S(5) + 0.3, 0.3],
    ['riser', S(5) + 0.1, 0.25],
    ['tick', W(5, '41%'), 0.3],
    ['tick', W(5, '33%'), 0.3],
    ['hit', T.lines[4].end - 0.2, 0.42],
    ['freeze', FREEZE_AT - 0.05, 0.5],
    ['hit', FREEZE_AT + 0.05, 0.45],
    ['whoosh', S(7) - 0.05, 0.35],
    ['swish', S(7) + 2.6, 0.3],
    ['swish', W(7, 'What') - 0.1, 0.3],
    ['swish', W(7, 'total') - 0.15, 0.3],
    ['whoosh', S(8) - 0.15, 0.35],
    ['swish', W(8, '12-3-30'), 0.3],
    ['swish', W(8, 'joints') - 0.1, 0.3],
    ['whoosh', S(9) - 0.15, 0.35],
    ['swish', W(9, 'lower'), 0.3],
    ['swish', W(9, 'shorter'), 0.3],
    ['swish', W(9, 'hold') - 0.15, 0.3],
    ['whoosh', S(10) - 0.15, 0.3],
    ['swish', CTA.save - 0.05, 0.3],
    ['swish', CTA.comment - 0.05, 0.28],
    ['tick', CTA.walk, 0.3],
    ['tick', CTA.run, 0.3],
    ['hit', CTA.follow, 0.3],
    ['sting', Math.min(CTA.follow + 0.15, 58.2) + 0.05, 0.36],
  ];
  const musicVol = (frame: number) => {
    const s = frame / fps;
    const base = 0.126; // -18 dB under narration
    const hole = 1 - 0.8 * env(s, FREEZE_AT, RESUME_AT + 0.1, 0.15, 0.5); // the strong pause
    const tail = s > T.speechEnd ? 0.126 + 0.08 * Math.min(1, (s - T.speechEnd) / 0.3) : base;
    const out = 1 - Math.max(0, Math.min(1, (s - 59.0) / 1.0));
    return Math.min(base, tail) * hole * out + (s > T.speechEnd ? 0.06 * out : 0);
  };
  return (
    <>
      {music ? <Audio src={staticFile('audio/reel-1230/music.wav')} volume={musicVol} /> : null}
      {T.lines.map((l) => (
        <Sequence key={l.id} from={f(l.start)} layout="none">
          <Audio src={staticFile(l.file)} volume={1} />
        </Sequence>
      ))}
      {sfx.map(([name, at, vol], i) => (
        <Sequence key={i} from={f(at)} layout="none">
          <Audio src={staticFile(`audio/reel-1230/${name}.wav`)} volume={vol} />
        </Sequence>
      ))}
    </>
  );
};
