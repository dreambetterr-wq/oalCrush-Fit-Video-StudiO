import {useThree} from '@react-three/fiber';
import {ThreeCanvas} from '@remotion/three';
import React, {useLayoutEffect, useMemo} from 'react';
import {AbsoluteFill, Img, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import * as THREE from 'three';
import {cloneCoach, useCoachSource} from '../../coach/coachAsset';
import {RUN} from '../../coach/gait';
import {PoseRig} from '../../coach/poses';
import {TM, Treadmill} from '../../coach/Treadmill';
import {CameraState, projectToScreen} from '../../engine/camera';
import {clamp01} from '../../engine/timeline';
import {reel} from '../kit';
import {PoseCoach} from '../which-one/PoseCoach';
import {BAR_Y, pullK, pullSwing} from '../which-one/pullup';
import {Chair, Phone} from '../which-one/ReelWhichOne';
import {
  ACCENT,
  BRUK_AT,
  BUN_LAND,
  BUN_RANGE,
  BUN_RELEASE,
  CAPTIONS,
  CoachId,
  clockMinutes,
  countChangedAt,
  countOf,
  CRATE_POS,
  CRATE_TOP,
  dayPhase,
  END_CARD,
  END_FULL,
  faceOf,
  GOLD,
  HOOK_AT,
  JUMP,
  KRAK_AT,
  LAMP_ON,
  LANE,
  LINES,
  MON_FALL,
  MON_LAND,
  MON_RELEASE,
  ORDER,
  PHASE,
  PITCH,
  pr,
  PRO_WIN,
  quitAt,
  SCA_OUT,
  SCA_READ,
  SCA_REGRAB,
  SCA_RELEASE,
  SCA_STOMP,
  SCA_TRY,
  SCALE_POS,
  SCALE_TOP,
  SECONDS,
  shot,
  ShotKind,
  STATION_X,
  TITLE_END,
  tomWeights,
  win,
  ZZZ_FROM,
} from './story';
import {Lang, STRINGS, Strings} from './strings';

export const LOSE_WEIGHT_SECONDS = SECONDS;

/** PROTEIN wears the GoalCrush Fit kit: a black T-shirt with the G logo on the chest. */
const BRAND_SHIRT = '#121318';
const W = 1080;
const H = 1920;
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const col = (a: string, b: string, k: number) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), clamp01(k)).getHexString();
/** Three-stop colour over the day phase (0 day, 1 sunset, 2 night). */
const dayCol = (p: number, day: string, sunset: string, night: string) => (p <= 1 ? col(day, sunset, p) : col(sunset, night, p - 1));
const dayNum = (p: number, day: number, sunset: number, night: number) => (p <= 1 ? lerp(day, sunset, p) : lerp(sunset, night, p - 1));
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const hash = (n: number) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};

/** everybody faces the camera (+z) */
const ROT_Y: Record<CoachId, number> = {tomorrow: 0, bunny: 0, monday: 0, protein: 0, scale: 0};
/** bar height in each coach's lane (BUNNY's lane is the treadmill deck) */
const barOf = (id: CoachId) => BAR_Y - LANE[id][1];

// ── camera: the shot list + a shake on each impact ──────────────────────
const IMPACTS: [number, number][] = [
  [BRUK_AT, 0.05],
  [KRAK_AT, 0.05],
  [MON_LAND, 0.015],
];
const cameraAt = (t: number) => {
  const s = shot(t);
  let k = 0;
  let amp = 0;
  for (const [ti, a] of IMPACTS)
    if (t >= ti && 1 - (t - ti) / 0.5 > k) {
      k = 1 - (t - ti) / 0.5;
      amp = a;
    }
  if (k <= 0) return s;
  const a = amp * k * k;
  const n1 = Math.sin(t * 91) * a;
  const n2 = Math.sin(t * 67 + 2) * a;
  return {...s, cam: {...s.cam, position: [s.cam.position[0] + n1, s.cam.position[1] + n2, s.cam.position[2]] as [number, number, number], roll: n1 * 0.6}};
};


const CameraDriver: React.FC<{state: CameraState}> = ({state}) => {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  useLayoutEffect(() => {
    camera.fov = state.fov;
    camera.aspect = size.width / size.height;
    camera.near = 0.05;
    camera.far = 120;
    camera.position.set(...state.position);
    camera.up.set(Math.sin(state.roll ?? 0), Math.cos(state.roll ?? 0), 0);
    camera.lookAt(...state.target);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
  });
  return null;
};

// ── stage ───────────────────────────────────────────────────────────────
/** Invisible sand: only catches the shadows (the plate shows the ground). */
const ShadowCatcher: React.FC<{p: number}> = ({p}) => (
  <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
    <planeGeometry args={[40, 40]} />
    <shadowMaterial transparent opacity={dayNum(p, 0.22, 0.3, 0.26)} color={dayCol(p, '#5a3d1e', '#4a2410', '#0c1230')} />
  </mesh>
);

/** Soft contact shadow: a dark radial blob on the sand. */
const Contact: React.FC<{x: number; z: number; w: number; d: number; o: number; alpha: THREE.Texture; tint: string}> = ({x, z, w, d, o, alpha, tint}) =>
  o <= 0.001 ? null : (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.004, z]} renderOrder={1}>
      <planeGeometry args={[w, d]} />
      <meshBasicMaterial color={tint} transparent opacity={o} alphaMap={alpha} depthWrite={false} />
    </mesh>
  );

const useBlobAlpha = () =>
  useMemo(() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d')!;
    const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, '#fff');
    grd.addColorStop(0.35, '#aaa');
    grd.addColorStop(1, '#000');
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }, []);

/** 0 while standing / hanging up there, 1 once down on the floor (BUNNY: on his deck). */
const downOf = (id: CoachId, t: number) =>
  id === 'tomorrow'
    ? 1
    : id === 'bunny'
      ? pr(t, BUN_RELEASE + 0.1, BUN_LAND)
      : id === 'monday'
        ? pr(t, MON_LAND - 0.05, MON_LAND + 0.3)
        : id === 'scale'
          ? Math.max(pr(t, SCA_RELEASE + 0.15, SCA_RELEASE + 0.35) * (1 - pr(t, SCA_REGRAB[0], SCA_REGRAB[1])), pr(t, SCA_OUT + 0.15, SCA_OUT + 0.35))
          : 0;
/** standing on the ground before the jump */
const preJump = (t: number) => 1 - pr(t, JUMP[0], JUMP[1]);

/** Contact shadows under each coach (hanging = faint and wide, on the floor = tight and dark) and the post feet. */
const Contacts: React.FC<{t: number; p: number}> = ({t, p}) => {
  const alpha = useBlobAlpha();
  const tint = dayCol(p, '#3b2610', '#3a1a08', '#05081a');
  const out: React.ReactNode[] = [];
  for (const id of ORDER) {
    if (id === 'tomorrow') {
      out.push(<Contact key="chair" x={LANE.tomorrow[0]} z={LANE.tomorrow[2] + 0.12} w={1.0} d={0.9} o={0.5} alpha={alpha} tint={tint} />);
      continue;
    }
    const x = STATION_X[id];
    if (id === 'bunny') {
      // the treadmill carries its own shadow; a soft one under its frame
      out.push(<Contact key="tm" x={x} z={0.05} w={1.0} d={2.3} o={0.45} alpha={alpha} tint={tint} />);
      continue;
    }
    const down = Math.max(downOf(id, t), preJump(t));
    const zDown = id === 'monday' ? 0.55 : id === 'scale' && t > SCA_OUT ? 0.45 : 0.05;
    out.push(<Contact key={id + 'h'} x={x} z={-0.05} w={0.8} d={0.42} o={0.22 * (1 - down)} alpha={alpha} tint={tint} />);
    out.push(<Contact key={id + 's'} x={x} z={zDown} w={0.8} d={0.7} o={0.45 * down} alpha={alpha} tint={tint} />);
  }
  out.push(<Contact key="crate" x={STATION_X.protein + CRATE_POS[0]} z={CRATE_POS[2]} w={0.5} d={0.45} o={0.45} alpha={alpha} tint={tint} />);
  for (let i = 0; i < 6; i++) out.push(<Contact key={'post' + i} x={(i - 2.5) * PITCH} z={0} w={0.42} d={0.6} o={0.45} alpha={alpha} tint={tint} />);
  return <>{out}</>;
};


const metal = new THREE.MeshStandardMaterial({color: '#2a2a2a', roughness: 0.4, metalness: 0.6});
const postMat = new THREE.MeshStandardMaterial({color: '#141414', roughness: 0.72, metalness: 0.15});
const edgeMat = new THREE.LineBasicMaterial({color: 0xffffff, transparent: true, opacity: 0.45});
const SPAN = PITCH * 5;

