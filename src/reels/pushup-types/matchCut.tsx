import React from 'react';
import {AbsoluteFill, Easing, Img, interpolate, staticFile} from 'remotion';
import {CameraState} from '../../engine/camera';
import {SplitStage} from '../../engine/SplitStage';
import DATA from './data.json';
import {KIT, KitCoach} from './KitCoach';
import {Stage3D, StreetBackdrop} from './stage';

/**
 * The approved push-up match cut, parameterised:
 *   the dressed coach plays pushup.anim.json (side view from his right); the camera pushes in on the right elbow and rolls
 *   so the forearm is vertical; at `cut` (the coach's elbow opening through the anatomy clip's angle) an iris opens from the
 *   elbow into the AI anatomy card, whose elbow sits on the same screen point; the anatomy is time-remapped so every frame
 *   shows the anatomy frame whose tracked elbow angle equals the coach's (same direction).
 * All times are local (seconds from the start of the shot).
 */
export const BEIGE = '#EFE6D6';
const A = DATA.anatomy;
const C = DATA.coach;

export type MatchCutCfg = {
  /** time of the cut (s); must be a moment where clipTime(cut) is on a rising rep (see risingCut) */
  cut: number;
  /** iris duration (s) */
  open: number;
  /** clip playback rate (1 = mocap speed) */
  speed: number;
  /** push-in duration before the cut (s) */
  push: number;
  /** anatomy scale (clip px → screen px) and the screen point of the elbow at the cut */
  scale: number;
  centre: {x: number; y: number};
  /** card rectangle in x (y follows the clip) */
  cardX: number;
  cardW: number;
};

/** the cut time at which a clip played at `speed` reaches its rising ~93° on rep `rep` (0-based) */
export const risingCut = (speed: number, rep = 1) => (rep * C.duration + 11 / C.fps) / speed;

export const TEST_CFG: MatchCutCfg = {cut: risingCut(1), open: 0.5, speed: 1, push: 1.5, scale: 0.85, centre: {x: 540, y: 960}, cardX: 70, cardW: 940};

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const sample = (arr: number[], f: number) => {
  const i = Math.max(0, Math.min(arr.length - 1.001, f));
  const i0 = Math.floor(i);
  return lerp(arr[i0], arr[i0 + 1], i - i0);
};
const sample3 = (arr: number[][], f: number) => [0, 1, 2].map((k) => sample(arr.map((v) => v[k]), f)) as [number, number, number];
const clampI = (t: number, a: number, b: number, e: (x: number) => number = (x) => x) => interpolate(t, [a, b], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: e});

export const clipTime = (c: MatchCutCfg, t: number) => (Math.max(0, t) * c.speed) % C.duration;
const coachAngle = (c: MatchCutCfg, t: number) => sample(C.angle, clipTime(c, t) * C.fps);

// anatomy: the straightest frame splits the clip into an opening half and a closing half
const TOP = A.angle.indexOf(Math.max(...A.angle));
const LO = Math.max(A.angle[0], A.angle[A.n - 1]);
const HI = A.angle[TOP];
const findFrame = (theta: number, from: number, to: number, step: 1 | -1) => {
  let best = from;
  for (let i = from; i !== to; i += step) {
    best = i;
    if (A.angle[i] >= theta) break;
  }
  return best;
};
const TOP_START = C.angle.findIndex((a) => a >= HI);
const TOP_END = C.angle.length - 1 - [...C.angle].reverse().findIndex((a) => a >= HI);
/** the anatomy frame matching the coach at local time t: same angle, same direction (clamped to the clip's 83–163° range) */
export const anatomyFrame = (c: MatchCutCfg, t: number) => {
  const theta = Math.max(LO, Math.min(HI, coachAngle(c, t)));
  const f = clipTime(c, t) * C.fps;
  if (f >= TOP_START && f <= TOP_END) return TOP;
  return f < TOP_START ? findFrame(theta, 0, TOP + 1, 1) : findFrame(theta, A.n - 1, TOP - 1, -1);
};

const geometry = (c: MatchCutCfg) => {
  const S = c.scale;
  const vid = {x: c.centre.x - A.centre[0] * S, y: c.centre.y - A.centre[1] * S, w: A.w * S, h: A.h * S};
  const card = {x: c.cardX, y: Math.round(vid.y), w: c.cardW, h: Math.round(vid.h), r: 56};
  return {S, vid, card, toScreen: (p: number[]) => ({x: vid.x + p[0] * S, y: vid.y + p[1] * S})};
};

/** world roll about x through the elbow that makes the coach's forearm vertical at the cut */
export const rollFor = (c: MatchCutCfg) => {
  const f = clipTime(c, c.cut) * C.fps;
  const e = sample3(C.elbow, f);
  const w = sample3(C.wrist, f);
  const dy = w[1] - e[1];
  const dz = w[2] - e[2];
  const phi = Math.atan2(-dz, dy);
  return dy * Math.cos(phi) - dz * Math.sin(phi) < 0 ? phi : phi + Math.PI;
};
const pushK = (c: MatchCutCfg, t: number) => clampI(t, c.cut - c.push, c.cut, Easing.inOut(Easing.sin));

