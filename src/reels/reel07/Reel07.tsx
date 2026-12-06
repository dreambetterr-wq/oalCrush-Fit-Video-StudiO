import {useThree} from '@react-three/fiber';
import {ThreeCanvas} from '@remotion/three';
import React, {useLayoutEffect, useMemo} from 'react';
import {AbsoluteFill, Img, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import * as THREE from 'three';
import {BODY} from '../../coach/coachAsset';
import {WALK_3MPH} from '../../coach/gait';
import {PoseRig} from '../../coach/poses';
import {reel} from '../kit';
import {PoseCoach} from '../which-one/PoseCoach';
import {setupRig} from '../reel06/Reel06';
import {MittData, mittData, mittenRig, Mittens} from './mitten';
import {LegTube, legTubes, ShortsLegs} from './shortsLegs';
import {
  BAG_X,
  BAG_Z,
  BITES,
  BUBBLES,
  CAM,
  CAPTIONS,
  CLIMB1,
  CLIMB2,
  CLIMB3,
  CROWN,
  ZOOM,
  CURLS,
  DB_GONE,
  DB_FLY,
  DID_IT,
  FIST,
  FOCAL,
  FOLLOW_AT,
  KG,
  LABELS,
  LEFT_X,
  LEFT_Z,
  leftFat,
  leftFace,
  rightFace,
  MOCKUP_AT,
  NODS,
  NUTRI,
  PHONE_IN,
  PHONE_OUT,
  PLATE_GONE,
  pr,
  RIGHT_PX,
  rightFat,
  SECONDS,
  SPOT4_OFF_Z,
  spotZ,
  STAIRS_RIGHT_PX,
  STEP_H,
  STEP_OFF,
  STAIRS_LEFT_PX,
  stepDepth,
  stepFront,
  stepTop,
  stepZ,
  SWEAT,
  win,
  xAt,
} from './story';

export const REEL07_SECONDS = SECONDS;
export type Lang = 'en' | 'dar';
const AR_FONT = '"IBM Plex Sans Arabic", "Cairo", sans-serif';
type Line = readonly [string, string];
const TEXT = {
  en: {
    left: ['WAITING FOR', 'THE PERFECT PLAN'],
    right: ['STARTS', 'TODAY'],
    steps: LABELS,
    bubbles: ['Monday...', 'Next Monday...'],
    hook: [['Same goal.', ''], ['Two very different plans ', '👀']],
    lead: [['One waits for Monday...', ''], ['One starts TODAY ', '⚡']],
    loop1: [['Wait for WEEK 12 ', '👀']],
    loop2: [["He's not done yet...", '']],
    cta: [['Which one are you?', ''], ['Comment your type ', '👇']],
    follow: 'Follow GoalCrushFit for more',
    nutri: ['34g protein', '405 kcal'],
    didIt: 'I DID IT!',
  },
  dar: {
    left: ['كيتسنى', 'البرنامج المثالي'],
    right: ['بدا', 'اليوم'],
    steps: ['نهار 1', 'سيمانة 4', 'سيمانة 8', 'سيمانة 12'],
    bubbles: ['الاثنين...', 'الاثنين الجاي...'],
    hook: [['نفس الهدف.', ''], ['جوج خطط مختلفين ', '👀']],
    lead: [['واحد كيتسنى الاثنين...', ''], ['والاخر بدا اليوم ', '⚡']],
    loop1: [['تسنى السيمانة 12 ', '👀']],
    loop2: [['باقي ما سالاش...', '']],
    cta: [['شكون فيهم نتا؟', ''], ['كتب نوعك فالكومنتير ', '👇']],
    follow: 'تابع GoalCrushFit',
    nutri: ['34g بروتين', '\u2066405 kcal\u2069'],
    didIt: 'درتها!',
  },
} as const;
const W = 1080;
const H = 1920;
const LIME = '#8BD23F';
const BRAND_SHIRT = '#121318';
/** both mannequins: black tee (G logo), black shorts as a separate piece with a waistband */
const SHORTS = {color: '#2a2c31', band: '#4a4e56'};
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const qY = (a: number) => new THREE.Quaternion().setFromAxisAngle(v3(0, 1, 0), a);
const qX = (a: number) => new THREE.Quaternion().setFromAxisAngle(v3(1, 0, 0), a);
const UP = v3(0, 1, 0);
const q4 = (q: THREE.Quaternion) => q.toArray() as [number, number, number, number];
const basisQ = (x: THREE.Vector3, y: THREE.Vector3, z: THREE.Vector3) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
const orth = (f: THREE.Vector3, n: THREE.Vector3) => f.clone().sub(n.clone().multiplyScalar(f.dot(n))).normalize();

// ── camera: locked, straight on, no zoom ───────────────────────────────
const F = FOCAL;
/** lane point → screen px */
const toScreen = (p: THREE.Vector3) => ({x: W / 2 + (F * (p.x - CAM.x)) / (CAM.z - p.z), y: CAM.hz - (F * (p.y - CAM.y)) / (CAM.z - p.z)});
const CameraDriver: React.FC = () => {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  useLayoutEffect(() => {
    const d = CAM.hz - H / 2;
    const fullH = H + 2 * Math.abs(d);
    camera.fov = (2 * Math.atan(fullH / 2 / F) * 180) / Math.PI;
    camera.aspect = W / fullH;
    camera.near = 0.05;
    camera.far = 120;
    camera.position.set(CAM.x, CAM.y, CAM.z);
    camera.up.set(0, 1, 0);
    camera.lookAt(CAM.x, CAM.y, CAM.z - 1);
    const oy = d > 0 ? 0 : 2 * Math.abs(d);
    camera.setViewOffset(W, fullH, 0, oy, W, H);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
  });
  return null;
};

// ── canvas textures (text drawn with the brand font once it is loaded) ──
const texCache = new Map<string, THREE.CanvasTexture>();
const canvasTex = (key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
  const ready = typeof document !== 'undefined' && document.fonts.check('800 40px "Outfit"');
  const k = `${key}|${ready ? 1 : 0}`;
  let tx = texCache.get(k);
  if (!tx) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    draw(c.getContext('2d')!);
    tx = new THREE.CanvasTexture(c);
    tx.colorSpace = THREE.SRGBColorSpace;
    tx.anisotropy = 8;
    texCache.set(k, tx);
  }
  return tx;
};
const FONT = '"Outfit", "Inter", sans-serif';
const rrect = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
};

// ── poses ──────────────────────────────────────────────────────────────
type Frame = {pos: THREE.Vector3; quat: THREE.Quaternion; o: number} | undefined;
type Out = {
  book?: Frame;
  phone?: Frame;
  plate?: Frame;
  fork?: Fk;
  db?: Frame[];
  crown?: Frame;
  mitt?: MittData[];
  legs?: LegTube[];
};
type Side = 'Left' | 'Right';
type Fk = {pos: THREE.Vector3; quat: THREE.Quaternion; o: number; food?: number};
const reach = (rig: PoseRig, side: Side, tgt: THREE.Vector3, f: THREE.Vector3, n: THREE.Vector3, grip: number, pole: THREE.Vector3) => {
  rig.limbIK(`${side}Arm`, `${side}ForeArm`, `${side}Hand`, tgt, pole);
  rig.orientPalm(side, f.clone().normalize(), n.clone().normalize());
  rig.handShape(side, {curl: [grip, grip + 0.05, grip + 0.1, grip + 0.15], spread: 0, thumb: 0.3});
};
const palm = (rig: PoseRig, side: Side) => {
  const pf = rig.palmFrame(side);
  const n = pf.n.clone().applyQuaternion(rig.bodyQ).normalize();
  const a = pf.across.clone().applyQuaternion(rig.bodyQ).normalize();
  const f = pf.f.clone().applyQuaternion(rig.bodyQ).normalize();
  const c = rig.joint(`${side}Hand`).lerp(rig.joint(`${side}HandMiddle1`), 0.6);
  return {c, n, a, f};
};
/** a point given in the head's bind space (mesh), carried by the head bone → lane */
const headPoint = (rig: PoseRig, bind: THREE.Vector3) => {
  let sk: THREE.SkinnedMesh | null = null;
  rig.root.traverse((o) => {
    if ((o as THREE.SkinnedMesh).isSkinnedMesh && !sk) sk = o as THREE.SkinnedMesh;
  });
  const m = sk as unknown as THREE.SkinnedMesh;
  const i = m.skeleton.bones.findIndex((b) => b.name.replace('mixamorig', '').replace(':', '') === 'Head');
  rig.root.updateMatrixWorld(true);
  const M = m.skeleton.bones[i].matrixWorld.clone().multiply(m.skeleton.boneInverses[i]).multiply(m.bindMatrix);
  return rig.toLane(bind.clone().applyMatrix4(M).applyMatrix4(rig.root.matrixWorld.clone().invert()));
};
const mouthPoint = (rig: PoseRig) => headPoint(rig, v3(BODY.cx, BODY.headTop - 0.175, BODY.headFront + 0.006));
const headTopPoint = (rig: PoseRig) => headPoint(rig, v3(BODY.cx, BODY.headTop, 0.5 * (BODY.headFront + BODY.headBack)));
/** facing (lane) of a body yawed by `yaw` */
const fwdOf = (yaw: number) => v3(Math.sin(yaw), 0, Math.cos(yaw));
const leftOf = (yaw: number) => v3(Math.cos(yaw), 0, -Math.sin(yaw));
/** body-frame offset (x = his left, y = up, z = forward) → lane */
const rel = (base: THREE.Vector3, yaw: number, x: number, y: number, z: number) => base.clone().addScaledVector(leftOf(yaw), x).addScaledVector(fwdOf(yaw), z).add(v3(0, y, 0));
const stand = (rig: PoseRig, t: number, at: THREE.Vector3, yaw: number) => {
  rig.standIdle(t, v3(0, 0, 0));
  rig.bodyQ.copy(qY(yaw));
  rig.bodyPos.copy(at);
  rig.root.updateMatrixWorld(true);
};
/** blend the current pose toward whatever `fn` does, by k */
const blendTo = (rig: PoseRig, k: number, fn: () => void) => {
  if (k <= 0.001) return;
  const a = rig.snapshot();
  fn();
  if (k >= 0.999) return;
  const b = rig.snapshot();
  rig.blend(a, b, k);
};

