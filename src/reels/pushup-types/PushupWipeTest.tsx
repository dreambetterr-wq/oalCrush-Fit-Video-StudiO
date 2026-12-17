import React from 'react';
import {AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {CameraState} from '../../engine/camera';
import {SplitStage} from '../../engine/SplitStage';
import DATA from './data.json';
import {KIT, KitCoach} from './KitCoach';
import {BEIGE} from './KitStill';

/**
 * 4 s push-up test (1080×1920, beige):
 *   0.0–1.9 s  the dressed coach doing pushup.anim.json, side view from his right; the camera pushes in on the right elbow
 *   1.9–2.4 s  when the coach's elbow angle is the anatomy clip's angle (rising, ~93°), an iris opens from the elbow
 *              into the anatomy card; the card's elbow sits on the same screen point
 *   2.4–4.0 s  the AI anatomy clip in a rounded card, time-remapped: every output frame shows the anatomy frame whose
 *              tracked elbow angle equals the coach's (same direction), so the illustration bends with the push-up
 */
const A = DATA.anatomy;
const C = DATA.coach;

export const WIPE = {cut: 1.9, open: 0.5};
const CENTRE = {x: 540, y: 960};
/** anatomy clip → screen: scale, and the clip's elbow centre placed on CENTRE (the camera's aim point at the cut) */
const S = 0.85;
const VID = {x: CENTRE.x - A.centre[0] * S, y: CENTRE.y - A.centre[1] * S, w: A.w * S, h: A.h * S};
const CARD = {x: 70, y: Math.round(VID.y), w: 940, h: Math.round(VID.h), r: 56};
const toScreen = (p: number[]) => ({x: VID.x + p[0] * S, y: VID.y + p[1] * S});

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const sample = (arr: number[], f: number) => {
  const i = Math.max(0, Math.min(arr.length - 1.001, f));
  const i0 = Math.floor(i);
  return lerp(arr[i0], arr[i0 + 1], i - i0);
};
const sample3 = (arr: number[][], f: number) => [0, 1, 2].map((k) => sample(arr.map((v) => v[k]), f)) as [number, number, number];

/** coach clip time (looping) at composition time t */
const clipTime = (t: number) => t % C.duration;
const coachAngle = (t: number) => sample(C.angle, clipTime(t) * C.fps);

// anatomy: the frame where the elbow is straightest splits the clip into an opening half and a closing half
const TOP = A.angle.indexOf(Math.max(...A.angle));
const LO = Math.max(A.angle[0], A.angle[A.n - 1]);
const HI = A.angle[TOP];
/** first frame in [from, to) (step ±1) where the angle reaches θ */
const findFrame = (theta: number, from: number, to: number, step: 1 | -1) => {
  let best = from;
  for (let i = from; i !== to; i += step) {
    best = i;
    if (A.angle[i] >= theta) break;
  }
  return best;
};
/** the anatomy frame that matches the coach at time t: same angle, same direction (clamped to the clip's 83–163° range) */
export const anatomyFrame = (t: number) => {
  const tc = clipTime(t);
  const theta = Math.max(LO, Math.min(HI, coachAngle(t)));
  const f = tc * C.fps;
  const topStart = C.angle.findIndex((a) => a >= HI);
  const topEnd = C.angle.length - 1 - [...C.angle].reverse().findIndex((a) => a >= HI);
  if (f >= topStart && f <= topEnd) return TOP; // the coach's lockout hold: the illustration holds its straightest frame
  return f < topStart ? findFrame(theta, 0, TOP + 1, 1) : findFrame(theta, A.n - 1, TOP - 1, -1);
};

/** world roll (radians, about the x axis through the elbow) that makes the coach's forearm vertical at the cut */
const ROLL = (() => {
  const f = clipTime(WIPE.cut) * C.fps;
  const e = sample3(C.elbow, f);
  const w = sample3(C.wrist, f);
  const dy = w[1] - e[1];
  const dz = w[2] - e[2];
  // rotating (y, z) by phi about x: z' = y sin(phi) + z cos(phi) = 0, and y' < 0 (wrist below)
  const phi = Math.atan2(-dz, dy);
  return dy * Math.cos(phi) - dz * Math.sin(phi) < 0 ? phi : phi + Math.PI;
})();
export const rollAt = (t: number) =>
  ROLL * interpolate(t, [WIPE.cut - 1.2, WIPE.cut], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.cubic)});
