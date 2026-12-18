import * as THREE from 'three';
import type {GaitParams} from '../../coach/gait';
import type {PoseRig} from '../../coach/poses';

/**
 * Walking hands, built with the same PoseRig tools as the push-up poses (orientPalm + handShape, as in hingePlank):
 *  - wrist neutral: the hand continues the forearm line, a constant 4° of flexion, clamped to ≤ 10°;
 *  - palm faces the thigh (medial), thumb forward (up when the forearm is forward, as in a brisk swing);
 *    the twist that takes is split like gripBar: at most 15° in the wrist, the rest in the forearm, so the wrist
 *    never flips or candy-wraps;
 *  - fingers posed from rest every frame (no drift, never bent backward): open and relaxed when slow
 *    (curl 0.15), a loose fist when brisk (curl 0.35), blended by speed in between.
 */
const deg = Math.PI / 180;
const FLEX = 4 * deg;
const WRIST_MAX = 10;
const TWIST_MAX = 15 * deg;
const V_SLOW = 0.85;
const V_BRISK = 1.75;

export const curlOf = (g: GaitParams) => 0.15 + 0.2 * Math.max(0, Math.min(1, (g.speed - V_SLOW) / (V_BRISK - V_SLOW)));

type RigAccess = {
  bones: Record<string, THREE.Bone>;
  rigPos: (b: THREE.Object3D) => THREE.Vector3;
  rigQ: (b: THREE.Object3D) => THREE.Quaternion;
  setRigQ: (n: string, q: THREE.Quaternion) => void;
  rotateRig: (n: string, q: THREE.Quaternion) => void;
  restPalm: (side: 'Left' | 'Right') => THREE.Vector3;
  root: THREE.Object3D;
};

export const gaitHands = (rig: PoseRig, g: GaitParams, spread = 0.05, curl?: number) => {
  const r = rig as unknown as RigAccess;
  const c = curl ?? curlOf(g);
  for (const side of ['Left', 'Right'] as const) {
    const sx = side === 'Left' ? 1 : -1;
    const hand = `${side}Hand`;
    if (!r.bones[hand] || !r.bones[`${side}HandMiddle1`]) continue;
    // forearm axis and the medial direction square to it
    const fa = r.rigPos(r.bones[hand]).sub(r.rigPos(r.bones[`${side}ForeArm`])).normalize();
    const med = new THREE.Vector3(-sx, 0, 0);
    med.sub(fa.clone().multiplyScalar(med.dot(fa))).normalize();
    // fingers along the forearm, flexed 4° toward the palm (palm = medial)
    const f = fa.clone().multiplyScalar(Math.cos(FLEX)).addScaledVector(med, Math.sin(FLEX)).normalize();
    const n = med.clone().sub(f.clone().multiplyScalar(med.dot(f))).normalize();
    // target orientation, twist split between forearm and wrist (as gripBar)
    const qt = rig.frameQuat(hand, `${side}HandMiddle1`, f, n, r.restPalm(side));
    const qc = r.rigQ(r.bones[hand]);
    const delta = qt.clone().multiply(qc.clone().invert());
    const proj = delta.x * fa.x + delta.y * fa.y + delta.z * fa.z;
    let tau = 2 * Math.atan2(proj, delta.w);
    if (tau > Math.PI) tau -= 2 * Math.PI;
    if (tau < -Math.PI) tau += 2 * Math.PI;
    const handTw = Math.max(-TWIST_MAX, Math.min(TWIST_MAX, tau / 2));
    r.rotateRig(`${side}ForeArm`, new THREE.Quaternion().setFromAxisAngle(fa, tau - handTw));
    r.setRigQ(hand, qt);
    rig.clampWrist(side, WRIST_MAX);
    rig.handShape(side, {curl: [c * 0.9, c, c * 1.1, c * 1.2], spread, thumb: 0.2 + c * 0.6, thumbAcross: 0.12 + c * 0.5});
    // fingertip joint (DIP): handShape leaves it hyperextended on this rig (the GLB tip carries a backward bind
    // bend), which read as claws. Set it to 0.6 × the middle joint, always toward the palm.
    const {n: palmN} = rig.palmFrame(side);
    for (const fg of ['Index', 'Middle', 'Ring', 'Pinky']) {
      const B = (j: number) => (r.bones[`${side}Hand${fg}${j}`] ?? r.root.getObjectByName(`mixamorig${side}Hand${fg}${j}`)) as THREE.Object3D;
      if (!B(1) || !B(2) || !B(3) || !B(4)) continue;
      const P = (j: number) => r.rigPos(B(j));
      const bend = (a: THREE.Vector3, b: THREE.Vector3, k: THREE.Vector3) => Math.atan2(a.clone().cross(b).dot(k), a.dot(b));
      for (let it = 0; it < 3; it++) {
        const s1 = P(2).sub(P(1)).normalize();
        const s2 = P(3).sub(P(2)).normalize();
        const s3 = P(4).sub(P(3)).normalize();
        // the finger's own bending plane (from the PIP bend), oriented so + curls toward the palm
        const ref = s2.clone().cross(palmN).normalize();
        const k = s1.clone().cross(s2);
        if (k.lengthSq() < 1e-4) k.copy(ref);
        k.normalize();
        if (k.dot(ref) < 0) k.negate();
        const pip = Math.max(0, bend(s1, s2, k));
        const err = 0.6 * pip - bend(s2, s3, k);
        if (Math.abs(err) < 0.5 * deg) break;
        r.rotateRig(`${side}Hand${fg}3`, new THREE.Quaternion().setFromAxisAngle(k, err));
      }
    }
  }
};