// ── LEFT: sits on a blue café chair the whole reel, the red book in his left hand, a black phone
//    (screen off) up and out to his right, the chips bag on the floor beside him ──
const L_YAW = 0.12;
const CHAIR = {seat: 0.4, w: 0.62, d: 0.46, back: 0.66, color: '#2f74d0'};
const HIP_UP = 0.085;
const FEET = {x: 0.15, z: 0.4};
const seatHips = () => v3(LEFT_X, CHAIR.seat + HIP_UP, LEFT_Z);
const BAG = {w: 0.15, h: 0.21, d: 0.06};
const BOOK = {w: 0.25, l: 0.33, th: 0.045};
const phoneHand = (rig: PoseRig, ph: THREE.Vector3, yaw: number, side: Side = 'Right') => {
  const head = rig.joint('Head').add(v3(0, 0.06, 0));
  const lat = leftOf(yaw);
  const s = side === 'Right' ? 1 : -1;
  const nP = head.clone().sub(ph).normalize();
  const fP = orth(lat.clone().multiplyScalar(s).add(v3(0, 0.35, 0)), nP);
  const wrist = ph.clone().addScaledVector(fP, -0.075).addScaledVector(nP, -0.03);
  rig.limbIK(`${side}Arm`, `${side}ForeArm`, `${side}Hand`, wrist, lat.clone().multiplyScalar(-s).add(v3(0, -0.7, -0.25)));
  rig.orientPalm(side, fP, nP);
  rig.clampWrist(side, 30);
  return rig.holdPhone(side);
};
const poseLeft = (rig: PoseRig, t: number, out: Out) => {
  setupRig(rig, leftFat(t));
  mittenRig(rig);
  const yaw = L_YAW;
  const fw = fwdOf(yaw);
  const lat = leftOf(yaw);
  const H0 = seatHips();
  rig.sitChair(t, {}, H0);
  const qb = qY(yaw).multiply(qX(0.12));
  rig.bodyQ.copy(qb);
  rig.bodyPos.copy(H0).sub(rig.restPositions.Hips.clone().applyQuaternion(qb));
  rig.root.updateMatrixWorld(true);
  // knees ~90°, shins upright, both feet flat on the ground
  const ankleY = rig.restPositions.LeftFoot.y;
  for (const [side, sg] of [['Left', 1], ['Right', -1]] as const) {
    const foot = H0.clone().addScaledVector(lat, sg * FEET.x).addScaledVector(fw, FEET.z).setY(ankleY);
    rig.limbIK(`${side}UpLeg`, `${side}Leg`, `${side}Foot`, foot, fw.clone().add(v3(0, 0.45, 0)).addScaledVector(lat, sg * 0.12));
    const R = rig.restPositions;
    const toe = R[`${side}ToeBase`].clone().sub(R[`${side}Foot`]).applyQuaternion(qY(yaw));
    rig.aim(`${side}Foot`, `${side}ToeBase`, rig.dirToRig(toe));
  }
  // the closed book, cover to the camera, in front of his chest (a little to his left)
  const nB = fw.clone().multiplyScalar(Math.cos(0.18)).add(v3(0, Math.sin(0.18), 0)).normalize();
  const upB = orth(UP, nB);
  const acrossB = new THREE.Vector3().crossVectors(upB, nB).normalize(); // his left
  const bc = rel(H0, yaw, 0.09, BK.y, BK.fwd);
  out.book = {pos: bc, quat: basisQ(acrossB.clone().negate(), upB, nB), o: 1};
  // left hand: palm on the back cover at his-left edge, fingers up-inward, thumb over the edge on the cover
  const edge = bc.clone().addScaledVector(acrossB, BOOK.w / 2);
  const fL = upB.clone().multiplyScalar(0.55).addScaledVector(acrossB, -0.85).normalize();
  const palmC = edge.clone().addScaledVector(acrossB, -0.045).addScaledVector(nB, -(BOOK.th / 2 + 0.017)).addScaledVector(upB, -0.03);
  reach(rig, 'Left', palmC.clone().addScaledVector(fL, -0.05), fL, nB, 0.12, lat.clone().add(v3(0, -0.9, 0)).addScaledVector(fw, -0.3));
  rig.handShape('Left', {curl: [0.12, 0.12, 0.14, 0.16], spread: 0, thumb: 0.2, thumbAcross: 0});
  const tip = edge.clone().addScaledVector(acrossB, -0.03).addScaledVector(nB, BOOK.th / 2 + 0.011).addScaledVector(upB, -0.01);
  rig.limbIK('LeftHandThumb1', 'LeftHandThumb2', 'LeftHandThumb3', tip, nB.clone().multiplyScalar(0.6).addScaledVector(acrossB, 1).add(v3(0, -0.3, 0)));
  // right hand: the phone up and out to his right, away from the body
  const ph = rel(H0, yaw, -BK.phX, BK.phY + 0.006 * Math.sin(t * 1.3), BK.phZ);
  const phone = phoneHand(rig, ph, yaw);
  out.phone = {pos: phone.pos, quat: phone.quat, o: 1};
  // he looks at the phone, idly
  rig.look(-0.45 + 0.04 * Math.sin(t * 0.7), -0.38 + 0.03 * Math.sin(t * 0.9));
};
/** book / phone placement (body frame) */
const BK = {y: 0.3, fwd: 0.42, phX: 0.33, phY: 0.72, phZ: 0.3};

