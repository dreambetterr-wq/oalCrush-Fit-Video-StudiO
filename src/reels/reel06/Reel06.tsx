import {useThree} from '@react-three/fiber';
import {ThreeCanvas} from '@remotion/three';
import React, {useLayoutEffect, useMemo} from 'react';
import {AbsoluteFill, Img, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import * as THREE from 'three';
import {BODY, cloneCoach, setFat, useCoachSource} from '../../coach/coachAsset';
import {WALK_3MPH} from '../../coach/gait';
import {PoseRig} from '../../coach/poses';
import {clamp01} from '../../engine/timeline';
import {reel} from '../kit';
import {PoseCoach} from '../which-one/PoseCoach';
import {BAR_Y, pullK, pullSwing} from '../which-one/pullup';
import {Chair, Phone} from '../which-one/ReelWhichOne';
import {Fork, FORK_LEN, MEAL_GRAMS, MealPlate, NUTRITION_LABEL, PLATE_R} from './food';
import {
  ACCENT,
  BEAT_A,
  BEAT_B,
  BUN_LAND,
  BUN_RELEASE,
  camAt,
  CoachId,
  countChangedAt,
  countOf,
  dayPhase,
  END_AT,
  faceOf,
  fatOf,
  FIT_AT,
  reachOf,
  struggleOf,
  trunkOf,
  FLASH_FRAMES,
  GOLD,
  IMPACTS,
  LABEL,
  LINES,
  MON_LAND,
  MON_RELEASE,
  NUTRI_AT,
  ORDER,
  PHASE,
  PITCH,
  pr,
  PRO_OFF1,
  PRO_OFF2,
  PRO_WIN,
  quitAt,
  SCA_LAND,
  SCA_RELEASE,
  SECONDS,
  STATION_X,
  TOMORROW_Z,
  TITLE_END,
  WIDE,
  win,
} from './story';

/**
 * Reel #06 (rebuild): five fat coaches on one long bar, one locked straight-on wide shot with
 * straight zoom-ins on the key moments, a fixed scoreboard row, SFX only (muxed at export).
 */
export const REEL06_SECONDS = SECONDS;
type Lang = 'en';
const BRAND_SHIRT = '#121318';
const BRAND_LIME = '#B5FF3A';
const W = 1080;
const H = 1920;
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const col = (a: string, b: string, k: number) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), clamp01(k)).getHexString();
const dayCol = (p: number, day: string, sunset: string, night: string) => (p <= 1 ? col(day, sunset, p) : col(sunset, night, p - 1));
const dayNum = (p: number, day: number, sunset: number, night: number) => (p <= 1 ? lerp(day, sunset, p) : lerp(sunset, night, p - 1));
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const hash = (n: number) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};
const LAMP_ON = 18.6;
const LANE: Record<CoachId, [number, number, number]> = {
  tomorrow: [STATION_X.tomorrow, 0, TOMORROW_Z],
  bunny: [STATION_X.bunny, 0, 0],
  monday: [STATION_X.monday, 0, 0],
  protein: [STATION_X.protein, 0, 0],
  scale: [STATION_X.scale, 0, 0],
};

// ── camera: straight on (no rotation), eye level at screen row hz ───────
/** focal length in px: the wide shot shows 5 m across at the bars */
const F = (W / 2) * (9.6 / 2.5);
type CamS = {x: number; y: number; z: number; hz: number};
const shake = (t: number, c: CamS): CamS => {
  let k = 0;
  let amp = 0;
  for (const [ti, a] of IMPACTS)
    if (t >= ti && 1 - (t - ti) / 0.45 > k) {
      k = 1 - (t - ti) / 0.45;
      amp = a;
    }
  if (k <= 0) return c;
  const a = amp * k * k;
  return {...c, x: c.x + Math.sin(t * 91) * a, y: c.y + Math.sin(t * 67 + 2) * a};
};
const project = (c: CamS, p: THREE.Vector3) => {
  const d = Math.max(0.05, c.z - p.z);
  return {x: W / 2 + (F * (p.x - c.x)) / d, y: c.hz - (F * (p.y - c.y)) / d, visible: c.z - p.z > 0.05};
};
const CameraDriver: React.FC<{c: CamS}> = ({c}) => {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  useLayoutEffect(() => {
    const d = c.hz - H / 2;
    const fullH = H + 2 * Math.abs(d);
    camera.fov = (2 * Math.atan(fullH / 2 / F) * 180) / Math.PI;
    camera.aspect = W / fullH;
    camera.near = 0.05;
    camera.far = 120;
    camera.position.set(c.x, c.y, c.z);
    camera.up.set(0, 1, 0);
    camera.lookAt(c.x, c.y, c.z - 1);
    camera.setViewOffset(W, fullH, 0, d > 0 ? 0 : 2 * Math.abs(d), W, H);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
  });
  return null;
};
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

const metal = new THREE.MeshStandardMaterial({color: '#2a2a2a', roughness: 0.4, metalness: 0.6});
const postMat = new THREE.MeshStandardMaterial({color: '#141414', roughness: 0.72, metalness: 0.15});
const edgeMat = new THREE.LineBasicMaterial({color: 0xffffff, transparent: true, opacity: 0.45});
const SPAN = PITCH * 4;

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
  const posts = Array.from({length: 5}, (_, i) => (i - 2) * PITCH);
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

