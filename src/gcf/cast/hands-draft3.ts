// Draft-3 hand pass (commit 2e9b760), kept unchanged for characters with motion: 'draft3' (the approved red SLOW walk).
import * as THREE from 'three';
import {FINGER_REST} from './handRest';

/**
 * Relaxed walking hands for the GoalCrush cast, applied on the posed root after CoachRig.poseGait. Uses the
 * existing Mixamo finger bones only (no rig, mesh or gait.ts change).
 *
 * Verified cause of the defect: CoachRig.curlFingers rotates every finger joint about (knuckle line × finger
 * direction), which is the PALM NORMAL. That bends the fingers sideways in the palm plane (≈26° per joint at
 * walking, 0.45 rad) instead of flexing them toward the palm, and the thumb is never posed. Result: spread,
 * sideways-hooked "claw" fingers.
 *
 * Here: 1. the finger bones go back to their bind rotations (from the GLB), which removes that rotation exactly;
 *          (the bind pose fingers are already parallel: the ≈22° "spread" came from that sideways bend);
 *       3. each joint flexes toward the palm about its own hinge (finger direction × palm normal), with the
 *          natural cascade (more toward the little finger);
 *       4. the thumb is brought alongside the index (opposition) and slightly flexed.
 */
const FINGERS = ['Index', 'Middle', 'Ring', 'Pinky'] as const;
/** flexion (rad) per joint [MCP, PIP, DIP]: relaxed hand of a walker */
export const HAND_FLEX: Record<(typeof FINGERS)[number], [number, number, number]> = {
  Index: [0.42, 0.62, 0.4],
  Middle: [0.5, 0.7, 0.42],
  Ring: [0.56, 0.76, 0.44],
  Pinky: [0.62, 0.8, 0.46],
};
const THUMB_OPPOSE = 0.5; // fraction of the angle toward the index middle phalanx
const THUMB_FLEX = 0.3;

const qa = new THREE.Quaternion();
const qp = new THREE.Quaternion();

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export const poseHands = (root: THREE.Object3D, _gaitCurl: number, steps = 'uft') => {
  const B = (n: string) => root.getObjectByName(`mixamorig${n}`) as THREE.Object3D | undefined;
  const P = (b: THREE.Object3D) => b.getWorldPosition(new THREE.Vector3());
  const rotW = (b: THREE.Object3D, axis: THREE.Vector3, ang: number) => {
    if (!b.parent || !isFinite(ang) || Math.abs(ang) < 1e-6 || axis.lengthSq() < 1e-12) return;
    b.parent.getWorldQuaternion(qp);
    qa.setFromAxisAngle(axis.clone().normalize(), ang);
    // world' = qa · world  →  local' = parent⁻¹ · qa · parent · local
    b.quaternion.premultiply(qp.clone().invert().multiply(qa).multiply(qp));
    b.updateMatrixWorld(true);
  };
  const aimPart = (b: THREE.Object3D, tip: THREE.Object3D, target: THREE.Vector3, k: number) => {
    const o = P(b);
    const a = P(tip).sub(o);
    const t = target.clone().sub(o);
    rotW(b, a.clone().cross(t), a.angleTo(t) * k);
  };
  root.updateMatrixWorld(true);
  for (const side of ['Left', 'Right'] as const) {
    const g = (n: string) => B(`${side}Hand${n}`);
    const hand = B(`${side}Hand`);
    const i1 = g('Index1');
    const p1 = g('Pinky1');
    const t1 = g('Thumb1');
    if (!hand || !i1 || !p1 || !t1) continue;
    // 1. fingers back to their bind rotations (read from the GLB): exactly removes CoachRig.curlFingers
    if (steps.includes('u')) {
      for (const f of [...FINGERS, 'Thumb']) {
        for (let j = 1; j <= 3; j++) {
          const b = g(`${f}${j}`);
          const r = FINGER_REST[`${side}Hand${f}${j}`];
          if (b && r) b.quaternion.set(...r);
        }
      }
      hand.updateMatrixWorld(true);
    }
    // palm normal, pointing to the palm side (the thumb base sits on the palm side of the knuckle plane)
    const pn = P(i1).sub(P(hand)).cross(P(p1).sub(P(hand))).normalize();
    if (P(t1).sub(P(hand)).dot(pn) < 0) pn.negate();
    // 3. flexion toward the palm: hinge = finger direction × palm normal (moves the next joint toward the palm)
    for (const f of steps.includes('f') ? FINGERS : []) {
      for (let j = 1; j <= 3; j++) {
        const b = g(`${f}${j}`);
        const next = g(`${f}${j + 1}`);
        if (!b || !next) continue;
        rotW(b, P(next).sub(P(b)).cross(pn), HAND_FLEX[f][j - 1]);
      }
    }
    // 4. thumb alongside the index middle phalanx, on the palm side, then slightly flexed
    const t2 = g('Thumb2');
    const t4 = g('Thumb4');
    const i2 = g('Index2');
    const i3 = g('Index3');
    if (t2 && t4 && i2 && i3 && steps.includes('t')) {
      const target = P(i2).lerp(P(i3), 0.5).addScaledVector(pn, 0.016);
      aimPart(t1, t4, target, THUMB_OPPOSE);
      aimPart(t2, t4, target, THUMB_FLEX);
    }
  }
};
