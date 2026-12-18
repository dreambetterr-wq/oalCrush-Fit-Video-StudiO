import * as THREE from 'three';
import type {GaitParams} from '../../coach/gait';

/**
 * Walk character, applied AFTER CoachRig.poseGait (shared code, unchanged) and before the hands pass.
 * Feet and pelvis height are not touched here, so the planted foot stays where poseGait put it.
 *
 *  - Both: the thorax counter-rotates against the pelvis by 1.4× its yaw (pelvis ±5° → shoulders ∓7°;
 *    poseGait alone gives ∓0.6×). The neck takes the extra back, so the gaze stays forward.
 *  - Slow walkers (speed ≤ SLOUCH_V0, fading out by SLOUCH_V1): an 8° slouch through the thoracic spine,
 *    the head 10° down, and relaxed, slightly rounded shoulders. It fades with speed, so a walker who speeds up
 *    (gait ramp) straightens up on the way.
 */
const SLOUCH_V0 = 0.9;
const SLOUCH_V1 = 1.25;
const deg = Math.PI / 180;
const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);
const q = (axis: THREE.Vector3, a: number) => new THREE.Quaternion().setFromAxisAngle(axis, a);

export const slouchOf = (g: GaitParams) => Math.max(0, Math.min(1, (SLOUCH_V1 - g.speed) / (SLOUCH_V1 - SLOUCH_V0)));

export const styleGait = (root: THREE.Object3D, g: GaitParams, phase: number) => {
  const rootInv = root.getWorldQuaternion(new THREE.Quaternion()).invert();
  const rigQ = (b: THREE.Object3D) => rootInv.clone().multiply(b.getWorldQuaternion(new THREE.Quaternion()));
  /** pre-rotate a bone by r (rig space) about its own pivot */
  const rot = (name: string, r: THREE.Quaternion) => {
    const b = root.getObjectByName(`mixamorig${name}`);
    if (!b || !b.parent) return;
    const target = r.clone().multiply(rigQ(b));
    b.quaternion.copy(rigQ(b.parent).invert().multiply(target));
    b.updateMatrixWorld(true);
  };

  // pelvis yaw exactly as poseGait computes it (KitCoach poses at t = 0 with the phase as offset)
  const phiL = phase - Math.floor(phase);
  const yaw = -g.pelvisYaw * Math.cos(2 * Math.PI * phiL);
  const extra = -0.8 * yaw; // −0.6× from poseGait → −1.4× in all
  rot('Spine1', q(Y, extra * 0.5));
  rot('Spine2', q(Y, extra * 0.5));
  rot('Neck', q(Y, -extra));

  const k = slouchOf(g);
  if (k <= 0) return;
  rot('Spine1', q(X, 4 * deg * k));
  rot('Spine2', q(X, 4 * deg * k));
  rot('Head', q(X, 2 * deg * k)); // + the 8° it inherits from the spine = 10° down
  // relaxed shoulders: clavicles dropped 5° and rounded 4° forward
  rot('LeftShoulder', q(Y, -4 * deg * k).multiply(q(Z, -5 * deg * k)));
  rot('RightShoulder', q(Y, 4 * deg * k).multiply(q(Z, 5 * deg * k)));
};