/** Five stations: six shared posts and one continuous bar. */
/** posts reach well above the bar so the top beam never hides a head at the top of a rep */
const RIG_TOP = 0.48;
const Rig5: React.FC = () => {
  const post = useMemo(() => new THREE.BoxGeometry(0.07, BAR_Y + RIG_TOP, 0.07), []);
  const postEdges = useMemo(() => new THREE.EdgesGeometry(post), [post]);
  const foot = useMemo(() => new THREE.BoxGeometry(0.2, 0.025, 0.42), []);
  const footEdges = useMemo(() => new THREE.EdgesGeometry(foot), [foot]);
  const beam = useMemo(() => new THREE.BoxGeometry(SPAN + 0.07, 0.07, 0.07), []);
  const beamEdges = useMemo(() => new THREE.EdgesGeometry(beam), [beam]);
  const posts = Array.from({length: 6}, (_, i) => (i - 2.5) * PITCH);
  return (
    <group>
      {posts.map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <mesh geometry={post} material={postMat} position={[0, (BAR_Y + RIG_TOP) / 2, 0]} castShadow receiveShadow />
          <lineSegments geometry={postEdges} material={edgeMat} position={[0, (BAR_Y + RIG_TOP) / 2, 0]} />
          <mesh geometry={foot} material={postMat} position={[0, 0.0125, 0]} receiveShadow />
          <lineSegments geometry={footEdges} material={edgeMat} position={[0, 0.0125, 0]} />
        </group>
      ))}
      {/* top beam joins the posts above the bar */}
      <mesh geometry={beam} material={postMat} position={[0, BAR_Y + RIG_TOP - 0.035, 0]} castShadow />
      <lineSegments geometry={beamEdges} material={edgeMat} position={[0, BAR_Y + RIG_TOP - 0.035, 0]} />
      <mesh material={metal} position={[0, BAR_Y, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.019, 0.019, SPAN, 24]} />
      </mesh>
    </group>
  );
};

// ── props ───────────────────────────────────────────────────────────────
/** BUNNY's treadmill, under his bar (world space): his mid-stance is right under the bar; the belt stops when he jumps. */
const BunnyTreadmill: React.FC<{t: number}> = ({t}) => (
  <group position={[STATION_X.bunny, 0, -TM.standAt]} scale={[0.96, 1, 1]}>
    <Treadmill noConsole incline={0} beltTravel={RUN.speed * Math.min(t, JUMP[0] + 0.15 * pr(t, JUMP[0], JUMP[0] + 0.3, 'power2.out'))} />
  </group>
);

/** SCALE's bathroom scale (his lane space): glass top, a display at the front edge, cracked by the stomp. */
const SCALE_W = 0.36;
const SCALE_D = 0.38;
const ScaleProp: React.FC<{t: number}> = ({t}) => {
  const read = t >= SCA_READ ? 1 : 0;
  const stand = t >= SCA_RELEASE + 0.2 && t < SCA_REGRAB[0] ? 1 : 0;
  const cracked = t >= SCA_STOMP ? 1 : 0;
  const blinkOn = read && t < SCA_READ + 1.2 ? (Math.floor((t - SCA_READ) * 5) % 2 === 0 ? 1 : 0) : 1;
  const key = `${read}${stand}${cracked}${blinkOn}`;
  const tex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 192;
    const tx = new THREE.CanvasTexture(c);
    tx.anisotropy = 8;
    tx.colorSpace = THREE.SRGBColorSpace;
    return tx;
  }, []);
  const glassTex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const g = c.getContext('2d')!;
    g.clearRect(0, 0, 512, 512);
    g.strokeStyle = 'rgba(255,255,255,0.95)';
    g.lineWidth = 4;
    // crack star from under the right heel
    const cx = 300;
    const cy = 250;
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2 + 0.3;
      g.beginPath();
      g.moveTo(cx, cy);
      let x = cx;
      let y = cy;
      for (let j = 0; j < 4; j++) {
        x += Math.cos(a + Math.sin(i * 7 + j) * 0.35) * (40 + 30 * j);
        y += Math.sin(a + Math.cos(i * 5 + j) * 0.35) * (40 + 30 * j);
        g.lineTo(x, y);
      }
      g.stroke();
    }
    g.beginPath();
    g.arc(cx, cy, 46, 0, Math.PI * 2);
    g.stroke();
    const tx = new THREE.CanvasTexture(c);
    tx.colorSpace = THREE.SRGBColorSpace;
    return tx;
  }, []);
  useMemo(() => {
    const c = tex.image as HTMLCanvasElement;
    const g = c.getContext('2d')!;
    g.fillStyle = '#04080b';
    g.fillRect(0, 0, 512, 192);
    if (stand || read) {
      const ink = read ? (blinkOn ? '#ff3349' : '#ffffff') : '#5dffa0';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.shadowColor = ink;
      g.shadowBlur = 18;
      g.font = '800 136px "JetBrains Mono", monospace';
      g.fillStyle = ink;
      g.fillText(read ? '72.6' : '72.4', 172, 100);
      g.font = '800 60px "JetBrains Mono", monospace';
      if (read) {
        g.fillText('+0.2', 436, 62);
        g.fillText('kg', 436, 140);
      } else g.fillText('kg', 436, 104);
      g.shadowBlur = 0;
    }
    if (cracked) {
      g.strokeStyle = 'rgba(255,255,255,0.8)';
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(60, 0);
      g.lineTo(140, 80);
      g.lineTo(110, 192);
      g.moveTo(140, 80);
      g.lineTo(260, 60);
      g.stroke();
    }
    tex.needsUpdate = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return (
    <group position={SCALE_POS}>
      <mesh position={[0, SCALE_TOP / 2 - 0.004, 0]} castShadow receiveShadow>
        <boxGeometry args={[SCALE_W, SCALE_TOP - 0.008, SCALE_D]} />
        <meshStandardMaterial color="#e9edf2" roughness={0.35} metalness={0.1} />
      </mesh>
      {/* glass top */}
      <mesh position={[0, SCALE_TOP - 0.003, 0]} receiveShadow>
        <boxGeometry args={[SCALE_W - 0.01, 0.006, SCALE_D - 0.01]} />
        <meshStandardMaterial color="#1b2a33" roughness={0.08} metalness={0.3} transparent opacity={0.9} />
      </mesh>
      {cracked ? (
        <mesh position={[0, SCALE_TOP + 0.0006, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[SCALE_W - 0.02, SCALE_D - 0.02]} />
          <meshBasicMaterial map={glassTex} transparent depthWrite={false} toneMapped={false} />
        </mesh>
      ) : null}
      {/* display at the front edge, facing up */}
      <mesh position={[0, SCALE_TOP + 0.0012, SCALE_D / 2 - 0.055]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.22, 0.08]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
    </group>
  );
};

/** PROTEIN's two stacked crates (his lane space) and his shaker. */
const crateMat = new THREE.MeshStandardMaterial({color: '#9a6a3c', roughness: 0.85, metalness: 0});
const crateDark = new THREE.MeshStandardMaterial({color: '#6e4a28', roughness: 0.9, metalness: 0});
const Crates: React.FC = () => (
  <group position={CRATE_POS}>
    {[0, 1].map((i) => (
      <group key={i} position={[0, CRATE_TOP / 4 + (i * CRATE_TOP) / 2, 0]} rotation={[0, i * 0.12, 0]}>
        <mesh material={crateMat} castShadow receiveShadow>
          <boxGeometry args={[0.42, CRATE_TOP / 2 - 0.006, 0.34]} />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} material={crateDark} position={[0, 0, s * 0.171]}>
            <boxGeometry args={[0.43, 0.035, 0.004]} />
          </mesh>
        ))}
      </group>
    ))}
  </group>
);
const SHAKER_H = 0.18;
const SHAKER_R = 0.038;
type Frame = {pos: THREE.Vector3; quat: THREE.Quaternion} | null;
/** Shaker bottle; local +y = up the bottle, origin = centre. */
const Shaker: React.FC<{f: Frame}> = ({f}) =>
  f ? (
    <group position={f.pos.toArray()} quaternion={f.quat.toArray() as [number, number, number, number]}>
      <mesh castShadow>
        <cylinderGeometry args={[SHAKER_R, SHAKER_R * 0.92, SHAKER_H * 0.78, 24]} />
        <meshStandardMaterial color="#f1f4f8" roughness={0.3} metalness={0} />
      </mesh>
      <mesh position={[0, SHAKER_H * 0.39 + 0.016, 0]} castShadow>
        <cylinderGeometry args={[SHAKER_R * 1.03, SHAKER_R * 1.03, 0.032, 24]} />
        <meshStandardMaterial color={ACCENT.protein} roughness={0.35} metalness={0.1} />
      </mesh>
      <mesh position={[0, SHAKER_H * 0.39 + 0.04, 0.012]}>
        <cylinderGeometry args={[0.011, 0.011, 0.018, 12]} />
        <meshStandardMaterial color="#0d2a44" roughness={0.4} />
      </mesh>
      {/* blue band with the brand mark colour */}
      <mesh position={[0, 0.0, 0]}>
        <cylinderGeometry args={[SHAKER_R * 1.005, SHAKER_R * 0.985, 0.05, 24, 1, true]} />
        <meshStandardMaterial color={ACCENT.protein} roughness={0.4} side={THREE.DoubleSide} />
      </mesh>
    </group>
  ) : null;
/** where the shaker rests on the crate (lane space) */
const SHAKER_REST = v3(CRATE_POS[0], CRATE_TOP + (SHAKER_H * 0.78) / 2 + 0.001, CRATE_POS[2]);


// ── poses ───────────────────────────────────────────────────────────────
type Out = {phone: Frame; shaker: Frame};
/** Reads a prop frame lazily: the pose runs while PoseCoach renders, after the parent built its children. */
const PhoneSlot: React.FC<{get: () => Frame; t: number; night: number}> = ({get, t, night}) => {
  const p = get();
  return p ? <Phone pos={p.pos} quat={p.quat} t={t} night={night} /> : null;
};
const ShakerSlot: React.FC<{get: () => Frame}> = ({get}) => <Shaker f={get()} />;

