import * as THREE from 'three';
import type {GaitParams} from '../../coach/gait';
import type {PoseRig} from '../../coach/poses';

/**
 * Walk character, applied AFTER CoachRig.poseGait (shared code, unchanged) and before the hands pass.
 * Feet, pelvis height and pelvis position are not touched here, so the planted foot stays where poseGait put it.
 * All angles are radians.
 *
 *  - Thorax: counter-yaws against the pelvis by 1.4× its yaw (pelvis ±0.05 → thorax ∓0.07; poseGait alone gives
 *    ∓0.6×), and is kept level: the pelvis drop (roll) is taken out fully above the pelvis (poseGait takes out
 *    0.6× of it), so the shoulders do not rock.
 *  - Head: held forward and level in the rig frame (yaw and roll measured from the rest pose and taken back in the
 *    neck), so it does not swing with the thorax. Its pitch is kept (slow walkers look 0.17 rad down).
 *  - Slow walkers (speed ≤ SLOUCH_V0, fading out by SLOUCH_V1): a 0.14 rad (8°) slouch through the thoracic spine,
 *    the head 0.17 rad (10°) down, relaxed, slightly rounded shoulders. It fades with speed.
 */
const SLOUCH_V0 = 0.9;
const SLOUCH_V1 = 1.25;
const THORAX_YAW = 1.4;
const deg = Math.PI / 180;
const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);
const q = (axis: THREE.Vector3, a: number) => new THREE.Quaternion().setFromAxisAngle(axis, a);

export const slouchOf = (g: GaitParams) => Math.max(0, Math.min(1, (SLOUCH_V1 - g.speed) / (SLOUCH_V1 - SLOUCH_V0)));

type RigRest = {rest: {rootQ: Map<string, THREE.Quaternion>}};

export const styleGait = (root: THREE.Object3D, g: GaitParams, phase: number, rig?: PoseRig) => {
  const rootInv = root.getWorldQuaternion(new THREE.Quaternion()).invert();
  const rigQ = (b: THREE.Object3D) => rootInv.clone().multiply(b.getWorldQuaternion(new THREE.Quaternion()));
  const bone = (name: string) => root.getObjectByName(`mixamorig${name}`);
  /** pre-rotate a bone by r (rig space) about its own pivot */
  const rot = (name: string, r: THREE.Quaternion) => {
    const b = bone(name);
    if (!b || !b.parent) return;
    const target = r.clone().multiply(rigQ(b));
    b.quaternion.copy(rigQ(b.parent).invert().multiply(target));
    b.updateMatrixWorld(true);
  };

  softKnees(root, rot, rigQ);

  // pelvis yaw and roll exactly as poseGait computes them (KitCoach poses at t = 0 with the phase as offset)
  const phiL = phase - Math.floor(phase);
  const yaw = -g.pelvisYaw * Math.cos(2 * Math.PI * phiL);
  const roll = g.pelvisRoll * Math.cos(2 * Math.PI * (phiL - g.duty * 0.5));
  const extra = -(THORAX_YAW - 0.6) * yaw;
  rot('Spine1', q(Y, extra * 0.5).multiply(q(Z, -0.4 * roll)));
  rot('Spine2', q(Y, extra * 0.5));

  const k = slouchOf(g);
  if (k > 0) {
    rot('Spine1', q(X, 4 * deg * k));
    rot('Spine2', q(X, 4 * deg * k));
    // relaxed shoulders: clavicles dropped 5° and rounded 4° forward
    rot('LeftShoulder', q(Y, -4 * deg * k).multiply(q(Z, -5 * deg * k)));
    rot('RightShoulder', q(Y, 4 * deg * k).multiply(q(Z, 5 * deg * k)));
  }

  // head: take out any yaw and roll relative to the rest pose (in the neck), keep the pitch, then add the slouch nod
  const head = bone('Head');
  const restQ = (rig as unknown as RigRest | undefined)?.rest.rootQ.get('Head');
  if (head && restQ) {
    const d = rigQ(head).multiply(restQ.clone().invert()); // rotation from rest, rig space
    const fwd = Z.clone().applyQuaternion(d);
    const hy = Math.atan2(fwd.x, fwd.z);
    rot('Neck', q(Y, -hy));
    const d2 = rigQ(head).multiply(restQ.clone().invert());
    const up = Y.clone().applyQuaternion(d2);
    const f2 = Z.clone().applyQuaternion(d2);
    // roll about the head's own forward axis until its up vector has no sideways part
    rot('Neck', q(f2.normalize(), Math.atan2(up.x, up.y)));
  }
  if (k > 0) rot('Head', q(X, 2 * deg * k)); // + the 8° it keeps from the spine = 10° down
};

/**
 * Soft knee lock. poseGait's leg IK clamps at full reach, so near heel strike the knee stops dead at ~4° for a
 * few frames and then flexes again in one frame: a per-step pop. Here the knee flexion is passed through a smooth
 * maximum (floor ~4°, width 10°): far from the floor it is unchanged, near it it eases to ≥ 9°. The thigh takes back
 * the share that keeps the hip→ankle line, and the foot keeps its orientation, so the ankle moves ≤ ~2 mm.
 */
const KNEE_FLOOR = 4 * deg;
const KNEE_W = 10 * deg;
const smax = (x: number) => (x + KNEE_FLOOR + Math.sqrt((x - KNEE_FLOOR) ** 2 + KNEE_W ** 2)) / 2;
const softKnees = (
  root: THREE.Object3D,
  rot: (name: string, r: THREE.Quaternion) => void,
  rigQ: (b: THREE.Object3D) => THREE.Quaternion,
) => {
  const rootInvM = root.matrixWorld.clone().invert();
  const pos = (n: string) => root.getObjectByName(`mixamorig${n}`)!.getWorldPosition(new THREE.Vector3()).applyMatrix4(rootInvM);
  for (const side of ['Left', 'Right']) {
    const up = root.getObjectByName(`mixamorig${side}UpLeg`);
    const foot = root.getObjectByName(`mixamorig${side}Foot`);
    if (!up || !foot || !foot.parent) continue;
    const H = pos(`${side}UpLeg`);
    const K = pos(`${side}Leg`);
    const A = pos(`${side}Foot`);
    const t = K.clone().sub(H);
    const sh = A.clone().sub(K);
    const flex = t.angleTo(sh);
    const d = smax(flex) - flex;
    if (d < 1e-4) continue;
    const n = t.clone().cross(sh);
    if (n.lengthSq() < 1e-10) n.set(1, 0, 0); // straight leg: the knee hinge is the rig's lateral axis
    n.normalize();
    const footQ = rigQ(foot);
    const a = t.length();
    const b = sh.length();
    rot(`${side}Leg`, q(n, d));
    rot(`${side}UpLeg`, q(n, (-d * b) / (a + b)));
    foot.quaternion.copy(rigQ(foot.parent).invert().multiply(footQ));
    foot.updateMatrixWorld(true);
  }
};