export const cameraAt = (c: MatchCutCfg, t: number): CameraState => {
  const fCut = clipTime(c, c.cut) * C.fps;
  const elbowCut = sample3(C.elbow, fCut);
  const sR = sample3(C.shoulderR, fCut);
  const sL = sample3(C.shoulderL, fCut);
  const lat = [sR[0] - sL[0], 0, sR[2] - sL[2]];
  const n = Math.hypot(lat[0], lat[2]);
  const side = [lat[0] / n, 0, lat[2] / n];
  const k = pushK(c, t);
  const kk = clampI(t, c.cut, c.cut + c.open, Easing.out(Easing.cubic));
  const wide: [number, number, number] = [elbowCut[0], 0.3, elbowCut[2] - 0.5];
  const target = [0, 1, 2].map((i) => lerp(wide[i], elbowCut[i], k)) as [number, number, number];
  // at the cut the coach's forearm is as long on screen as the anatomy's (1.66 m at scale 0.85)
  const dist = lerp(6.6, (1.66 * 0.85) / c.scale, k) * lerp(1, 0.86, kk);
  const lift = lerp(0.35, 0.02, k);
  return {position: [target[0] + side[0] * dist, target[1] + lift, target[2] + side[2] * dist], target, fov: 30};
};

/** the coach shot (beige set), with the push-in and roll toward the cut */
export const CoachShot: React.FC<{c: MatchCutCfg; t: number; push?: boolean; street?: boolean}> = ({c, t, push = true, street}) => {
  const fCut = clipTime(c, c.cut) * C.fps;
  const elbowCut = sample3(C.elbow, fCut);
  const tt = push ? t : 0;
  const roll = rollFor(c) * clampI(tt, c.cut - c.push, c.cut, Easing.inOut(Easing.cubic));
  const coach = <KitCoach clip="pushup" time={Math.min(clipTime(c, t), C.duration - 1e-4)} />;
  if (street) {
    // the blurred street behind a transparent 3D layer; the plate turns with the camera roll (about the elbow)
    const cam = cameraAt(c, tt);
    const k = pushK(c, tt);
    return (
      <AbsoluteFill>
        <StreetBackdrop horizon={lerp(1000, 1250, k)} zoom={lerp(1.3, 2.2, k)} blur={lerp(7, 12, k)} rotate={(roll * 180) / Math.PI} origin={c.centre} />
        <Stage3D cam={cam} floor={false}>
          <group position={elbowCut} rotation={[roll, 0, 0]}>
            <group position={elbowCut.map((v) => -v) as [number, number, number]}>
              <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow position={[0, 0.001, 0]}>
                <planeGeometry args={[12, 12]} />
                <shadowMaterial opacity={0.32} />
              </mesh>
              {coach}
            </group>
          </group>
        </Stage3D>
      </AbsoluteFill>
    );
  }
  return (
    <SplitStage background={BEIGE} fog={[30, 60]} panels={[{rect: {x: 0, y: 0, w: 1080, h: 1920}, lane: [0, 0, 0], camera: cameraAt(c, tt)}]}>
      <group position={elbowCut} rotation={[roll, 0, 0]}>
        <group position={elbowCut.map((v) => -v) as [number, number, number]}>
          <hemisphereLight args={['#fff8ee', '#cbb89a', 0.9]} />
          <directionalLight position={[-2.5, 4, 2.5]} intensity={2.2} castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-2.5} shadow-camera-right={2.5} shadow-camera-top={2.5} shadow-camera-bottom={-2.5} />
          <directionalLight position={[3, 2, -2]} intensity={0.7} color="#fff1dc" />
          <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[40, 40]} />
            <meshStandardMaterial color={BEIGE} roughness={0.95} />
          </mesh>
          {coach}
        </group>
      </group>
    </SplitStage>
  );
};

export const LabelPill: React.FC<{x: number; y: number; k: number; text: string; dark?: boolean; align?: 'left' | 'right'; fs?: number}> = ({x, y, k, text, dark, align = 'left', fs = 34}) => (
  <div
    style={{
      position: 'absolute',
      left: x,
      top: y,
      transform: `translate(${align === 'right' ? '-100%' : '0'}, -50%) scale(${lerp(0.85, 1, k)})`,
      transformOrigin: align === 'right' ? 'right center' : 'left center',
      opacity: k,
      padding: `${fs * 0.4}px ${fs * 0.76}px`,
      borderRadius: 999,
      background: dark ? '#121318' : '#FBF7EF',
      color: dark ? '#FBF7EF' : '#121318',
      font: `600 ${fs}px 'Inter', sans-serif`,
      letterSpacing: 0.4,
      whiteSpace: 'nowrap',
      boxShadow: '0 8px 24px rgba(40, 28, 10, 0.22)',
    }}
  >
    {text}
  </div>
);