/** Hanging on the bar at rep phase `ph` (bar height in this lane). */
const hang = (rig: PoseRig, ph: number, t: number, bar: number, lo = 0, hi = 1, amp = 1) => {
  const {swing, kick} = pullSwing(ph, amp);
  rig.pullUp({k: pullK(ph, lo, hi), bar, swing, kick, time: t});
};
/** Let go at `k`, fall for `tau` s; when `dur` is given the fall is time-scaled to land exactly then. */
const drop = (rig: PoseRig, k: number, tau: number, bar: number, dur?: number) => {
  if (dur === undefined) return rig.dropFromBar(k, bar, tau);
  const {landT} = rig.dropFromBar(k, bar, 0);
  return rig.dropFromBar(k, bar, (tau / dur) * landT);
};
/** Sitting on the floor, exhausted, the head lifted so the face reads. */
const slump = (rig: PoseRig, t: number, lift: number, at: THREE.Vector3, breathRate = 5.2, yaw = -0.6) => {
  rig.sitTired(Math.sin(t * breathRate), yaw, at);
  rig.look(0, -lift);
};
const SIDES: ['Left' | 'Right', number][] = [
  ['Left', 1],
  ['Right', -1],
];
/** The jump from the ground to a dead hang (JUMP window): `ground` poses the coach before it. */
const withJump = (rig: PoseRig, t: number, bar: number, ground: (tt: number) => void) => {
  if (t < JUMP[0]) return ground(t), true;
  if (t < JUMP[1]) {
    ground(JUMP[0]);
    const a = rig.snapshot();
    rig.pullUp({k: 0, bar});
    const b = rig.snapshot();
    rig.blend(a, b, pr(t, JUMP[0], JUMP[1], 'power2.out'));
    return true;
  }
  return false;
};
/** Arms reaching up over the head (a lazy stretch), standing. */
const stretchUp = (rig: PoseRig, t: number, k: number) => {
  const head = rig.joint('Head');
  for (const [side, sx] of SIDES) {
    const tgt = v3(sx * (0.2 + 0.03 * Math.sin(t * 2)), lerp(head.y - 0.35, head.y + 0.42, k), lerp(0.05, -0.02, k));
    rig.limbIK(`${side}Arm`, `${side}ForeArm`, `${side}Hand`, tgt, v3(sx, lerp(-1, 0.2, k), -0.4));
    rig.handShape(side, {curl: [0.3, 0.3, 0.35, 0.4], spread: 0.15, thumb: 0.2});
  }
};
/** Both hands on the head (panic). */
const handsOnHead = (rig: PoseRig, k: number) => {
  if (k <= 0) return;
  const a = rig.snapshot();
  const head = rig.joint('Head');
  for (const [side, sx] of SIDES) {
    rig.limbIK(`${side}Arm`, `${side}ForeArm`, `${side}Hand`, v3(head.x + sx * 0.12, head.y + 0.1, head.z + 0.02), v3(sx, -0.2, -0.3));
    rig.handShape(side, {curl: [0.4, 0.45, 0.5, 0.55], spread: 0.2, thumb: 0.3});
  }
  const b = rig.snapshot();
  rig.blend(a, b, k);
};

/** PROTEIN's opening: shaker at the chest → sip → onto the crate → arm down (lane space, right hand). */
const SIP = {lift: [0.2, 0.55], sip: [0.55, 0.95], put: [0.95, 1.22], free: [1.22, JUMP[0]]} as const;
const proteinOpening = (rig: PoseRig, t: number, out: Out) => {
  rig.standIdle(t, v3(0, 0, 0.02));
  const head = rig.joint('Head');
  const chest = v3(-0.1, 1.12, 0.3);
  const mouth = v3(head.x - 0.03, head.y - 0.06, head.z + 0.17);
  const crate = v3(CRATE_POS[0] + 0.05, CRATE_TOP + 0.1, CRATE_POS[2] - 0.04);
  const up = pr(t, SIP.lift[0], SIP.lift[1]);
  const down = pr(t, SIP.put[0], SIP.put[1]);
  const free = pr(t, SIP.free[0], SIP.free[1]);
  let tgt = chest.clone().lerp(mouth, up);
  tgt = tgt.lerp(crate, down);
  const tilt = win(t, SIP.sip[0], SIP.sip[1], 0.12);
  // bottle upright in the fist; tipped toward the mouth while sipping
  const f = v3(0.55, 0.12 + 0.55 * tilt, 0.85).normalize();
  const n = v3(0.85, -0.2 * tilt, -0.5).normalize();
  if (free < 1) {
    const a = rig.snapshot();
    rig.limbIK('RightArm', 'RightForeArm', 'RightHand', tgt, v3(-1, -0.6, -0.2));
    rig.orientPalm('Right', f, n);
    rig.handShape('Right', {curl: [0.95, 1.0, 1.0, 1.0], spread: 0.05, thumb: 0.6, thumbAcross: 0.5});
    const b = rig.snapshot();
    if (free > 0) rig.blend(b, a, free);
  }
  if (tilt > 0) rig.look(0, -0.28 * tilt);
  // the shaker: in the fist until it is set down, then on the crate
  const pf = rig.palmFrame('Right');
  const hand = rig.joint('RightHand');
  const mid = rig.joint('RightHandMiddle1');
  const n3 = pf.n.clone().applyQuaternion(rig.bodyQ);
  const axis = pf.across.clone().applyQuaternion(rig.bodyQ).negate();
  const held = hand.clone().lerp(mid, 0.7).addScaledVector(n3, SHAKER_R + 0.012);
  const yUp = new THREE.Vector3(0, 1, 0);
  const qHeld = new THREE.Quaternion().setFromUnitVectors(yUp, axis.normalize());
  const set = pr(t, SIP.put[1] - 0.05, SIP.put[1]);
  out.shaker = {pos: held.lerp(SHAKER_REST, t >= SIP.put[1] ? 1 : set), quat: t >= SIP.put[1] ? new THREE.Quaternion() : qHeld.slerp(new THREE.Quaternion(), set)};
};

export const poseFor = (id: CoachId, t: number, out: Out) => (rig: PoseRig) => {
  const bar = barOf(id);
  switch (id) {
    case 'tomorrow':
      out.phone = rig.sitChair(t, tomWeights(t), v3(0, 0.52, 0));
      return;
    case 'bunny': {
      const ground = (tt: number) => {
        rig.poseGait(tt, RUN, 0, 0);
        rig.bodyPos.set(0, 0, 0);
        rig.bodyQ.identity();
        rig.root.updateMatrixWorld(true);
      };
      if (withJump(rig, t, bar, ground)) return;
      if (t < BUN_RELEASE) return hang(rig, PHASE.bunny(t), t, bar, BUN_RANGE[0], BUN_RANGE[1], 1.4);
      const tau = t - BUN_RELEASE;
      const {landT} = drop(rig, 0, 0, bar);
      drop(rig, 0, tau, bar);
      if (tau <= landT) return;
      // the knees give: down on his backside on the deck (BRUK!)
      const landed = rig.snapshot();
      slump(rig, t, 0.45, v3(0, 0.12, 0.28), 7);
      const sat = rig.snapshot();
      rig.blend(landed, sat, pr(t, BUN_RELEASE + landT, BUN_LAND, 'power3.in'));
      return;
    }
    case 'monday': {
      const ground = (tt: number) => {
        rig.standIdle(tt, v3(0, 0, 0.02));
        stretchUp(rig, tt, 0.55 + 0.45 * Math.sin(Math.min(1, tt / 1.2) * Math.PI * 0.5));
        rig.look(0.1, -0.15);
      };
      if (withJump(rig, t, bar, ground)) return;
      if (t < MON_RELEASE) return hang(rig, PHASE.monday(t), t, bar, 0, 1, 1);
      const tau = t - MON_RELEASE;
      drop(rig, 0, Math.min(tau, MON_FALL), bar, MON_FALL);
      if (tau <= MON_FALL) return;
      const landed = rig.snapshot();
      rig.sitBack(t, v3(0, 0.11, 0.32));
      rig.look(0.25, -0.55);
      const sit = rig.snapshot();
      rig.blend(landed, sit, pr(tau, MON_FALL, MON_FALL + 0.4, 'power3.in'));
      return;
    }
    case 'protein': {
      if (withJump(rig, t, bar, (tt) => proteinOpening(rig, tt, out))) return;
      out.shaker = {pos: SHAKER_REST.clone(), quat: new THREE.Quaternion()};
      return hang(rig, PHASE.protein(t), t, bar, 0, 1, 0.7);
    }
    case 'scale': {
      const onScale = (tt: number) => {
        rig.standIdle(tt, v3(0, SCALE_TOP, SCALE_POS[2] - 0.05));
        // eyes down on the display; head up for the shout; down again at the cracked glass
        const up = pr(tt, SCA_READ + 0.15, SCA_READ + 0.45) * (1 - pr(tt, SCA_STOMP + 0.2, SCA_STOMP + 0.6));
        rig.look(0, lerp(0.55, -0.12, up));
      };
      const ground = (tt: number) => {
        rig.standIdle(tt, v3(0, 0, 0.28));
        rig.look(0, 0.5);
      };
      if (withJump(rig, t, bar, ground)) return;
      if (t < SCA_RELEASE) return hang(rig, PHASE.scale(t), t, bar, 0, 1, 0.9);
      if (t < SCA_REGRAB[0]) {
        const tau = t - SCA_RELEASE;
        const {landT} = drop(rig, 0, 0, bar);
        drop(rig, 0, tau, bar);
        rig.bodyPos.y += SCALE_TOP * clamp01(tau / Math.max(0.05, landT));
        rig.root.updateMatrixWorld(true);
        if (tau <= landT) return;
        const landed = rig.snapshot();
        onScale(t);
        // panic: both hands to the head while he shouts
        handsOnHead(rig, win(t, SCA_READ + 0.1, SCA_STOMP - 0.25, 0.2));
        // the stomp: right foot up, then slammed down (KRAK!)
        const up = pr(t, SCA_STOMP - 0.4, SCA_STOMP - 0.12, 'power2.out') * (1 - pr(t, SCA_STOMP - 0.12, SCA_STOMP, 'power3.in'));
        if (up > 0) {
          const foot = rig.toRig(rig.joint('RightFoot'));
          rig.legIK('Right', foot.clone().add(v3(0, 0.26 * up, 0.06 * up)), v3(0, 0.3, 1));
        }
        const stand = rig.snapshot();
        rig.blend(landed, stand, pr(tau, landT, landT + 0.3, 'power2.out'));
        return;
      }
      if (t < SCA_OUT) {
        // back on the bar for the final: one failed attempt (k never reaches the top: no count)
        const tryK = 0.3 * pr(t, SCA_TRY[0], SCA_TRY[0] + 0.55, 'power2.out') * (1 - pr(t, SCA_TRY[1] - 0.55, SCA_TRY[1], 'power2.inOut'));
        const shake = win(t, SCA_TRY[0] + 0.5, SCA_TRY[1] - 0.5, 0.1) * 0.04 * Math.sin(t * 43);
        rig.pullUp({k: Math.max(0, tryK + shake), bar, swing: 0.01 * Math.sin(t * 2.3), time: t});
        if (t < SCA_REGRAB[1]) {
          const b = rig.snapshot();
          onScale(SCA_REGRAB[0]);
          const a = rig.snapshot();
          rig.blend(a, b, pr(t, SCA_REGRAB[0], SCA_REGRAB[1], 'power2.out'));
        }
        return;
      }
      // out: drops onto the cracked scale, then sits down beside it
      const tau = t - SCA_OUT;
      const {landT} = drop(rig, 0, 0, bar);
      drop(rig, 0, tau, bar);
      rig.bodyPos.y += SCALE_TOP * clamp01(tau / Math.max(0.05, landT));
      rig.root.updateMatrixWorld(true);
      if (tau <= landT) return;
      const landed = rig.snapshot();
      slump(rig, t, 0.5, v3(-0.4, 0.12, 0.5), 6, 0.5);
      const sat = rig.snapshot();
      rig.blend(landed, sat, pr(tau, landT, landT + 0.7, 'power2.inOut'));
      return;
    }
  }
};


