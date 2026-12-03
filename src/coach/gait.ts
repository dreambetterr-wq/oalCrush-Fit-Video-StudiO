import * as THREE from 'three';

/**
 * Procedural biomechanical gait for the GOALCRUSH Coach (Mixamo rig).
 *
 * The coach kit ships no walking mocap, so both gaits are generated here.
 * The real skeleton is driven with two-bone leg IK, not by moving or
 * stretching an image.
 *
 *  - Feet are planted on the treadmill belt. During stance the contact point
 *    (heel, then the whole foot, then the ball) travels backwards at exactly
 *    the belt speed, so the feet cannot slide.
 *  - Heel rocker, foot-flat and toe rocker phases, then a swing whose end
 *    velocities match the belt, so there is no scuffing at contact.
 *  - Pelvis bob, sway, yaw and list. Counter-rotating thorax. Arms swing
 *    opposite to the legs with phase-dependent elbow flexion.
 *  - The belt may be inclined (12% grade = 6.84°). The body stays upright and
 *    leans slightly into the hill, as people do on an inclined treadmill.
 *
 * Everything is a pure function of time, so renders are deterministic.
 */

export type GaitParams = {
  speed: number; // belt speed m/s
  period: number; // stride (two steps) in seconds
  duty: number; // stance fraction of the stride
  stepWidth: number; // lateral ankle offset from the midline
  hipDrop: number; // pelvis lowered from standing height
  bob: number; // vertical pelvis amplitude
  run: boolean; // pelvis lowest at mid-stance (spring-mass) instead of highest (vaulting)
  lift: number; // ankle clearance in swing
  liftPeak: number; // 0–1 position of max clearance in swing
  backKick: number; // extra heel recovery behind the body (running)
  heelStrike: number; // rad, toes up at initial contact
  toeOff: number; // rad, heel up at toe-off
  rocker: [number, number]; // stance fractions where heel rocker ends and toe rocker starts
  center: number; // belt coordinate of mid-stance relative to the pelvis
  lean: number; // forward trunk lean (rad)
  pelvisYaw: number;
  pelvisRoll: number;
  sway: number;
  armSwing: number;
  armBias: number; // mean shoulder flexion (+ forward)
  elbow: number; // mean elbow flexion
  elbowSwing: number;
  headBob: number;
};

export const WALK_3MPH: GaitParams = {
  speed: 1.341, // 3 mph
  period: 1.12, // ≈107 steps/min
  duty: 0.62,
  stepWidth: 0.1,
  hipDrop: 0.045,
  bob: 0.018,
  run: false,
  lift: 0.075,
  liftPeak: 0.42,
  backKick: 0.03,
  heelStrike: 0.3,
  toeOff: 0.5,
  rocker: [0.14, 0.58],
  center: 0.02,
  lean: 0.06,
  pelvisYaw: 0.07,
  pelvisRoll: 0.05,
  sway: 0.018,
  armSwing: 0.3,
  armBias: -0.02,
  elbow: 0.32,
  elbowSwing: 0.16,
  headBob: 0.0,
};

export const RUN: GaitParams = {
  speed: 2.9,
  period: 0.72, // ≈167 steps/min
  duty: 0.36,
  stepWidth: 0.075,
  hipDrop: 0.06,
  bob: 0.028,
  run: true,
  lift: 0.34,
  liftPeak: 0.36,
  backKick: 0.24,
  heelStrike: 0.12,
  toeOff: 0.62,
  rocker: [0.08, 0.42],
  center: -0.1,
  lean: 0.12,
  pelvisYaw: 0.1,
  pelvisRoll: 0.05,
  sway: 0.012,
  armSwing: 0.5,
  armBias: 0.04,
  elbow: 1.3,
  elbowSwing: 0.18,
  headBob: 0.0,
};

