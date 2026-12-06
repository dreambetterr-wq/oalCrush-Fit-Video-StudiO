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
import {MealPlate} from '../reel06/food';
import {setupRig} from '../reel06/Reel06';
import {
  ACT,
  actAt,
  actionOf,
  C0,
  CLIMB,
  climbAt,
  CYCLE,
  ENTER,
  EXIT,
  FLIP_DUR,
  FLIP_EVERY,
  L_SIT,
  L_STACK,
  L_STAND,
  L_TILE,
  LEFT_X,
  LEFT_Z,
  level,
  LOOK_DOWN,
  N_STEPS,
  PLACE,
  placeAt,
  pr,
  R0,
  R_STACK,
  rightFat,
  SECONDS,
  STACK_BACK,
  STAIRS_FADE,
  STEP_D,
  STEP_H,
  STEP_W,
  stepZ,
  stackLeft,
  stepX,
  TILE,
  TOP_AT,
  win,
} from './story';

export const REEL07_SECONDS = SECONDS;
const W = 1080;
const H = 1920;
const LIME = '#8BD23F';
const BRAND_SHIRT = '#121318';
const LEFT_SHIRT = '#5f6875';
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const qY = (a: number) => new THREE.Quaternion().setFromAxisAngle(v3(0, 1, 0), a);
const qX = (a: number) => new THREE.Quaternion().setFromAxisAngle(v3(1, 0, 0), a);
const UP = v3(0, 1, 0);
/** idle motion that repeats exactly every 16 s (seamless loop) */
const loopT = (t: number) => (t * Math.PI) / 4;

// ── camera: locked, straight on ────────────────────────────────────────
const F = (W / 2) * (9.6 / 2.5);
type CamS = {x: number; y: number; z: number; hz: number};
export const CAM: CamS = {x: 0.22, y: 1.0, z: 4.9, hz: 1080};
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