// ── light: matched to the plates ────────────────────────────────────────
type V3 = [number, number, number];
const mixV = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const dayV = (p: number, a: V3, b: V3, c: V3) => (p <= 1 ? mixV(a, b, p) : mixV(b, c, p - 1));
/** The plate's lamp (on the gate pillar), above and a little in front of the bars. */
const LAMP: V3 = [0.4, 4.3, 1.3];

const Lights: React.FC<{p: number; t: number}> = ({p, t}) => {
  const target = useMemo(() => {
    const o = new THREE.Object3D();
    o.position.set(0, 1.2, 0);
    return o;
  }, []);
  const spotTargets = useMemo(
    () =>
      (['protein', 'scale'] as CoachId[]).map((id) => {
        const o = new THREE.Object3D();
        o.position.set(STATION_X[id], 1.5, 0);
        return o;
      }),
    [],
  );
  const night = clamp01(p - 1);
  const keyPos = dayV(p, [-4, 9, 3.5], [-5.5, 3.4, -6], [-4, 8, 3]);
  const keyCol = dayCol(p, '#fff0d4', '#ff9a4e', '#9fb6ff');
  const keyI = dayNum(p, 2.5, 2.7, 0.55);
  const lamp = t >= LAMP_ON ? (t < LAMP_ON + 0.5 ? (hash(Math.floor(t * 30)) > 0.45 ? 1 : 0.15) : 1) : 0;
  return (
    <>
      <primitive object={target} />
      {spotTargets.map((o, i) => (
        <primitive key={i} object={o} />
      ))}
      <hemisphereLight args={[dayCol(p, '#d6e9ff', '#ffb894', '#6d82c4'), dayCol(p, '#e3c99c', '#d99a66', '#3a4266'), dayNum(p, 0.8, 0.75, 0.6)]} />
      <directionalLight
        position={keyPos}
        target={target}
        intensity={keyI}
        color={keyCol}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-camera-top={6}
        shadow-camera-bottom={-4}
        shadow-camera-near={0.5}
        shadow-camera-far={30}
        shadow-radius={6}
        shadow-bias={-0.0005}
        shadow-normalBias={0.03}
      />
      {/* front fill: keeps the faces readable at sunset / night */}
      <directionalLight position={[2, 3, 9]} target={target} intensity={dayNum(p, 0.4, 0.8, 0.35)} color={dayCol(p, '#fff4e4', '#ffb58a', '#8ea4e8')} />
      {spotTargets.map((o, i) => (
        <spotLight
          key={i}
          position={LAMP}
          target={o}
          angle={0.36}
          penumbra={0.75}
          intensity={26 * lamp * night}
          distance={12}
          decay={1.3}
          color="#ffd59a"
          castShadow={i === 1}
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
          shadow-bias={-0.0005}
        />
      ))}
    </>
  );
};

/** PROTEIN's winning rep: the working muscles glow. */
const winGlow = (t: number) => {
  const g = pr(t, PRO_WIN - 0.5, PRO_WIN) * (1 - pr(t, PRO_WIN + 0.8, PRO_WIN + 1.6));
  return g > 0 ? {arms: g, back: g, core: g * 0.8} : {};
};
const SHIRT: Record<CoachId, string> = {tomorrow: '#565d6b', bunny: ACCENT.bunny, monday: ACCENT.monday, protein: BRAND_SHIRT, scale: '#8f45e0'};

const Scene3D: React.FC<{t: number; cam: CameraState}> = ({t, cam}) => {
  const p = dayPhase(t);
  const night = clamp01(p - 1);
  return (
    <ThreeCanvas
      width={W}
      height={H}
      style={{position: 'absolute', inset: 0, filter: 'contrast(0.95) saturate(0.95)'}}
      shadows
      gl={{antialias: true, alpha: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1, preserveDrawingBuffer: true}}
      camera={{fov: 22, position: [0, 2, 30], near: 0.05, far: 120}}
      onCreated={({gl}) => {
        gl.setClearColor(0x000000, 0);
        gl.shadowMap.enabled = true;
        gl.shadowMap.type = THREE.PCFSoftShadowMap;
      }}
    >
      <CameraDriver state={cam} />
      <Lights p={p} t={t} />
      <ShadowCatcher p={p} />
      <Contacts t={t} p={p} />
      <Rig5 />
      <BunnyTreadmill t={t} />
      {ORDER.map((id) => {
        const out: Out = {phone: null, shaker: null};
        const q = quitAt[id];
        const quit = q !== undefined && t > q + 1;
        return (
          <PoseCoach
            key={id}
            accent={ACCENT[id]}
            rim={(quit ? 0.35 : 0.55) + 0.45 * night}
            position={LANE[id]}
            rotationY={ROT_Y[id]}
            pose={poseFor(id, t, out)}
            shirt={SHIRT[id]}
            logo={id === 'protein' ? 'reel-05/goalcrush-logo.png' : undefined}
            logoW={0.155}
            act={id === 'protein' ? winGlow(t) : {}}
            face={faceOf(id, t)}
          >
            {id === 'tomorrow' ? (
              <>
                <Chair />
                <PhoneSlot get={() => out.phone} t={t} night={night} />
              </>
            ) : id === 'protein' ? (
              <>
                <Crates />
                <ShakerSlot get={() => out.shaker} />
              </>
            ) : id === 'scale' ? (
              <ScaleProp t={t} />
            ) : null}
          </PoseCoach>
        );
      })}
    </ThreeCanvas>
  );
};


// ── overlays ────────────────────────────────────────────────────────────
const isAr = (lang: Lang) => lang === 'ary';
const fontFor = (lang: Lang, weight: 'title' | 'body') => (isAr(lang) ? '"IBM Plex Sans Arabic","Cairo",sans-serif' : weight === 'title' ? reel.title : reel.body);