/** Blend two parameter sets (used for ramping the walker's incline etc.). */
export const mixGait = (a: GaitParams, b: GaitParams, k: number): GaitParams => {
  const out = {...a} as Record<string, unknown>;
  for (const key of Object.keys(a) as (keyof GaitParams)[]) {
    const va = a[key];
    const vb = b[key];
    if (typeof va === 'number' && typeof vb === 'number') out[key] = va + (vb - va) * k;
    else if (Array.isArray(va) && Array.isArray(vb)) out[key] = [va[0] + (vb[0] - va[0]) * k, va[1] + (vb[1] - va[1]) * k];
    else out[key] = k < 0.5 ? va : vb;
  }
  return out as GaitParams;
};

const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);
const TAU = Math.PI * 2;
const qAxis = (axis: THREE.Vector3, a: number) => new THREE.Quaternion().setFromAxisAngle(axis, a);
const smooth = (x: number) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};
const fract = (x: number) => x - Math.floor(x);

/** Toes-up pitch in the rig's sagittal plane (rig forward = +z). */
const pitchQ = (p: number) => qAxis(X, -p);

type Rest = {
  q: Map<THREE.Bone, THREE.Quaternion>; // local rest rotations
  p: Map<THREE.Bone, THREE.Vector3>; // local rest positions
  rootQ: Map<string, THREE.Quaternion>; // rest rotations in rig space
  pos: Record<string, THREE.Vector3>; // rest joint positions in rig space
  thigh: number;
  shin: number;
  heelZ: number;
};

/** A posable coach instance. All IK happens in the rig's own space. */
export class CoachRig {
  readonly root: THREE.Object3D;
  readonly bones: Record<string, THREE.Bone> = {};
  private rest: Rest;
  /** Diagnostics: largest unreachable IK distance in the last pose (m). */
  shortfall = 0;

  constructor(root: THREE.Object3D) {
    this.root = root;
    root.traverse((o) => {
      if ((o as THREE.Bone).isBone) this.bones[o.name.replace('mixamorig', '')] = o as THREE.Bone;
    });
    const q = new Map<THREE.Bone, THREE.Quaternion>();
    const p = new Map<THREE.Bone, THREE.Vector3>();
    Object.values(this.bones).forEach((b) => {
      q.set(b, b.quaternion.clone());
      p.set(b, b.position.clone());
    });
    root.updateMatrixWorld(true);
    const inv = root.matrixWorld.clone().invert();
    const invQ = root.getWorldQuaternion(new THREE.Quaternion()).invert();
    const pos: Record<string, THREE.Vector3> = {};
    const rootQ = new Map<string, THREE.Quaternion>();
    for (const [n, b] of Object.entries(this.bones)) {
      pos[n] = new THREE.Vector3().setFromMatrixPosition(b.matrixWorld).applyMatrix4(inv);
      rootQ.set(n, invQ.clone().multiply(b.getWorldQuaternion(new THREE.Quaternion())));
    }
    this.rest = {
      q,
      p,
      rootQ,
      pos,
      thigh: pos.LeftUpLeg.distanceTo(pos.LeftLeg),
      shin: pos.LeftLeg.distanceTo(pos.LeftFoot),
      heelZ: -0.14,
    };
  }

  get restPositions() {
    return this.rest.pos;
  }

  reset() {
    for (const b of Object.values(this.bones)) {
      b.quaternion.copy(this.rest.q.get(b)!);
      b.position.copy(this.rest.p.get(b)!);
    }
    this.root.updateMatrixWorld(true);
  }

