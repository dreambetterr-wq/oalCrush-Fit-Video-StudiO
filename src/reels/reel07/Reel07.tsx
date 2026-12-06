import {useThree} from '@react-three/fiber';
import {ThreeCanvas} from '@remotion/three';
import React, {useLayoutEffect, useMemo} from 'react';
import {AbsoluteFill, Img, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import * as THREE from 'three';
import {BODY} from '../../coach/coachAsset';
import {face, Face, mixFace} from '../../coach/face';
import {WALK_3MPH} from '../../coach/gait';
import {PoseRig} from '../../coach/poses';
import {reel} from '../kit';
import {PoseCoach} from '../which-one/PoseCoach';
import {Phone} from '../which-one/ReelWhichOne';
import {setupRig} from '../reel06/Reel06';
import {MittData, mittData, mittenRig, Mittens} from './mitten';
import {LegTube, legTubes, ShortsLegs} from './shortsLegs';
import {
  BAG_SPOT,
  BITE_DUR,
  BITES,
  BUBBLES,
  CAPTIONS,
  FOLLOW_AT,
  HOOK_ZOOM,
  REACT,
  REACT_ZOOM,
  CALLOUT,
  CHICKEN,
  CLIMB1,
  CLIMB2,
  CURLS,
  DB_DOWN,
  DB_SPOTS,
  DB_UP,
  LEFT_X,
  LEFT_Z,
  leftFat,
  LOOK_DOWN,
  N_CURLS,
  PHONE_UP,
  pr,
  rightFat,
  SECONDS,
  SPOTS,
  STEP_D,
  STEP_W,
  STEPS,
  stepTop,
  win,
} from './story';

export const REEL07_SECONDS = SECONDS;
export type Lang = 'en' | 'dar';
const AR_FONT = '"IBM Plex Sans Arabic", "Cairo", sans-serif';
type Line = readonly [string, string];
const TEXT = {
  en: {
    left: ['WAITING FOR', 'THE PERFECT PLAN'],
    right: ['STARTS', 'TODAY'],
    steps: ['DAY 1', 'WEEK 4', 'WEEK 12'],
    bubbles: ['Monday...', 'Next Monday...'],
    hook: [['Same goal.', ''], ['Two very different plans ', '👀']],
    lead: [['One waits for Monday...', ''], ['One starts TODAY ', '⚡']],
    loop1: [['Wait for WEEK 12 ', '👀']],
    loop2: [["He's not done yet...", '']],
    cta: [['Which one are you?', ''], ['Comment your type ', '👇']],
    follow: 'Follow GoalCrush Fit for more',
  },
  dar: {
    left: ['كيتسنى', 'البرنامج المثالي'],
    right: ['بدا', 'اليوم'],
    steps: ['النهار 1', 'السيمانة 4', 'السيمانة 12'],
    bubbles: ['الاثنين...', 'الاثنين الجاي...'],
    hook: [['نفس الهدف.', ''], ['جوج خطط مختالفين ', '👀']],
    lead: [['واحد كيتسنى الاثنين...', ''], ['والآخر بدا اليوم ', '⚡']],
    loop1: [['تسنى السيمانة 12 ', '👀']],
    loop2: [['باقي ما سالاش...', '']],
    cta: [['شكون فيهم نتا؟', ''], ['كتب نوعك فالكومنتير ', '👇']],
    follow: 'تابع GoalCrush Fit',
  },
} as const;
/** captions live in story.ts (CAPTIONS) */
const W = 1080;
const H = 1920;
const LIME = '#8BD23F';
const BRAND_SHIRT = '#121318';
const LEFT_SHIRT = '#5f6875';
/** G character: dark grey shorts (a separate piece from the black tee), hem just above the knee, waistband */
const RIGHT_SHORTS = {color: '#6a707a', band: '#3a3e45'};
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const qY = (a: number) => new THREE.Quaternion().setFromAxisAngle(v3(0, 1, 0), a);
const qX = (a: number) => new THREE.Quaternion().setFromAxisAngle(v3(1, 0, 0), a);
const UP = v3(0, 1, 0);
/** LEFT sits on a stool now: his head is this much higher than when he sat on the ground */
const LEFT_DY = 0.3;
const q4 = (q: THREE.Quaternion) => q.toArray() as [number, number, number, number];

// ── camera: locked, straight on ────────────────────────────────────────
const F = (W / 2) * (9.6 / 2.5);
type CamS = {x: number; y: number; z: number; hz: number};
export const CAM: CamS = {x: 0.25, y: 1.0, z: 4.9, hz: 1110};
/** lane point → screen px */
const toScreen = (p: THREE.Vector3) => ({x: W / 2 + (F * (p.x - CAM.x)) / (CAM.z - p.z), y: CAM.hz - (F * (p.y - CAM.y)) / (CAM.z - p.z)});
/** screen-space zoom: base pixel p → (p − c)·Z + T. A real lens zoom for the 3D (crisp), the plate follows */
type Zoom = {Z: number; cx: number; cy: number; tx: number; ty: number};
const zoomAt = (t: number): Zoom => {
  const h = 1 - pr(t, HOOK_ZOOM[0], HOOK_ZOOM[1], 'power2.out');
  if (h > 0) return {Z: 1 + 0.14 * h, cx: 560, cy: 1000, tx: 560, ty: 1000};
  const k = pr(t, REACT_ZOOM[0], REACT_ZOOM[1], 'power2.out') * (1 - pr(t, REACT_ZOOM[2], REACT_ZOOM[3], 'power2.inOut'));
  if (k <= 0) return {Z: 1, cx: 0, cy: 0, tx: 0, ty: 0};
  const face = toScreen(v3(LEFT_X + 0.03, 1.0 + LEFT_DY, LEFT_Z + 0.05));
  // the face moves toward the middle; the frame never shows past the plate's edges
  return {Z: 1 + 0.6 * k, cx: face.x, cy: face.y, tx: lerp(face.x, 340, k), ty: lerp(face.y, 1000, k)};
};
const CameraDriver: React.FC<{c: CamS; z: Zoom}> = ({c, z}) => {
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
    const oy = d > 0 ? 0 : 2 * Math.abs(d);
    camera.setViewOffset(W, fullH, -z.tx / z.Z + z.cx, oy - z.ty / z.Z + z.cy, W / z.Z, H / z.Z);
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
  chip?: Frame;
  scale?: Frame;
  chicken?: Frame;
  db?: [Frame, Frame];
  plan?: Frame;
  mitt?: MittData[];
  legs?: LegTube[];
};
const SIDE_POLE = {Left: v3(1, -0.7, -0.25), Right: v3(-1, -0.7, -0.25)};
const reach = (rig: PoseRig, side: 'Left' | 'Right', tgt: THREE.Vector3, f: THREE.Vector3, n: THREE.Vector3, grip = 0.25, pole?: THREE.Vector3) => {
  rig.limbIK(`${side}Arm`, `${side}ForeArm`, `${side}Hand`, tgt, pole ?? SIDE_POLE[side]);
  rig.orientPalm(side, f.clone().normalize(), n.clone().normalize());
  rig.handShape(side, {curl: [grip, grip + 0.05, grip + 0.1, grip + 0.15], spread: 0, thumb: 0.3});
};
const palm = (rig: PoseRig, side: 'Left' | 'Right') => {
  const pf = rig.palmFrame(side);
  const n = pf.n.clone().applyQuaternion(rig.bodyQ).normalize();
  const a = pf.across.clone().applyQuaternion(rig.bodyQ).normalize();
  const f = pf.f.clone().applyQuaternion(rig.bodyQ).normalize();
  const c = rig.joint(`${side}Hand`).lerp(rig.joint(`${side}HandMiddle1`), 0.6);
  return {c, n, a, f};
};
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
/** facing (lane) of a body yawed by `yaw` */
const fwdOf = (yaw: number) => v3(Math.sin(yaw), 0, Math.cos(yaw));
const leftOf = (yaw: number) => v3(Math.cos(yaw), 0, -Math.sin(yaw));
/** body-frame offset (x = his left, y = up, z = forward) → lane */
const rel = (base: THREE.Vector3, yaw: number, x: number, y: number, z: number) => base.clone().addScaledVector(leftOf(yaw), x).addScaledVector(fwdOf(yaw), z).add(v3(0, y, 0));

/** standing, yawed, then bent down by k (hips drop, chest forward), feet kept where they stood */
const standBent = (rig: PoseRig, t: number, at: THREE.Vector3, yaw: number, k: number) => {
  rig.standIdle(t, v3(0, 0, 0));
  rig.bodyQ.copy(qY(yaw));
  rig.bodyPos.copy(at);
  rig.root.updateMatrixWorld(true);
  if (k <= 0.001) return;
  const feet = (['Left', 'Right'] as const).map((s) => rig.joint(`${s}Foot`));
  const fw = fwdOf(yaw);
  rig.bodyPos.y -= 0.3 * k;
  rig.bodyPos.addScaledVector(fw, -0.08 * k);
  rig.bodyQ.copy(qY(yaw).multiply(qX(0.55 * k)));
  rig.root.updateMatrixWorld(true);
  (['Left', 'Right'] as const).forEach((s, i) => rig.limbIK(`${s}UpLeg`, `${s}Leg`, `${s}Foot`, feet[i], fw.clone().add(v3(0, 0.6, 0))));
  rig.rotateRig('Spine1', qX(0.25 * k));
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

/** a book frame: centre c, reader's right = `across` (unit), page tilt toward the face */
const bookFrame = (c: THREE.Vector3, yaw: number, tilt: number) => {
  const across = leftOf(yaw).negate(); // reader's right
  const upPage = fwdOf(yaw).multiplyScalar(Math.cos(tilt)).add(v3(0, Math.sin(tilt), 0)); // top edge of the page
  const n = new THREE.Vector3().crossVectors(across, upPage).normalize(); // out of the pages, toward the face
  const z = new THREE.Vector3().crossVectors(across, n).normalize();
  return {pos: c, quat: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(across, n, z)), across, n, upPage};
};
const BOOK = {w: 0.2, l: 0.28, cover: 0.014, pages: 0.03};

// ── LEFT: sits at the bottom of the stairs all reel: book on his knees, phone in his right hand,
//    one chip at a time from the bag on the step with his left hand ──
const phoneHand = (rig: PoseRig, ph: THREE.Vector3, yaw: number) => {
  const head = rig.joint('Head').add(v3(0, 0.06, 0));
  const lat = leftOf(yaw);
  const nP = head.clone().sub(ph).normalize();
  const fRaw = lat.clone().multiplyScalar(1).add(v3(0, 0.35, 0));
  const fP = fRaw.sub(nP.clone().multiplyScalar(fRaw.dot(nP))).normalize();
  const wrist = ph.clone().addScaledVector(fP, -0.075).addScaledVector(nP, -0.03);
  rig.limbIK('RightArm', 'RightForeArm', 'RightHand', wrist, lat.clone().multiplyScalar(-1).add(v3(0, -0.7, -0.25)));
  rig.orientPalm('Right', fP, nP);
  rig.clampWrist('Right', 30);
  return rig.holdPhone('Right');
};
const L_YAW = 0.16;
/** the low plastic café stool LEFT sits on */
const STOOL = {top: 0.37, r: 0.17, color: '#2f74d0'};
/** hips joint above the seat */
const HIP_UP = 0.085;
const LAP_UP = 0.095;
const STOOL_FEET = {x: 0.17, z: 0.4};
const stoolHips = () => v3(LEFT_X, STOOL.top + HIP_UP, LEFT_Z);
const BAG = {w: 0.15, h: 0.21, d: 0.06};
const bagTop = () => v3(BAG_SPOT.x, stepTop(1) + BAG.h + 0.005, BAG_SPOT.z);
/** progress of the current bite (0 when not eating) */
const biteOf = (t: number) => {
  for (const b of BITES) if (t >= b && t < b + BITE_DUR) return (t - b) / BITE_DUR;
  return -1;
};
const poseLeft = (rig: PoseRig, t: number, out: Out) => {
  setupRig(rig, leftFat(t));
  mittenRig(rig);
  const at = v3(LEFT_X, 0, LEFT_Z);
  const yaw = L_YAW;
  const fw = fwdOf(yaw);
  const lat = leftOf(yaw);
  // on a low plastic café stool: hips over the seat, a slight slouch forward
  const H0 = stoolHips();
  rig.sitChair(t, {}, H0);
  const qb = qY(yaw).multiply(qX(0.17));
  rig.bodyQ.copy(qb);
  rig.bodyPos.copy(H0).sub(rig.restPositions.Hips.clone().applyQuaternion(qb));
  rig.root.updateMatrixWorld(true);
  // knees ~90°, shins upright, both feet flat on the ground, legs apart and straight ahead
  const ankleY = rig.restPositions.LeftFoot.y;
  for (const [side, sg] of [['Left', 1], ['Right', -1]] as const) {
    const foot = H0.clone().addScaledVector(lat, sg * STOOL_FEET.x).addScaledVector(fw, STOOL_FEET.z).setY(ankleY);
    rig.limbIK(`${side}UpLeg`, `${side}Leg`, `${side}Foot`, foot, fw.clone().add(v3(0, 0.45, 0)).addScaledVector(lat, sg * 0.12));
    const R = rig.restPositions;
    const toe = R[`${side}ToeBase`].clone().sub(R[`${side}Foot`]).applyQuaternion(qY(yaw));
    rig.aim(`${side}Foot`, `${side}ToeBase`, rig.dirToRig(toe));
  }
  // the open book stands on his lap (bottom edge on the thighs), tilted back toward his face
  const knees = rig.joint('LeftLeg').lerp(rig.joint('RightLeg'), 0.5);
  const hips = rig.joint('Hips');
  const tilt = 1.15;
  const upPage = fw.clone().multiplyScalar(Math.cos(tilt)).add(v3(0, Math.sin(tilt), 0));
  const bottom = hips.clone().lerp(knees, 0.62).add(v3(0, LAP_UP, 0)).addScaledVector(lat, 0.02);
  const b = bookFrame(bottom.clone().addScaledVector(upPage, BOOK.l / 2), yaw, tilt);
  out.book = {pos: b.pos, quat: b.quat, o: 1};
  // phone in the right hand, to the right of the book
  const ph = H0.clone().addScaledVector(fw, 0.34).addScaledVector(lat, -0.25).add(v3(0, 0.36, 0));
  const phone = phoneHand(rig, ph, yaw);
  out.phone = {pos: phone.pos, quat: phone.quat, o: 1};
  // left hand: holds the book by its left edge (fingers flat on the cover, thumb over the edge on the
  // page), or fetches a chip
  // outer edge of the left half (the halves open in a shallow V): x along the cover, n out of the pages
  const edge = b.pos.clone().addScaledVector(b.across, -BOOK.w * Math.cos(0.12)).addScaledVector(b.n, BOOK.w * Math.sin(0.12));
  const bookGrip = () => {
    const palmC = edge.clone().addScaledVector(b.across, 0.035).addScaledVector(b.n, -(BOOK.cover + 0.019)).addScaledVector(b.upPage, -0.01);
    const f = b.across.clone().addScaledVector(b.upPage, 0.35).normalize();
    reach(rig, 'Left', palmC.clone().addScaledVector(f, -0.05), f, b.n, 0.08, lat.clone().add(v3(0, -0.8, 0)).addScaledVector(fw, -0.3));
    rig.handShape('Left', {curl: [0.1, 0.1, 0.12, 0.14], spread: 0, thumb: 0.2, thumbAcross: 0});
    const tip = edge.clone().addScaledVector(b.across, 0.03).addScaledVector(b.n, BOOK.pages + 0.012).addScaledVector(b.upPage, 0.005);
    rig.limbIK('LeftHandThumb1', 'LeftHandThumb2', 'LeftHandThumb3', tip, b.n.clone().multiplyScalar(0.6).addScaledVector(b.across, -1).add(v3(0, 0.3, 0)));
  };
  bookGrip();
  const u = biteOf(t);
  let look = {yaw: -0.18, pitch: -0.55}; // at the phone
  const toBook = win(t, 0.2, 1.4, 0.3) + win(t, 3.2, 4.0, 0.3) + win(t, 8.3, 9.1, 0.3) + win(t, 11.0, 11.7, 0.3);
  look = {yaw: lerp(look.yaw, 0.12, toBook), pitch: lerp(look.pitch, -0.35, toBook)};
  if (u >= 0) {
    const mouth = mouthPoint(rig);
    const top = bagTop();
    const inBag = top.clone().add(v3(0, -0.06, 0));
    const atMouth = mouth.clone().add(v3(0.03, -0.035, 0.06));
    // 0–.28 into the bag · .28–.55 up to the mouth · .55–.7 bite · .7–1 back on the book
    let p: THREE.Vector3;
    if (u < 0.28) p = edge.clone().lerp(top.clone().add(v3(0, 0.05, 0)), pr(u, 0, 0.2, 'sine.inOut')).lerp(inBag, pr(u, 0.18, 0.28, 'sine.inOut'));
    else if (u < 0.55) {
      const k = pr(u, 0.28, 0.55, 'sine.inOut');
      p = inBag.clone().lerp(atMouth, k);
      p.y += 0.06 * Math.sin(Math.PI * k);
    } else if (u < 0.7) p = atMouth.clone();
    else p = atMouth.clone().lerp(edge, pr(u, 0.7, 1, 'sine.inOut'));
    const w = u < 0.08 ? pr(u, 0, 0.08) : u > 0.92 ? 1 - pr(u, 0.92, 1) : 1;
    const nearMouth = pr(u, 0.3, 0.5) * (1 - pr(u, 0.7, 0.85));
    const f = v3(0, -1, 0).lerp(v3(-0.5, 0.6, -0.3), nearMouth);
    const n = lat.clone().negate().lerp(v3(-0.3, -0.2, -1), nearMouth);
    blendTo(rig, w, () => reach(rig, 'Left', p, f, n, 0.55));
    // the chip: in the fingers from the bag to the bite
    if (u > 0.22 && u < 0.64) {
      const pl = palm(rig, 'Left');
      const tip = rig.joint('LeftHandIndex2').lerp(rig.joint('LeftHandThumb3'), 0.5);
      out.chip = {pos: tip.addScaledVector(pl.f, 0.012), quat: new THREE.Quaternion().setFromUnitVectors(UP, pl.n), o: 1};
    }
    const lookBag = pr(u, 0.02, 0.15) * (1 - pr(u, 0.25, 0.35));
    look = {yaw: lerp(look.yaw, 0.55, lookBag), pitch: lerp(look.pitch, -0.2, lookBag)};
    look = {yaw: lerp(look.yaw, 0, nearMouth), pitch: lerp(look.pitch, 0.05, nearMouth)};
  }
  // BODY 3: he finally looks up at WEEK 12 — jaw drop
  const rk = pr(t, REACT[0], REACT[0] + 0.2, 'sine.inOut') * (1 - pr(t, REACT[1] - 0.25, REACT[1], 'sine.inOut'));
  if (rk > 0) {
    look = {yaw: lerp(look.yaw, 0.3, rk), pitch: lerp(look.pitch, -1.15, rk)};
  }
  rig.look(look.yaw, look.pitch);
};

// ── RIGHT ──────────────────────────────────────────────────────────────
const baseOf = (k: number) => v3(SPOTS[k - 1].x, stepTop(k), SPOTS[k - 1].z);
/** DAY 1: a small kitchen table on step 1, beside him (his left); he faces it a little, then turns back */
const TABLE = {x: 0.635, z: 0.4, h: 0.86, w: 0.17, d: 0.24};
const tableTop = () => v3(TABLE.x, stepTop(1) + TABLE.h, TABLE.z);
const DAY1_YAW = 0.95;
const TURN_BACK = [3.5, 4.35] as const;
/** he leans over the low table */
const DAY1_BEND = 0.08;
const scaleOnTable = () => ({pos: tableTop().add(v3(0.005, SCALE.h / 2, 0.035)), quat: qY(DAY1_YAW)});
/** the chicken lies on the plate from the moment he lets go of it */
const chickenOnPlate = () => ({pos: scaleOnTable().pos.clone().add(v3(-0.01, SCALE.h / 2 + 0.03, 0.01)), quat: qY(0.55)});
const dbSpot = (i: number) => v3(DB_SPOTS[i].x, stepTop(3) + DB.r, DB_SPOTS[i].z);
const SCALE = {w: 0.17, h: 0.045, d: 0.15};
const PLAN_AT = {x: -0.18, y: 1.3, z: 0.36};
const DB = {r: 0.045, len: 0.26};
/** turn around (yaw → π − a), bend, reach behind; returns the phase pieces */
const turnPhase = (u: number) => ({
  yawK: pr(u, 0, 0.32, 'sine.inOut') * (1 - pr(u, 0.68, 1, 'sine.inOut')),
  bend: pr(u, 0.2, 0.42, 'sine.inOut') * (1 - pr(u, 0.58, 0.8, 'sine.inOut')),
});
const climb = (rig: PoseRig, t: number, from: THREE.Vector3, to: THREE.Vector3, a: number, b: number, via?: THREE.Vector3) => {
  const c = pr(t, a, b, 'sine.inOut');
  // a curved path through `via` (around the DAY 1 table), else straight
  const pos = via ? from.clone().multiplyScalar((1 - c) ** 2).addScaledVector(via, 2 * c * (1 - c)).addScaledVector(to, c * c) : from.clone().lerp(to, c);
  pos.y = lerp(from.y, to.y, pr(t, a + 0.1 * (b - a), b - 0.25 * (b - a), 'sine.inOut')) + 0.06 * Math.sin(Math.PI * c);
  const yaw = 1.25 * pr(t, a, a + 0.25 * (b - a), 'sine.inOut') * (1 - pr(t, b - 0.3 * (b - a), b, 'sine.inOut'));
  standBent(rig, t, pos, yaw, 0);
  const s = rig.snapshot();
  rig.poseGait(t * 1.4, WALK_3MPH, 0, 0);
  rig.bodyPos.copy(pos);
  rig.bodyQ.copy(qY(yaw));
  rig.root.updateMatrixWorld(true);
  const g = rig.snapshot();
  rig.blend(s, g, Math.sin(Math.PI * c));
};
const poseRight = (rig: PoseRig, t: number, out: Out) => {
  setupRig(rig, rightFat(t));
  mittenRig(rig);
  // ── DAY 1 · step 1: the scale stands on a small table beside him; his left hand rests flat on the
  //    table, the right hand lays the chicken on the plate; then he turns back to the stairs
  if (t < CLIMB1[0]) {
    const base = baseOf(1);
    const turnBack = pr(t, TURN_BACK[0], TURN_BACK[1], 'sine.inOut');
    const yaw = DAY1_YAW * (1 - turnBack);
    standBent(rig, t, base, yaw, DAY1_BEND * (1 - turnBack));
    const fw = fwdOf(yaw);
    const lat = leftOf(yaw);
    // left hand flat on the table top, near its front-left corner, fingers pointing across the table
    const fL = fw.clone().addScaledVector(lat, 0.45).normalize();
    const palmL = tableTop().add(v3(-TABLE.w / 2 + 0.06, 0.017, -TABLE.d / 2 + 0.05));
    blendTo(rig, 1 - turnBack, () => {
      reach(rig, 'Left', palmL.clone().addScaledVector(fL, -0.045), fL, v3(0, -1, 0), 0.05, v3(1, -0.4, -0.6));
      rig.handShape('Left', {curl: [0.08, 0.08, 0.1, 0.12], spread: 0, thumb: 0.1, thumbAcross: 0});
    });
    // the chicken: in a C-grip from the side (palm toward it, fingers wrapped round), then on the plate
    const plate = scaleOnTable().pos.clone().add(v3(0, SCALE.h / 2 + 0.03, 0));
    const fC = fw.clone().add(v3(0, -0.25, 0)).addScaledVector(lat, 0.15).normalize();
    const nC = lat.clone().addScaledVector(fw, -0.15).normalize();
    const grabChicken = (c: THREE.Vector3, grip: number) => {
      reach(rig, 'Right', c.clone().addScaledVector(nC, -0.035).addScaledVector(fC, -0.075), fC, nC, grip, lat.clone().negate().add(v3(0, -0.8, -0.2)));
      rig.handShape('Right', {curl: [grip, grip + 0.04, grip + 0.06, grip + 0.08], spread: 0, thumb: 0.5, thumbAcross: 0.35});
    };
    if (t < CHICKEN[1] - 0.25) {
      const startC = rel(base, yaw, -0.12, 1.2, 0.46);
      const k = pr(t, CHICKEN[0], CHICKEN[1] - 0.25, 'sine.inOut');
      const cp = startC.clone().lerp(plate.clone().add(v3(0, 0.02, 0)), k);
      cp.y += 0.08 * Math.sin(Math.PI * k);
      grabChicken(cp, 0.68);
      const pr2 = palm(rig, 'Right');
      out.chicken = {pos: pr2.c.clone().addScaledVector(pr2.n, 0.03), quat: qY(0.4), o: 1};
    } else {
      const off = 1 - pr(t, CHICKEN[1] - 0.25, CHICKEN[1] + 0.3, 'sine.inOut');
      blendTo(rig, off, () => grabChicken(plate.clone().add(v3(0, 0.02, 0)), 0.2));
    }
    const lookScale = win(t, 0.5, 3.3, 0.35);
    rig.look(0.1 * lookScale, 0.15 + 0.5 * lookScale);
    return;
  }
  // ── climb to step 2
  if (t < CLIMB1[1]) {
    climb(rig, t, baseOf(1), baseOf(2), CLIMB1[0], CLIMB1[1], v3(0.36, 0, 0.0));
    return;
  }
  // ── WEEK 4 · step 2: dumbbells from step 3 (behind him), 4 curls, back on step 3
  if (t < CLIMB2[0]) {
    const base = baseOf(2);
    const inUp = t >= DB_UP[0] && t < DB_UP[1];
    const inDown = t >= DB_DOWN[0] && t < DB_DOWN[1];
    const u = inUp ? (t - DB_UP[0]) / (DB_UP[1] - DB_UP[0]) : inDown ? (t - DB_DOWN[0]) / (DB_DOWN[1] - DB_DOWN[0]) : 0;
    const {yawK, bend} = turnPhase(u);
    const yaw = (inUp || inDown ? yawK : 0) * Math.PI * 0.96;
    const bk = inUp || inDown ? bend : 0;
    standBent(rig, t, base, yaw, 0.7 * bk);
    const holding = (t >= DB_UP[0] + 0.5 * (DB_UP[1] - DB_UP[0]) && t < DB_DOWN[0] + 0.5 * (DB_DOWN[1] - DB_DOWN[0]));
    const carry = inUp ? pr(u, 0.5, 1) : inDown ? 1 - pr(u, 0, 0.5) : holding ? 1 : 0;
    // curl angle (both arms together)
    let th = 0.15;
    if (t >= CURLS[0] && t < CURLS[1]) {
      const c = ((t - CURLS[0]) / (CURLS[1] - CURLS[0])) * N_CURLS;
      th = 0.15 + 2.05 * Math.sin(Math.PI * (c % 1)) ** 1.3;
    }
    const fw = fwdOf(yaw);
    const sides = ['Left', 'Right'] as const;
    const dbs: Frame[] = [];
    const hands = rig.snapshot();
    sides.forEach((side, i) => {
      const s = side === 'Left' ? 1 : -1;
      const sh = rig.joint(`${side}Arm`);
      const elbow = sh.clone().add(v3(0, -0.28, 0)).addScaledVector(leftOf(yaw), s * 0.04).addScaledVector(fw, 0.02);
      const d = UP.clone().multiplyScalar(-Math.cos(th)).addScaledVector(fw, Math.sin(th));
      const nrm = fw.clone().multiplyScalar(Math.cos(th)).addScaledVector(UP, Math.sin(th));
      const curlTgt = elbow.clone().addScaledVector(d, 0.25);
      // the dumbbell on step 3 (i: 0 = his left one when facing it)
      const spot = dbSpot(side === 'Left' ? 1 : 0);
      const grabTgt = spot.clone().add(v3(0, 0.035, 0));
      const reachW = (inUp || inDown) ? pr(u, 0.15, 0.4) * (1 - pr(u, 0.62, 0.9)) : 0;
      const tgt = curlTgt.clone().lerp(grabTgt, reachW);
      const f = d.clone().lerp(v3(0, -1, 0).addScaledVector(fw, 0.3), reachW);
      const n = nrm.clone().lerp(v3(0, -0.2, 0).addScaledVector(fw, -1), reachW);
      const w = holding || inUp || inDown ? 1 : 0;
      if (w > 0) reach(rig, side, tgt, f, n, carry > 0.5 ? 0.85 : 0.35, fw.clone().multiplyScalar(-1).add(v3(s * 0.4, -0.4, 0).applyQuaternion(qY(yaw))));
      if (carry > 0.5) {
        const pl = palm(rig, side);
        dbs[i] = {pos: pl.c.clone().addScaledVector(pl.n, 0.035), quat: new THREE.Quaternion().setFromUnitVectors(v3(1, 0, 0), pl.a), o: 1};
      } else dbs[i] = {pos: spot, quat: qY(Math.PI / 2), o: 1};
    });
    void hands;
    out.db = [dbs[0], dbs[1]];
    rig.look(0, 0.1 + 0.5 * bk);
    return;
  }
  // ── climb to step 3
  if (t < CLIMB2[1]) {
    climb(rig, t, baseOf(2), baseOf(3), CLIMB2[0], CLIMB2[1]);
    return;
  }
  // ── WEEK 12 · the top: looks down at LEFT with a small smile, then shows his plan to the camera
  const base = baseOf(3);
  const ld = win(t, LOOK_DOWN[0], LOOK_DOWN[1], 0.4);
  const yaw = -0.3 * ld;
  standBent(rig, t, base, yaw, 0);
  const up = pr(t, PHONE_UP[0], PHONE_UP[1], 'sine.inOut');
  if (up > 0) {
    const from = rel(base, 0, -0.24, 0.95, 0.05);
    const to = rel(base, 0, PLAN_AT.x, PLAN_AT.y, PLAN_AT.z);
    const p = from.clone().lerp(to, up);
    p.z += 0.08 * Math.sin(Math.PI * up);
    // held like a phone you show someone: the phone lies on the palm (palm and screen toward the
    // camera), fingers across its back and curled round its far edge, the thumb over the near edge
    const fP = v3(0, -1, 0.25).lerp(v3(1, 0.45, 0.12), up).normalize();
    const nRaw = v3(1, 0, 0).lerp(v3(0.05, 0.1, 1), up);
    const nP = nRaw.sub(fP.clone().multiplyScalar(nRaw.dot(fP))).normalize();
    const wrist = p.clone().addScaledVector(fP, -0.075).addScaledVector(nP, -0.03);
    blendTo(rig, Math.min(1, up * 3), () => {
      rig.limbIK('RightArm', 'RightForeArm', 'RightHand', wrist, v3(-1, -0.7, -0.25));
      rig.orientPalm('Right', fP, nP);
      rig.clampWrist('Right', 35);
    });
    const ph = rig.holdPhone('Right');
    const s = pr(t, PHONE_UP[0], PHONE_UP[0] + 0.3);
    // its long side runs index → pinky (downward here): turn the screen image the right way up
    out.plan = {pos: ph.pos, quat: ph.quat.clone().multiply(qY(Math.PI)), o: s};
  }
  const toCam = pr(t, PHONE_UP[0] + 0.2, PHONE_UP[1]);
  rig.look(-0.35 * ld * (1 - toCam), (0.1 + 0.25 * ld) * (1 - toCam) - 0.05 * toCam);
};

// ── faces ──────────────────────────────────────────────────────────────
const READING = face({chub: 1, lid: 0.45, brow: 0.35, tilt: -0.3, smile: -0.1, lookY: -0.75, mouth: 0.05});
const BORED = face({chub: 1, lid: 0.55, brow: 0.5, tilt: -0.4, smile: -0.2, smirk: 0.3, lookY: -0.6, lookX: -0.2});
const CHEW = face({chub: 1, lid: 0.3, smile: 0.2, mouth: 0.35, blush: 0.2});
const SHOCK = face({chub: 1, lid: 0, brow: 1, tilt: -0.45, wide: 0.8, smile: -0.35, mouth: 0.7, lookY: 0.6, lookX: 0.55});
const DETERMINED = face({chub: 1, lid: 0.15, brow: -0.25, tilt: 0.3, smile: 0.35, mouth: 0.05, lookY: -0.5});
const EFFORT = face({lid: 0.25, brow: -0.6, tilt: 0.4, smile: 0.1, mouth: 0.25});
const PROUD_DOWN = face({lid: 0.25, brow: 0.3, smile: 0.75, smirk: 0.45, lookY: -0.55, lookX: -0.4});
const SHOW = face({lid: 0.1, brow: 0.25, smile: 0.95, happy: 0.6, mouth: 0.15});
const leftFace = (t: number): Face => {
  const c = leftFat(t);
  let x = mixFace({...READING, chub: c} as Face, {...BORED, chub: c} as Face, 0.5 + 0.5 * Math.sin(t * 0.9));
  const u = biteOf(t);
  if (u >= 0) {
    const chew = pr(u, 0.55, 0.65) * (1 - pr(u, 0.92, 1));
    x = mixFace(x, {...CHEW, chub: c, mouth: 0.1 + 0.3 * Math.abs(Math.sin(t * 14))} as Face, chew);
  }
  const rk = pr(t, REACT[0] + 0.05, REACT[0] + 0.25) * (1 - pr(t, REACT[1] - 0.25, REACT[1]));
  return mixFace(x, {...SHOCK, chub: c} as Face, rk);
};
const rightFace = (t: number): Face => {
  const f = rightFat(t);
  let x = {...DETERMINED, chub: f} as Face;
  x = mixFace(x, {...EFFORT, chub: f} as Face, win(t, CURLS[0], CURLS[1], 0.25));
  x = mixFace(x, PROUD_DOWN, win(t, LOOK_DOWN[0], LOOK_DOWN[1], 0.4));
  return mixFace(x, SHOW, pr(t, PHONE_UP[0] + 0.2, PHONE_UP[1]));
};

// ── props ──────────────────────────────────────────────────────────────
const stepMat = new THREE.MeshStandardMaterial({color: '#f4f2ec', roughness: 0.55});
const stepEdge = new THREE.MeshStandardMaterial({color: '#e1ddd2', roughness: 0.7});
const labelTex = (txt: string, ar: boolean) =>
  canvasTex(`step:${txt}:${ar && typeof document !== 'undefined' && document.fonts.check(`700 40px ${AR_FONT}`, 'ا') ? 1 : 0}`, 512, 160, (g) => {
    g.clearRect(0, 0, 512, 160);
    rrect(g, 6, 10, 500, 140, 44);
    g.fillStyle = LIME;
    g.fill();
    g.fillStyle = '#0a0a0a';
    g.font = ar ? `700 94px ${AR_FONT}` : `800 92px ${FONT}`;
    g.direction = ar ? 'rtl' : 'ltr';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(txt, 256, 86);
  });
/** 3 solid white steps; the label sits on the front face of each, just below its top */
const Stairs: React.FC<{lang: Lang}> = ({lang}) => (
  <group>
    {STEPS.map((s, i) => {
      const k = i + 1;
      const h = stepTop(k);
      const lw = 0.36;
      return (
        <group key={k}>
          <mesh position={[s.x, h / 2, s.z]} material={[stepEdge, stepEdge, stepMat, stepEdge, stepMat, stepEdge]} castShadow receiveShadow>
            <boxGeometry args={[STEP_W, h, STEP_D]} />
          </mesh>
          <mesh position={[s.x + (k === 2 ? 0.25 : k === 3 ? 0.21 : 0.13), h - 0.14, s.z + STEP_D / 2 + 0.002]}>
            <planeGeometry args={[lw, lw * (160 / 512)]} />
            <meshBasicMaterial map={labelTex(TEXT[lang].steps[i], lang === 'dar')} transparent toneMapped={false} />
          </mesh>
        </group>
      );
    })}
  </group>
);

const bookMats = {
  cover: new THREE.MeshStandardMaterial({color: '#c0392b', roughness: 0.6}),
  pages: new THREE.MeshStandardMaterial({color: '#fbf8ef', roughness: 0.85}),
};
const bookTitle = (half: number) => {
  const tx = canvasTex('book-title', 1024, 720, (g) => {
    g.fillStyle = '#c0392b';
    g.fillRect(0, 0, 1024, 720);
    g.translate(1024, 720);
    g.rotate(Math.PI);
    g.fillStyle = '#ffffff';
    g.font = `800 150px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('PERFECT', 512, 280);
    g.fillText('DIET', 512, 450);
    g.strokeStyle = '#ffd34d';
    g.lineWidth = 12;
    g.strokeRect(40, 40, 944, 640);
  });
  const c = tx.clone();
  c.needsUpdate = true;
  c.repeat.set(0.5, 1);
  c.offset.set(half, 0);
  return c;
};
/** the open diet book (local x = reader's right, y = out of the pages, z = toward the reader) */
const Book: React.FC<{f: Frame}> = ({f}) => {
  const titles = useMemo(() => [bookTitle(0), bookTitle(0.5)], [document.fonts.check('800 40px "Outfit"')]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!f) return null;
  const {w, l, cover, pages} = BOOK;
  const half = (s: number) => (
    <group rotation={[0, 0, s * 0.12]}>
      <mesh position={[s * w / 2, -cover / 2, 0]} material={bookMats.cover} castShadow>
        <boxGeometry args={[w, cover, l]} />
      </mesh>
      <mesh position={[s * w / 2, -cover - 0.0008, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[w, l]} />
        <meshStandardMaterial map={titles[s > 0 ? 1 : 0]} roughness={0.6} />
      </mesh>
      <mesh position={[s * (w / 2 - 0.006), pages / 2, 0]} material={bookMats.pages} castShadow>
        <boxGeometry args={[w - 0.012, pages, l - 0.012]} />
      </mesh>
    </group>
  );
  return (
    <group position={f.pos.toArray()} quaternion={q4(f.quat)}>
      {half(-1)}
      {half(1)}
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
/** low plastic café stool: round seat, four splayed legs */
const Stool: React.FC = () => {
  const mat = useMemo(() => new THREE.MeshStandardMaterial({color: STOOL.color, roughness: 0.45, metalness: 0}), []);
  const c = stoolHips();
  const T = STOOL.top;
  return (
    <group position={[c.x, 0, c.z]} rotation={[0, L_YAW, 0]}>
      <mesh position={[0, T - 0.016, 0]} material={mat} castShadow receiveShadow>
        <cylinderGeometry args={[STOOL.r, STOOL.r - 0.01, 0.032, 40]} />
      </mesh>
      <mesh position={[0, T - 0.04, 0]} material={mat} castShadow>
        <cylinderGeometry args={[STOOL.r - 0.025, STOOL.r - 0.03, 0.03, 40, 1, true]} />
      </mesh>
      {[0, 1, 2, 3].map((i) => {
        const a = Math.PI / 4 + (i * Math.PI) / 2;
        const top = v3(Math.cos(a) * 0.11, T - 0.04, Math.sin(a) * 0.11);
        const bot = v3(Math.cos(a) * 0.17, 0, Math.sin(a) * 0.17);
        const d = top.clone().sub(bot);
        return (
          <mesh key={i} position={bot.clone().lerp(top, 0.5)} quaternion={new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize())} material={mat} castShadow>
            <boxGeometry args={[0.03, d.length(), 0.045]} />
          </mesh>
        );
      })}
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
    <group position={[BAG_SPOT.x, stepTop(1), BAG_SPOT.z]} rotation={[0, 0.25, 0]}>
      <mesh position={[0, h / 2, 0]} castShadow material={[side, side, side, side, front, side]} scale={[1, 1, 1]}>
        <boxGeometry args={[w, h, d]} />
      </mesh>
      {/* the open top, a little wider, with a dark inside */}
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
const Chip: React.FC<{f: Frame}> = ({f}) =>
  f ? (
    <mesh position={f.pos.toArray()} quaternion={q4(f.quat)} scale={[1, 0.22, 0.8]}>
      <sphereGeometry args={[0.022, 12, 8]} />
      <meshStandardMaterial color="#f2cf6b" roughness={0.6} />
    </mesh>
  ) : null;

/** kitchen scale with a plate of rice; the LCD faces forward (+z) */
/** small wooden kitchen table (DAY 1) */
const SideTable: React.FC = () => {
  const wood = useMemo(() => new THREE.MeshStandardMaterial({color: '#b98552', roughness: 0.7}), []);
  const top = tableTop();
  const legH = TABLE.h - 0.03;
  return (
    <group position={[top.x, stepTop(1), top.z]}>
      <mesh position={[0, TABLE.h - 0.015, 0]} material={wood} castShadow receiveShadow>
        <boxGeometry args={[TABLE.w, 0.03, TABLE.d]} />
      </mesh>
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <mesh key={`${sx}${sz}`} position={[sx * (TABLE.w / 2 - 0.02), legH / 2, sz * (TABLE.d / 2 - 0.02)]} material={wood} castShadow>
            <boxGeometry args={[0.022, legH, 0.022]} />
          </mesh>
        )),
      )}
    </group>
  );
};

const KitchenScale: React.FC<{f: Frame}> = ({f}) => {
  if (!f) return null;
  const {w, h, d} = SCALE;
  return (
    <group position={f.pos.toArray()} quaternion={q4(f.quat)}>
      <mesh castShadow receiveShadow>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial color="#e9ecef" roughness={0.35} metalness={0.25} />
      </mesh>
      <mesh position={[0, h / 2 + 0.004, -0.01]}>
        <cylinderGeometry args={[0.08, 0.08, 0.008, 40]} />
        <meshStandardMaterial color="#b8c0c8" roughness={0.25} metalness={0.7} />
      </mesh>
      {/* LCD on the front edge */}
      <mesh position={[0, 0.002, d / 2 + 0.0015]}>
        <planeGeometry args={[0.16, 0.04]} />
        <meshBasicMaterial color="#c9e3a6" toneMapped={false} />
      </mesh>
      {/* plate + rice */}
      <mesh position={[0, h / 2 + 0.014, -0.01]} castShadow>
        <cylinderGeometry args={[0.1, 0.085, 0.014, 40]} />
        <meshStandardMaterial color="#ffffff" roughness={0.3} />
      </mesh>
      <mesh position={[0.035, h / 2 + 0.024, -0.015]} scale={[1, 0.55, 1]} castShadow>
        <sphereGeometry args={[0.048, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#f6f3ea" roughness={0.95} />
      </mesh>
    </group>
  );
};
const Chicken: React.FC<{f: Frame}> = ({f}) =>
  f ? (
    <group position={f.pos.toArray()} quaternion={q4(f.quat)}>
      <mesh scale={[1, 0.38, 0.62]} castShadow>
        <sphereGeometry args={[0.055, 20, 12]} />
        <meshStandardMaterial color="#d9a066" roughness={0.6} />
      </mesh>
      {[-0.02, 0, 0.02].map((x) => (
        <mesh key={x} position={[x, 0.019, 0]} rotation={[0, 0.5, 0]}>
          <boxGeometry args={[0.006, 0.003, 0.05]} />
          <meshStandardMaterial color="#7a4a22" roughness={0.8} />
        </mesh>
      ))}
    </group>
  ) : null;
const Dumbbell: React.FC<{f: Frame}> = ({f}) =>
  f ? (
    <group position={f.pos.toArray()} quaternion={q4(f.quat)}>
      <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.012, 0.012, DB.len, 12]} />
        <meshStandardMaterial color="#9aa1a8" roughness={0.3} metalness={0.8} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (DB.len / 2 - 0.035), 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[DB.r, DB.r, 0.06, 6]} />
          <meshStandardMaterial color="#1d2026" roughness={0.5} metalness={0.2} />
        </mesh>
      ))}
    </group>
  ) : null;

/** the GoalCrush Fit plan screen (portrait), drawn upside-down-safe for the phone's −y face */
const planTex = () =>
  canvasTex('plan', 390, 780, (g) => {
    g.translate(390, 780);
    g.rotate(Math.PI);
    g.fillStyle = '#0d0f13';
    g.fillRect(0, 0, 390, 780);
    g.fillStyle = LIME;
    g.font = `800 50px ${FONT}`;
    g.textAlign = 'center';
    g.fillText('GoalCrush Fit', 195, 92);
    for (const [y, c] of [[150, '#1f2a14'], [440, '#1f2a14']] as const) {
      rrect(g, 28, y, 334, 250, 30);
      g.fillStyle = c;
      g.fill();
    }
    g.font = '120px "Noto Color Emoji"';
    g.fillText('🍗', 140, 320);
    g.fillText('🏋️', 140, 610);
    g.fillStyle = LIME;
    for (const y of [235, 525]) {
      g.beginPath();
      g.arc(290, y + 30, 40, 0, Math.PI * 2);
      g.fill();
    }
  });
const PlanPhone: React.FC<{f: Frame}> = ({f}) => {
  const tx = planTex();
  if (!f || f.o <= 0.01) return null;
  const {w, t: th, l} = PoseRig.PHONE;
  return (
    <group position={f.pos.toArray()} quaternion={q4(f.quat)} scale={[f.o, f.o, f.o]}>
      <mesh castShadow>
        <boxGeometry args={[w, th, l]} />
        <meshStandardMaterial color="#1f2228" roughness={0.28} metalness={0.55} />
      </mesh>
      <mesh position={[0, -th / 2 - 0.0005, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[w - 0.006, l - 0.008]} />
        <meshBasicMaterial map={tx} toneMapped={false} />
      </mesh>
    </group>
  );
};

// ── light, ground, backdrop (DAY only) ─────────────────────────────────
const Lights: React.FC = () => {
  const target = useMemo(() => {
    const o = new THREE.Object3D();
    o.position.set(0, 1.0, 0);
    return o;
  }, []);
  return (
    <>
      <primitive object={target} />
      <hemisphereLight args={['#d6e9ff', '#e3c99c', 0.85]} />
      <directionalLight
        position={[-4, 9, 3.5]}
        target={target}
        intensity={2.5}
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
      <directionalLight position={[2, 3, 9]} target={target} intensity={0.45} color="#fff4e4" />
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
const Backdrop: React.FC<{t: number}> = ({t}) => {
  const z = zoomAt(t);
  const s = 1.45;
  let tx = W / 2 - PLATE_GATE_X * s - CAM.x * 40;
  let ty = CAM.hz - PLATE_HORIZON * s;
  tx = clamp(tx, W - W * s, 0);
  ty = clamp(ty, H - H * s, 0);
  return (
    <AbsoluteFill style={{overflow: 'hidden', background: '#000'}}>
      <div style={{position: 'absolute', left: 0, top: 0, width: W, height: H, transformOrigin: '0 0', transform: `translate(${z.tx - z.cx * z.Z}px, ${z.ty - z.cy * z.Z}px) scale(${z.Z})`}}>
      <Img src={staticFile('reel-05/bg/day.jpg')} style={{position: 'absolute', left: 0, top: 0, width: W, height: H, transformOrigin: '0 0', transform: `translate(${tx}px, ${ty}px) scale(${s})`, filter: 'brightness(1.02)'}} />
      </div>
    </AbsoluteFill>
  );
};

const Scene3D: React.FC<{t: number; lang: Lang}> = ({t, lang}) => {
  const outL: Out = {};
  const outR: Out = {};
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
      <CameraDriver c={CAM} z={zoomAt(t)} />
      <Lights />
      <ShadowCatcher />
      <Stairs lang={lang} />
      <ChipsBag />
      <Stool />
      <PoseCoach key="left" accent={LEFT_SHIRT} rim={0} rimClothes={false} position={[0, 0, 0]} rotationY={0} hideHands pose={(rig) => { poseLeft(rig, t, outL); outL.mitt = [mittData(rig, 'Left'), mittData(rig, 'Right')]; }} shirt={LEFT_SHIRT} act={{}} face={leftFace(t)} fat={leftFat(t)}>
        <Slot get={() => outL} t={t} />
      </PoseCoach>
      <PoseCoach key="right" accent={LIME} rim={0} rimClothes={false} position={[0, 0, 0]} rotationY={0} hideHands shorts={RIGHT_SHORTS} pose={(rig) => { poseRight(rig, t, outR); outR.mitt = [mittData(rig, 'Left'), mittData(rig, 'Right')]; outR.legs = legTubes(rig, rightFat(t)); }} shirt={BRAND_SHIRT} logo="reel-05/goalcrush-logo.png" logoW={0.155} act={{}} face={rightFace(t)} fat={rightFat(t)}>
        <Slot get={() => outR} t={t} />
      </PoseCoach>
      {/* props that stay where they were put */}
      <SideTable />
      <KitchenScale f={{...scaleOnTable(), o: 1}} />
      {t >= CHICKEN[1] - 0.25 ? <Chicken f={{...chickenOnPlate(), o: 1}} /> : null}
      {t < DB_UP[0] + 0.5 * (DB_UP[1] - DB_UP[0]) || t >= DB_DOWN[0] + 0.5 * (DB_DOWN[1] - DB_DOWN[0]) ? (
        <>
          <Dumbbell f={{pos: dbSpot(0), quat: qY(Math.PI / 2), o: 1}} />
          <Dumbbell f={{pos: dbSpot(1), quat: qY(Math.PI / 2), o: 1}} />
        </>
      ) : null}
    </ThreeCanvas>
  );
};
const Slot: React.FC<{get: () => Out; t: number}> = ({get, t}) => {
  const o = get();
  return (
    <>
      <Book f={o.book} />
      {o.phone ? <Phone pos={o.phone.pos} quat={o.phone.quat} t={t} night={0} light={false} /> : null}
      <Chip f={o.chip} />
      {o.chicken && t < CHICKEN[1] - 0.25 ? <Chicken f={o.chicken} /> : null}
      {o.db && t >= DB_UP[0] + 0.5 * (DB_UP[1] - DB_UP[0]) && t < DB_DOWN[0] + 0.5 * (DB_DOWN[1] - DB_DOWN[0]) ? (
        <>
          <Dumbbell f={o.db[0]} />
          <Dumbbell f={o.db[1]} />
        </>
      ) : null}
      <PlanPhone f={o.plan} />
      <Mittens hands={o.mitt} />
      <ShortsLegs tubes={o.legs} color={RIGHT_SHORTS.color} hem={RIGHT_SHORTS.band} />
    </>
  );
};

// ── 2D: the two labels, the bubble, the 150 g tag, the plan callout, the CTA ──
const SAFE_R = 945;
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
    <Label text={TEXT[lang].left} cx={262} bg="#5d636b" fg="#ffffff" ar={lang === 'dar'} />
    <Label text={TEXT[lang].right} cx={(540 + SAFE_R) / 2 + 20} bg={LIME} fg="#0a0a0a" ar={lang === 'dar'} />
  </>
);
const popIn = (t: number, a: number, b: number) => {
  const i = pr(t, a, a + 0.22, 'back.out(2)');
  const o = 1 - pr(t, b - 0.18, b, 'power1.in');
  return {s: i * (0.85 + 0.15 * o), o: Math.min(i, o)};
};
const Bubble: React.FC<{t: number; lang: Lang}> = ({t, lang}) => {
  const b = BUBBLES.find((x) => t >= x.at[0] && t < x.at[1]);
  if (!b) return null;
  const {s, o} = popIn(t, b.at[0], b.at[1]);
  const head = toScreen(v3(LEFT_X + 0.05, 1.2 + LEFT_DY, LEFT_Z));
  return (
    <div style={{position: 'absolute', left: head.x - 20, top: head.y - 150, transform: `translate(-50%, 0) scale(${s})`, transformOrigin: '50% 100%', opacity: o}}>
      <div style={{position: 'relative', background: '#ffffff', color: '#14161a', fontFamily: lang === 'dar' ? AR_FONT : reel.title, fontWeight: lang === 'dar' ? 700 : 800, direction: lang === 'dar' ? 'rtl' : 'ltr', fontSize: 44, padding: '14px 30px 12px', borderRadius: 40, whiteSpace: 'nowrap', boxShadow: '0 6px 20px rgba(0,0,0,0.25)'}}>
        {TEXT[lang].bubbles[b.text.startsWith('Next') ? 1 : 0]}
        <div style={{position: 'absolute', left: '58%', bottom: -20, width: 0, height: 0, borderLeft: '16px solid transparent', borderRight: '16px solid transparent', borderTop: '24px solid #ffffff'}} />
      </div>
    </div>
  );
};
/** the plan on his phone, popped out big beside him */
const Callout: React.FC<{t: number}> = ({t}) => {
  if (t < CALLOUT) return null;
  const k = pr(t, CALLOUT, CALLOUT + 0.4, 'back.out(1.4)');
  const src = toScreen(rel(v3(SPOTS[2].x, stepTop(3), SPOTS[2].z), 0, PLAN_AT.x, PLAN_AT.y, PLAN_AT.z));
  const box = {x: 70, y: 578, w: 290, h: 424};
  const cx = lerp(src.x, box.x + box.w / 2, k);
  const cy = lerp(src.y, box.y + box.h / 2, k);
  const sc = lerp(0.12, 1, k);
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
    <div style={{position: 'absolute', left: cx - box.w / 2, top: cy - box.h / 2, width: box.w, height: box.h, transform: `scale(${sc})`, opacity: Math.min(1, k * 3), background: '#0d0f13', border: '10px solid #2a2e36', borderRadius: 48, boxShadow: '0 18px 50px rgba(0,0,0,0.45)', padding: '34px 22px', boxSizing: 'border-box'}}>
      <div style={{width: 90, height: 10, borderRadius: 5, background: '#2a2e36', margin: '-14px auto 22px'}} />
      <div style={{display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10}}>
        <Img src={staticFile('reel-05/goalcrush-logo.png')} style={{width: 46, height: 46, objectFit: 'contain'}} />
        <div style={{color: LIME, fontFamily: reel.title, fontWeight: 800, fontSize: 33, whiteSpace: 'nowrap'}}>GoalCrush Fit</div>
      </div>
      {row('🍗', 0)}
      {row('🏋️', 1)}
    </div>
  );
};
/** the open loops and the CTA: white text on a dark see-through pill, centred in the safe area */
const PILL_CX = SAFE_R / 2;
const PILL_TOP = 382;
/** 😳 over LEFT's head in the close-up (follows the zoom) */
const Shock: React.FC<{t: number}> = ({t}) => {
  const k = pr(t, REACT_ZOOM[1] - 0.05, REACT_ZOOM[1] + 0.15, 'back.out(2.5)') * (1 - pr(t, REACT_ZOOM[2] - 0.1, REACT_ZOOM[2] + 0.05));
  if (k <= 0.01) return null;
  const z = zoomAt(t);
  const p = toScreen(v3(LEFT_X + 0.34, 1.2 + LEFT_DY, LEFT_Z));
  const x = (p.x - z.cx) * z.Z + z.tx;
  const y = (p.y - z.cy) * z.Z + z.ty;
  return <div style={{position: 'absolute', left: x, top: y, transform: `translate(-50%, -50%) scale(${k}) rotate(${(1 - k) * -20}deg)`, fontSize: 120, fontFamily: '"Noto Color Emoji"'}}>😳</div>;
};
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
    <div style={{position: 'absolute', top: PILL_TOP, left: PILL_CX, transform: 'translateX(-50%)', opacity: o, padding: '14px 30px 12px', borderRadius: 22, background: 'rgba(14,16,20,0.72)', color: '#ffffff', fontFamily: ar ? AR_FONT : reel.title, fontWeight: ar ? 700 : 800, lineHeight: ar ? 1.25 : 1.1, textAlign: 'center', whiteSpace: 'nowrap', direction: ar ? 'rtl' : 'ltr', boxShadow: '0 6px 22px rgba(0,0,0,0.3)'}}>
      {lines.map(([a, e], i) => (
        <div key={a} style={{fontSize: big && i === 0 ? 54 : 44, color: big && i === 0 ? LIME : '#ffffff'}}>
          {a}
          {e ? <span style={{fontFamily: '"Noto Color Emoji"'}}>{e}</span> : null}
        </div>
      ))}
      {fo > 0 ? (
        <div style={{opacity: fo, fontSize: 32, marginTop: 8, paddingTop: 8, borderTop: '2px solid rgba(255,255,255,0.18)', color: '#d9dde3', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10}}>
          <Img src={staticFile('reel-05/goalcrush-logo.png')} style={{width: 34, height: 34, objectFit: 'contain'}} />
          {TEXT[lang].follow}
        </div>
      ) : null}
    </div>
  );
};

export const Reel07: React.FC<{lang?: Lang}> = ({lang = 'en'}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  return (
    <AbsoluteFill style={{background: '#000'}}>
      <Backdrop t={t} />
      <Scene3D t={t} lang={lang} />
      <Labels lang={lang} />
      <Bubble t={t} lang={lang} />
      <Callout t={t} />
      <Shock t={t} />
      <Pills t={t} lang={lang} />
    </AbsoluteFill>
  );
};

export const Reel07Darija: React.FC = () => <Reel07 lang="dar" />;