let measureCtx: CanvasRenderingContext2D | null = null;
/** Rendered text width in px (canvas measure with the real, loaded font). */
const textW = (text: string, font: string, letterSpacingPx = 0) => {
  if (!measureCtx && typeof document !== 'undefined') measureCtx = document.createElement('canvas').getContext('2d');
  if (!measureCtx) return text.length * 20;
  measureCtx.font = font;
  return measureCtx.measureText(text).width + letterSpacingPx * text.length;
};
type Rect = {l: number; t: number; r: number; b: number};
const hits = (a: Rect, b: Rect, pad: number) => a.l < b.r + pad && b.l < a.r + pad && a.t < b.b + pad && b.t < a.b + pad;
/** frame-edge margin for bubbles (px) */
const EDGE = 40;
const BUBBLE_TAIL = 34;
const bubbleFs = (lang: Lang, big?: boolean) => (isAr(lang) ? 62 : 58) * (big ? 1.15 : 1);
/** Box of a bubble whose tail points at (ax, ay); `side` = which way the box extends from the tail; nudged clear of `avoid`. */
const bubbleLayout = (ax: number, ay: number, text: string, lang: Lang, big: boolean | undefined, side: number, avoid: Rect[]) => {
  const ar = isAr(lang);
  const fs = bubbleFs(lang, big);
  const w = Math.ceil(textW(text, `800 ${fs}px ${fontFor(lang, 'title')}`, ar ? 0 : -0.01 * fs)) + 80;
  const h = fs * (ar ? 1.45 : 1.2) + 36;
  const left0 = clamp(side > 0 ? ax - w * 0.18 : ax - w * 0.82, EDGE, W - EDGE - w);
  const top0 = clamp(ay - h - BUBBLE_TAIL, 190, H - 420);
  // nearest free spot: same height or higher (the tail always points down), sliding sideways off tags
  const lefts = [left0, ...avoid.flatMap((o) => [o.r + 16, o.l - 16 - w])].filter((x) => x >= EDGE && x + w <= W - EDGE);
  let best = {left: left0, top: top0, cost: Infinity};
  for (let dy = 0; dy <= 420; dy += 20) {
    const top = top0 - dy;
    if (top < 190) break;
    for (const left of lefts) {
      const r = {l: left, t: top, r: left + w, b: top + h};
      if (avoid.some((o) => hits(r, o, 16))) continue;
      const cost = dy * 1.2 + Math.abs(left - left0);
      if (cost < best.cost) best = {left, top, cost};
    }
  }
  const {left, top} = best;
  return {left, top, w, h};
};

/**
 * Big speech bubble. (ax, ay) = where the tail points (beside the speaker's mouth);
 * the box sits above it, on the side with more room, always inside the frame.
 */
const Bubble: React.FC<{ax: number; ay: number; text: string; k: number; color: string; lang: Lang; big?: boolean; box: {left: number; top: number; w: number; h: number}}> = ({ax, ay, text, k, color, lang, big, box}) => {
  if (k <= 0.001) return null;
  const ar = isAr(lang);
  const fs = bubbleFs(lang, big);
  const {left, top, w: estW, h: boxH} = box;
  const tailH = BUBBLE_TAIL;
  const tipY = Math.max(ay, top + boxH + tailH * 0.6);
  const baseX = clamp(ax, left + 40, left + estW - 40);
  const s = 0.4 + 0.6 * k;
  return (
    <div style={{position: 'absolute', inset: 0, opacity: Math.min(1, k * 2.5), transformOrigin: `${baseX}px ${tipY}px`, transform: `scale(${s})`}}>
      <svg style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}} width={W} height={H}>
        <path d={`M ${baseX - 22} ${top + boxH - 6} L ${clamp(ax, baseX - 60, baseX + 60)} ${tipY} L ${baseX + 22} ${top + boxH - 6} Z`} fill="#fff" stroke={color} strokeWidth={6} strokeLinejoin="round" />
      </svg>
      <div
        style={{
          position: 'absolute',
          left,
          top,
          width: estW,
          height: boxH,
          boxSizing: 'border-box',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#ffffff',
          color: '#0a0a0a',
          fontFamily: fontFor(lang, 'title'),
          fontWeight: 800,
          fontSize: fs,
          lineHeight: 1,
          borderRadius: 40,
          whiteSpace: 'nowrap',
          direction: ar ? 'rtl' : 'ltr',
          unicodeBidi: 'isolate',
          letterSpacing: ar ? 0 : '-0.01em',
          border: `6px solid ${color}`,
          boxShadow: '0 12px 34px rgba(0,0,0,0.45)',
        }}
      >
        <span dir={ar ? 'rtl' : 'ltr'} style={{direction: ar ? 'rtl' : 'ltr', unicodeBidi: 'isolate'}}>
          {text}
        </span>
      </div>
      {/* hide the tail's joint line inside the box */}
      <div style={{position: 'absolute', left: baseX - 19, top: top + boxH - 12, width: 38, height: 8, background: '#fff'}} />
    </div>
  );
};

const Crown: React.FC<{size: number; k: number}> = ({size, k}) => (
  <svg width={size} height={size * 0.72} viewBox="0 0 100 72" style={{transform: `scale(${k}) rotate(${(1 - k) * -25}deg)`, transformOrigin: '50% 100%', filter: `drop-shadow(0 0 12px ${GOLD})`}}>
    <path d="M6 66 L12 18 L32 40 L50 6 L68 40 L88 18 L94 66 Z" fill={GOLD} stroke="#0a0a0a" strokeWidth={5} strokeLinejoin="round" />
    {[12, 50, 88].map((x, i) => (
      <circle key={i} cx={x} cy={[18, 6, 18][i]} r={6} fill="#fff" stroke="#0a0a0a" strokeWidth={3} />
    ))}
  </svg>
);

/** Spark rays bursting out of a point (the win). */
const Sparks: React.FC<{dt: number; r: number}> = ({dt, r}) => {
  if (dt < 0 || dt > 1.4) return null;
  const k = pr(dt, 0, 0.5, 'power3.out');
  const o = 1 - pr(dt, 0.6, 1.4);
  return (
    <svg style={{position: 'absolute', left: -r * 1.6, top: -r * 1.6, overflow: 'visible', opacity: o}} width={r * 3.2} height={r * 3.2} viewBox={`${-r * 1.6} ${-r * 1.6} ${r * 3.2} ${r * 3.2}`}>
      {Array.from({length: 12}, (_, i) => {
        const a = (i / 12) * Math.PI * 2 + 0.2;
        const r0 = r * (0.45 + 0.75 * k);
        const r1 = r0 + r * (0.35 - 0.25 * k) * (i % 2 ? 0.6 : 1);
        return <line key={i} x1={Math.cos(a) * r0} y1={Math.sin(a) * r0} x2={Math.cos(a) * r1} y2={Math.sin(a) * r1} stroke={i % 3 ? GOLD : '#fff'} strokeWidth={9} strokeLinecap="round" />;
      })}
    </svg>
  );
};

/** Name tag + counter above a coach's head. Anchor = bottom centre. */
const Tag: React.FC<{x: number; y: number; id: CoachId; s: Strings; lang: Lang; count: number; pop: number; k: number; scale: number; labelFs: number; countFs: number; pulse: number; won: number; t: number}> = ({x, y, id, s, lang, count, pop, k, scale, labelFs, countFs, pulse, won, t}) => {
  if (k <= 0.001) return null;
  const ar = isAr(lang);
  const c = ACCENT[id];
  const p = ease3(pop);
  return (
    <div style={{position: 'absolute', left: x, top: y, width: 0, height: 0, opacity: k, direction: 'ltr'}}>
      <div style={{position: 'absolute', left: 0, bottom: 0, transform: `translateX(-50%) scale(${scale * (1 + 0.1 * pulse)})`, transformOrigin: '50% 100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2}}>
        {won > 0 ? (
          <div style={{marginBottom: -4}}>
            <Crown size={74} k={pr(t, PRO_WIN, PRO_WIN + 0.45, 'back.out(2.5)')} />
          </div>
        ) : null}
        <div
          style={{
            fontFamily: fontFor(lang, 'title'),
            fontWeight: ar ? 700 : 800,
            fontSize: labelFs,
            letterSpacing: ar ? 0 : '0.035em',
            lineHeight: ar ? 1.45 : 1.1,
            color: '#0a0a0a',
            background: c,
            padding: ar ? '1px 13px 4px' : '6px 11px 5px',
            borderRadius: 8,
            whiteSpace: 'nowrap',
            direction: ar ? 'rtl' : 'ltr',
            unicodeBidi: 'isolate',
            boxShadow: `0 2px 10px rgba(0,0,0,0.35), 0 0 ${10 + 26 * Math.max(pulse, won)}px ${c}${pulse > 0.05 || won > 0 ? 'cc' : '00'}`,
          }}
        >
          {s.label[id]}
        </div>
        <div style={{position: 'relative'}}>
          {won > 0 ? (
            <div style={{position: 'absolute', left: '50%', top: '50%'}}>
              <Sparks dt={t - PRO_WIN} r={90} />
            </div>
          ) : null}
          <div
            style={{
              fontFamily: reel.title,
              fontWeight: 800,
              fontSize: countFs,
              lineHeight: 1,
              color: c,
              fontVariantNumeric: 'tabular-nums',
              letterSpacing: '-0.03em',
              WebkitTextStroke: '4px rgba(10,10,10,0.9)',
              paintOrder: 'stroke fill',
              textShadow: `0 4px 14px rgba(0,0,0,0.55), 0 0 ${12 + 26 * Math.max(p, won)}px ${c}${won > 0 ? 'cc' : '77'}`,
              transform: `scale(${1 + 0.3 * p + 0.12 * won})`,
              transformOrigin: '50% 25%',
            }}
          >
            {count}
          </div>
        </div>
      </div>
    </div>
  );
};
const ease3 = (x: number) => x * x * (3 - 2 * x);

/** Comic sound word (BRUK! / KRAK!) on impact. */
const Burst: React.FC<{t: number; t0: number; x: number; y: number; text: string; ink: string; back: string; tilt: number}> = ({t, t0, x, y, text, ink, back, tilt}) => {
  const dt = t - t0;
  if (dt < 0 || dt > 1.6) return null;
  const k = pr(dt, 0, 0.14, 'back.out(3)');
  const out = 1 - pr(dt, 1.15, 1.6);
  const jag = 'polygon(50% 0%, 61% 22%, 86% 8%, 78% 34%, 100% 42%, 80% 56%, 94% 80%, 66% 72%, 58% 100%, 46% 76%, 20% 94%, 26% 66%, 0% 58%, 20% 42%, 6% 18%, 34% 26%)';
  const jit = dt < 0.4 ? Math.sin(dt * 90) * 6 * (1 - dt / 0.4) : 0;
  return (
    <>
      <div style={{position: 'absolute', left: x + jit, top: y, width: 0, height: 0, transform: `scale(${k * 1.05}) rotate(${tilt}deg)`, opacity: out}}>
        <div style={{position: 'absolute', left: -380, top: -230, width: 760, height: 460, background: back, clipPath: jag}} />
        <div style={{position: 'absolute', left: -350, top: -205, width: 700, height: 410, background: '#ffe14a', clipPath: jag}} />
        <div
          style={{
            position: 'absolute',
            left: -300,
            width: 600,
            top: -75,
            textAlign: 'center',
            fontFamily: reel.title,
            fontWeight: 900,
            fontSize: 140,
            lineHeight: 1,
            color: ink,
            letterSpacing: '-0.02em',
            WebkitTextStroke: '6px #0a0a0a',
            paintOrder: 'stroke fill',
            textShadow: '8px 8px 0 #0a0a0a',
          }}
        >
          {text}
        </div>
      </div>
    </>
  );
};

/** Z z z rising from the sleeping head. */
const Zzz: React.FC<{x: number; y: number; k: number; t: number; scale: number}> = ({x, y, k, t, scale}) => {
  if (k <= 0.01) return null;
  return (
    <div style={{position: 'absolute', left: x, top: y, width: 0, height: 0, opacity: k}}>
      {[0, 1, 2].map((i) => {
        const u = ((t / 1.6 + i / 3) % 1 + 1) % 1;
        const fs = (46 + 34 * u) * scale;
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: (u * 120 + Math.sin(u * 6 + i) * 18) * scale,
              top: -u * 230 * scale,
              fontFamily: reel.title,
              fontWeight: 900,
              fontSize: fs,
              color: '#dfe7ff',
              WebkitTextStroke: `${4 * scale}px #0a0a0a`,
              paintOrder: 'stroke fill',
              opacity: Math.sin(u * Math.PI),
              transform: `rotate(${-12 + 20 * u}deg)`,
            }}
          >
            Z
          </div>
        );
      })}
    </div>
  );
};