  // ── rig-space helpers ────────────────────────────────────────────────
  private rootInvQ() {
    return this.root.getWorldQuaternion(new THREE.Quaternion()).invert();
  }
  private rigPos(b: THREE.Object3D) {
    return new THREE.Vector3().setFromMatrixPosition(b.matrixWorld).applyMatrix4(this.root.matrixWorld.clone().invert());
  }
  private rigQ(b: THREE.Object3D) {
    return this.rootInvQ().multiply(b.getWorldQuaternion(new THREE.Quaternion()));
  }
  /** Set a bone's rotation expressed in rig space. */
  setRigQ(name: string, q: THREE.Quaternion) {
    const b = this.bones[name];
    const parentQ = this.rigQ(b.parent!);
    b.quaternion.copy(parentQ.invert().multiply(q));
    b.updateMatrixWorld(true);
  }
  /** Pre-rotate a bone by q (rig space) about its own pivot. */
  rotateRig(name: string, q: THREE.Quaternion) {
    this.setRigQ(name, q.clone().multiply(this.rigQ(this.bones[name])));
  }
  /** Swing a bone so that its child joint lies along `dir` (rig space). */
  aim(name: string, child: string, dir: THREE.Vector3) {
    const b = this.bones[name];
    const d0 = this.rigPos(this.bones[child]).sub(this.rigPos(b)).normalize();
    const dq = new THREE.Quaternion().setFromUnitVectors(d0, dir.clone().normalize());
    this.setRigQ(name, dq.multiply(this.rigQ(b)));
  }