// ── RIGHT ──────────────────────────────────────────────────────────────
const SCALE_B = {w: 0.44, h: 0.07, d: 0.42};
/** where he stands on step k (feet centre), on screen column RIGHT_PX */
const baseOf = (k: number) => {
  const z = spotZ(k);
  return v3(xAt(RIGHT_PX, z), stepTop(k) + (k === 4 ? SCALE_B.h : 0), z);
};
const offScale = () => v3(xAt(RIGHT_PX, SPOT4_OFF_Z), stepTop(4), SPOT4_OFF_Z);
/** centred a little in front of his ankles: heels and toes both on it */
const scalePos = () => v3(xAt(RIGHT_PX, spotZ(4)), stepTop(4) + SCALE_B.h / 2, spotZ(4) + 0.05);
/** each block's right edge on screen column STAIRS_RIGHT_PX (at its front face) */
const stairsX = (k: number) => 0.5 * (xAt(STAIRS_RIGHT_PX, stepFront(k)) + xAt(STAIRS_LEFT_PX, stepFront(k)));
/** every step spans the same columns on screen (STAIRS_LEFT_PX → STAIRS_RIGHT_PX) at its front face */
const stepW = (k: number) => xAt(STAIRS_RIGHT_PX, stepFront(k)) - xAt(STAIRS_LEFT_PX, stepFront(k));
const DB = {r: 0.045, len: 0.26};
/** WEEK 4: the two dumbbells lie on step 2 beside his right foot */
const dbOnStep2 = (i: number) => {
  const b = baseOf(2);
  // on his right (screen left), clear of his foot and of the step labels, bars along the step
  return {pos: v3(b.x - 0.22 - 0.08 * i, stepTop(2) + DB.r, b.z), quat: qY(0)};
};
/** the plate: a big white plate (Ø 0.5 m) held in front of him, tilted toward the camera */
const PLATE = {r: 0.285, tilt: 0.38, fwd: 0.47, y: 1.24};
/** the hands under the plate, at its side edges: the fingers show below the rim */
const PLATE_HAND = {x: 0.262, f: -0.05};
const plateFrame = (base: THREE.Vector3) => {
  const n = v3(0, Math.cos(PLATE.tilt), Math.sin(PLATE.tilt));
  const f = v3(0, -Math.sin(PLATE.tilt), Math.cos(PLATE.tilt)); // in its plane, toward the camera
  const x = v3(1, 0, 0);
  const pos = base.clone().add(v3(0, PLATE.y, PLATE.fwd));
  return {pos, n, f, x, quat: basisQ(x, n, f)};
};
/** on the plate: food spot (fork stabs here) and where the fork lies */
const onPlate = (p: ReturnType<typeof plateFrame>, x: number, f: number, up = 0.02) => p.pos.clone().addScaledVector(p.x, x).addScaledVector(p.f, f).addScaledVector(p.n, up);
const FOOD_SPOT = {x: 0.06, f: 0.02};
const FORK_REST = {x: -0.14, f: 0.02};
const FORK_L = 0.17;
/** walk straight up the screen from one step to the next (turns his back to climb, then turns round) */
const climb = (rig: PoseRig, t: number, from: THREE.Vector3, to: THREE.Vector3, a: number, b: number, turn = 0.82 * Math.PI) => {
  const c = pr(t, a, b, 'sine.inOut');
  const pos = from.clone().lerp(to, c);
  pos.y = lerp(from.y, to.y, pr(t, a + 0.15 * (b - a), b - 0.3 * (b - a), 'sine.inOut')) + 0.05 * Math.sin(Math.PI * c);
  const yaw = turn * pr(t, a, a + 0.3 * (b - a), 'sine.inOut') * (1 - pr(t, b - 0.32 * (b - a), b, 'sine.inOut'));
  stand(rig, t, pos, yaw);
  const s = rig.snapshot();
  rig.poseGait(t * 1.5, WALK_3MPH, 0, 0);
  rig.bodyPos.copy(pos);
  rig.bodyQ.copy(qY(yaw));
  rig.root.updateMatrixWorld(true);
  const g = rig.snapshot();
  rig.blend(s, g, Math.sin(Math.PI * c));
  return yaw;
};
/** both arms holding the dumbbells: straight down at the sides (th = 0) or curled (hammer grip) */
const dbArms = (rig: PoseRig, yaw: number, th: number, out: Out) => {
  const fw = fwdOf(yaw);
  const dbs: Frame[] = [];
  (['Left', 'Right'] as const).forEach((side, i) => {
    const s = side === 'Left' ? 1 : -1;
    const o = leftOf(yaw).multiplyScalar(s);
    const sh = rig.joint(`${side}Arm`);
    const elbow = sh.clone().add(v3(0, -0.28, 0)).addScaledVector(o, 0.075).addScaledVector(fw, 0.01);
    const d = UP.clone().multiplyScalar(-Math.cos(th)).addScaledVector(fw, Math.sin(th));
    const tgt = elbow.clone().addScaledVector(d, 0.25).addScaledVector(o, 0.02);
    reach(rig, side, tgt, d, o.clone().negate(), 0.88, fw.clone().multiplyScalar(-1).addScaledVector(o, 0.5).add(v3(0, -0.3, 0)));
    rig.handShape(side, {curl: [0.88, 0.92, 0.95, 0.98], spread: 0, thumb: 0.55, thumbAcross: 0.45});
    const pl = palm(rig, side);
    // the bar (local z) runs across the palm
    const y = orth(pl.n, pl.a);
    dbs[i] = {pos: pl.c.clone().addScaledVector(pl.n, 0.034), quat: basisQ(new THREE.Vector3().crossVectors(y, pl.a).normalize(), y, pl.a), o: 1};
  });
  out.db = dbs;
  return dbs;
};
/** hands under the plate: palms up, fingers toward the camera, elbows out */
const underPlate = (rig: PoseRig, side: Side, p: ReturnType<typeof plateFrame>, x: number, f: number) => {
  const s = side === 'Left' ? 1 : -1;
  const c = onPlate(p, x, f, -0.03);
  const fH = p.f.clone().addScaledVector(p.x, -s * 0.55).normalize();
  // elbows out to the sides (~15 cm from the body)
  reach(rig, side, c.clone().addScaledVector(fH, -0.05), fH, p.n, 0.12, v3(s * 1, -0.05, -0.3));
  rig.handShape(side, {curl: [0.12, 0.14, 0.16, 0.18], spread: 0, thumb: 0.2, thumbAcross: 0});
};
/** fork in the right fist: its axis leaves the fist on the index side, tip at `tip` (approx.) */
const forkHand = (rig: PoseRig, tip: THREE.Vector3, dir: THREE.Vector3, food: number, out: Out) => {
  const d = dir.clone().normalize();
  const f = orth(v3(1, 0.2, 0.3), d);
  let n = new THREE.Vector3().crossVectors(d, f).normalize();
  const pose = () => {
    const c = tip.clone().addScaledVector(d, -0.12).addScaledVector(n, -0.024);
    rig.limbIK('RightArm', 'RightForeArm', 'RightHand', c.clone().addScaledVector(f, -0.045), v3(-1, -0.6, -0.3));
    rig.orientPalm('Right', f, n);
    rig.handShape('Right', {curl: [0.82, 0.86, 0.9, 0.94], spread: 0, thumb: 0.5, thumbAcross: 0.5});
  };
  pose();
  if (palm(rig, 'Right').a.dot(d) < 0) {
    n = n.negate();
    pose();
  }
  const pl = palm(rig, 'Right');
  const axis = pl.a.dot(d) >= 0 ? pl.a : pl.a.clone().negate();
  const c = pl.c.clone().addScaledVector(pl.n, 0.024);
  // fork local: y = along the handle toward the tines
  const z = orth(pl.n, axis);
  const x = new THREE.Vector3().crossVectors(axis, z).normalize();
  out.fork = {pos: c.addScaledVector(axis, FORK_L / 2 - 0.05), quat: basisQ(x, axis, z), o: 1, food};
};
const poseRight = (rig: PoseRig, t: number, out: Out) => {
  setupRig(rig, rightFat(t));
  mittenRig(rig);
  // ── DAY 1 · step 1: the big plate in both hands, two fork bites; shoulders slumped
  if (t < CLIMB1[0]) {
    const base = baseOf(1);
    stand(rig, t, base, 0);
    rig.rotateRig('Spine2', qX(0.1));
    const p = plateFrame(base);
    const gone = pr(t, PLATE_GONE[0], PLATE_GONE[1], 'back.in(2)');
    out.plate = {pos: p.pos, quat: p.quat, o: 1 - gone};
    // left hand under the plate: at its side, toward the middle while the right hand eats
    const release = pr(t, PLATE_GONE[0], PLATE_GONE[1] + 0.3, 'sine.inOut');
    blendTo(rig, 1 - release, () => underPlate(rig, 'Left', p, PLATE_HAND.x, PLATE_HAND.f));
    // right hand: under the plate, or the fork
    const rest = onPlate(p, FORK_REST.x, FORK_REST.f, 0.012);
    const food = onPlate(p, FOOD_SPOT.x, FOOD_SPOT.f, 0.03);
    const mouth = mouthPoint(rig);
    const atMouth = mouth.clone().add(v3(0, -0.01, 0.035));
    const dFood = p.n.clone().multiplyScalar(-0.75).addScaledVector(p.f, -0.2).add(v3(0.25, 0, 0)).normalize();
    const dMouth = v3(0.6, 0.55, -0.55).normalize();
    const dRest = p.x.clone().multiplyScalar(-1).addScaledVector(p.f, 0.2).normalize();
    // fork: lies on the plate; 0.6–0.78 the hand comes to it, then rest → food, 2 bites, back to rest
    let fork: {tip: THREE.Vector3; dir: THREE.Vector3; food: number} | null = null;
    if (t >= 0.6 && t < 3.15) {
      if (t < 0.78 || t >= 3.0) fork = {tip: rest.clone(), dir: dRest.clone(), food: 0};
      else if (t < 0.98) {
        const k = pr(t, 0.78, 0.98, 'sine.inOut');
        fork = {tip: rest.clone().lerp(food, k).addScaledVector(p.n, 0.05 * Math.sin(Math.PI * k)), dir: dRest.clone().lerp(dFood, k), food: 0};
      } else if (t < 2.85) {
        const [b0, b1] = t < BITES[1][0] ? BITES[0] : BITES[1];
        const u = pr(t, b0, b1, 'none');
        let k: number;
        if (u < 0.38) k = pr(u, 0, 0.38, 'sine.inOut');
        else if (u < 0.55) k = 1;
        else if (u < 0.88) k = 1 - pr(u, 0.55, 0.88, 'sine.inOut');
        else k = 0;
        const tip = food.clone().lerp(atMouth, k);
        tip.addScaledVector(p.f, 0.12 * Math.sin(Math.PI * k));
        fork = {tip, dir: dFood.clone().lerp(dMouth, pr(k, 0, 0.6)), food: u > 0.05 && u < 0.45 ? (t < BITES[1][0] ? 1 : 2) : 0};
      } else {
        const k = pr(t, 2.85, 3.0, 'sine.inOut');
        fork = {tip: food.clone().lerp(rest, k).addScaledVector(p.n, 0.05 * Math.sin(Math.PI * k)), dir: dFood.clone().lerp(dRest, k), food: 0};
      }
    }
    blendTo(rig, 1 - release, () => underPlate(rig, 'Right', p, -PLATE_HAND.x, PLATE_HAND.f));
    if (fork) {
      const w = pr(t, 0.6, 0.78, 'sine.inOut') * (1 - pr(t, 3.0, 3.15, 'sine.inOut'));
      const f0 = fork;
      const inHand: Out = {};
      blendTo(rig, w, () => forkHand(rig, f0.tip, f0.dir, f0.food, inHand));
      if (w > 0.999) out.fork = inHand.fork;
    }
    if (!out.fork) {
      // the fork lies on the plate
      const z = p.n.clone();
      const y = orth(dRest, z);
      out.fork = {pos: rest.clone().addScaledVector(y, -0.085).addScaledVector(z, -0.004), quat: basisQ(new THREE.Vector3().crossVectors(y, z).normalize(), y, z), o: 1 - gone, food: 0};
    }
    const eat = BITES.reduce((s, [a, b]) => s + win(t, a + 0.25, b - 0.35, 0.2), 0);
    rig.look(0, lerp(0.42, -0.05, eat));
    return;
  }
  // ── climb to step 2
  if (t < CLIMB1[1]) {
    climb(rig, t, baseOf(1), baseOf(2), CLIMB1[0], CLIMB1[1]);
    return;
  }
  // ── WEEK 4 · step 2: phone up and out in the right hand, reads, nods; left hand on the hip
  if (t < CLIMB2[0]) {
    const base = baseOf(2);
    stand(rig, t, base, 0);
    const k = pr(t, PHONE_IN[0], PHONE_IN[1], 'sine.inOut') * (1 - pr(t, PHONE_OUT[1], CLIMB2[0] + 0.05, 'sine.inOut'));
    const ph = rel(base, 0, -0.33, 1.52, 0.34);
    blendTo(rig, k, () => {
      const phone = phoneHand(rig, ph, 0);
      const s = pr(t, PHONE_IN[0] + 0.05, PHONE_IN[0] + 0.3, 'back.out(2)') * (1 - pr(t, PHONE_OUT[0], PHONE_OUT[1], 'back.in(2)'));
      out.phone = {pos: phone.pos, quat: phone.quat, o: s};
    });
    if (out.phone && k < 0.999) {
      const phone = rig.holdPhone('Right');
      out.phone = {...out.phone, pos: phone.pos, quat: phone.quat};
    }
    // left hand on the hip: palm on the side of the waist, fingers forward-down, elbow out
    const hips = rig.joint('Hips');
    const hw = lerp(0.2, 0.25, (rightFat(t) - 0.6) / 0.4);
    const hipP = hips.clone().add(v3(hw + 0.02, 0.12, 0.02));
    const fH = v3(0.1, -0.55, 0.8).normalize();
    blendTo(rig, k, () => {
      reach(rig, 'Left', hipP.clone().addScaledVector(fH, -0.05), fH, v3(-1, 0, 0), 0.2, v3(1, -0.1, -0.7));
      rig.handShape('Left', {curl: [0.2, 0.22, 0.24, 0.26], spread: 0, thumb: 0.1, thumbAcross: 0});
    });
    // looks at the phone, nods twice
    const nod = NODS.reduce((s, a) => s + Math.sin(Math.PI * pr(t, a, a + 0.45, 'sine.inOut')), 0);
    rig.look(-0.42 * k, (0.05 + 0.18 * nod) * k);
    return;
  }
  // ── climb to step 3; the dumbbells hop from step 2 into his hands
  if (t < CLIMB2[1]) {
    const yaw = climb(rig, t, baseOf(2), baseOf(3), CLIMB2[0], CLIMB2[1]);
    const k = pr(t, DB_FLY[0], DB_FLY[0] + 0.15, 'sine.inOut');
    const held: Out = {};
    blendTo(rig, k, () => dbArms(rig, yaw, 0, held));
    const f = pr(t, DB_FLY[0], DB_FLY[1], 'sine.inOut');
    out.db = [0, 1].map((i) => {
      const a = dbOnStep2(i);
      const h = held.db![i]!;
      const pos = a.pos.clone().lerp(h.pos, f).add(v3(0, 0.25 * Math.sin(Math.PI * f), 0));
      return {pos, quat: a.quat.clone().slerp(h.quat, f), o: 1};
    });
    if (f >= 1) out.db = held.db;
    return;
  }
  // ── WEEK 8 · step 3: arms down at the sides, two slow curls; the dumbbells stay in his hands
  if (t < CLIMB3[0]) {
    const base = baseOf(3);
    stand(rig, t, base, 0);
    let th = 0;
    for (const [a, b] of CURLS) th += 2.1 * Math.sin(Math.PI * pr(t, a, b, 'sine.inOut')) ** 1.2;
    const held: Out = {};
    dbArms(rig, 0, th, held);
    out.db = held.db;
    rig.look(0, 0.12 + 0.2 * (th / 2.1));
    return;
  }
  // ── climb onto the scale on step 4 (the dumbbells pop away as he sets off)
  if (t < CLIMB3[1]) {
    const yaw = climb(rig, t, baseOf(3), baseOf(4), CLIMB3[0], CLIMB3[1]);
    const g = pr(t, DB_GONE[0], DB_GONE[1], 'back.in(2)');
    if (g < 1) {
      const held: Out = {};
      blendTo(rig, 1 - pr(t, DB_GONE[0], DB_GONE[1] + 0.15, 'sine.inOut'), () => dbArms(rig, yaw, 0, held));
      if (held.db) out.db = held.db.map((f) => (f ? {...f, o: 1 - g} : f));
    }
    return;
  }
  // ── WEEK 12 · on the scale: looks down, surprised + happy; steps off, right fist high, crown
  const off = pr(t, STEP_OFF[0], STEP_OFF[1], 'sine.inOut');
  const at = baseOf(4).lerp(offScale(), off);
  at.y = lerp(baseOf(4).y, offScale().y, pr(t, STEP_OFF[0] + 0.15, STEP_OFF[1], 'sine.inOut')) + 0.03 * Math.sin(Math.PI * off);
  stand(rig, t, at, 0);
  if (off > 0 && off < 1) {
    const s = rig.snapshot();
    rig.poseGait(t * 1.5, WALK_3MPH, 0, 0);
    rig.bodyPos.copy(at);
    rig.bodyQ.copy(qY(0));
    rig.root.updateMatrixWorld(true);
    const g = rig.snapshot();
    rig.blend(s, g, Math.sin(Math.PI * off) * 0.8);
  }
  // surprise: hands open, a little out from the sides
  const wow = win(t, KG[0] + 0.35, STEP_OFF[0], 0.25);
  (['Left', 'Right'] as const).forEach((side) => {
    const s = side === 'Left' ? 1 : -1;
    const o = v3(s, 0, 0);
    const sh = rig.joint(`${side}Arm`);
    const fH = v3(s * 0.45, -0.35, 0.8).normalize();
    blendTo(rig, wow, () => {
      reach(rig, side, sh.clone().add(v3(s * 0.3, -0.38, 0.2)), fH, v3(0, 0.3, 1).normalize(), 0.05, o.clone().add(v3(0, -0.8, -0.4)));
      rig.handShape(side, {curl: [0.05, 0.05, 0.08, 0.1], spread: 0, thumb: 0.15, thumbAcross: 0});
    });
  });
  // the right fist straight up, far from the body; chest up
  const fist = pr(t, FIST[0], FIST[1], 'power2.out');
  rig.rotateRig('Spine1', qX(-0.08 * pr(t, FIST[0], FIST[1])));
  blendTo(rig, Math.min(1, fist), () => {
    const sh = rig.joint('RightArm');
    // ~20 cm out from the head, the forearm and the fist in one straight line (wrist not bent)
    const tgt = sh.clone().add(v3(-0.13, 0.56, 0.02));
    const fUp = tgt.clone().sub(rig.joint('RightForeArm')).normalize();
    reach(rig, 'Right', tgt, fUp, orth(v3(0.2, 0, 1), fUp), 0.95, v3(-1, 0, -0.3));
    rig.clampWrist('Right', 4);
    rig.handShape('Right', {curl: [1.35, 1.4, 1.45, 1.45], spread: 0, thumb: 0.8, thumbAcross: 0.9});
  });
  const look = win(t, KG[0] + 0.1, STEP_OFF[0], 0.25);
  rig.look(0, lerp(-0.05, 0.62, look) - 0.06 * pr(t, FIST[0], FIST[1]));
  // the crown: on his head from the same frame the fist goes up (pops in, settles)
  if (t >= CROWN[0]) {
    const k = pr(t, CROWN[0], CROWN[1], 'back.out(2.2)');
    const top = headTopPoint(rig);
    // fully visible on the first frame; only a small settle bounce afterwards
    out.crown = {pos: top.add(v3(0, 0.025 * (1 - Math.min(1, k)) - 0.012, 0)), quat: qY(0), o: 1};
  }
};