// ── poses ──────────────────────────────────────────────────────────────
type Frame = {pos: THREE.Vector3; quat: THREE.Quaternion; o: number} | undefined;
type Out = {book?: Frame; flip?: number; phone?: Frame; tile?: Frame; plate?: Frame};
const SIDE_POLE = {Left: v3(1, -0.7, -0.25), Right: v3(-1, -0.7, -0.25)};
const reach = (rig: PoseRig, side: 'Left' | 'Right', tgt: THREE.Vector3, f: THREE.Vector3, n: THREE.Vector3, grip = 0.25, pole?: THREE.Vector3) => {
  rig.limbIK(`${side}Arm`, `${side}ForeArm`, `${side}Hand`, tgt, pole ?? SIDE_POLE[side]);
  rig.orientPalm(side, f.clone().normalize(), n.clone().normalize());
  rig.handShape(side, {curl: [grip, grip + 0.05, grip + 0.1, grip + 0.15], spread: 0.08, thumb: 0.3});
};
const palm = (rig: PoseRig, side: 'Left' | 'Right') => {
  const pf = rig.palmFrame(side);
  const n = pf.n.clone().applyQuaternion(rig.bodyQ).normalize();
  const c = rig.joint(`${side}Hand`).lerp(rig.joint(`${side}HandMiddle1`), 0.6);
  return {c, n};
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

/** standing, yawed, then bent down by k (hips drop, chest forward), feet kept where they stood */
const standBent = (rig: PoseRig, t: number, at: THREE.Vector3, yaw: number, k: number) => {
  rig.standIdle(loopT(t), v3(0, 0, 0));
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

/** a book frame: centre c, reader's right = `across` (unit), page tilt toward the face */
const bookFrame = (c: THREE.Vector3, yaw: number, tilt: number) => {
  const across = leftOf(yaw).negate(); // reader's right
  const upPage = fwdOf(yaw).multiplyScalar(Math.cos(tilt)).add(v3(0, Math.sin(tilt), 0)); // top edge of the page
  const n = new THREE.Vector3().crossVectors(across, upPage).normalize(); // out of the pages, toward the face
  const z = new THREE.Vector3().crossVectors(across, n).normalize();
  return {pos: c, quat: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(across, n, z)), across, n, upPage};
};
const BOOK = {w: 0.17, l: 0.24, cover: 0.012, pages: 0.03};
/** both hands under the outer edges, thumbs over the pages */
const holdBook = (rig: PoseRig, b: ReturnType<typeof bookFrame>, only?: 'Left' | 'Right') => {
  for (const side of ['Left', 'Right'] as const) {
    if (only && only !== side) continue;
    const s = side === 'Left' ? -1 : 1; // the reader's left edge is held by the left hand
    const edge = b.pos.clone().addScaledVector(b.across, s * (BOOK.w + 0.015)).addScaledVector(b.n, -0.035);
    reach(rig, side, edge, b.across.clone().multiplyScalar(-s).addScaledVector(b.n, 0.35), b.n.clone().addScaledVector(b.across, -s * 0.3), 0.5);
  }
};
const flipOf = (t: number) => {
  const ph = (((t % FLIP_EVERY) + FLIP_EVERY) % FLIP_EVERY) / FLIP_DUR;
  return ph < 1 ? pr(ph, 0, 1, 'sine.inOut') : 0;
};

/** LEFT: book in the left hand, phone in the right (compares); puts the first tile down and picks it up
 * again (the phone rests on the book meanwhile); sits and keeps reading; stands up again before the loop */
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
const poseLeft = (rig: PoseRig, t: number, out: Out) => {
  setupRig(rig, 1);
  const at = v3(LEFT_X, 0, LEFT_Z);
  const yaw = 0.18; // turned a little toward the middle
  const sit = pr(t, L_SIT[0], L_SIT[1], 'sine.inOut') * (1 - pr(t, L_STAND[0], L_STAND[1], 'sine.inOut'));
  const bend = win(t, L_TILE[0] + 0.25, L_TILE[1] - 0.25, 0.25);
  const fw = fwdOf(yaw);
  const lat = leftOf(yaw);
  // looks at the book, then at the phone, comparing
  const atPhone = 0.5 + 0.5 * Math.sin((t * Math.PI * 2 * 5) / 16);
  const pose = (sitting: boolean) => {
    if (sitting) {
      rig.sitPhone(t, at.clone().setY(0.12));
      rig.bodyQ.copy(qY(yaw).multiply(qX(0.1)));
      rig.root.updateMatrixWorld(true);
    } else standBent(rig, t, at, yaw, 0.55 * bend);
    const y = sitting ? 0.58 : 1.1 - 0.25 * bend;
    const tilt = sitting ? 1.25 : 0.95;
    const b = bookFrame(at.clone().addScaledVector(fw, 0.4).addScaledVector(lat, 0.07).setY(y), yaw, tilt);
    holdBook(rig, b, 'Left');
    let phone: {pos: THREE.Vector3; quat: THREE.Quaternion} | null = null;
    if (!sitting && bend > 0.02) {
      const stackTop = v3(L_STACK.x, 0.2, L_STACK.z);
      const down = at.clone().addScaledVector(fw, 0.62).add(v3(-0.12, TILE.h / 2, 0));
      const tp = stackTop.clone().lerp(down, win(t, 1.35, 1.85, 0.12));
      const a = rig.snapshot();
      reach(rig, 'Right', tp.clone().add(v3(0, TILE.h / 2 + 0.03, 0)), fw.clone().add(v3(0, -0.6, 0)), v3(0, -1, 0), 0.35);
      const bb = rig.snapshot();
      rig.apply(a);
      rig.blend(a, bb, bend);
      out.tile = {pos: tp, quat: qY(yaw), o: 1};
    } else {
      const ph = at.clone().addScaledVector(fw, 0.42).addScaledVector(lat, -0.2).setY(y + 0.05);
      phone = phoneHand(rig, ph, yaw);
    }
    rig.look(0.25 * (atPhone - 0.5) * (bend > 0.02 ? 0 : 1), sitting ? -0.85 : 0.3);
    return {b, phone};
  };
  let r: ReturnType<typeof pose>;
  if (sit > 0.001 && sit < 0.999) {
    const ra = pose(false);
    const a = rig.snapshot();
    const rb = pose(true);
    const b = rig.snapshot();
    rig.blend(a, b, sit);
    r = sit < 0.5 ? ra : rb;
  } else r = pose(sit >= 0.999);
  // the book rides in the left hand
  const pl = palm(rig, 'Left').c;
  const bf = bookFrame(pl.addScaledVector(r.b.across, BOOK.w + 0.015).addScaledVector(r.b.n, 0.035), yaw, lerp(0.95, 1.25, sit));
  out.book = {pos: bf.pos, quat: bf.quat, o: 1};
  out.flip = bend > 0.02 ? 0 : flipOf(t);
  if (r.phone && (sit < 0.05 || sit > 0.95)) out.phone = {pos: r.phone.pos, quat: r.phone.quat, o: 1};
  else {
    // meanwhile the phone rests on the back of the book, held with it
    const ph = bf.pos.clone().addScaledVector(bf.n, -(BOOK.cover + 0.008));
    out.phone = {pos: ph, quat: bf.quat, o: 1};
  }
};

/** RIGHT, cycle k: tile comes from the stack → set down as step k → one action → climbs onto it */
const SLOW = {...WALK_3MPH, speed: 1.0, period: 1.1};
const stepTop = (k: number) => k * STEP_H;
const rightBase = (k: number) => v3(k === 0 ? R0.x : stepX(k), stepTop(k), k === 0 ? R0.z : stepZ(k));
const poseRight = (rig: PoseRig, t: number, out: Out, newcomer = false) => {
  if (newcomer) {
    setupRig(rig, 1);
    if (t >= ENTER[1]) {
      standBent(rig, t, rightBase(0), 0, 0);
      return;
    }
    const k = pr(t, ENTER[0], ENTER[1], 'none');
    const x = lerp(2.25, R0.x, pr(t, ENTER[0], ENTER[1] - 0.12, 'power1.out'));
    rig.standIdle(loopT(t), v3(x, 0, R0.z));
    const a = rig.snapshot();
    rig.poseGait(t, SLOW, 0, 0);
    rig.bodyPos.set(x, 0, R0.z);
    rig.bodyQ.copy(qY(-Math.PI / 2 * (1 - pr(t, ENTER[1] - 0.3, ENTER[1], 'sine.inOut'))));
    rig.root.updateMatrixWorld(true);
    const b = rig.snapshot();
    rig.blend(b, a, pr(t, ENTER[1] - 0.25, ENTER[1], 'sine.inOut'));
    void k;
    return;
  }
  setupRig(rig, rightFat(t));
  const lv = level(t);
  const k0 = Math.floor(lv + 1e-6);
  // ── exit: down the stairs to the right ──
  if (t >= EXIT[0]) {
    const x = lerp(stepX(N_STEPS), 2.4, pr(t, EXIT[0], EXIT[1], 'none'));
    const fl = clamp((R0.x - x) / STEP_W, 0, N_STEPS); // step under him (continuous)
    const y = fl * STEP_H;
    const z = fl >= 1 ? stepZ(fl) : lerp(stepZ(1), R0.z, 1 - fl);
    rig.poseGait(t * 1.25, WALK_3MPH, 0, 0);
    rig.bodyPos.set(x, y, z);
    rig.bodyQ.copy(qY(Math.PI / 2 * pr(t, EXIT[0], EXIT[0] + 0.3, 'sine.inOut')));
    rig.root.updateMatrixWorld(true);
    return;
  }
  // ── at the top: proud, looks down at LEFT ──
  if (t >= TOP_AT) {
    const at = rightBase(N_STEPS);
    standBent(rig, t, at, -0.35 * win(t, LOOK_DOWN[0], LOOK_DOWN[1], 0.4), 0);
    rig.look(-0.3 * win(t, LOOK_DOWN[0], LOOK_DOWN[1], 0.4), 0.1 + 0.2 * win(t, LOOK_DOWN[0], LOOK_DOWN[1], 0.4));
    return;
  }
  // which cycle are we in?
  let k = 1;
  while (k < N_STEPS && t >= placeAt(k + 1)) k++;
  const base = rightBase(k - 1);
  const yawL = -1.25; // turned toward his staircase (to the left, side-on)
  const p0 = placeAt(k);
  if (t < p0) {
    standBent(rig, t, base, 0, 0);
    return;
  }
  // climbing onto step k
  if (t >= climbAt(k)) {
    const c = pr(t, climbAt(k), climbAt(k) + CLIMB, 'sine.inOut');
    const to = rightBase(k);
    const pos = base.clone().lerp(to, c);
    pos.y += 0.08 * Math.sin(Math.PI * c);
    standBent(rig, t, pos, yawL * Math.sin(Math.PI * c), 0);
    const a = rig.snapshot();
    rig.poseGait(t * 1.4, WALK_3MPH, 0, 0);
    rig.bodyPos.copy(pos);
    rig.bodyQ.copy(qY(yawL));
    rig.root.updateMatrixWorld(true);
    const b = rig.snapshot();
    rig.blend(a, b, Math.sin(Math.PI * c));
    return;
  }
  // placing tile k (from the stack into the hands, down at his left, set)
  if (t < actAt(k)) {
    const u = (t - p0) / PLACE;
    const bend = Math.sin(Math.PI * clamp(u * 1.05, 0, 1));
    const yaw = yawL * pr(u, 0, 0.45, 'sine.inOut') * (1 - pr(u, 0.8, 1, 'sine.inOut'));
    standBent(rig, t, base, yaw, 0.75 * bend);
    const fw = fwdOf(yaw);
    const lat = leftOf(yaw);
    // carried in front of the belly, lowered at his left side, then let go: it drops onto its spot
    const rel = base.clone().addScaledVector(fw, 0.72).setY(base.y + 0.5);
    const chest = base.clone().addScaledVector(fw, 0.62).setY(base.y + 1.12);
    const tp = chest.clone().lerp(rel, pr(u, 0.15, 0.7, 'sine.inOut'));
    const final = v3(stepX(k), stepTop(k - 1) + TILE.h / 2, stepZ(k));
    const hold = u < 0.72 ? 1 : 1 - pr(u, 0.72, 0.95);
    if (hold > 0) {
      const a = rig.snapshot();
      for (const side of ['Left', 'Right'] as const) {
        const s = side === 'Left' ? 1 : -1;
        const tg = tp.clone().addScaledVector(lat, s * (TILE.w / 2 + 0.02)).add(v3(0, 0.005, 0));
        const pole = lat.clone().multiplyScalar(s).add(v3(0, -0.7, 0)).addScaledVector(fw, -0.3);
        reach(rig, side, tg, lat.clone().multiplyScalar(-s).addScaledVector(fw, 0.4), lat.clone().multiplyScalar(-s).add(v3(0, 0.3, 0)), 0.35, pole);
      }
      const b = rig.snapshot();
      rig.blend(a, b, hold);
    }
    if (u < 0.72) out.tile = {pos: tp, quat: qY(yaw), o: pr(u, 0, 0.12)};
    else if (u < 0.86) out.tile = {pos: tp.clone().lerp(final, pr(u, 0.72, 0.86, 'power2.in')), quat: qY(yaw * (1 - pr(u, 0.72, 0.86))), o: 1};
    rig.look(0, 0.35 * bend);
    return;
  }
  // one action
  const u = (t - actAt(k)) / ACT;
  standBent(rig, t, base, 0, 0);
  const k2 = Math.sin(Math.PI * clamp(u, 0, 1));
  if (actionOf(k) === 'eat') {
    const fw = fwdOf(0);
    const a = rig.snapshot();
    const plateC = base.clone().add(v3(0.18, 1.05, 0.33));
    reach(rig, 'Left', plateC.clone().add(v3(0.02, -0.03, 0)), v3(-0.4, 0, 1), UP, 0.15);
    const mouth = mouthPoint(rig);
    const bite = pr(u, 0.25, 0.5, 'sine.inOut') * (1 - pr(u, 0.62, 0.9, 'sine.inOut'));
    const handTo = plateC.clone().add(v3(-0.04, 0.05, 0)).lerp(mouth.clone().add(v3(-0.02, -0.04, 0.08)), bite);
    reach(rig, 'Right', handTo, v3(0.3, 0.8, -0.4), v3(0.6, -0.2, -0.7), 0.75);
    const b = rig.snapshot();
    rig.blend(a, b, k2 > 0 ? Math.min(1, k2 * 2.5) : 0);
    out.plate = {pos: palm(rig, 'Left').c.clone().addScaledVector(palm(rig, 'Left').n, 0.02), quat: new THREE.Quaternion(), o: Math.min(1, k2 * 4)};
    void fw;
  } else {
    // three quick steps in place: knees up in turn
    const feet = {Left: rig.joint('LeftFoot'), Right: rig.joint('RightFoot')};
    const ph = Math.PI * 3 * clamp(u, 0, 1);
    for (const [side, off] of [['Left', 0], ['Right', Math.PI]] as const) {
      const lift = k2 * 0.14 * Math.max(0, Math.sin(ph + off)) ** 1.2;
      rig.limbIK(`${side}UpLeg`, `${side}Leg`, `${side}Foot`, feet[side].clone().add(v3(0, lift, 0.35 * lift)), v3(0, 0.2, 1));
    }
    rig.bodyPos.y += 0.02 * k2 * Math.abs(Math.sin(ph));
  }
};

// ── faces ──────────────────────────────────────────────────────────────
const READING = face({chub: 1, lid: 0.45, brow: 0.35, tilt: -0.3, smile: -0.1, lookY: -0.75, mouth: 0.05});
const THINKING = face({chub: 1, lid: 0.3, brow: 0.6, tilt: -0.6, smile: -0.25, smirk: 0.4, lookY: -0.6, lookX: 0.4});
const DETERMINED = face({chub: 1, lid: 0.15, brow: -0.25, tilt: 0.3, smile: 0.35, mouth: 0.05});
const HAPPY_EAT = face({chub: 0.6, happy: 1, smile: 0.9, mouth: 0.3, blush: 0.5});
const PROUD_DOWN = face({lid: 0.25, brow: 0.3, smile: 0.75, smirk: 0.45, lookY: -0.55, lookX: -0.4});
const leftFace = (t: number): Face => mixFace(READING, THINKING, win(t, 5.0, 6.4, 0.4) + win(t, 10.5, 11.8, 0.4));
const rightFace = (t: number): Face => {
  const f = rightFat(t);
  let x = {...DETERMINED, chub: f} as Face;
  for (let k = 1; k <= N_STEPS; k++) if (actionOf(k) === 'eat') x = mixFace(x, {...HAPPY_EAT, chub: f} as Face, win(t, actAt(k) + 0.05, actAt(k) + ACT - 0.05, 0.08));
  return mixFace(x, PROUD_DOWN, pr(t, TOP_AT + 0.3, LOOK_DOWN[0] + 0.3) * (1 - pr(t, EXIT[0], EXIT[0] + 0.4)));
};

// ── props ──────────────────────────────────────────────────────────────
const tileMat = new THREE.MeshStandardMaterial({color: '#f4f2ec', roughness: 0.55});
const tileEdge = new THREE.MeshStandardMaterial({color: '#d9d5cb', roughness: 0.7});
const Tile: React.FC<{pos: THREE.Vector3; quat?: THREE.Quaternion; o?: number}> = ({pos, quat, o = 1}) =>
  o <= 0.01 ? null : (
    <mesh position={pos.toArray()} quaternion={(quat ?? new THREE.Quaternion()).toArray() as [number, number, number, number]} scale={[o, o, o]} castShadow receiveShadow material={tileMat}>
      <boxGeometry args={[TILE.w, TILE.h, TILE.d]} />
    </mesh>
  );
const Stack: React.FC<{x: number; z: number; n: number; o?: number}> = ({x, z, n, o = 1}) => (
  <group>
    {Array.from({length: n}, (_, i) => (
      <mesh key={i} position={[x + (i % 2 ? 0.006 : -0.004), TILE.h * (i + 0.5) + 0.001 * i, z + (i % 3) * 0.004]} rotation={[0, (i % 2 ? 0.04 : -0.03), 0]} castShadow receiveShadow material={tileMat} scale={[o, 1, o]}>
        <boxGeometry args={[TILE.w, TILE.h * 0.96, TILE.d]} />
      </mesh>
    ))}
  </group>
);
/** step k: a white block from the ground to k·STEP_H; it grows up from the tile as it is set */
const Stairs: React.FC<{t: number}> = ({t}) => {
  const fade = 1 - pr(t, STAIRS_FADE[0], STAIRS_FADE[1]);
  const mats = useMemo(() => Array.from({length: N_STEPS}, () => [tileEdge.clone(), tileEdge.clone(), tileMat.clone(), tileEdge.clone(), tileMat.clone(), tileEdge.clone()]), []);
  if (fade <= 0.001) return null;
  return (
    <group>
      {Array.from({length: N_STEPS}, (_, i) => {
        const k = i + 1;
        const set = placeAt(k) + PLACE * 0.86;
        if (t < set) return null;
        const g = pr(t, set, set + 0.22, 'back.out(1.6)');
        const top = stepTop(k);
        const h = lerp(TILE.h, top, g);
        const bottom = lerp(stepTop(k - 1), 0, pr(t, set, set + 0.14));
        const hh = Math.max(TILE.h, top - bottom) * (h / top);
        for (const m of mats[i]) {
          m.transparent = fade < 0.999;
          m.opacity = fade;
        }
        return (
          <mesh key={k} position={[stepX(k), bottom + hh / 2, stepZ(k)]} material={mats[i]} castShadow receiveShadow>
            <boxGeometry args={[STEP_W - 0.006, hh, STEP_D]} />
          </mesh>
        );
      })}
    </group>
  );
};
const bookMats = {
  cover: new THREE.MeshStandardMaterial({color: '#c0392b', roughness: 0.6}),
  pages: new THREE.MeshStandardMaterial({color: '#fbf8ef', roughness: 0.85}),
  page: new THREE.MeshStandardMaterial({color: '#fffdf6', roughness: 0.85, side: THREE.DoubleSide}),
};
/** a thick open diet book (local x = reader's right, y = out of the pages, z = toward the reader) */
const Book: React.FC<{f: Frame; flip: number}> = ({f, flip}) => {
  if (!f) return null;
  const {w, l, cover, pages} = BOOK;
  const half = (s: number) => (
    <group rotation={[0, 0, s * 0.12]}>
      <mesh position={[s * w / 2, -cover / 2, 0]} material={bookMats.cover} castShadow>
        <boxGeometry args={[w, cover, l]} />
      </mesh>
      <mesh position={[s * (w / 2 - 0.006), pages / 2, 0]} material={bookMats.pages} castShadow>
        <boxGeometry args={[w - 0.012, pages, l - 0.012]} />
      </mesh>
    </group>
  );
  const ang = Math.PI * flip; // the page turns from the right half to the left
  return (
    <group position={f.pos.toArray()} quaternion={f.quat.toArray() as [number, number, number, number]}>
      {half(-1)}
      {half(1)}
      {flip > 0.001 && flip < 0.999 ? (
        <group position={[0, pages + 0.002, 0]} rotation={[0, 0, ang + 0.12 * Math.cos(ang)]}>
          <mesh position={[w / 2 - 0.006, 0, 0]} material={bookMats.page} rotation={[0, 0, -0.35 * Math.sin(ang)]}>
            <boxGeometry args={[w - 0.012, 0.002, l - 0.014]} />
          </mesh>
        </group>
      ) : null}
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
const Backdrop: React.FC = () => {
  const s = 1.45;
  let tx = W / 2 - PLATE_GATE_X * s - CAM.x * 40;
  let ty = CAM.hz - PLATE_HORIZON * s;
  tx = clamp(tx, W - W * s, 0);
  ty = clamp(ty, H - H * s, 0);
  return (
    <AbsoluteFill style={{overflow: 'hidden', background: '#000'}}>
      <Img src={staticFile('reel-05/bg/day.jpg')} style={{position: 'absolute', left: 0, top: 0, width: W, height: H, transformOrigin: '0 0', transform: `translate(${tx}px, ${ty}px) scale(${s})`, filter: 'brightness(1.02)'}} />
    </AbsoluteFill>
  );
};

const Scene3D: React.FC<{t: number}> = ({t}) => {
  const outL: Out = {};
  const outR: Out = {};
  const outN: Out = {};
  const showR = t < EXIT[1];
  const showN = t >= ENTER[0];
  // the next RIGHT's stack comes back before he walks in
  const stackO = t < STACK_BACK[0] ? 1 : pr(t, STACK_BACK[0], STACK_BACK[1]);
  const stackN = t < STACK_BACK[0] ? stackLeft(t) : N_STEPS;
  const showStack = t < placeAt(N_STEPS) + 0.1 || t >= STACK_BACK[0];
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
      <CameraDriver c={CAM} />
      <Lights />
      <ShadowCatcher />
      <Stairs t={t} />
      <Stack x={L_STACK.x} z={L_STACK.z} n={5} />
      {showStack ? <Stack x={R_STACK.x} z={R_STACK.z} n={stackN} o={stackO} /> : null}
      <PoseCoach key="left" accent={LEFT_SHIRT} rim={0} rimClothes={false} position={[0, 0, 0]} rotationY={0} pose={(rig) => poseLeft(rig, t, outL)} shirt={LEFT_SHIRT} act={{}} face={leftFace(t)} fat={1}>
        <Slot get={() => outL} t={t} />
      </PoseCoach>
      {showR ? (
        <PoseCoach key="right" accent={LIME} rim={0} rimClothes={false} position={[0, 0, 0]} rotationY={0} pose={(rig) => poseRight(rig, t, outR)} shirt={BRAND_SHIRT} logo="reel-05/goalcrush-logo.png" logoW={0.155} act={{}} face={rightFace(t)} fat={rightFat(t)}>
          <Slot get={() => outR} t={t} />
        </PoseCoach>
      ) : null}
      {showN ? (
        <PoseCoach key="next" accent={LIME} rim={0} rimClothes={false} position={[0, 0, 0]} rotationY={0} pose={(rig) => poseRight(rig, t, outN, true)} shirt={BRAND_SHIRT} logo="reel-05/goalcrush-logo.png" logoW={0.155} act={{}} face={{...DETERMINED, chub: 1} as Face} fat={1} />
      ) : null}
    </ThreeCanvas>
  );
};
const Slot: React.FC<{get: () => Out; t: number}> = ({get}) => {
  const o = get();
  return (
    <>
      <Book f={o.book} flip={o.flip ?? 0} />
      {o.phone ? <Phone pos={o.phone.pos} quat={o.phone.quat} t={0} night={0} light={false} /> : null}
      {o.tile ? <Tile pos={o.tile.pos} quat={o.tile.quat} o={o.tile.o} /> : null}
      <MealPlate f={o.plate} eaten={0} />
    </>
  );
};

// ── the two labels ──────────────────────────────────────────────────────
const SAFE_R = 945;
const LABEL_TOP = 232;
const Label: React.FC<{text: string[]; cx: number; bg: string; fg: string}> = ({text, cx, bg, fg}) => (
  <div style={{position: 'absolute', top: LABEL_TOP, left: cx, transform: 'translateX(-50%)', padding: '14px 26px 12px', borderRadius: 22, background: bg, color: fg, fontFamily: reel.title, fontWeight: 800, fontSize: 46, lineHeight: 1.06, letterSpacing: '0.01em', textAlign: 'center', whiteSpace: 'nowrap', boxShadow: '0 6px 22px rgba(0,0,0,0.35)'}}>
    {text.map((ln) => (
      <div key={ln}>{ln}</div>
    ))}
  </div>
);
const Labels: React.FC = () => (
  <>
    <Label text={['WAITING FOR', 'THE PERFECT PLAN']} cx={262} bg="#5d636b" fg="#ffffff" />
    <Label text={['STARTS', 'TODAY']} cx={(540 + SAFE_R) / 2 + 20} bg={LIME} fg="#0a0a0a" />
  </>
);

export const Reel07: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  return (
    <AbsoluteFill style={{background: '#000'}}>
      <Backdrop />
      <Scene3D t={t} />
      <Labels />
    </AbsoluteFill>
  );
};
void C0;
void CYCLE;
void lerp;