const ELBOW_CUT = sample3(C.elbow, clipTime(WIPE.cut) * C.fps);

/** camera: wide side view from the coach's right → tight on the right elbow at the cut */
const cameraAt = (t: number): CameraState => {
  const fCut = clipTime(WIPE.cut) * C.fps;
  const elbowCut = sample3(C.elbow, fCut);
  const sR = sample3(C.shoulderR, fCut);
  const sL = sample3(C.shoulderL, fCut);
  // lateral axis: from the left shoulder to the right one, horizontal → the camera stands on the coach's right
  const lat = [sR[0] - sL[0], 0, sR[2] - sL[2]];
  const n = Math.hypot(lat[0], lat[2]);
  const side = [lat[0] / n, 0, lat[2] / n];
  const k = interpolate(t, [0, WIPE.cut], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.bezier(0.55, 0, 0.35, 1)});
  const kk = interpolate(t, [WIPE.cut, WIPE.cut + WIPE.open], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)});
  // wide target: between the shoulders and the hips, a little toward the feet
  const wide: [number, number, number] = [elbowCut[0], 0.3, elbowCut[2] - 0.5];
  const target = [0, 1, 2].map((i) => lerp(wide[i], elbowCut[i], k)) as [number, number, number];
  const dist = lerp(6.6, 1.66, k) * lerp(1, 0.86, kk);
  const lift = lerp(0.35, 0.02, k);
  return {position: [target[0] + side[0] * dist, target[1] + lift, target[2] + side[2] * dist], target, fov: 30};
};

const Pill: React.FC<{x: number; y: number; k: number; text: string; dark?: boolean; align?: 'left' | 'right'}> = ({x, y, k, text, dark, align = 'left'}) => (
  <div
    style={{
      position: 'absolute',
      left: x,
      top: y,
      transform: `translate(${align === 'right' ? '-100%' : '0'}, -50%) scale(${lerp(0.85, 1, k)})`,
      transformOrigin: align === 'right' ? 'right center' : 'left center',
      opacity: k,
      padding: '14px 26px',
      borderRadius: 999,
      background: dark ? '#121318' : '#FBF7EF',
      color: dark ? '#FBF7EF' : '#121318',
      font: "600 34px 'Inter', sans-serif",
      letterSpacing: 0.4,
      whiteSpace: 'nowrap',
      boxShadow: '0 8px 24px rgba(40, 28, 10, 0.22)',
    }}
  >
    {text}
  </div>
);

/** a label: dot on the anchor, a leader line, a pill */
const Label: React.FC<{at: {x: number; y: number}; to: {x: number; y: number}; k: number; text: string}> = ({at, to, k, text}) => {
  const lx = lerp(at.x, to.x, k);
  const ly = lerp(at.y, to.y, k);
  return (
    <>
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
        <line x1={at.x} y1={at.y} x2={lx} y2={ly} stroke={KIT.stripe} strokeWidth={4} strokeLinecap="round" opacity={k} />
        <circle cx={at.x} cy={at.y} r={11 * k} fill={KIT.stripe} stroke="#121318" strokeWidth={3} />
      </svg>
      <Pill x={to.x + (to.x < at.x ? -10 : 10)} y={to.y} k={k} text={text} align={to.x < at.x ? 'right' : 'left'} />
    </>
  );
};