// ── props ──────────────────────────────────────────────────────────────
const stepMat = new THREE.MeshStandardMaterial({color: '#f4f2ec', roughness: 0.55});
const stepEdge = new THREE.MeshStandardMaterial({color: '#e1ddd2', roughness: 0.7});
/** step label: two lines ("WEEK" / "12") so it can be tall and readable on a phone */
const LABEL_AR = 360 / 256;
const labelTex = (txt: string, ar: boolean) =>
  canvasTex(`step2:${txt}:${ar && typeof document !== 'undefined' && document.fonts.check(`700 40px ${AR_FONT}`, 'ا') ? 1 : 0}`, 360, 256, (g) => {
    g.clearRect(0, 0, 360, 256);
    rrect(g, 4, 4, 352, 248, 44);
    g.fillStyle = LIME;
    g.fill();
    g.fillStyle = '#0a0a0a';
    const i = txt.lastIndexOf(' ');
    const lines = i > 0 ? [txt.slice(0, i), txt.slice(i + 1)] : [txt];
    let px = 112;
    const font = () => (ar ? `700 ${px}px ${AR_FONT}` : `900 ${px}px ${FONT}`);
    g.font = font();
    while (Math.max(...lines.map((l) => g.measureText(l).width)) > 320 && px > 40) {
      px -= 2;
      g.font = font();
    }
    g.direction = ar ? 'rtl' : 'ltr';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    lines.forEach((l, j) => g.fillText(l, 180, lines.length === 1 ? 132 : 76 + j * 108));
  });