  /** Analytic two-bone IK: hip→knee→ankle reaching `target` (rig space). */
  legIK(side: 'Left' | 'Right', target: THREE.Vector3, pole: THREE.Vector3) {
    const up = `${side}UpLeg`;
    const H = this.rigPos(this.bones[up]);
    const a = this.rest.thigh;
    const b = this.rest.shin;
    const D = target.clone().sub(H);
    const dist = D.length();
    const reach = (a + b) * 0.9995;
    const d = Math.min(Math.max(dist, Math.abs(a - b) + 1e-3), reach);
    this.shortfall = Math.max(this.shortfall, dist - d);
    const u = D.normalize();
    const x = (a * a - b * b + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, a * a - x * x));
    const w = pole.clone().sub(u.clone().multiplyScalar(pole.dot(u))).normalize();
    const K = H.clone().addScaledVector(u, x).addScaledVector(w, h);
    this.aim(up, `${side}Leg`, K.clone().sub(H));
    const T = H.clone().addScaledVector(u, d);
    this.aim(`${side}Leg`, `${side}Foot`, T.sub(this.rigPos(this.bones[`${side}Leg`])));
  }

  /**
   * Pose a gait cycle at time t (s).
   * slope: belt incline in radians (belt rises toward +z).
   * beltY: height of the belt surface under the coach (rig space, at z = 0).
   */
  poseGait(t: number, g: GaitParams, slope = 0, phaseOffset = 0) {
    this.reset();
    this.shortfall = 0;
    const R = this.rest;
    const sinA = Math.sin(slope);
    const cosA = Math.cos(slope);
    const belt = (x: number, s: number, n: number) => new THREE.Vector3(x, s * sinA + n * cosA, s * cosA - n * sinA);
    const phiL = fract(t / g.period + phaseOffset);
    const phiR = fract(phiL + 0.5);
    const T = g.period;
    const stanceT = g.duty * T;
    const L = g.speed * stanceT; // belt travel during stance

    // Rest foot geometry (flat, rig space, relative to the ankle).
    const ankleY = R.pos.LeftFoot.y;
    const ankleZ = R.pos.LeftFoot.z;
    const heel = new THREE.Vector3(0, -ankleY, R.heelZ - ankleZ); // heel contact relative to ankle
    const ball = new THREE.Vector3(0, -ankleY, R.pos.LeftToeBase.z - ankleZ); // sole under the ball of the foot
    const footLen = ball.z - heel.z;

    /** Ankle position + foot pitch for a leg at phase φ. */
    const footState = (phi: number) => {
      // heel belt coordinate at initial contact; mid-stance (u≈0.45) centred under the pelvis
      const sHS = g.center + L * 0.45 - heel.z - footLen * 0.35;
      const anklePose = (sHeel: number, pitch: number, onBall: boolean) => {
        const rot = pitchQ(pitch);
        if (onBall) {
          const contact = belt(0, sHeel + footLen, 0);
          const rel = ball.clone().negate().applyQuaternion(rot).applyQuaternion(pitchQ(slope));
          return contact.add(rel);
        }
        const contact = belt(0, sHeel, 0);
        const rel = heel.clone().negate().applyQuaternion(rot).applyQuaternion(pitchQ(slope));
        return contact.add(rel);
      };
      const stanceAt = (u: number) => {
        const sHeel = sHS - g.speed * u * stanceT;
        const [r1, r2] = g.rocker;
        if (u < r1) {
          const pitch = g.heelStrike * (1 - smooth(u / r1));
          return {ankle: anklePose(sHeel, pitch, false), pitch, toe: 0};
        }
        if (u < r2) return {ankle: anklePose(sHeel, 0, false), pitch: 0, toe: 0};
        const k = (u - r2) / (1 - r2);
        const pitch = -g.toeOff * k * k * (1.6 - 0.6 * k);
        return {ankle: anklePose(sHeel, pitch, true), pitch, toe: -pitch};
      };
      if (phi < g.duty) return {...stanceAt(phi / g.duty), stance: true};
      // swing: Hermite between toe-off and next contact, end velocities = belt
      const u = (phi - g.duty) / (1 - g.duty);
      const swingT = T - stanceT;
      const A0 = stanceAt(1).ankle;
      const A1 = stanceAt(0).ankle;
      // express in belt coordinates (s along belt, n normal)
      const toBelt = (p: THREE.Vector3) => ({s: p.y * sinA + p.z * cosA, n: p.y * cosA - p.z * sinA});
      const a0 = toBelt(A0);
      const a1 = toBelt(A1);
      const v = -g.speed * swingT;
      const h00 = 2 * u ** 3 - 3 * u ** 2 + 1;
      const h10 = u ** 3 - 2 * u ** 2 + u;
      const h01 = -2 * u ** 3 + 3 * u ** 2;
      const h11 = u ** 3 - u ** 2;
      let s = h00 * a0.s + h10 * v + h01 * a1.s + h11 * v;
      let n = a0.n + (a1.n - a0.n) * smooth(u);
      const peak = g.liftPeak;
      const lift = u < peak ? Math.sin((u / peak) * Math.PI * 0.5) : Math.cos(((u - peak) / (1 - peak)) * Math.PI * 0.5);
      n += g.lift * lift * lift * (3 - 2 * lift) ** 0.0;
      s -= g.backKick * Math.sin(Math.PI * Math.min(1, u / 0.75)) ** 2;
      const pitch = -g.toeOff + (g.heelStrike + g.toeOff) * smooth((u - 0.1) / 0.85);
      return {ankle: belt(0, s, n), pitch, toe: -g.toeOff * (1 - smooth(u / 0.3)) * 0.5, stance: false};
    };

    const L_ = footState(phiL);
    const R_ = footState(phiR);

    // ── pelvis ─────────────────────────────────────────────────────────
    const mid = g.duty * 0.5;
    const bobPhase = Math.cos(2 * TAU * (phiL - mid));
    const bob = g.run ? -g.bob * bobPhase : g.bob * bobPhase;
    const hipY = R.pos.Hips.y - g.hipDrop + bob;
    const sway = g.sway * Math.cos(TAU * (phiL - mid));
    const hips = this.bones.Hips;
    const hipsPosRig = new THREE.Vector3(sway, hipY, R.pos.Hips.z);
    // hips' parent is the armature node (identity in this rig): convert anyway
    const parentInv = hips.parent!.matrixWorld.clone().invert().multiply(this.root.matrixWorld);
    hips.position.copy(hipsPosRig.applyMatrix4(parentInv));
    const yaw = -g.pelvisYaw * Math.cos(TAU * phiL);
    const roll = g.pelvisRoll * Math.cos(TAU * (phiL - mid));
    const pelvisQ = qAxis(Y, yaw).multiply(qAxis(Z, roll)).multiply(qAxis(X, g.lean * 0.5));
    this.setRigQ('Hips', pelvisQ.clone().multiply(R.rootQ.get('Hips')!));

    // ── legs ──────────────────────────────────────────────────────────
    const legs: ['Left' | 'Right', typeof L_, number][] = [
      ['Left', L_, 1],
      ['Right', R_, -1],
    ];
    for (const [side, st, sign] of legs) {
      const target = st.ankle.clone();
      target.x = sign * g.stepWidth + sway * 0.25;
      const pole = new THREE.Vector3(sign * 0.12, 0, 1).normalize();
      this.legIK(side, target, pole);
      // foot orientation: rest orientation pitched with the belt + rocker
      const restFoot = R.rootQ.get(`${side}Foot`)!;
      this.setRigQ(`${side}Foot`, pitchQ(slope + st.pitch).multiply(restFoot));
      const restToe = R.rootQ.get(`${side}ToeBase`)!;
      this.setRigQ(`${side}ToeBase`, pitchQ(slope + st.pitch + st.toe).multiply(restToe));
    }

    // ── trunk: thorax counter-rotates against the pelvis ─────────────────
    this.rotateRig('Spine', qAxis(X, g.lean * 0.25));
    this.rotateRig('Spine1', qAxis(Y, -yaw * 0.9).multiply(qAxis(Z, -roll * 0.6)));
    this.rotateRig('Spine2', qAxis(Y, -yaw * 0.7).multiply(qAxis(X, g.lean * 0.25)));
    // head stays level and looking forward (+ tiny run nod)
    // neck takes back part of the thorax yaw so the gaze stays forward
    this.setRigQ('Neck', R.rootQ.get('Neck')!.clone().premultiply(qAxis(X, -g.lean * 0.6)).premultiply(qAxis(Y, yaw * 0.15)));
    this.setRigQ('Head', R.rootQ.get('Head')!.clone().premultiply(qAxis(X, g.headBob * Math.cos(2 * TAU * phiL))));

    // ── arms: opposite to the same-side leg ──────────────────────────────
    const armSides: ['Left' | 'Right', number, number][] = [
      ['Left', 1, phiL],
      ['Right', -1, phiR],
    ];
    for (const [side, sign, phi] of armSides) {
      // leg forward at contact (φ=0) → arm back
      const sw = -Math.cos(TAU * phi);
      const swing = g.armBias + g.armSwing * sw;
      const down = new THREE.Vector3(sign * (g.run ? 0.16 : 0.13), -1, -0.02).normalize();
      const upper = down.clone().applyQuaternion(qAxis(X, -swing));
      this.aim(`${side}Arm`, `${side}ForeArm`, upper);
      // the forearm trails the upper arm slightly (it is a passive pendulum)
      const swLag = -Math.cos(TAU * (phi - 0.06));
      const flex = g.elbow + g.elbowSwing * (0.5 + 0.5 * swLag);
      const fore = new THREE.Vector3(sign * (g.run ? -0.12 : 0.02), -1, 0).normalize().applyQuaternion(qAxis(X, -(swing + flex)));
      this.aim(`${side}ForeArm`, `${side}Hand`, fore);
    }
    // relaxed hands / loose fists
    this.curlFingers(g.run ? 1.0 : 0.45);
  }

  /** Curl the finger chains toward the palm (hinge ⟂ to finger and knuckle line). */
  fingerCurlSign = 1;
  private curlFingers(amount: number) {
    for (const side of ['Left', 'Right'] as const) {
      const sideSign = side === 'Left' ? 1 : -1;
      for (const f of ['Index', 'Middle', 'Ring', 'Pinky']) {
        for (let j = 1; j <= 3; j++) {
          const n = `${side}Hand${f}${j}`;
          const next = this.bones[`${side}Hand${f}${j + 1}`];
          if (!this.bones[n]) continue;
          const across = this.rigPos(this.bones[`${side}HandPinky1`]).sub(this.rigPos(this.bones[`${side}HandIndex1`]));
          const dir = next
            ? this.rigPos(next).sub(this.rigPos(this.bones[n]))
            : this.rigPos(this.bones[n]).sub(this.rigPos(this.bones[`${side}Hand${f}${j - 1}`]));
          const axis = across.cross(dir).normalize().multiplyScalar(sideSign * this.fingerCurlSign);
          this.rotateRig(n, qAxis(axis, amount * (j === 1 ? 0.8 : 1.0)));
        }
      }
    }
  }
}