const SunIcon: React.FC<{c: string}> = ({c}) => (
  <svg width={44} height={44} viewBox="-22 -22 44 44">
    <circle r={8} fill={c} />
    {Array.from({length: 8}, (_, i) => {
      const a = (i * Math.PI) / 4;
      return <line key={i} x1={Math.cos(a) * 12} y1={Math.sin(a) * 12} x2={Math.cos(a) * 18} y2={Math.sin(a) * 18} stroke={c} strokeWidth={3.2} strokeLinecap="round" />;
    })}
  </svg>
);
const MoonIcon: React.FC = () => (
  <svg width={44} height={44} viewBox="-22 -22 44 44">
    <path d="M6 -15 A15 15 0 1 0 15 8 A12 12 0 1 1 6 -15 Z" fill="#dfe7ff" />
  </svg>
);

/** Small clock, the sun/moon icon beside it. Hidden under the end card. */
const Clock: React.FC<{t: number}> = ({t}) => {
  const m = clockMinutes(t);
  const hh = String(Math.floor(m / 60)).padStart(2, '0');
  const mm = String(m % 60).padStart(2, '0');
  const p = dayPhase(t);
  return (
    <div style={{position: 'absolute', right: 52, top: 100, display: 'flex', alignItems: 'center', gap: 12, padding: '6px 18px 6px 12px', borderRadius: 40, background: 'rgba(8,10,20,0.45)', direction: 'ltr', opacity: 0.9 * (1 - pr(t, END_CARD - 0.3, END_CARD)) * pr(t, TITLE_END, TITLE_END + 0.4)}}>
      {p < 1.5 ? <SunIcon c={col('#ffe9a8', '#ff9a4a', clamp01(p))} /> : <MoonIcon />}
      <span style={{fontFamily: '"JetBrains Mono", monospace', fontWeight: 500, fontSize: 40, color: '#fff', letterSpacing: '0.02em', fontVariantNumeric: 'tabular-nums'}}>
        {hh}:{mm}
      </span>
    </div>
  );
};

/** Largest font size ≤ base at which every line fits in maxW. */
const fitFs = (lines: string[], base: number, font: (fs: number) => string, maxW: number, ls = 0) =>
  Math.floor(Math.min(base, ...lines.map((l) => (base * maxW) / Math.max(1, textW(l, font(base), ls * base)))));
const BRAND_LIME = '#B5FF3A';