/** the label of step k: on its front face, right-aligned on the step, clear of his legs (when he
 *  stands on the step below) */
const labelBox = (k: number) => {
  const legs = xAt(RIGHT_PX, spotZ(Math.max(1, k - 1))) + 0.205;
  const right = stairsX(k) + stepW(k) / 2 - 0.02;
  const h = k === 1 ? STEP_H - 0.026 : Math.min(STEP_H - 0.026, (right - legs) / LABEL_AR);
  const w = h * LABEL_AR;
  return {x: right - w / 2, y: stepTop(k) - 0.013 - h / 2, w, h};
};
/** 4 solid white steps straight back; the label on the front face of each, to the right of his path */
const Stairs: React.FC<{lang: Lang}> = ({lang}) => (
  <group>
    {[1, 2, 3, 4].map((k) => {
      const h = stepTop(k);
      const L = labelBox(k);
      return (
        <group key={k}>
          <mesh position={[stairsX(k), h / 2, stepZ(k)]} material={[stepEdge, stepEdge, stepMat, stepEdge, stepMat, stepEdge]} castShadow receiveShadow>
            <boxGeometry args={[stepW(k), h, stepDepth(k)]} />
          </mesh>
          <mesh position={[L.x, L.y, stepFront(k) + 0.002]}>
            <planeGeometry args={[L.w, L.h]} />
            <meshBasicMaterial map={labelTex(TEXT[lang].steps[k - 1], lang === 'dar')} transparent toneMapped={false} />
          </mesh>
        </group>
      );
    })}
  </group>
);

const bookTex = () =>
  canvasTex('book-cover', 512, 700, (g) => {
    g.fillStyle = '#c0392b';
    g.fillRect(0, 0, 512, 700);
    g.strokeStyle = '#ffd34d';
    g.lineWidth = 10;
    g.strokeRect(26, 26, 460, 648);
    g.fillStyle = '#ffffff';
    g.font = `800 112px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('PERFECT', 256, 290);
    g.fillText('DIET', 256, 420);
  });
/** the closed diet book (local x = across, y = up the cover, z = out of the front cover) */
const Book: React.FC<{f: Frame}> = ({f}) => {
  const tx = bookTex();
  if (!f) return null;
  const {w, l, th} = BOOK;
  return (
    <group position={f.pos.toArray()} quaternion={q4(f.quat)}>
      <mesh castShadow>
        <boxGeometry args={[w, l, th]} />
        <meshStandardMaterial color="#a8301f" roughness={0.6} />
      </mesh>
      <mesh position={[0.004, 0, 0]}>
        <boxGeometry args={[w - 0.01, l - 0.012, th - 0.008]} />
        <meshStandardMaterial color="#fbf8ef" roughness={0.85} />
      </mesh>
      <mesh position={[0, 0, th / 2 + 0.0008]}>
        <planeGeometry args={[w, l]} />
        <meshStandardMaterial map={tx} roughness={0.6} />
      </mesh>
    </group>
  );
};

const bagTex = () =>
  canvasTex('chips', 300, 420, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, 420);
    gr.addColorStop(0, '#ffcf2e');
    gr.addColorStop(1, '#f39c12');
    g.fillStyle = gr;
    g.fillRect(0, 0, 300, 420);
    g.fillStyle = '#d62828';
    g.beginPath();
    g.ellipse(150, 200, 125, 80, -0.15, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ffffff';
    g.font = `800 78px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('CHIPS', 150, 204);
    g.fillStyle = '#f7d774';
    for (const [x, y] of [[70, 330], [150, 350], [230, 325]]) {
      g.beginPath();
      g.ellipse(x, y, 34, 24, 0.4, 0, Math.PI * 2);
      g.fill();
    }
  });
/** blue plastic café chair: seat, four legs, a backrest */
const Chair: React.FC = () => {
  const mat = useMemo(() => new THREE.MeshStandardMaterial({color: CHAIR.color, roughness: 0.45, metalness: 0}), []);
  const c = seatHips();
  const {seat: T, w, d, back} = CHAIR;
  return (
    <group position={[c.x, 0, c.z - 0.03]} rotation={[0, L_YAW, 0]}>
      <mesh position={[0, T - 0.018, 0]} material={mat} castShadow receiveShadow>
        <boxGeometry args={[w, 0.036, d]} />
      </mesh>
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <mesh key={`${sx}${sz}`} position={[sx * (w / 2 - 0.03), (T - 0.03) / 2, sz * (d / 2 - 0.03)]} rotation={[sz * 0.06, 0, -sx * 0.06]} material={mat} castShadow>
            <cylinderGeometry args={[0.016, 0.02, T - 0.03, 12]} />
          </mesh>
        )),
      )}
      <group position={[0, T, -d / 2 + 0.02]} rotation={[-0.14, 0, 0]}>
        {[-1, 1].map((sx) => (
          <mesh key={sx} position={[sx * (w / 2 - 0.03), back / 2, 0]} material={mat} castShadow>
            <boxGeometry args={[0.035, back, 0.03]} />
          </mesh>
        ))}
        <mesh position={[0, back - 0.09, 0]} material={mat} castShadow>
          <boxGeometry args={[w, 0.16, 0.026]} />
        </mesh>
      </group>
    </group>
  );
};