const AnatomyCard: React.FC<{t: number}> = ({t}) => {
  const fr = anatomyFrame(t);
  const tLab = WIPE.cut + WIPE.open;
  const lab = (i: number) => interpolate(t, [tLab + 0.12 * i, tLab + 0.12 * i + 0.35], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.back(1.4))});
  const tri = toScreen(A.triceps[fr]);
  const elbow = toScreen(A.centre);
  // chest: off the card, where the upper arm leaves it toward the shoulder (the clip shows the arm only)
  const out = toScreen(A.upperArmOut[fr]);
  const dx = out.x - elbow.x;
  const dy = out.y - elbow.y;
  const sx = dx > 0 ? (CARD.x + CARD.w - 24 - elbow.x) / dx : Infinity;
  const sy = dy < 0 ? (CARD.y + 24 - elbow.y) / dy : Infinity;
  const s = Math.min(sx, sy);
  const exit = {x: elbow.x + dx * s, y: elbow.y + dy * s};
  const upright = Math.abs(dy) > Math.abs(dx);
  const tagK = interpolate(t, [WIPE.cut + 0.2, WIPE.cut + 0.55], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <AbsoluteFill style={{background: BEIGE}}>
      <div style={{position: 'absolute', left: CARD.x, top: CARD.y, width: CARD.w, height: CARD.h, borderRadius: CARD.r, overflow: 'hidden', background: '#020006', boxShadow: '0 40px 90px rgba(70, 48, 18, 0.28), 0 10px 26px rgba(70, 48, 18, 0.18)'}}>
        <Img src={staticFile(`pushup-types/anat/${String(fr).padStart(3, '0')}.jpg`)} style={{position: 'absolute', left: VID.x - CARD.x, top: VID.y - CARD.y, width: VID.w, height: VID.h}} />
      </div>
      <Pill x={CARD.x + 28} y={CARD.y - 46} k={tagK} text="AI anatomy illustration" dark />
      {/* triceps: the upper arm's back side. Arm near vertical → pill to its left; near horizontal → above it */}
      <Label at={tri} to={upright ? {x: tri.x - 120, y: tri.y + 40} : {x: tri.x - 170, y: tri.y - 230}} k={lab(0)} text="Triceps" />
      <Label at={elbow} to={{x: elbow.x - 150, y: elbow.y + 170}} k={lab(1)} text="Elbow" />
      {/* chest: off the card where the upper arm leaves it toward the shoulder (the clip shows the arm only) */}
      <Label at={exit} to={upright ? {x: exit.x + 70, y: exit.y + 120} : {x: exit.x - 40, y: exit.y + 230}} k={lab(2)} text="Chest →" />
    </AbsoluteFill>
  );
};

export const PushupWipeTest: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const cam = cameraAt(t);
  const k = interpolate(t, [WIPE.cut, WIPE.cut + WIPE.open], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.bezier(0.65, 0, 0.35, 1)});
  const R = Math.hypot(1080, 1920);
  const radius = k * R;
  const showCoach = k < 1;
  return (
    <AbsoluteFill style={{background: BEIGE}}>
      {showCoach ? (
        <SplitStage background={BEIGE} fog={[30, 60]} panels={[{rect: {x: 0, y: 0, w: 1080, h: 1920}, lane: [0, 0, 0], camera: cam}]}>
          <group position={ELBOW_CUT} rotation={[rollAt(t), 0, 0]}>
          <group position={ELBOW_CUT.map((v) => -v) as [number, number, number]}>
          <hemisphereLight args={['#fff8ee', '#cbb89a', 0.9]} />
          <directionalLight position={[-2.5, 4, 2.5]} intensity={2.2} castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-2.5} shadow-camera-right={2.5} shadow-camera-top={2.5} shadow-camera-bottom={-2.5} />
          <directionalLight position={[3, 2, -2]} intensity={0.7} color="#fff1dc" />
          <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[40, 40]} />
            <meshStandardMaterial color={BEIGE} roughness={0.95} />
          </mesh>
          <KitCoach clip="pushup" time={Math.min(clipTime(t), C.duration - 1e-4)} />
          </group>
          </group>
        </SplitStage>
      ) : null}
      {k > 0 ? (
        <AbsoluteFill style={{clipPath: `circle(${radius}px at ${CENTRE.x}px ${CENTRE.y}px)`}}>
          <AnatomyCard t={t} />
        </AbsoluteFill>
      ) : null}
      {k > 0 && k < 1 ? (
        <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
          <circle cx={CENTRE.x} cy={CENTRE.y} r={radius} fill="none" stroke={KIT.stripe} strokeWidth={10 * (1 - k) + 2} opacity={1 - k * 0.6} />
        </svg>
      ) : null}
    </AbsoluteFill>
  );
};