// ── PROTEIN's plan props (8–18 s only): kitchen scale, plate, fork, step counter ──
type Frame = {pos: THREE.Vector3; quat: THREE.Quaternion; o: number} | null;
type Out = {phone: {pos: THREE.Vector3; quat: THREE.Quaternion} | null; scale: Frame; plate: Frame; fork: Frame; watch: Frame};
const newOut = (): Out => ({phone: null, scale: null, plate: null, fork: null, watch: null});
const fade = (m: THREE.Material | THREE.Material[], o: number) => {
  for (const x of Array.isArray(m) ? m : [m]) {
    x.transparent = o < 0.999;
    x.opacity = o;
  }
};
const useCanvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, key: string) => {
  const tex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }, [w, h]);
  useMemo(() => {
    const g = (tex.image as HTMLCanvasElement).getContext('2d')!;
    draw(g);
    tex.needsUpdate = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tex, key]);
  return tex;
};
/** grams shown on the (tared) kitchen scale while the food goes on: the recipe's real weight */
export const gramsAt = (t: number) => Math.round(MEAL_GRAMS * pr(t, BEAT_A[0] + 0.15, BEAT_A[0] + 0.55, 'power1.out'));
const KitchenScale: React.FC<{f: Frame; t: number}> = ({f, t}) => {
  const g = gramsAt(t);
  const tex = useCanvasTex(
    256,
    96,
    (c) => {
      c.fillStyle = '#0d1a14';
      c.fillRect(0, 0, 256, 96);
      c.fillStyle = '#7dffb0';
      c.font = '800 70px "JetBrains Mono", monospace';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(`${g} g`, 128, 52);
    },
    String(g),
  );
  const mats = useMemo(() => [new THREE.MeshStandardMaterial({color: '#e9edf2', roughness: 0.35, metalness: 0.2}), new THREE.MeshStandardMaterial({color: '#b9c2cc', roughness: 0.25, metalness: 0.6})], []);
  const scr = useMemo(() => new THREE.MeshBasicMaterial({map: tex, toneMapped: false}), [tex]);
  if (!f || f.o <= 0.01) return null;
  fade([...mats, scr], f.o);
  return (
    <group position={f.pos} quaternion={f.quat}>
      <mesh material={mats[0]} position={[0, -0.016, 0]} castShadow>
        <boxGeometry args={[0.15, 0.036, 0.12]} />
      </mesh>
      <mesh material={mats[1]} position={[0, 0.004, -0.005]}>
        <cylinderGeometry args={[0.055, 0.055, 0.006, 32]} />
      </mesh>
      <mesh material={scr} position={[0, -0.016, 0.0606]}>
        <planeGeometry args={[0.125, 0.03]} />
      </mesh>
    </group>
  );
};
/** steps on the wrist (no walking in this reel: fixed) */
export const stepsAt = (_t: number) => 4180;
const Watch: React.FC<{f: Frame; t: number}> = ({f, t}) => {
  const n = stepsAt(t);
  const tex = useCanvasTex(
    256,
    160,
    (c) => {
      c.fillStyle = '#05070a';
      c.beginPath();
      c.roundRect(0, 0, 256, 160, 34);
      c.fill();
      c.fillStyle = '#7dd3ff';
      c.font = '800 34px "Inter", sans-serif';
      c.textAlign = 'center';
      c.fillText('STEPS', 128, 50);
      c.fillStyle = '#ffffff';
      c.font = '800 70px "JetBrains Mono", monospace';
      c.fillText(n.toLocaleString('en-US'), 128, 125);
    },
    String(n),
  );
  const band = useMemo(() => new THREE.MeshStandardMaterial({color: '#1a1d22', roughness: 0.5}), []);
  const face = useMemo(() => new THREE.MeshBasicMaterial({map: tex, toneMapped: false, transparent: true}), [tex]);
  if (!f || f.o <= 0.01) return null;
  fade([band, face], f.o);
  return (
    <group position={f.pos}>
      <mesh material={band} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.04, 0.012, 10, 24]} />
      </mesh>
      {/* the screen faces the camera (readable in the zoom) */}
      <mesh material={face} position={[0, 0.0, 0.055]}>
        <planeGeometry args={[0.085, 0.053]} />
      </mesh>
    </group>
  );
};

// ── poses ───────────────────────────────────────────────────────────────
const barOf = (_id: CoachId) => BAR_Y;
const fract = (x: number) => x - Math.floor(x);
const sm = (x: number) => {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
};
/**
 * A heavy half-rep (~2.5 s): slow grind up with a stall half way, a shaky hold at the top of the
 * (short) range, then he sinks back to a dead hang. ph integer = the hold (the counter ticks).
 */
const grindK = (ph: number, hi: number) => {
  const u = fract(ph + 0.6);
  let k: number;
  if (u < 0.08) k = 0;
  else if (u < 0.55) {
    const x = (u - 0.08) / 0.47;
    k = sm(x) - 0.1 * Math.sin(Math.PI * x) * Math.max(0, Math.sin(x * Math.PI * 3));
  } else if (u < 0.66) k = 1;
  else k = 1 - sm((u - 0.66) / 0.3);
  return hi * Math.max(0, k);
};
/** legs kick while he fights his way up */
const grindKick = (ph: number) => {
  const u = fract(ph + 0.6);
  return u > 0.06 && u < 0.64 ? Math.sin(((u - 0.06) / 0.58) * Math.PI) : 0.15;
};
const hang = (rig: PoseRig, id: Exclude<CoachId, 'tomorrow'>, t: number, bar: number) => {
  const ph = PHASE[id](t);
  const st = struggleOf(id, t);
  const hi = reachOf(id, t);
  if (st >= 0.5) {
    rig.pullUp({k: grindK(ph, hi), bar, swing: pullSwing(ph, 0.5).swing, kick: grindKick(ph), time: t, struggle: st});
    return;
  }
  // medium: full reps (chin reaches the bar), still a little effort · fit: fast, clean, chin over
  const {swing, kick} = pullSwing(ph, lerp(0.6, 0.35, pr(t, PRO_OFF2[1], FIT_AT)));
  rig.pullUp({k: pullK(ph, t > FIT_AT ? 0.06 : 0, hi), bar, swing, kick, time: t, struggle: st});
};
const drop = (rig: PoseRig, k: number, tau: number, bar: number, dur?: number) => {
  if (dur === undefined) return rig.dropFromBar(k, bar, tau);
  const {landT} = rig.dropFromBar(k, bar, 0);
  return rig.dropFromBar(k, bar, (tau / dur) * landT);
};
/** let go, land on the feet, then sit down on the ground facing the camera (stays down) */
const fallAndSit = (rig: PoseRig, t: number, release: number, land: number, bar: number, at: THREE.Vector3, breath = 6) => {
  const tau = t - release;
  const dur = land - release;
  drop(rig, 0, Math.min(tau, dur), bar, dur);
  if (tau <= dur) return;
  const landed = rig.snapshot();
  rig.sitTired(Math.sin(t * breath), 0, at);
  rig.look(0, -0.35);
  const sat = rig.snapshot();
  rig.blend(landed, sat, pr(tau, dur, dur + 0.35, 'power3.in'));
};
/** ground pose → dead hang over [a, b] (a hop up to the bar) */
const hopUp = (rig: PoseRig, t: number, a: number, b: number, bar: number, ground: () => void) => {
  ground();
  const g = rig.snapshot();
  rig.pullUp({k: 0, bar});
  const h = rig.snapshot();
  rig.blend(g, h, pr(t, a, b, 'power2.out'));
};
/** dead hang → standing in front of the bar over [a, a + dur] */
/** PROTEIN steps well in front of the bar for the plan beats (no posts across him in the close-ups) */
/** hands a little smaller than the mannequin's (they read as mittens on the fat body) */
const HAND_S = 0.86;
/** narrower grip than #05: hanging neighbours keep a clear gap (clean close-up edges) */
const GRIP_W = 0.23;
const STAND_Z = 0.5;
const hopDown = (rig: PoseRig, t: number, a: number, bar: number, stand: () => void) => {
  const dur = 0.3;
  const tau = t - a;
  drop(rig, 0, Math.min(tau, dur), bar, dur);
  if (tau <= dur) return;
  const landed = rig.snapshot();
  stand();
  const s = rig.snapshot();
  rig.blend(landed, s, pr(tau, dur, dur + 0.25, 'power2.out'));
};