const ChipsBag: React.FC = () => {
  const tx = bagTex();
  const side = useMemo(() => new THREE.MeshStandardMaterial({color: '#f5b51e', roughness: 0.35, metalness: 0.2}), []);
  const front = useMemo(() => new THREE.MeshStandardMaterial({roughness: 0.35, metalness: 0.15}), []);
  front.map = tx;
  const {w, h, d} = BAG;
  return (
    <group position={[BAG_X, 0, BAG_Z]} rotation={[0, 0.12, 0]}>
      <mesh position={[0, h / 2, 0]} castShadow material={[side, side, side, side, front, side]}>
        <boxGeometry args={[w, h, d]} />
      </mesh>
      <mesh position={[0, h + 0.004, 0]}>
        <boxGeometry args={[w * 1.02, 0.008, d * 0.8]} />
        <meshStandardMaterial color="#3a2a10" roughness={0.9} />
      </mesh>
      {[-0.03, 0.02, 0.045].map((x, i) => (
        <mesh key={i} position={[x, h + 0.012, (i - 1) * 0.01]} rotation={[0.5 * i, 0.3, 0.4]} scale={[1, 0.25, 0.8]}>
          <sphereGeometry args={[0.018, 12, 8]} />
          <meshStandardMaterial color="#f2cf6b" roughness={0.6} />
        </mesh>
      ))}
    </group>
  );
};

/** the big white plate with chicken + rice (+ a little salad), local y = plate normal */
const Plate: React.FC<{f: Frame}> = ({f}) => {
  if (!f || f.o <= 0.01) return null;
  const R = PLATE.r;
  return (
    <group position={f.pos.toArray()} quaternion={q4(f.quat)} scale={f.o}>
      <mesh castShadow receiveShadow>
        <cylinderGeometry args={[R, R * 0.8, 0.016, 56]} />
        <meshStandardMaterial color="#ffffff" roughness={0.3} />
      </mesh>
      <mesh position={[0, 0.009, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[R - 0.025, 0.006, 8, 56]} />
        <meshStandardMaterial color="#f1f1ee" roughness={0.3} />
      </mesh>
      {/* rice */}
      <mesh position={[-0.07, 0.008, -0.03]} scale={[1.1, 0.45, 0.95]} castShadow>
        <sphereGeometry args={[0.085, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#f8f5ec" roughness={0.95} />
      </mesh>
      {/* chicken: two grilled breasts */}
      {[
        [0.075, -0.035, 0.4],
        [0.06, 0.075, -0.3],
      ].map(([x, z, r], i) => (
        <group key={i} position={[x, 0.024, z]} rotation={[0, r, 0]}>
          <mesh scale={[1, 0.36, 0.6]} castShadow>
            <sphereGeometry args={[0.075, 20, 12]} />
            <meshStandardMaterial color="#d29a5c" roughness={0.6} />
          </mesh>
          {[-0.03, 0, 0.03].map((gx) => (
            <mesh key={gx} position={[gx, 0.026, 0]} rotation={[0, 0.5, 0]}>
              <boxGeometry args={[0.008, 0.004, 0.07]} />
              <meshStandardMaterial color="#7a4a22" roughness={0.8} />
            </mesh>
          ))}
        </group>
      ))}
      {/* a few green leaves */}
      {[[-0.13, 0.1], [-0.1, 0.13], [-0.15, 0.06]].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.016, z]} rotation={[0, i, 0]} scale={[1, 0.35, 0.7]}>
          <sphereGeometry args={[0.028, 12, 8]} />
          <meshStandardMaterial color="#5fae3a" roughness={0.7} />
        </mesh>
      ))}
    </group>
  );
};
/** fork, local y = along the handle toward the tines; a bite of chicken (1) or rice (2) on the tines */
const Fork: React.FC<{f: Out['fork']}> = ({f}) => {
  if (!f || f.o <= 0.01) return null;
  const mat = <meshStandardMaterial color="#e3e7ec" roughness={0.25} metalness={0.6} />;
  return (
    <group position={f.pos.toArray()} quaternion={q4(f.quat)} scale={f.o}>
      <mesh position={[0, -0.02, 0]} castShadow>
        <boxGeometry args={[0.016, 0.13, 0.005]} />
        {mat}
      </mesh>
      <mesh position={[0, 0.045, 0]}>
        <boxGeometry args={[0.03, 0.018, 0.005]} />
        {mat}
      </mesh>
      {[-0.012, -0.004, 0.004, 0.012].map((x) => (
        <mesh key={x} position={[x, 0.07, 0]}>
          <boxGeometry args={[0.004, 0.04, 0.004]} />
          {mat}
        </mesh>
      ))}
      {f.food ? (
        <mesh position={[0, 0.07, 0.006]} scale={[1, 0.8, 0.7]}>
          <sphereGeometry args={[0.018, 14, 10]} />
          <meshStandardMaterial color={f.food === 1 ? '#d29a5c' : '#f8f5ec'} roughness={0.7} />
        </mesh>
      ) : null}
    </group>
  );
};
const Dumbbell: React.FC<{f: Frame}> = ({f}) =>
  f && f.o > 0.01 ? (
    <group position={f.pos.toArray()} quaternion={q4(f.quat)} scale={f.o}>
      {/* local z = the bar */}
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.012, 0.012, DB.len, 12]} />
        <meshStandardMaterial color="#9aa1a8" roughness={0.3} metalness={0.8} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[0, 0, s * (DB.len / 2 - 0.035)]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[DB.r, DB.r, 0.06, 6]} />
          <meshStandardMaterial color="#1d2026" roughness={0.5} metalness={0.2} />
        </mesh>
      ))}
    </group>
  ) : null;