const Label: React.FC<{at: {x: number; y: number}; to: {x: number; y: number}; k: number; text: string; fs: number}> = ({at, to, k, text, fs}) => (
  <>
    <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
      <line x1={at.x} y1={at.y} x2={lerp(at.x, to.x, k)} y2={lerp(at.y, to.y, k)} stroke={KIT.stripe} strokeWidth={4} strokeLinecap="round" opacity={k} />
      <circle cx={at.x} cy={at.y} r={11 * k} fill={KIT.stripe} stroke="#121318" strokeWidth={3} />
    </svg>
    <LabelPill x={to.x + (to.x < at.x ? -10 : 10)} y={to.y} k={k} text={text} align={to.x < at.x ? 'right' : 'left'} fs={fs} />
  </>
);

/** a point on the forearm (clip px, the forearm does not move in the clip): between the radius and the ulna */
const FOREARM = [560, 1330];

export const AnatomyCard: React.FC<{c: MatchCutCfg; t: number; labelFs?: number; street?: boolean}> = ({c, t, labelFs = 34, street}) => {
  const {S, vid, card, toScreen} = geometry(c);
  const fr = anatomyFrame(c, t);
  const tLab = c.cut + c.open;
  const lab = (i: number) => clampI(t, tLab + 0.12 * i, tLab + 0.12 * i + 0.35, Easing.out(Easing.back(1.4)));
  const tri = toScreen(A.triceps[fr]);
  const elbow = toScreen(A.centre);
  const fa = toScreen(FOREARM);
  const out = toScreen(A.upperArmOut[fr]);
  const upright = Math.abs(out.y - elbow.y) > Math.abs(out.x - elbow.x);
  const tagK = clampI(t, c.cut + 0.2, c.cut + 0.55);
  const k = S / 0.85;
  return (
    <AbsoluteFill style={{background: street ? undefined : BEIGE}}>
      {street ? <StreetBackdrop horizon={1050} zoom={1.3} blur={9} dim={0.04} /> : null}
      <div style={{position: 'absolute', left: card.x, top: card.y, width: card.w, height: card.h, borderRadius: card.r, overflow: 'hidden', background: '#020006', boxShadow: '0 40px 90px rgba(70, 48, 18, 0.28), 0 10px 26px rgba(70, 48, 18, 0.18)'}}>
        <Img src={staticFile(`pushup-types/anat/${String(fr).padStart(3, '0')}.jpg`)} style={{position: 'absolute', left: vid.x - card.x, top: vid.y - card.y, width: vid.w, height: vid.h}} />
      </div>
      <LabelPill x={card.x + 28} y={card.y - 46} k={tagK} text="AI anatomy illustration" dark fs={labelFs} />
      <Label at={tri} to={upright ? {x: tri.x - 120 * k, y: tri.y + 40 * k} : {x: tri.x - 170 * k, y: tri.y - 230 * k}} k={lab(0)} text="Triceps" fs={labelFs} />
      <Label at={elbow} to={{x: elbow.x - 150 * k, y: elbow.y + 170 * k}} k={lab(1)} text="Elbow" fs={labelFs} />
      <Label at={fa} to={{x: fa.x + 190 * k, y: fa.y + 60 * k}} k={lab(2)} text="Forearm" fs={labelFs} />
    </AbsoluteFill>
  );
};

/** iris progress 0..1 and radius at local time t */
export const irisK = (c: MatchCutCfg, t: number) => clampI(t, c.cut, c.cut + c.open, Easing.bezier(0.65, 0, 0.35, 1));

export const IrisRing: React.FC<{c: MatchCutCfg; t: number}> = ({c, t}) => {
  const k = irisK(c, t);
  if (k <= 0 || k >= 1) return null;
  const r = k * Math.hypot(1080, 1920);
  return (
    <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
      <circle cx={c.centre.x} cy={c.centre.y} r={r} fill="none" stroke={KIT.stripe} strokeWidth={10 * (1 - k) + 2} opacity={1 - k * 0.6} />
    </svg>
  );
};

/** the whole match-cut shot: coach → iris → anatomy card */
export const MatchCutShot: React.FC<{c: MatchCutCfg; t: number; labelFs?: number; push?: boolean; street?: boolean}> = ({c, t, labelFs, push, street}) => {
  const k = irisK(c, t);
  const r = k * Math.hypot(1080, 1920);
  return (
    <AbsoluteFill style={{background: BEIGE}}>
      {k < 1 ? <CoachShot c={c} t={t} push={push} street={street} /> : null}
      {k > 0 ? (
        <AbsoluteFill style={{clipPath: `circle(${r}px at ${c.centre.x}px ${c.centre.y}px)`}}>
          <AnatomyCard c={c} t={t} labelFs={labelFs} street={street} />
        </AbsoluteFill>
      ) : null}
      <IrisRing c={c} t={t} />
    </AbsoluteFill>
  );
};