/** Opening title + hook over the establishing shot: fully there on frame 0, gone at the 2 s cut. */
const Title: React.FC<{t: number; s: Strings; lang: Lang}> = ({t, s, lang}) => {
  const k = 1 - pr(t, TITLE_END - 0.22, TITLE_END - 0.02, 'power2.in');
  if (k <= 0) return null;
  const ar = isAr(lang);
  const lines = s.title.split('\n');
  const font = (fs: number) => `${ar ? 700 : 800} ${fs}px ${fontFor(lang, 'title')}`;
  const fs = fitFs(lines, ar ? 92 : 100, font, 1000, ar ? 0 : -0.02);
  const hk = pr(t, HOOK_AT, HOOK_AT + 0.25, 'back.out(2)');
  const hfs = ar ? 60 : 58;
  return (
    <>
      <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(3,5,14,0.62) 0%, rgba(3,5,14,0.3) 22%, rgba(3,5,14,0) 32%)', opacity: k}} />
      <div style={{position: 'absolute', left: 40, right: 40, top: 110, display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', direction: ar ? 'rtl' : 'ltr', opacity: k}}>
        {lines.map((ln, i) => (
          <div
            key={i}
            style={{
              fontFamily: fontFor(lang, 'title'),
              fontWeight: ar ? 700 : 800,
              fontSize: fs,
              lineHeight: ar ? 1.32 : 1.0,
              letterSpacing: ar ? 0 : '-0.02em',
              color: i === 0 ? '#fff' : BRAND_LIME,
              textShadow: '0 6px 30px rgba(0,0,0,0.7), 0 2px 4px rgba(0,0,0,0.5)',
              whiteSpace: 'nowrap',
              unicodeBidi: 'isolate',
            }}
          >
            {ln}
          </div>
        ))}
        <div
          style={{
            marginTop: 22,
            padding: ar ? '4px 30px 12px' : '10px 30px 8px',
            borderRadius: 18,
            background: '#0a0a0a',
            border: `5px solid ${BRAND_LIME}`,
            fontFamily: fontFor(lang, 'title'),
            fontWeight: ar ? 700 : 800,
            fontSize: hfs,
            lineHeight: ar ? 1.35 : 1.05,
            color: '#fff',
            whiteSpace: 'nowrap',
            direction: ar ? 'rtl' : 'ltr',
            unicodeBidi: 'isolate',
            opacity: Math.min(1, hk * 2),
            transform: `scale(${0.6 + 0.4 * hk})`,
            boxShadow: '0 10px 30px rgba(0,0,0,0.5)',
          }}
        >
          {s.hook}
        </div>
      </div>
    </>
  );
};

/** Info caption (two lines), at the top under the clock. Returns its box for the tag layout. */
const CAPTION_TOP = 190;
const captionBox = (t: number, s: Strings, lang: Lang) => {
  const c = CAPTIONS.find((x) => t >= x.t0 && t < x.t1);
  if (!c) return null;
  const ar = isAr(lang);
  const lines = s.caption[c.key].split('\n');
  const font = (fs: number) => `${ar ? 700 : 800} ${fs}px ${fontFor(lang, 'title')}`;
  const fs = fitFs(lines, ar ? 56 : 54, font, 900);
  const h = lines.length * fs * (ar ? 1.45 : 1.15) + 44;
  return {c, lines, fs, h, rect: {l: 60, t: CAPTION_TOP, r: W - 60, b: CAPTION_TOP + h}};
};
const Caption: React.FC<{t: number; s: Strings; lang: Lang}> = ({t, s, lang}) => {
  const b = captionBox(t, s, lang);
  if (!b) return null;
  const ar = isAr(lang);
  const k = pr(t, b.c.t0, b.c.t0 + 0.25, 'back.out(1.8)') * (1 - pr(t, b.c.t1 - 0.2, b.c.t1));
  return (
    <div style={{position: 'absolute', left: 0, right: 0, top: CAPTION_TOP, display: 'flex', justifyContent: 'center', opacity: Math.min(1, k * 2), transform: `translateY(${(1 - k) * -24}px)`}}>
      <div
        style={{
          padding: ar ? '14px 36px 22px' : '20px 36px',
          borderRadius: 22,
          background: 'rgba(8,10,16,0.86)',
          borderLeft: ar ? undefined : `10px solid ${BRAND_LIME}`,
          borderRight: ar ? `10px solid ${BRAND_LIME}` : undefined,
          textAlign: 'center',
          direction: ar ? 'rtl' : 'ltr',
          unicodeBidi: 'isolate',
          boxShadow: '0 12px 34px rgba(0,0,0,0.45)',
        }}
      >
        {b.lines.map((ln, i) => (
          <div key={i} style={{fontFamily: fontFor(lang, 'title'), fontWeight: ar ? 700 : 800, fontSize: b.fs, lineHeight: ar ? 1.45 : 1.15, color: i === 0 ? '#fff' : BRAND_LIME, whiteSpace: 'nowrap', unicodeBidi: 'isolate'}}>
            {ln}
          </div>
        ))}
      </div>
    </div>
  );
};

/** breathing room kept between counter tags (px) */
const TAG_PAD = 22;
const tagPad = (t: number) => (t >= END_CARD ? TAG_PAD : 16);
/** End screen over the winner's night shot: lines build from 32.8, all readable from 34.0 to the last frame. */
const END_BOTTOM = 940;
const EndCard: React.FC<{t: number; s: Strings; lang: Lang}> = ({t, s, lang}) => {
  if (t < END_CARD) return null;
  const ar = isAr(lang);
  const e = s.end;
  const lines = e.question.split('\n');
  const shade = pr(t, END_CARD, END_CARD + 0.4);
  const step = (i: number) => pr(t, END_CARD + 0.05 + i * 0.22, END_CARD + 0.35 + i * 0.22, 'back.out(1.6)');
  const kl = step(0);
  const kq = step(1);
  const kc = step(2);
  const kp = step(3);
  const kf = pr(t, END_FULL - 0.32, END_FULL - 0.02, 'back.out(1.6)');
  const TITLE = ar ? 96 : 104;
  const appear = (k: number, dy = 26): React.CSSProperties => ({opacity: Math.min(1, k * 2), transform: `translateY(${(1 - k) * dy}px)`});
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(3,5,14,0.9) 0%, rgba(3,5,14,0.8) 34%, rgba(3,5,14,0.45) 46%, rgba(3,5,14,0) 56%)', opacity: shade}} />
      <div style={{position: 'absolute', left: 40, right: 40, top: 160, display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', direction: ar ? 'rtl' : 'ltr', unicodeBidi: 'isolate'}}>
        <Img src={staticFile('reel-05/goalcrush-logo.png')} style={{width: 84, height: 84, opacity: Math.min(1, kl * 2), transform: `scale(${0.6 + 0.4 * kl})`, marginBottom: 10}} />
        {lines.map((ln, i) => (
          <div
            key={i}
            style={{
              fontFamily: fontFor(lang, 'title'),
              fontWeight: ar ? 700 : 800,
              fontSize: TITLE,
              lineHeight: ar ? 1.25 : 1.0,
              letterSpacing: ar ? 0 : '-0.02em',
              color: i === lines.length - 1 ? BRAND_LIME : '#fff',
              textShadow: '0 6px 30px rgba(0,0,0,0.6)',
              whiteSpace: 'nowrap',
              ...appear(kq, 40),
            }}
          >
            {ln}
          </div>
        ))}
        <div style={{marginTop: 20, fontFamily: fontFor(lang, 'title'), fontWeight: ar ? 700 : 800, fontSize: ar ? 44 : 42, lineHeight: ar ? 1.4 : 1.1, color: '#fff', textShadow: '0 3px 14px rgba(0,0,0,0.8)', ...appear(kc)}}>
          {e.comment}
        </div>
        {[e.names.slice(0, 3), e.names.slice(3)].map((row, r) => (
          <div key={r} style={{marginTop: r ? 12 : 14, display: 'flex', gap: 14, justifyContent: 'center', direction: ar ? 'rtl' : 'ltr', ...appear(kc)}}>
            {row.map((id) => (
              <div
                key={id}
                style={{
                  padding: ar ? '0px 20px 6px' : '6px 20px 4px',
                  borderRadius: 12,
                  background: 'rgba(8,10,20,0.72)',
                  border: `3px solid ${ACCENT[id]}`,
                  color: ACCENT[id],
                  fontFamily: fontFor(lang, 'title'),
                  fontWeight: ar ? 700 : 800,
                  fontSize: ar ? 46 : 44,
                  lineHeight: ar ? 1.4 : 1.1,
                  letterSpacing: ar ? 0 : '0.02em',
                  whiteSpace: 'nowrap',
                }}
              >
                {s.label[id]}
              </div>
            ))}
          </div>
        ))}
        <div style={{marginTop: 24, fontFamily: fontFor(lang, 'title'), fontWeight: ar ? 700 : 800, fontSize: ar ? 50 : 48, lineHeight: ar ? 1.35 : 1.1, color: '#fff', textShadow: '0 4px 20px rgba(0,0,0,0.7)', whiteSpace: 'nowrap', ...appear(kp)}}>
          {e.plan}
        </div>
        <div
          style={{
            marginTop: 20,
            padding: ar ? '2px 26px 10px' : '8px 26px 6px',
            borderRadius: 14,
            background: BRAND_LIME,
            color: '#0a0a0a',
            fontFamily: fontFor(lang, 'title'),
            fontWeight: ar ? 700 : 800,
            fontSize: ar ? 46 : 44,
            lineHeight: ar ? 1.35 : 1.05,
            letterSpacing: ar ? 0 : '0.03em',
            whiteSpace: 'nowrap',
            ...appear(kf),
          }}
        >
          {e.follow}
        </div>
      </div>
    </AbsoluteFill>
  );
};


/** Headless copies of the five coaches, posed exactly like the 3D ones, to find their heads. */
const useHeadRigs = () => {
  const src = useCoachSource();
  return useMemo(() => (src ? ORDER.map(() => new PoseRig(cloneCoach(src))) : null), [src]);
};
/** 1 while the coach hangs on the bar. */
const onBar = (id: CoachId, t: number) => (id === 'tomorrow' ? 0 : Math.min(1 - downOf(id, t), 1 - preJump(t)));

const Overlay: React.FC<{t: number; cam: CameraState; focus: CoachId[] | null; kind: ShotKind; lang: Lang}> = ({t, cam, focus, kind, lang}) => {
  const s = STRINGS[lang];
  const rigs = useHeadRigs();
  if (!rigs) return null;
  const toWorld = (id: CoachId, p: THREE.Vector3) => p.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), ROT_Y[id]).add(v3(...LANE[id]));
  // TOMORROW's hands (phone / stretch): his tag must stay above them
  let tomHands: THREE.Vector3[] = [];
  const heads = Object.fromEntries(
    ORDER.map((id, i) => {
      poseFor(id, t, {phone: null, shaker: null})(rigs[i]);
      if (id === 'tomorrow') tomHands = (['RightHand', 'LeftHand', 'RightHandMiddle3', 'LeftHandMiddle3'] as const).map((j) => toWorld(id, rigs[i].joint(j)));
      return [id, toWorld(id, rigs[i].joint('Head'))];
    }),
  ) as Record<CoachId, THREE.Vector3>;
  const proj = (p: THREE.Vector3) => projectToScreen([p.x, p.y, p.z], cam, W, H);
  const popOf = (id: CoachId) => {
    const dt = t - countChangedAt(id, t);
    return dt >= 0 && dt < 0.25 ? 1 - dt / 0.25 : 0;
  };
  const inShot = (id: CoachId) => !focus || focus.includes(id);
  const tagScale = kind === 'wide' ? (t < 2.5 ? 0.88 : 0.92) : kind === 'medium' ? 1.25 : 1.4;
  /** Tag anchor: above the head; on the bar it follows the head at half travel (readable while the reps bounce). */
  const tagPt = (id: CoachId) => {
    const h = heads[id];
    const hang = onBar(id, t);
    const above = id === 'tomorrow' && t < TITLE_END + 1 ? 0.17 : 0.32;
    const y = lerp(h.y + above, 0.5 * h.y + 0.5 * (BAR_Y + 0.22) + 0.35, hang);
    const p = proj(v3(lerp(h.x, LANE[id][0], 0.5 * hang), y, h.z));
    if (kind === 'close') p.y = Math.min(p.y, 470);
    if (id === 'tomorrow' && kind !== 'close') {
      for (const hp of tomHands) {
        const q = proj(v3(hp.x, hp.y + 0.2, hp.z));
        if (Math.abs(q.x - p.x) < 170) p.y = Math.min(p.y, q.y - 14);
      }
    }
    return p;
  };
  const won = pr(t, PRO_WIN, PRO_WIN + 0.25);
  // reserved bands at the top: the info caption and the end screen text
  const cap = captionBox(t, s, lang);
  const reservedBottom = Math.max(cap ? cap.rect.b : 0, t >= END_CARD ? END_BOTTOM : 0);
  type Box = {id: CoachId; i: number; x: number; y: number; w: number; h: number; z: number};
  const boxes: Box[] = [];
  const ar = isAr(lang);
  // wide shots: name pills 29 px (EN) / 34 px (Darija) on screen, counters 96 px
  const labelFs = kind === 'wide' ? (ar ? 34 : 29) / tagScale : ar ? 29 : 23;
  const countFs = kind === 'wide' ? 96 / tagScale : 96;
  const pad = tagPad(t);
  ORDER.forEach((id, i) => {
    if (!inShot(id)) return;
    const pt = tagPt(id);
    if (!pt.visible || pt.x < -40 || pt.x > W + 40) return;
    const pill = textW(s.label[id], `${ar ? 700 : 800} ${labelFs}px ${fontFor(lang, 'title')}`, ar ? 0 : 0.035 * labelFs) + (ar ? 26 : 22);
    const cnt = textW(String(countOf(id, t)).padStart(2, '0'), `800 ${countFs}px ${reel.title}`, -0.03 * countFs) + 8;
    const w = Math.max(pill, cnt) * tagScale + 4;
    const crown = id === 'protein' && won > 0 ? 70 * tagScale : 0;
    const h = (labelFs * (ar ? 1.45 : 1.1) + (ar ? 5 : 11) + 2 + countFs) * tagScale + crown;
    const top = Math.max(150 + h, 200 + 160 * tagScale + crown, reservedBottom + 16 + h);
    boxes.push({id, i, x: clamp(pt.x, w / 2 + 16, W - w / 2 - 16), y: clamp(pt.y, top, H - 260), w, h, z: heads[id].z});
  });
  // front-view opening: the four bar tags form one level row
  if (kind === 'wide' && t < 2.5) {
    const row = boxes.filter((b) => b.id !== 'tomorrow');
    const y = Math.min(...row.map((b) => b.y));
    row.forEach((b) => (b.y = y));
  }
  const overlap = (a: Box, b: Box) => {
    const ox = (a.w + b.w) / 2 + pad - Math.abs(a.x - b.x);
    const oy = Math.min(a.y, b.y) + pad - Math.max(a.y - a.h, b.y - b.h);
    return ox > 0 && oy > 0 ? ox : 0;
  };
  for (let it = 0; it < 10; it++)
    for (const a of boxes)
      for (const b of boxes) {
        if (a === b || a.z < b.z || (a.z === b.z && a.i > b.i)) continue;
        const ox = overlap(a, b);
        if (!ox) continue;
        if (ox < 0.45 * Math.min(a.w, b.w)) {
          const dir = b.x >= a.x ? 1 : -1;
          const nb = clamp(b.x + (dir * ox) / 2 + dir, b.w / 2 + 16, W - b.w / 2 - 16);
          const na = clamp(a.x - (dir * (ox - Math.abs(nb - b.x))) - dir, a.w / 2 + 16, W - a.w / 2 - 16);
          b.x = nb;
          a.x = na;
          if (!overlap(a, b)) continue;
        }
        b.y = a.y - a.h - pad;
      }
  const tags = boxes.map(({id, x, y}) => {
    const q = quitAt[id];
    const quit = q === undefined ? 0 : pr(t, q + 0.8, q + 1.6);
    return (
      <Tag
        key={id}
        x={x}
        y={y}
        id={id}
        s={s}
        lang={lang}
        count={countOf(id, t)}
        pop={popOf(id)}
        k={1 - 0.45 * quit}
        scale={tagScale}
        labelFs={labelFs}
        countFs={countFs}
        pulse={0}
        won={id === 'protein' ? won : 0}
        t={t}
      />
    );
  });
  const tagRects: Rect[] = boxes.map((b) => ({l: b.x - b.w / 2, t: b.y - b.h, r: b.x + b.w / 2, b: b.y}));
  if (cap) tagRects.push(cap.rect);
  // speech bubbles: the tail points to just beside the speaker's mouth
  const bubbles = LINES.map((l, i) => {
    if (!inShot(l.id)) return null;
    const k = pr(t, l.t0, l.t0 + 0.22, 'back.out(2.2)') * (1 - pr(t, l.t1 - 0.15, l.t1));
    if (k <= 0) return null;
    const h = heads[l.id];
    const c = proj(h);
    // the side with more room; TOMORROW (front left) speaks to the right, toward the others
    const side = l.id === 'tomorrow' ? 1 : c.x < W / 2 ? 1 : -1;
    const sideM = kind === 'close' ? 0.27 : 0.15;
    const a = proj(v3(h.x + side * sideM, h.y + (kind === 'close' ? 0.2 : 0.1), h.z + 0.08));
    const text = s.line[l.key];
    const box = bubbleLayout(a.x, a.y, text, lang, false, side, tagRects);
    return <Bubble key={i} ax={a.x} ay={a.y} text={text} k={k} color={ACCENT[l.id]} lang={lang} box={box} />;
  });
  // impacts
  const bunPt = proj(v3(STATION_X.bunny, 0.4, 0.4));
  const scaPt = proj(v3(STATION_X.scale, 0.1, 0.2));
  // Zzz while TOMORROW sleeps
  const zk = pr(t, ZZZ_FROM, ZZZ_FROM + 0.5);
  const th = heads.tomorrow;
  const zp = proj(v3(th.x + 0.34, th.y + 0.02, th.z));
  const zScale = kind === 'wide' ? 1 : 1.6;
  return (
    <AbsoluteFill style={{direction: 'ltr'}}>
      {inShot('tomorrow') && zp.visible ? <Zzz x={zp.x} y={zp.y} k={zk} t={t} scale={zScale} /> : null}
      {tags}
      {bubbles}
      {inShot('bunny') ? <Burst t={t} t0={BRUK_AT} x={clamp(bunPt.x + (bunPt.x < W / 2 ? 220 : -220), 330, 750)} y={clamp(bunPt.y - 300, 700, 1300)} text={s.bruk} ink={ACCENT.bunny} back="#0a0a0a" tilt={-8} /> : null}
      {inShot('scale') ? <Burst t={t} t0={KRAK_AT} x={clamp(scaPt.x + (scaPt.x < W / 2 ? 330 : -330), 330, 750)} y={clamp(scaPt.y - 420, 700, 1300)} text={s.krak} ink={ACCENT.scale} back="#0a0a0a" tilt={7} /> : null}
      <Caption t={t} s={s} lang={lang} />
      <Clock t={t} />
      <Title t={t} s={s} lang={lang} />
      <EndCard t={t} s={s} lang={lang} />
    </AbsoluteFill>
  );
};


