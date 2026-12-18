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
// Polish pass: more knuckle (MCP) bend and a stronger cascade toward the little finger, so the fingers read as
// loosely curled from every camera angle (draft 3 read as straight when seen from the back of the hand), while
// the PIP/DIP stay moderate (no fist, no claw). Totals ≈ 96 / 108 / 116 / 125°.
export const HAND_FLEX: Record<(typeof FINGERS)[number], [number, number, number]> = {
  Index: [0.6, 0.72, 0.36],
  Middle: [0.68, 0.8, 0.4],
  Ring: [0.76, 0.86, 0.42],
  Pinky: [0.84, 0.9, 0.44],
};
/** MCP adduction toward the middle finger (rad): closes the even gaps between the fingers (natural spacing) */
const CONVERGE: Partial<Record<(typeof FINGERS)[number], number>> = {Index: 0.09, Ring: 0.09, Pinky: 0.18};
const THUMB_OPPOSE = 0.5; // fraction of the angle toward the index middle phalanx
const THUMB_FLEX = 0.3;
/** forearm pronation (rad): the palm turns partly backward, as in natural walking (palm toward the thigh and
 *  slightly behind it); without it the curl points straight at the body and, from the side, reads as stiff */
const PRONATE = 0.2;
/** relaxed wrist: slight ulnar deviation (rad) */
const WRIST_ULNAR = 0.06;
/** arm–hand coordination: the fingers and wrist follow the arm swing with a small lag (rad amplitudes) */
const SWING_CURL = 0.05;
const SWING_WRIST = 0.07;
const SWING_LAG = 0.7; // rad of gait phase behind the arm swing
/** body clearance: every hand joint stays at least this far from the thigh axis (m); thigh + shorts ≈ 9–10 cm */
const THIGH_CLEAR = 0.115;

const qa = new THREE.Quaternion();
const qp = new THREE.Quaternion();

/**
 * @param phase gait phase (rad, one stride = 2π) for the swing-coupled follow-through; omit for a static pose
 * @param steps p = pronate, u = reset to bind, c = converge, f = flex, t = thumb, w = wrist, a = arm clearance (default: all)
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export const poseHands = (root: THREE.Object3D, _gaitCurl: number, steps = 'pucftwa', phase?: number) => {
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
    // 0. forearm pronation about the forearm's own axis, toward palm-backward (sign from the current palm normal)
    const fore = B(`${side}ForeArm`);
    const lUp = B('LeftUpLeg');
    const rUp = B('RightUpLeg');
    const hips = B('Hips');
    const spine = B('Spine');
    if (steps.includes('p') && fore && lUp && rUp && hips && spine) {
      const fwd = P(lUp).sub(P(rUp)).cross(P(spine).sub(P(hips))).normalize();
      const ax = P(hand).sub(P(fore)).normalize();
      const n0 = P(i1).sub(P(hand)).cross(P(p1).sub(P(hand))).normalize();
      if (P(t1).sub(P(hand)).dot(n0) < 0) n0.negate();
      // turning n0 about ax by +θ moves it along ax × n0: pick the sign that turns the palm toward −fwd
      rotW(fore, ax, ax.clone().cross(n0).dot(fwd) < 0 ? PRONATE : -PRONATE);
    }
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
    // swing follow-through: the arm swing is opposite for the two sides; the hand lags behind it
    const sw = phase === undefined ? 0 : Math.sin(phase - SWING_LAG + (side === 'Left' ? 0 : Math.PI));
    // 2. natural spacing: index, ring and little finger lean slightly toward the middle finger (in the palm plane)
    const m1 = g('Middle1');
    for (const f of steps.includes('c') && m1 ? FINGERS : []) {
      const k = CONVERGE[f];
      const b = g(`${f}1`);
      const next = g(`${f}2`);
      if (!k || !b || !next || !m1) continue;
      const dir = P(next).sub(P(b));
      const toMid = P(m1).sub(P(b));
      // axis about which a positive rotation turns dir toward the middle finger
      rotW(b, dir.clone().cross(toMid).dot(pn) >= 0 ? pn : pn.clone().negate(), k);
    }
    // 3. flexion toward the palm: hinge = finger direction × palm normal (moves the next joint toward the palm)
    for (const f of steps.includes('f') ? FINGERS : []) {
      // one hinge per finger (proximal phalanx × palm normal), fixed before flexing: all three joints bend in
      // the same plane. Taking each phalanx's own direction degenerates once it points along the palm normal
      // (≈ 90° of curl) and twists the last joint backwards.
      const b1 = g(`${f}1`);
      const b2 = g(`${f}2`);
      if (!b1 || !b2) continue;
      const hinge = P(b2).sub(P(b1)).cross(pn).normalize();
      for (let j = 1; j <= 3; j++) {
        const b = g(`${f}${j}`);
        if (!b) continue;
        rotW(b, hinge, HAND_FLEX[f][j - 1] * (1 + SWING_CURL * sw));
      }
    }
    // 4. thumb alongside the index middle phalanx, on the palm side, then slightly flexed
    const t2 = g('Thumb2');
    const t4 = g('Thumb4');
    const i2 = g('Index2');
    const i3 = g('Index3');
    if (t2 && t4 && i2 && i3 && m1 && steps.includes('t')) {
      // pad beside the index middle phalanx: on its thumb side and only a little toward the palm, so the
      // thumb lies along the index instead of crossing in front of the fingers (which read as a fist)
      const radial = P(i1).sub(P(m1)).normalize();
      const target = P(i2).lerp(P(i3), 0.5).addScaledVector(radial, 0.03).addScaledVector(pn, 0.012);
      aimPart(t1, t4, target, THUMB_OPPOSE);
      aimPart(t2, t4, target, THUMB_FLEX);
    }
    // 5. wrist: slight ulnar deviation (toward the little finger, about the palm normal) and a small
    //    flexion/extension that trails the arm swing. The fingers are children of the hand, so they follow.
    const mid = g('Middle1');
    if (steps.includes('w') && mid) {
      const u = P(mid).sub(P(hand));
      const toPinky = P(p1).sub(P(i1));
      rotW(hand, u.clone().cross(toPinky).dot(pn) >= 0 ? pn : pn.clone().negate(), WRIST_ULNAR);
      rotW(hand, u.clone().cross(pn), SWING_WRIST * sw);
    }
    // 6. body clearance: if a curled finger comes closer to the thigh than THIGH_CLEAR, the upper arm swings
    //    out (abducts) by just the missing distance. Continuous in the pose, so it never pops; usually 0–5°.
    const arm = B(`${side}Arm`);
    const hip = B(`${side}UpLeg`);
    const knee = B(`${side}Leg`);
    if (steps.includes('a') && arm && hip && knee) {
      const a = P(hip);
      const ab = P(knee).sub(a);
      let worst = Infinity;
      let lat = new THREE.Vector3();
      for (const n of ['', ...FINGERS.flatMap((f) => [2, 3, 4].map((j) => `${f}${j}`)), 'Thumb3', 'Thumb4']) {
        const o = n ? g(n) : hand;
        if (!o) continue;
        const q = P(o);
        const t = THREE.MathUtils.clamp(q.clone().sub(a).dot(ab) / ab.lengthSq(), 0, 1);
        const off = q.sub(a.clone().addScaledVector(ab, t));
        if (off.length() < worst) {
          worst = off.length();
          lat = off;
        }
      }
      const deficit = THIGH_CLEAR - worst;
      if (deficit > 0) {
        lat.y = 0;
        const reach = P(hand).sub(P(arm));
        rotW(arm, reach.clone().cross(lat), deficit / reach.length());
      }
    }
  }
};