const qBasis = (across: THREE.Vector3, up: THREE.Vector3, fwd: THREE.Vector3) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(across, up, fwd));
/** palm centre and frame of a hand, lane space */
const palm = (rig: PoseRig, side: 'Left' | 'Right') => {
  const pf = rig.palmFrame(side);
  const n = pf.n.clone().applyQuaternion(rig.bodyQ).normalize();
  const f = pf.f.clone().applyQuaternion(rig.bodyQ).normalize();
  const c = rig.joint(`${side}Hand`).lerp(rig.joint(`${side}HandMiddle1`), 0.6);
  return {c, n, f};
};
const SIDE_POLE = {Left: v3(1, -0.7, -0.25), Right: v3(-1, -0.7, -0.25)};
/** hand at `tgt`, palm facing `n`, fingers along `f` (lane space; the coach faces +z) */
const reach = (rig: PoseRig, side: 'Left' | 'Right', tgt: THREE.Vector3, f: THREE.Vector3, n: THREE.Vector3, grip = 0.25) => {
  rig.limbIK(`${side}Arm`, `${side}ForeArm`, `${side}Hand`, tgt, SIDE_POLE[side]);
  rig.orientPalm(side, f.clone().normalize(), n.clone().normalize());
  rig.handShape(side, {curl: [grip, grip + 0.05, grip + 0.1, grip + 0.15], spread: 0.08, thumb: 0.3});
};
const UP = v3(0, 1, 0);

/** PROTEIN between reps: beat A (plate on the kitchen scale), beat B (eats) */
const proteinGround = (rig: PoseRig, t: number, out: Out) => {
  rig.standIdle(t, v3(0, 0, STAND_Z));
  const inA = t < PRO_OFF1[1];
  const S = STAND_Z;
  if (inA) {
    // beat A: kitchen scale + plate on the LEFT palm, held out in front of the belly; right hand free
    const k = pr(t, BEAT_A[0] - 0.2, BEAT_A[0] + 0.15) * (1 - pr(t, PRO_OFF1[1] - 0.35, PRO_OFF1[1] - 0.1));
    const tilt = new THREE.Quaternion().setFromAxisAngle(v3(1, 0, 0), 0.2); // top toward the camera
    const upT = UP.clone().applyQuaternion(tilt);
    const fwdT = v3(0, 0, 1).applyQuaternion(tilt);
    const a = rig.snapshot();
    reach(rig, 'Left', v3(0.28, 1.27, S + 0.36), fwdT.clone().add(v3(-0.1, 0, 0)), upT, 0.12);
    rig.handShape('Left', {curl: [0.22, 0.25, 0.28, 0.32], spread: 0.2, thumb: 0.15, thumbAcross: 0});
    const b = rig.snapshot();
    rig.blend(a, b, k);
    rig.look(0.12, 0.25 * k);
    const pl = palm(rig, 'Left');
    const o = Math.min(pr(t, PRO_OFF1[0] + 0.1, BEAT_A[0]), 1 - pr(t, BEAT_A[1] - 0.15, BEAT_A[1] + 0.1));
    const q = qBasis(new THREE.Vector3().crossVectors(upT, fwdT), upT, fwdT);
    // the scale sits on the palm a little behind the fingertips, which show in front of it
    const sPos = pl.c.clone().addScaledVector(pl.n, 0.036).addScaledVector(fwdT, -0.045);
    out.scale = {pos: sPos, quat: q, o};
    out.plate = {pos: sPos.clone().addScaledVector(upT, 0.012), quat: q, o};
    out.watch = {pos: rig.joint('LeftHand').lerp(rig.joint('LeftForeArm'), 0.12), quat: new THREE.Quaternion(), o: pr(t, PRO_OFF1[0], PRO_OFF1[0] + 0.3)};
    return;
  }
  // beat B: big plate level on the left palm, fork in the right fist, two bites INTO THE MOUTH
  const k = pr(t, BEAT_B[0] - 0.15, BEAT_B[0] + 0.2) * (1 - pr(t, BEAT_B[1] - 0.15, BEAT_B[1] + 0.05));
  const tiltB = new THREE.Quaternion().setFromAxisAngle(v3(1, 0, 0), 0.16);
  const upB = UP.clone().applyQuaternion(tiltB);
  const fwdB = v3(0, 0, 1).applyQuaternion(tiltB);
  const bites = Math.max(...BITES.map(([a, b]) => win(t, a, b, 0.22)));
  const a = rig.snapshot();
  reach(rig, 'Left', v3(0.3, 1.16, S + 0.36), fwdB.clone().add(v3(-0.15, 0, 0)), upB, 0.12);
  rig.handShape('Left', {curl: [-0.04, -0.03, -0.02, -0.02], spread: 0.16, thumb: 0.05, thumbAcross: 0});
  rig.look(0, lerp(0.3, 0.0, bites) * k);
  const mouth = mouthPoint(rig);
  // the fork comes up from the front-right and below; its tip stops at the lips
  const dir = v3(0.25, 0.55, -0.8).normalize();
  const forkLen = FORK_LEN - 0.005;
  // between bites the fork is down IN the food (scooping on the plate held in the left hand)
  const plL = palm(rig, 'Left');
  const food = plL.c.clone().addScaledVector(plL.n, 0.024 + 0.03).addScaledVector(v3(1, 0, 0), 0.02);
  const sdir = v3(0.45, -0.8, 0.25).normalize();
  const scoop = food.clone().addScaledVector(sdir, -forkLen);
  const palmWant = scoop.clone().lerp(mouth.clone().addScaledVector(dir, -forkLen), bites);
  const fdir = sdir.clone().lerp(dir, bites).normalize();
  // two passes: aim the wrist so the PALM lands where the fork must be held
  let tgt = palmWant.clone().add(v3(0.03, -0.05, -0.04));
  for (let it = 0; it < 2; it++) {
    reach(rig, 'Right', tgt, fdir.clone().add(v3(0, 0, 0.3)), v3(-0.9, 0.1, -0.2), 0.8);
    const c = palm(rig, 'Right').c;
    tgt = tgt.add(palmWant.clone().sub(c));
  }
  rig.handShape('Right', {curl: [0.78, 0.84, 0.9, 0.95], spread: 0.1, thumb: 0.55, thumbAcross: 0.45});
  const b = rig.snapshot();
  rig.blend(a, b, k);
  const pl = palm(rig, 'Left');
  const pr_ = palm(rig, 'Right');
  const o = Math.min(pr(t, BEAT_B[0] - 0.15, BEAT_B[0] + 0.05), 1 - pr(t, BEAT_B[1] - 0.15, BEAT_B[1] + 0.05));
  const q = qBasis(new THREE.Vector3().crossVectors(upB, fwdB), upB, fwdB);
  out.plate = {pos: pl.c.clone().addScaledVector(pl.n, 0.024), quat: q, o};
  out.fork = {pos: pr_.c.clone(), quat: new THREE.Quaternion().setFromUnitVectors(UP, fdir), o};
  out.watch = {pos: rig.joint('LeftHand').lerp(rig.joint('LeftForeArm'), 0.12), quat: new THREE.Quaternion(), o: 1};
};
/** the lips (lane space): a bind-space point on the face, carried by the Head bone */
const mouthPoint = (rig: PoseRig) => {
  let sk: THREE.SkinnedMesh | null = null;
  rig.root.traverse((o) => {
    if ((o as THREE.SkinnedMesh).isSkinnedMesh && !sk) sk = o as THREE.SkinnedMesh;
  });
  const m = sk as unknown as THREE.SkinnedMesh;
  const i = m.skeleton.bones.findIndex((b) => b.name.replace('mixamorig', '').replace(':', '') === 'Head');
  rig.root.updateMatrixWorld(true);
  const chin = BODY.headTop - 0.235;
  const bind = v3(BODY.cx, chin + 0.06, BODY.headFront + 0.006);
  const M = m.skeleton.bones[i].matrixWorld.clone().multiply(m.skeleton.boneInverses[i]).multiply(m.bindMatrix);
  const pRig = bind.applyMatrix4(M).applyMatrix4(rig.root.matrixWorld.clone().invert());
  return rig.toLane(pRig);
};
/** bites taken (the plate empties during beat B) */
const eatenAt = (t: number) => pr(t, BEAT_B[0] + 0.5, BEAT_B[0] + 1.5);
/** bite windows (fork at the lips from a to b) */
const BITES: [number, number][] = [
  [BEAT_B[0] + 0.5, BEAT_B[0] + 0.7],
  [BEAT_B[0] + 1.25, BEAT_B[0] + 1.45],
];
/** a piece of food rides on the fork on the way up, and is gone once it reached the mouth */
export const forkLoaded = (t: number) => BITES.some(([a]) => t > a - 0.32 && t < a + 0.08);