// ── backdrop plates ─────────────────────────────────────────────────────
const PLATES = ['day', 'sunset', 'night'] as const;
/** Plate composition (1080×1920): horizon line and the gate the bars stand in front of. */
const PLATE_HORIZON = 1154;
const PLATE_GATE_X = 586;
/** Plate width in metres at the bars when the plate is shown 1:1. */
const PLATE_W = 5.05;
/**
 * The cartoon plate behind the 3D scene, cross-faded by the time of day.
 * The plate horizon sits on the camera horizon and the gate behind x = 0; it zooms
 * (softly, it is far) as the camera closes in, and blurs for mediums / close-ups.
 * It always covers the whole frame (no edge ever shows).
 */
const Backdrop: React.FC<{t: number; cam: CameraState; kind: ShotKind}> = ({t, cam, kind}) => {
  const p = dayPhase(t);
  const op = [1, clamp01(p), clamp01(p - 1)];
  const [px, py, pz] = cam.position;
  const fx = cam.target[0] - px;
  const fy = cam.target[1] - py;
  const fz = cam.target[2] - pz;
  const n = Math.hypot(fx, fz) || 1;
  const hz = projectToScreen([px + (fx / n) * 2000, py, pz + (fz / n) * 2000], cam, W, H).y;
  const dist = Math.hypot(fx, fy, fz);
  const vw = 2 * dist * Math.tan(((cam.fov / 2) * Math.PI) / 180) * (W / H);
  const s = clamp(Math.sqrt(PLATE_W / vw) * 1.18, 1.18, 2.6);
  // the gate drifts with the camera's heading and sideways position (a far plane: little parallax)
  const heading = Math.atan2(fx, -fz);
  const sx = W / 2 - heading * 700 - px * 40;
  let tx = sx - PLATE_GATE_X * s;
  let ty = hz - PLATE_HORIZON * s;
  tx = clamp(tx, W - W * s, 0);
  ty = clamp(ty, H - H * s, 0);
  const blur = kind === 'close' ? 11 : kind === 'medium' ? 5 : 0;
  return (
    <AbsoluteFill style={{overflow: 'hidden', background: '#000'}}>
      {PLATES.map((name, i) =>
        op[i] > 0.001 ? (
          <Img
            key={name}
            src={staticFile(`reel-05/bg/${name}.jpg`)}
            style={{position: 'absolute', left: 0, top: 0, width: W, height: H, transformOrigin: '0 0', transform: `translate(${tx}px, ${ty}px) scale(${s})`, opacity: op[i], filter: blur ? `blur(${blur}px)` : undefined}}
          />
        ) : null,
      )}
      {kind !== 'wide' ? <AbsoluteFill style={{background: 'rgba(0,0,0,0.1)'}} /> : null}
    </AbsoluteFill>
  );
};

/** One complete frame of the story at time t. */
const Frame: React.FC<{t: number; lang: Lang}> = ({t, lang}) => {
  const {cam, focus, kind} = cameraAt(t);
  return (
    <AbsoluteFill style={{overflow: 'hidden'}}>
      <Backdrop t={t} cam={cam} kind={kind} />
      <Scene3D t={t} cam={cam} />
      <Overlay t={t} cam={cam} focus={focus} kind={kind} lang={lang} />
    </AbsoluteFill>
  );
};

/**
 * Reel #06 — one animation, two language layers. The audio (music + SFX + that language's
 * voice stem) is mixed and muxed at export (scripts/build-lose-weight-audio.py).
 */
export const ReelLoseWeight: React.FC<{lang?: Lang}> = ({lang = 'en'}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  return (
    <AbsoluteFill style={{background: '#050505', overflow: 'hidden'}} className={isAr(lang) ? 'reel-rtl' : undefined}>
      <Frame t={t} lang={lang} />
    </AbsoluteFill>
  );
};