/** a black phone; the screen (−y face) is off */
const BlackPhone: React.FC<{f: Frame}> = ({f}) => {
  if (!f || f.o <= 0.01) return null;
  const {w, t: th, l} = PoseRig.PHONE;
  return (
    <group position={f.pos.toArray()} quaternion={q4(f.quat)} scale={f.o}>
      <mesh castShadow>
        <boxGeometry args={[w, th, l]} />
        <meshStandardMaterial color="#1b1d22" roughness={0.3} metalness={0.5} />
      </mesh>
      <mesh position={[0, -th / 2 - 0.0005, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[w - 0.006, l - 0.008]} />
        <meshStandardMaterial color="#050608" roughness={0.12} metalness={0.3} />
      </mesh>
    </group>
  );
};

/** bathroom scale on step 4: the display on its front edge shows -12kg once he stands on it */
const scaleTex = (on: boolean) =>
  canvasTex(`scale:${on ? 1 : 0}`, 384, 128, (g) => {
    g.fillStyle = '#0d1410';
    g.fillRect(0, 0, 384, 128);
    if (on) {
      g.fillStyle = '#7dff5a';
      g.font = `800 96px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('-12kg', 192, 70);
    }
  });
const BathScale: React.FC<{on: boolean}> = ({on}) => {
  const p = scalePos();
  const {w, h, d} = SCALE_B;
  return (
    <group position={p.toArray()}>
      <mesh castShadow receiveShadow>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial color="#f7f8fa" roughness={0.3} metalness={0.05} />
      </mesh>
      <mesh position={[0, h / 2 + 0.002, 0]}>
        <boxGeometry args={[w - 0.03, 0.004, d - 0.03]} />
        <meshStandardMaterial color="#dfe3e8" roughness={0.2} metalness={0.2} />
      </mesh>
      <mesh position={[0, 0, d / 2 + 0.001]}>
        <planeGeometry args={[0.3, 0.052]} />
        <meshBasicMaterial map={scaleTex(on)} toneMapped={false} />
      </mesh>
    </group>
  );
};
const gold = new THREE.MeshStandardMaterial({color: '#f5c518', roughness: 0.25, metalness: 0.85, emissive: '#5a3c00', emissiveIntensity: 0.35});
const Crown: React.FC<{f: Frame}> = ({f}) => {
  if (!f || f.o <= 0.01) return null;
  const r = 0.072;
  return (
    <group position={f.pos.toArray()} quaternion={q4(f.quat)} scale={f.o}>
      <mesh position={[0, 0.022, 0]} material={gold} castShadow>
        <cylinderGeometry args={[r, r * 0.95, 0.045, 40, 1, true]} />
      </mesh>
      {[0, 1, 2, 3, 4].map((i) => {
        const a = (i / 5) * Math.PI * 2 + Math.PI / 2;
        return (
          <group key={i} position={[Math.cos(a) * r * 0.97, 0.06, Math.sin(a) * r * 0.97]}>
            <mesh material={gold} castShadow>
              <coneGeometry args={[0.022, 0.05, 4]} />
            </mesh>
            <mesh position={[0, 0.03, 0]}>
              <sphereGeometry args={[0.009, 10, 8]} />
              <meshStandardMaterial color={i % 2 ? '#e63946' : '#4cc9f0'} roughness={0.2} metalness={0.3} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};

// ── light, ground, backdrop ────────────────────────────────────────────
const Lights: React.FC = () => {
  const target = useMemo(() => {
    const o = new THREE.Object3D();
    o.position.set(0.2, 1.0, 0);
    return o;
  }, []);
  return (
    <>
      <primitive object={target} />
      <hemisphereLight args={['#d6e9ff', '#e3c99c', 0.85]} />
      <directionalLight
        position={[0.5, 9, 4.5]}
        target={target}
        intensity={2.4}
        color="#fff0d4"
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-5}
        shadow-camera-right={5}
        shadow-camera-top={6}
        shadow-camera-bottom={-3}
        shadow-camera-near={0.5}
        shadow-camera-far={30}
        shadow-radius={6}
        shadow-bias={-0.0005}
        shadow-normalBias={0.03}
      />
      <directionalLight position={[0.3, 3, 9]} target={target} intensity={0.5} color="#fff4e4" />
    </>
  );
};
const ShadowCatcher: React.FC = () => (
  <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
    <planeGeometry args={[40, 40]} />
    <shadowMaterial transparent opacity={0.24} color="#5a3d1e" />
  </mesh>
);
const PLATE_HORIZON = 1154;
const PLATE_GATE_X = 586;
const Backdrop: React.FC = () => {
  const s = 1.45 * ZOOM;
  const tx = Math.min(0, Math.max(W - W * s, W / 2 - PLATE_GATE_X * s - CAM.x * 40));
  const ty = Math.min(0, Math.max(H - H * s, CAM.hz - PLATE_HORIZON * s));
  return (
    <AbsoluteFill style={{overflow: 'hidden', background: '#000'}}>
      <Img src={staticFile('reel-05/bg/day.jpg')} style={{position: 'absolute', left: 0, top: 0, width: W, height: H, transformOrigin: '0 0', transform: `translate(${tx}px, ${ty}px) scale(${s})`, filter: 'brightness(1.02)'}} />
    </AbsoluteFill>
  );
};

const Scene3D: React.FC<{t: number; lang: Lang}> = ({t, lang}) => {
  const outL: Out = {};
  const outR: Out = {};
  const dbFree = t < DB_FLY[0] ? [0, 1].map((i) => ({...dbOnStep2(i), o: 1})) : null;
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
      <CameraDriver />
      <Lights />
      <ShadowCatcher />
      <Stairs lang={lang} />
      <BathScale on={t >= CLIMB3[1] - 0.1} />
      <ChipsBag />
      <Chair />
      <PoseCoach key="left" accent={LIME} rim={0} rimClothes={false} position={[0, 0, 0]} rotationY={0} hideHands shorts={{...SHORTS, bottom: 0.34}} pose={(rig) => { poseLeft(rig, t, outL); outL.mitt = [mittData(rig, 'Left'), mittData(rig, 'Right')]; }} shirt={BRAND_SHIRT} logo="reel-05/goalcrush-logo.png" logoW={0.155} act={{}} fat={leftFat(t)} face={leftFace(t)}>
        <Slot get={() => outL} />
      </PoseCoach>
      <PoseCoach key="right" accent={LIME} rim={0} rimClothes={false} position={[0, 0, 0]} rotationY={0} hideHands shorts={SHORTS} pose={(rig) => { poseRight(rig, t, outR); outR.mitt = [mittData(rig, 'Left'), mittData(rig, 'Right')]; outR.legs = legTubes(rig, rightFat(t)); }} shirt={BRAND_SHIRT} logo="reel-05/goalcrush-logo.png" logoW={0.155} act={{}} fat={rightFat(t)} face={rightFace(t)}>
        <Slot get={() => outR} />
      </PoseCoach>
      {dbFree ? dbFree.map((f, i) => <Dumbbell key={i} f={f} />) : null}
    </ThreeCanvas>
  );
};
const Slot: React.FC<{get: () => Out}> = ({get}) => {
  const o = get();
  return (
    <>
      <Book f={o.book} />
      <BlackPhone f={o.phone} />
      <Plate f={o.plate} />
      <Fork f={o.fork} />
      {o.db ? o.db.map((f, i) => <Dumbbell key={i} f={f} />) : null}
      <Crown f={o.crown} />
      <Mittens hands={o.mitt} />
      <ShortsLegs tubes={o.legs} color={SHORTS.color} hem={SHORTS.band} />
    </>
  );
};

// ── 2D: the two labels, bubbles, nutrition, sweat, -12kg, I DID IT!, captions, CTA + phone mockup ──
const LABEL_TOP = 232;
const Label: React.FC<{text: readonly string[]; cx: number; bg: string; fg: string; ar?: boolean}> = ({text, cx, bg, fg, ar = false}) => (
  <div style={{position: 'absolute', top: LABEL_TOP, left: cx, transform: 'translateX(-50%)', padding: ar ? '10px 26px 10px' : '14px 26px 12px', borderRadius: 22, background: bg, color: fg, fontFamily: ar ? AR_FONT : reel.title, fontWeight: ar ? 700 : 800, fontSize: 46, lineHeight: ar ? 1.2 : 1.06, direction: ar ? 'rtl' : 'ltr', letterSpacing: '0.01em', textAlign: 'center', whiteSpace: 'nowrap', boxShadow: '0 6px 22px rgba(0,0,0,0.35)'}}>
    {text.map((ln) => (
      <div key={ln}>{ln}</div>
    ))}
  </div>
);
const Labels: React.FC<{lang: Lang}> = ({lang}) => (
  <>
    <Label text={TEXT[lang].left} cx={238} bg="#5d636b" fg="#ffffff" ar={lang === 'dar'} />
    <Label text={TEXT[lang].right} cx={865} bg={LIME} fg="#0a0a0a" ar={lang === 'dar'} />
  </>
);
const popIn = (t: number, a: number, b: number) => {
  const i = pr(t, a, a + 0.22, 'back.out(2)');
  const o = 1 - pr(t, b - 0.18, b, 'power1.in');
  return {s: i * (0.85 + 0.15 * o), o: Math.min(i, o)};
};
const BubbleBox: React.FC<{x: number; y: number; s: number; o: number; bg: string; fg: string; size: number; tail?: number; ar?: boolean; children: React.ReactNode}> = ({x, y, s, o, bg, fg, size, tail = 50, ar = false, children}) => (
  <div style={{position: 'absolute', left: x, top: y, transform: `translate(-50%, -100%) scale(${s})`, transformOrigin: `${tail}% 100%`, opacity: o}}>
    <div style={{position: 'relative', background: bg, color: fg, fontFamily: ar ? AR_FONT : reel.title, fontWeight: ar ? 700 : 800, direction: ar ? 'rtl' : 'ltr', fontSize: size, lineHeight: 1.08, textAlign: 'center', padding: '14px 28px 12px', borderRadius: 36, whiteSpace: 'nowrap', boxShadow: '0 6px 20px rgba(0,0,0,0.25)'}}>
      {children}
      <div style={{position: 'absolute', left: `${tail}%`, bottom: -20, marginLeft: -16, width: 0, height: 0, borderLeft: '16px solid transparent', borderRight: '16px solid transparent', borderTop: `24px solid ${bg}`}} />
    </div>
  </div>
);
/** LEFT's "Monday..." bubbles, over his head (inside the left zone) */
const LEFT_HEAD = () => toScreen(v3(LEFT_X - 0.02, 1.42, LEFT_Z));
const Bubble: React.FC<{t: number; lang: Lang}> = ({t, lang}) => {
  const b = BUBBLES.find((x) => t >= x.at[0] && t < x.at[1]);
  if (!b) return null;
  const {s, o} = popIn(t, b.at[0], b.at[1]);
  const h = LEFT_HEAD();
  return (
    <BubbleBox x={Math.min(Math.max(h.x, 200), 228)} y={h.y - 24} s={s} o={o} bg="#ffffff" fg="#14161a" size={44} tail={45} ar={lang === 'dar'}>
      {TEXT[lang].bubbles[b.text.startsWith('Next') ? 1 : 0]}
    </BubbleBox>
  );
};
/** WEEK 4: the food he logged, a green bubble over the phone (kept inside the right zone) */
const Nutri: React.FC<{t: number; lang: Lang}> = ({t, lang}) => {
  if (t < NUTRI[0] || t >= NUTRI[1]) return null;
  const {s, o} = popIn(t, NUTRI[0], NUTRI[1]);
  const p = toScreen(rel(baseOf(2), 0, -0.33, 1.68, 0.34));
  const [a, b] = TEXT[lang].nutri;
  return (
    <BubbleBox x={Math.max(p.x + 40, 795)} y={p.y - 10} s={s} o={o} bg={LIME} fg="#0a0a0a" size={42} tail={30} ar={lang === 'dar'}>
      <div>{a}</div>
      <div>{b}</div>
    </BubbleBox>
  );
};
const Sweat: React.FC<{t: number}> = ({t}) => {
  if (t < SWEAT[0] || t >= SWEAT[1]) return null;
  const k = pr(t, SWEAT[0], SWEAT[0] + 0.25, 'back.out(2)') * (1 - pr(t, SWEAT[1] - 0.2, SWEAT[1]));
  const p = toScreen(baseOf(3).add(v3(-0.13, 1.98, 0)));
  const bob = 6 * Math.sin(t * 5);
  return <div style={{position: 'absolute', left: p.x, top: p.y + bob, transform: `translate(-50%, -100%) scale(${k})`, fontSize: 62, fontFamily: '"Noto Color Emoji"'}}>💦</div>;
};
/** WEEK 12: the scale's reading, big, right under his feet (pointing up at the scale) */
const Kg: React.FC<{t: number}> = ({t}) => {
  if (t < KG[0] || t >= KG[1]) return null;
  const {s, o} = popIn(t, KG[0], KG[1]);
  const p = toScreen(scalePos().add(v3(0, -SCALE_B.h / 2, SCALE_B.d / 2)));
  return (
    <div style={{position: 'absolute', left: p.x - 40, top: p.y + 26, transform: `translate(-50%, 0) scale(${s})`, transformOrigin: '50% 0%', opacity: o}}>
      <div style={{position: 'relative', background: '#0d1410', border: `6px solid ${LIME}`, borderRadius: 26, padding: '10px 26px 6px', color: '#7dff5a', fontFamily: reel.title, fontWeight: 800, fontSize: 76, lineHeight: 1, boxShadow: '0 8px 24px rgba(0,0,0,0.35)', whiteSpace: 'nowrap'}}>
        -12kg
        <div style={{position: 'absolute', left: 'calc(50% + 40px)', top: -26, marginLeft: -18, width: 0, height: 0, borderLeft: '18px solid transparent', borderRight: '18px solid transparent', borderBottom: `20px solid ${LIME}`}} />
      </div>
    </div>
  );
};
const DidIt: React.FC<{t: number; lang: Lang}> = ({t, lang}) => {
  if (t < DID_IT[0]) return null;
  // fully visible on the WIN_AT frame (same frame as the fist + crown), then a small punch
  const s = 0.9 + 0.1 * pr(t, DID_IT[0], DID_IT[0] + 0.18, 'back.out(2)');
  const o = 1;
  // above the crown (below the STARTS TODAY tag): his face and the crown stay clear
  const p = toScreen(offScale().add(v3(0, 1.62, 0)));
  return (
    <BubbleBox x={Math.min(p.x + 95, 965)} y={p.y - 180} s={s} o={o} bg={LIME} fg="#0a0a0a" size={48} tail={22} ar={lang === 'dar'}>
      {TEXT[lang].didIt}
    </BubbleBox>
  );
};
/** the GoalCrushFit app on a phone (end screen), inside the left zone */
const Mockup: React.FC<{t: number}> = ({t}) => {
  if (t < MOCKUP_AT) return null;
  const k = pr(t, MOCKUP_AT, MOCKUP_AT + 0.4, 'back.out(1.4)');
  const box = {x: 70, y: 600, w: 290, h: 424};
  const row = (emoji: string, i: number) => (
    <div key={i} style={{display: 'flex', alignItems: 'center', gap: 18, background: '#1f2a14', borderRadius: 26, padding: '16px 18px', marginTop: 14}}>
      <div style={{fontSize: 60, lineHeight: 1, fontFamily: '"Noto Color Emoji"'}}>{emoji}</div>
      <div style={{flex: 1}}>
        <div style={{height: 14, borderRadius: 7, background: '#3d4a2e', width: '90%'}} />
        <div style={{height: 14, borderRadius: 7, background: '#3d4a2e', width: '62%', marginTop: 12}} />
      </div>
      <div style={{width: 52, height: 52, borderRadius: 26, background: LIME, color: '#0a0a0a', fontSize: 36, fontWeight: 900, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: reel.title}}>✓</div>
    </div>
  );
  return (
    <div style={{position: 'absolute', left: box.x, top: box.y, width: box.w, height: box.h, transform: `scale(${lerp(0.3, 1, k)})`, transformOrigin: '50% 100%', opacity: Math.min(1, k * 3), background: '#0d0f13', border: '10px solid #2a2e36', borderRadius: 48, boxShadow: '0 18px 50px rgba(0,0,0,0.45)', padding: '34px 22px', boxSizing: 'border-box'}}>
      <div style={{width: 90, height: 10, borderRadius: 5, background: '#2a2e36', margin: '-14px auto 22px'}} />
      <div style={{display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10}}>
        <Img src={staticFile('reel-05/goalcrush-logo.png')} style={{width: 46, height: 46, objectFit: 'contain'}} />
        <div style={{color: LIME, fontFamily: reel.title, fontWeight: 800, fontSize: 33, whiteSpace: 'nowrap'}}>GoalCrushFit</div>
      </div>
      {row('🍗', 0)}
      {row('🏋️', 1)}
    </div>
  );
};
/** captions + CTA: white text on a dark pill, centre top */
/** a little left of centre: the WEEK 12 fist (right) stays clear of the CTA */
const PILL_CX = 395;
const PILL_TOP = 382;
const Pills: React.FC<{t: number; lang: Lang}> = ({t, lang}) => {
  const p = CAPTIONS.find((x) => t >= x.at[0] && t < x.at[1]);
  if (!p) return null;
  const fin = p.at[0] <= 0 ? 1 : pr(t, p.at[0], p.at[0] + 0.15, 'none');
  const o = fin * (1 - pr(t, p.at[1] - 0.15, p.at[1], 'none'));
  const lines = TEXT[lang][p.key] as readonly Line[];
  const ar = lang === 'dar';
  const big = p.key === 'hook' || p.key === 'cta';
  const fo = p.key === 'cta' ? pr(t, FOLLOW_AT, FOLLOW_AT + 0.15, 'none') : 0;
  return (
    <div style={{position: 'absolute', top: PILL_TOP, left: PILL_CX, transform: 'translateX(-50%)', opacity: o, padding: '14px 30px 12px', borderRadius: 22, background: 'rgba(14,16,20,0.78)', color: '#ffffff', fontFamily: ar ? AR_FONT : reel.title, fontWeight: ar ? 700 : 800, lineHeight: ar ? 1.25 : 1.1, textAlign: 'center', whiteSpace: 'nowrap', direction: ar ? 'rtl' : 'ltr', boxShadow: '0 6px 22px rgba(0,0,0,0.3)'}}>
      {lines.map(([a, e], i) => (
        <div key={a} style={{fontSize: p.key === 'cta' ? (i === 0 ? 48 : 40) : big && i === 0 ? 54 : 44, color: big && i === 0 ? LIME : '#ffffff'}}>
          {a}
          {e ? <span style={{fontFamily: '"Noto Color Emoji"'}}>{e}</span> : null}
        </div>
      ))}
      {fo > 0 ? <div style={{opacity: fo, fontSize: 29, marginTop: 8, paddingTop: 8, borderTop: '2px solid rgba(255,255,255,0.18)', color: '#d9dde3'}}>{TEXT[lang].follow}</div> : null}
    </div>
  );
};

export const Reel07: React.FC<{lang?: Lang}> = ({lang = 'en'}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  return (
    <AbsoluteFill style={{background: '#000'}}>
      <Backdrop />
      <Scene3D t={t} lang={lang} />
      <Labels lang={lang} />
      <Bubble t={t} lang={lang} />
      <Nutri t={t} lang={lang} />
      <Sweat t={t} />
      <Kg t={t} />
      <DidIt t={t} lang={lang} />
      <Mockup t={t} />
      <Pills t={t} lang={lang} />
    </AbsoluteFill>
  );
};

export const Reel07Darija: React.FC = () => <Reel07 lang="dar" />;