/** Reel 06 rig setup: smaller hands, narrower grip, elbows forward (shared with the QC lab) */
export const setupRig = (rig: PoseRig, trunk = 0) => {
  for (const side of ['Left', 'Right']) rig.bones[`${side}Hand`]?.scale.setScalar(HAND_S);
  // fat bodies: head ~8% bigger so it fits the body
  rig.bones.Head?.scale.setScalar(1 + 0.08 * trunk);
  rig.handS = HAND_S;
  rig.gripW = GRIP_W;
  rig.elbowFwd = 0.8;
};
const poseInner = (id: CoachId, t: number, out: Out, rig: PoseRig) => {
  const bar = barOf(id);
  switch (id) {
    case 'tomorrow': {
      const l = LINES[2];
      out.phone = rig.sitChair(t, {raise: win(t, l.t0, l.t1, 0.25) * 0.7}, v3(0, 0.52, 0));
      return;
    }
    case 'bunny':
      if (t < BUN_RELEASE) return hang(rig, 'bunny', t, bar);
      return fallAndSit(rig, t, BUN_RELEASE, BUN_LAND, bar, v3(0, 0.12, 0.32), 7);
    case 'monday':
      if (t < MON_RELEASE) return hang(rig, 'monday', t, bar);
      return fallAndSit(rig, t, MON_RELEASE, MON_LAND, bar, v3(0, 0.12, 0.3), 5);
    case 'scale':
      if (t < SCA_RELEASE) return hang(rig, 'scale', t, bar);
      return fallAndSit(rig, t, SCA_RELEASE, SCA_LAND, bar, v3(0, 0.12, 0.32), 7.5);
    case 'protein': {
      if (t >= END_AT) return proteinEnd(rig, t, bar);
      const ground = () => proteinGround(rig, t, out);
      for (const [a, b] of [PRO_OFF1, PRO_OFF2]) {
        if (t >= a && t < b - 0.3) return hopDown(rig, t, a, bar, ground);
        if (t >= b - 0.3 && t < b) return hopUp(rig, t, b - 0.3, b, bar, ground);
      }
      return hang(rig, 'protein', t, bar);
    }
  }
};
/** end card: the winner lets go of the bar, walks to the front, centre, and stands there with his crown */
const END_WALK: [number, number] = [END_AT + 0.55, END_AT + 1.65];
const END_SPOT = v3(0.2, 0, 1.55); // lane offset from his bar: front, centre of the frame
const proteinEnd = (rig: PoseRig, t: number, bar: number) => {
  const dur = 0.4;
  const tau = t - END_AT;
  const stand = (p: THREE.Vector3) => rig.standIdle(t, p);
  if (tau < dur) {
    drop(rig, 1, tau, bar, dur);
    return;
  }
  const start = v3(0, 0, 0.12);
  if (t < END_WALK[0]) {
    drop(rig, 1, dur, bar, dur);
    const landed = rig.snapshot();
    stand(start);
    const s = rig.snapshot();
    rig.blend(landed, s, pr(tau, dur, END_WALK[0] - END_AT, 'power2.out'));
    return;
  }
  const k = pr(t, END_WALK[0], END_WALK[1], 'sine.inOut');
  const at = start.clone().lerp(END_SPOT, k);
  stand(at);
  const a = rig.snapshot();
  rig.poseGait(t, WALK_3MPH, 0, 0);
  rig.bodyPos.copy(at);
  rig.bodyQ.setFromAxisAngle(v3(0, 1, 0), Math.atan2(END_SPOT.x - start.x, END_SPOT.z - start.z) * (1 - pr(t, END_WALK[1] - 0.3, END_WALK[1])));
  rig.root.updateMatrixWorld(true);
  const b = rig.snapshot();
  rig.blend(a, b, win(t, END_WALK[0] + 0.12, END_WALK[1] - 0.12, 0.12));
};
/** heads look straight ahead (no hanging chin), except where a pose looks somewhere on purpose */
const headFree = (id: CoachId, t: number) => {
  if (id === 'tomorrow') return false; // looks at his phone
  const q = quitAt[id];
  if (q !== undefined && t > q) return true; // fallen: slumped
  if (id === 'protein' && ((t >= PRO_OFF1[0] && t < PRO_OFF1[1]) || (t >= PRO_OFF2[0] && t < PRO_OFF2[1]))) return true; // looks at the meal
  return false;
};
export const poseFor = (id: CoachId, t: number, out: Out) => (rig: PoseRig) => {
  setupRig(rig, trunkOf(id, t));
  poseInner(id, t, out, rig);
  if (!headFree(id, t)) rig.levelHead(1, 0.02);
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
  const keyCol = dayCol(p, '#fff0d4', '#ffe7d8', '#c4d2ff');
  const keyI = dayNum(p, 2.5, 2.7, 0.55);
  const lamp = t >= LAMP_ON ? (t < LAMP_ON + 0.5 ? (hash(Math.floor(t * 30)) > 0.45 ? 1 : 0.15) : 1) : 0;
  return (
    <>
      <primitive object={target} />
      {spotTargets.map((o, i) => (
        <primitive key={i} object={o} />
      ))}
      <hemisphereLight args={[dayCol(p, '#d6e9ff', '#fff0ea', '#9aaadc'), dayCol(p, '#e3c99c', '#d99a66', '#3a4266'), dayNum(p, 0.8, 0.75, 0.6)]} />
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
      <directionalLight position={[2, 3, 9]} target={target} intensity={dayNum(p, 0.4, 0.8, 0.35)} color={dayCol(p, '#fff4e4', '#fff0e6', '#a8b8ec')} />
      {/* night: warm street-lamp wash from the front on the fallen row (shirt colours stay readable) */}
      <directionalLight position={[0.8, 3.2, 7]} target={target} intensity={2.1 * night} color="#ffc98c" />
      <pointLight position={[0.2, 2.6, 2.4]} intensity={9 * night * Math.max(lamp, 0.4)} distance={7} decay={1.4} color="#ffcf91" />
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


/** 0 hanging · 1 down on the floor (sitting / standing) */
const downOf = (id: CoachId, t: number) => {
  if (id === 'tomorrow') return 1;
  if (id === 'protein') return Math.max(win(t, PRO_OFF1[0] + 0.3, PRO_OFF1[1] - 0.3, 0.1), win(t, PRO_OFF2[0] + 0.3, PRO_OFF2[1] - 0.3, 0.1));
  const q = quitAt[id]!;
  return pr(t, q + 0.2, q + 0.45);
};
const Contacts: React.FC<{t: number; p: number}> = ({t, p}) => {
  const alpha = useBlobAlpha();
  const tint = dayCol(p, '#3b2610', '#3a1a08', '#05081a');
  const out: React.ReactNode[] = [];
  for (const id of ORDER) {
    const x = STATION_X[id];
    if (id === 'tomorrow') {
      out.push(<Contact key="chair" x={x} z={LANE.tomorrow[2] + 0.12} w={1.0} d={0.9} o={0.5} alpha={alpha} tint={tint} />);
      continue;
    }
    const down = downOf(id, t);
    out.push(<Contact key={id + 'h'} x={x} z={-0.05} w={0.85} d={0.45} o={0.22 * (1 - down)} alpha={alpha} tint={tint} />);
    out.push(<Contact key={id + 's'} x={x} z={0.3} w={0.95} d={0.8} o={0.45 * down} alpha={alpha} tint={tint} />);
  }
  for (let i = 0; i < 5; i++) out.push(<Contact key={'post' + i} x={(i - 2) * PITCH} z={0} w={0.42} d={0.6} o={0.45} alpha={alpha} tint={tint} />);
  return <>{out}</>;
};
const ShadowCatcher: React.FC<{p: number}> = ({p}) => (
  <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
    <planeGeometry args={[40, 40]} />
    <shadowMaterial transparent opacity={dayNum(p, 0.22, 0.3, 0.26)} color={dayCol(p, '#5a3d1e', '#4a2410', '#0c1230')} />
  </mesh>
);
export {PropSlot};
export const newOutFor = () => newOut();
export const SHIRT: Record<CoachId, string> = {tomorrow: '#5b6b84', bunny: ACCENT.bunny, monday: ACCENT.monday, protein: BRAND_SHIRT, scale: '#8f45e0'};
type Slot = {get: () => Out};
const PhoneSlot: React.FC<Slot & {t: number; night: number}> = ({get, t, night}) => {
  const p = get().phone;
  return p ? <Phone pos={p.pos} quat={p.quat} t={t} night={night} /> : null;
};
const PropSlot: React.FC<Slot & {t: number}> = ({get, t}) => {
  const o = get();
  return (
    <>
      <KitchenScale f={o.scale} t={t} />
      <MealPlate f={o.plate ?? undefined} eaten={eatenAt(t)} />
      <Fork f={o.fork ?? undefined} loaded={forkLoaded(t)} />
      <Watch f={o.watch} t={t} />
    </>
  );
};

const Scene3D: React.FC<{t: number; cam: CamS}> = ({t, cam}) => {
  const p = dayPhase(t);
  const night = clamp01(p - 1);
  return (
    <ThreeCanvas
      width={W}
      height={H}
      style={{position: 'absolute', inset: 0}}
      shadows
      gl={{antialias: true, alpha: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05, preserveDrawingBuffer: true}}
      camera={{fov: 22, position: [0, 2, 30], near: 0.05, far: 120}}
      onCreated={({gl}) => {
        gl.setClearColor(0x000000, 0);
        gl.shadowMap.enabled = true;
        gl.shadowMap.type = THREE.PCFSoftShadowMap;
      }}
    >
      <CameraDriver c={cam} />
      <Lights p={p} t={t} />
      <ShadowCatcher p={p} />
      <Contacts t={t} p={p} />
      <Rig5 />
      {ORDER.map((id) => {
        const out = newOut();
        return (
          <PoseCoach
            key={id}
            accent={ACCENT[id]}
            rim={0}
            rimClothes={false}
            position={LANE[id]}
            rotationY={0}
            pose={poseFor(id, t, out)}
            shirt={SHIRT[id]}
            logo={id === 'protein' ? 'reel-05/goalcrush-logo.png' : undefined}
            logoW={0.155}
            act={{}}
            face={faceOf(id, t)}
            fat={fatOf(id, t)}
          >
            {id === 'tomorrow' ? (
              <>
                <Chair />
                <PhoneSlot get={() => out} t={t} night={night} />
              </>
            ) : id === 'protein' ? (
              <PropSlot get={() => out} t={t} />
            ) : null}
          </PoseCoach>
        );
      })}
    </ThreeCanvas>
  );
};

// ── backdrop plates (day → sunset → night), horizon on the camera's eye level ──
const PLATES = ['day', 'sunset', 'night'] as const;
const PLATE_HORIZON = 1154;
const PLATE_GATE_X = 586;
const PLATE_W = 5.05;
const Backdrop: React.FC<{t: number; cam: CamS}> = ({t, cam}) => {
  const p = dayPhase(t);
  const op = [1, clamp01(p), clamp01(p - 1)];
  const vw = (W * cam.z) / F;
  const s = clamp(Math.sqrt(PLATE_W / vw) * 1.2, 1.2, 2.6);
  let tx = W / 2 - PLATE_GATE_X * s - cam.x * 40;
  let ty = cam.hz - PLATE_HORIZON * s - (cam.y - WIDE.y) * 30;
  tx = clamp(tx, W - W * s, 0);
  ty = clamp(ty, H - H * s, 0);
  return (
    <AbsoluteFill style={{overflow: 'hidden', background: '#000'}}>
      {PLATES.map((name, i) =>
        op[i] > 0.001 ? (
          <Img
            key={name}
            src={staticFile(`reel-05/bg/${name}.jpg`)}
            style={{position: 'absolute', left: 0, top: 0, width: W, height: H, transformOrigin: '0 0', transform: `translate(${tx}px, ${ty}px) scale(${s})`, opacity: op[i], filter: `brightness(${dayNum(p, 1.02, 1.05, 1.18)})`}}
          />
        ) : null,
      )}
    </AbsoluteFill>
  );
};
// ── overlays ────────────────────────────────────────────────────────────
const isAr = (_lang: Lang) => false;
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
      <div style={{position: 'absolute', left: x + jit, top: y, width: 0, height: 0, transform: `scale(${k * 0.78}) rotate(${tilt}deg)`, opacity: out}}>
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

// ── fixed scoreboard row (top): one counter per coach, always visible ──
const BOARD_TOP = 260;
/** TikTok / Reels UI: keep everything important out of the bottom 20 % and the right 12 % (y 700–1500) */
const SAFE_B = 1540;
const SAFE_R = 945;
const UI_RIGHT: Rect = {l: SAFE_R + 5, t: 700, r: W, b: 1500};
const UI_BOTTOM: Rect = {l: 0, t: SAFE_B, r: W, b: H};
const LABEL_FS = 32;
const COUNT_FS = 96;
const BOARD_H = LABEL_FS * 1.1 + 11 + 4 + COUNT_FS;
const SLOT_W = () => ORDER.map((id) => textW(LABEL[id], `800 ${LABEL_FS}px ${reel.title}`, 0.03 * LABEL_FS) + 22);
/** slot centres: label widths + equal gaps, 24 px margin to the frame */
const slotX = () => {
  const ws = SLOT_W();
  const gap = (W - 48 - ws.reduce((a, b) => a + b, 0)) / (ORDER.length - 1);
  let x = 24;
  return ws.map((w) => {
    const c = x + w / 2;
    x += w + gap;
    return c;
  });
};
const EMOJI = '"Noto Color Emoji"';

const Scoreboard: React.FC<{t: number}> = ({t}) => {
  const SLOT_X = slotX();
  const won = pr(t, PRO_WIN, PRO_WIN + 0.25);
  return (
    <>
      {/* its own solid band: nothing from the scene shows behind the names and numbers */}
      <div style={{position: 'absolute', left: PANEL.l, top: PANEL.t, width: PANEL.r - PANEL.l, height: PANEL.b - PANEL.t, borderRadius: 28, background: 'rgba(16,23,19,0.85)', boxShadow: '0 6px 24px rgba(0,0,0,0.35)'}} />
      {ORDER.map((id, i) => {
        const c = ACCENT[id];
        const dt = t - countChangedAt(id, t);
        const pop = ease3(dt >= 0 && dt < 0.25 ? 1 - dt / 0.25 : 0);
        const q = quitAt[id];
        const grey = q === undefined ? 0 : pr(t, q, q + 0.35);
        const w = id === 'protein' ? won : 0;
        return (
          <div key={id} style={{position: 'absolute', left: SLOT_X[i], top: BOARD_TOP, width: 0, height: 0}}>
            <div style={{position: 'absolute', left: 0, top: 0, transform: 'translateX(-50%)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, filter: `grayscale(${grey})`, opacity: 1 - 0.38 * grey}}>
              <div
                style={{
                  fontFamily: reel.title,
                  fontWeight: 800,
                  fontSize: LABEL_FS,
                  letterSpacing: '0.03em',
                  lineHeight: 1.1,
                  color: '#0a0a0a',
                  background: c,
                  padding: '6px 11px 5px',
                  borderRadius: 9,
                  whiteSpace: 'nowrap',
                  boxShadow: `0 2px 10px rgba(0,0,0,0.4), 0 0 ${10 + 26 * w}px ${c}${w > 0 ? 'cc' : '00'}`,
                }}
              >
                {LABEL[id]}
              </div>
              <div
                style={{
                  fontFamily: reel.title,
                  fontWeight: 800,
                  fontSize: COUNT_FS,
                  lineHeight: 1,
                  color: c,
                  fontVariantNumeric: 'tabular-nums',
                  letterSpacing: '-0.03em',
                  WebkitTextStroke: '4px rgba(10,10,10,0.9)',
                  paintOrder: 'stroke fill',
                  textShadow: `0 4px 14px rgba(0,0,0,0.55), 0 0 ${12 + 26 * Math.max(pop, w)}px ${c}${w > 0 ? 'cc' : '77'}`,
                  transform: `scale(${1 + 0.22 * pop * (1 - grey) + 0.1 * w})`,
                  transformOrigin: '50% 30%',
                }}
              >
                {countOf(id, t)}
              </div>
            </div>
          </div>
        );
      })}
    </>
  );
};
/** the scoreboard band; every character, bar and hand stays below PANEL.b in every shot */
export const PANEL = {l: 16, t: BOARD_TOP - 22, r: W - 16, b: BOARD_TOP + BOARD_H + 22};
const BOARD_RECT: Rect = {l: 0, t: PANEL.t, r: W, b: PANEL.b};

/** Opening title (top, under the scoreboard) + the lower-third hook pill, 0–2.5 s. */
const TITLE_TOP = BOARD_TOP + BOARD_H + 40;
const Title: React.FC<{t: number}> = ({t}) => {
  const k = 1 - pr(t, TITLE_END - 0.25, TITLE_END, 'power2.in');
  if (k <= 0) return null;
  return (
    <>
      <div style={{position: 'absolute', left: 40, right: 40, top: TITLE_TOP, display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', opacity: k}}>
        {['5 TYPES OF PEOPLE', 'TRYING TO LOSE WEIGHT'].map((ln, i) => (
          <div
            key={i}
            style={{
              fontFamily: reel.title,
              fontWeight: 800,
              fontSize: 72,
              lineHeight: 1.02,
              letterSpacing: '-0.02em',
              color: i === 0 ? '#fff' : BRAND_LIME,
              WebkitTextStroke: '3px rgba(5,8,20,0.85)',
              paintOrder: 'stroke fill',
              textShadow: '0 6px 26px rgba(0,0,0,0.6)',
              whiteSpace: 'nowrap',
            }}
          >
            {ln}
          </div>
        ))}
      </div>
      <Pill text="WHICH ONE ARE YOU? 👇" top={HOOK_TOP} k={k} fs={54} />
    </>
  );
};
const HOOK_TOP = 606;
const Pill: React.FC<{text: string; top: number; k: number; fs: number}> = ({text, top, k, fs}) => (
  <div style={{position: 'absolute', left: 0, right: 0, top, display: 'flex', justifyContent: 'center', opacity: k}}>
    <div
      style={{
        padding: '12px 30px 10px',
        borderRadius: 20,
        background: '#0a0a0a',
        border: `5px solid ${BRAND_LIME}`,
        fontFamily: `${reel.title}, ${EMOJI}`,
        fontWeight: 800,
        fontSize: fs,
        lineHeight: 1.05,
        color: '#fff',
        whiteSpace: 'nowrap',
        boxShadow: '0 10px 30px rgba(0,0,0,0.5)',
      }}
    >
      {text}
    </div>
  </div>
);

/** End: big question + small follow line in the sky; TOMORROW is still on his phone below. */
const EndCard: React.FC<{t: number}> = ({t}) => {
  if (t < END_AT) return null;
  // the text comes in once the camera has left the win close-up (never over the crown)
  const T0 = END_AT + 0.5;
  const k = pr(t, T0, T0 + 0.35, 'back.out(1.7)');
  const k2 = pr(t, T0 + 0.3, T0 + 0.6, 'back.out(1.7)');
  return (
    <>
      <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(3,5,14,0) 20%, rgba(3,5,14,0.5) 25%, rgba(3,5,14,0.5) 38%, rgba(3,5,14,0) 45%)', opacity: pr(t, T0 - 0.1, T0 + 0.25)}} />
      <div style={{position: 'absolute', left: 30, right: W - SAFE_R + 10, top: PANEL.b + 22, display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center'}}>
        {['WHICH ONE', 'ARE YOU? 👇'].map((ln, i) => (
          <div
            key={i}
            style={{
              fontFamily: `${reel.title}, ${EMOJI}`,
              fontWeight: 800,
              fontSize: 100,
              lineHeight: 1.02,
              letterSpacing: '-0.02em',
              color: i === 0 ? '#fff' : BRAND_LIME,
              WebkitTextStroke: '4px rgba(5,8,20,0.85)',
              paintOrder: 'stroke fill',
              textShadow: '0 8px 30px rgba(0,0,0,0.6)',
              whiteSpace: 'nowrap',
              opacity: Math.min(1, k * 2),
              transform: `scale(${0.7 + 0.3 * k})`,
            }}
          >
            {ln}
          </div>
        ))}
        <div
          style={{
            marginTop: 26,
            padding: '8px 24px 6px',
            borderRadius: 14,
            background: BRAND_LIME,
            color: '#0a0a0a',
            fontFamily: reel.title,
            fontWeight: 800,
            fontSize: 44,
            lineHeight: 1.05,
            letterSpacing: '0.03em',
            whiteSpace: 'nowrap',
            opacity: Math.min(1, k2 * 2),
            transform: `translateY(${(1 - k2) * 24}px)`,
          }}
        >
          FOLLOW FOR PART 3
        </div>
      </div>
    </>
  );
};

/** Headless copies of the five coaches, posed exactly like the 3D ones, to find heads and props. */
const useHeadRigs = () => {
  const src = useCoachSource();
  return useMemo(() => (src ? ORDER.map(() => new PoseRig(cloneCoach(src))) : null), [src]);
};

/** QC: log lane-space surface points of every coach (posed + fat) and the plate, for framing checks */
const dumpBounds = (rigs: PoseRig[], t: number) => {
  const res: Record<string, number[]> = {};
  const v = new THREE.Vector3();
  ORDER.forEach((id, i) => {
    const out = newOut();
    poseFor(id, t, out)(rigs[i]);
    setFat(rigs[i].root, fatOf(id, t));
    rigs[i].root.updateMatrixWorld(true);
    const inv = rigs[i].root.matrixWorld.clone().invert();
    const pts: number[] = [];
    rigs[i].root.traverse((o) => {
      const m = o as THREE.SkinnedMesh;
      if (!m.isSkinnedMesh) return;
      const n = m.geometry.getAttribute('position').count;
      for (let k = 0; k < n; k += 7) {
        m.getVertexPosition(k, v);
        v.applyMatrix4(m.matrixWorld).applyMatrix4(inv);
        const w = rigs[i].toLane(v).add(v3(...LANE[id]));
        pts.push(Math.round(w.x * 1000), Math.round(w.y * 1000), Math.round(w.z * 1000));
      }
    });
    if (out.plate) {
      const c = out.plate.pos.clone().add(v3(...LANE[id]));
      for (let a = 0; a < 16; a++) {
        const r = PLATE_R;
        pts.push(Math.round((c.x + r * Math.cos(a / 2.546)) * 1000), Math.round(c.y * 1000), Math.round((c.z + r * Math.sin(a / 2.546)) * 1000));
      }
    }
    if (id === 'tomorrow') for (const [cx, cz] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.3], [0.25, 0.3]]) pts.push(Math.round((LANE.tomorrow[0] + cx) * 1000), 500, Math.round((LANE.tomorrow[2] + cz) * 1000));
    res[id] = pts;
  });
  console.log('R6BOUNDS ' + JSON.stringify({t, res}));
};

const Overlay: React.FC<{t: number; cam: CamS; zoom: number; dump?: boolean}> = ({t, cam, zoom, dump}) => {
  const rigs = useHeadRigs();
  if (!rigs) return null;
  const toWorld = (id: CoachId, p: THREE.Vector3) => p.clone().add(v3(...LANE[id]));
  let proOut = newOut();
  const heads = Object.fromEntries(
    ORDER.map((id, i) => {
      const out = newOut();
      poseFor(id, t, out)(rigs[i]);
      if (id === 'protein') proOut = out;
      return [id, toWorld(id, rigs[i].joint('Head'))];
    }),
  ) as Record<CoachId, THREE.Vector3>;
  if (dump) dumpBounds(rigs, t);
  const proj = (p: THREE.Vector3) => project(cam, p);
  const avoid: Rect[] = [BOARD_RECT, UI_RIGHT, UI_BOTTOM];
  // speech bubbles: wide shot only, the tail beside the speaker's mouth
  const bubbles = LINES.map((l, i) => {
    const k = pr(t, l.t0, l.t0 + 0.22, 'back.out(2.2)') * (1 - pr(t, l.t1 - 0.15, l.t1)) * (1 - zoom);
    if (k <= 0) return null;
    const h = heads[l.id];
    const c = proj(h);
    const side = c.x < W / 2 ? 1 : -1;
    const a = proj(v3(h.x + side * 0.15, h.y + 0.16, h.z + 0.08));
    const box = bubbleLayout(a.x, a.y, l.text, 'en', false, side, avoid);
    return <Bubble key={i} ax={a.x} ay={a.y} text={l.text} k={k} color={ACCENT[l.id]} lang="en" box={box} />;
  });
  // the one nutrition pill, above the plate
  let nutri: React.ReactNode = null;
  const nk = pr(t, NUTRI_AT[0], NUTRI_AT[0] + 0.25, 'back.out(2)') * (1 - pr(t, NUTRI_AT[1] - 0.2, NUTRI_AT[1]));
  if (nk > 0) {
    const pp = proOut.plate ? toWorld('protein', proOut.plate.pos) : heads.protein.clone().add(v3(0.3, -0.45, 0.4));
    const s = proj(pp);
    const rPx = (F * PLATE_R) / Math.max(0.5, cam.z - pp.z);
    // under the plate (the shirt logo is above it), inside the safe area
    const below = proj(pp.clone().add(v3(0, -0.1, 0)));
    void rPx;
    const top = clamp(below.y + 18, BOARD_RECT.b + 20, SAFE_B - 90);
    const sx = clamp(s.x, 310, SAFE_R - 300);
    nutri = (
      <div style={{position: 'absolute', left: sx, top, width: 0, height: 0}}>
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            transform: `translateX(-50%) scale(${0.6 + 0.4 * nk})`,
            transformOrigin: '50% 0%',
            opacity: Math.min(1, nk * 2),
            padding: '10px 26px 9px',
            borderRadius: 999,
            background: '#ffffff',
            border: `5px solid ${ACCENT.protein}`,
            color: '#0a0a0a',
            fontFamily: reel.title,
            fontWeight: 800,
            fontSize: 46,
            lineHeight: 1.05,
            whiteSpace: 'nowrap',
            boxShadow: '0 10px 28px rgba(0,0,0,0.45)',
          }}
        >
          {NUTRITION_LABEL}
        </div>
      </div>
    );
  }
  // impacts
  const bunPt = proj(v3(STATION_X.bunny, 0.75, 0.4));
  const scaPt = proj(v3(STATION_X.scale, 0.75, 0.4));
  // crown on PROTEIN's head
  const ck = pr(t, PRO_WIN, PRO_WIN + 0.45, 'back.out(2.5)');
  const ch = proj(v3(heads.protein.x, heads.protein.y + 0.17, heads.protein.z));
  const cs = (F * 0.3) / Math.max(0.5, cam.z - heads.protein.z);
  return (
    <AbsoluteFill>
      {bubbles}
      {nutri}
      <Burst t={t} t0={BUN_LAND} x={clamp(bunPt.x, 310, SAFE_R - 300)} y={clamp(bunPt.y - 300, BOARD_RECT.b + 200, SAFE_B - 190)} text="BRUK!" ink="#FF3B3B" back="#0a0a0a" tilt={-8} />
      <Burst t={t} t0={SCA_LAND} x={clamp(scaPt.x, 310, SAFE_R - 300)} y={clamp(scaPt.y - 300, BOARD_RECT.b + 200, SAFE_B - 190)} text="KRAK!" ink="#B05CFF" back="#0a0a0a" tilt={7} />
      {ck > 0 ? (
        <div style={{position: 'absolute', left: ch.x, top: ch.y, width: 0, height: 0}}>
          <div style={{position: 'absolute', left: -cs / 2, top: -cs * 0.72}}>
            <Crown size={cs} k={ck} />
          </div>
        </div>
      ) : null}
      <Scoreboard t={t} />
      <Title t={t} />
      <EndCard t={t} />
    </AbsoluteFill>
  );
};

export const Reel06: React.FC<{dump?: boolean}> = ({dump}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const t = frame / fps;
  const c = camAt(t);
  const cam = shake(t, c);
  const flash = frame >= durationInFrames - FLASH_FRAMES;
  return (
    <AbsoluteFill style={{background: '#000'}}>
      <Backdrop t={t} cam={cam} />
      <Scene3D t={t} cam={cam} />
      <Overlay t={t} cam={cam} zoom={c.zoom} dump={dump} />
      {flash ? <AbsoluteFill style={{background: '#fff'}} /> : null}
    </AbsoluteFill>
  );
};
