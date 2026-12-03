import * as THREE from 'three';
import {CoachRig} from './gait';

/**
 * Whole-body poses for the coach that are not gait: push-up plank, sitting
 * exhausted, lying on the back with a phone, lying face down.
 *
 * Every pose has two parts:
 *   body — a rigid transform from rig space to the lane (position + rotation)
 *   bones — local bone rotations, built with IK against targets given in
 *           lane space (floor at y = 0, the coach's head toward +z).
 * Poses can be snapshotted and blended, so one coach can morph between them.
 */
const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const qAxis = (axis: THREE.Vector3, a: number) => new THREE.Quaternion().setFromAxisAngle(axis, a);
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const SIDES = [
  ['Left', 1],
  ['Right', -1],
] as const;

export type PoseSnapshot = {pos: THREE.Vector3; q: THREE.Quaternion; bones: THREE.Quaternion[]};

export type PlankOpts = {
  /** 0 = arms straight (top), 1 = chest at the floor (bottom). */
  depth: number;
  /** Head turn to the side (rad), e.g. looking at the others. */
  look?: number;
  /** Hip sag (rad) — tired form. */
  sag?: number;
  /** Small tremble amplitude (rad). */
  shake?: number;
  time?: number;
};

export class PoseRig extends CoachRig {
  /** Rig → lane transform. */
  readonly bodyPos = new THREE.Vector3();
  readonly bodyQ = new THREE.Quaternion();
  private boneList: THREE.Bone[];

  constructor(root: THREE.Object3D) {
    super(root);
    this.boneList = Object.values(this.bones);
  }

  // ── frames ─────────────────────────────────────────────────────────
  private setBody(q: THREE.Quaternion, rigPoint: THREE.Vector3, lanePoint: THREE.Vector3) {
    this.bodyQ.copy(q);
    this.bodyPos.copy(lanePoint).sub(rigPoint.clone().applyQuaternion(q));
  }
  toRig(p: THREE.Vector3) {
    return p.clone().sub(this.bodyPos).applyQuaternion(this.bodyQ.clone().invert());
  }
  dirToRig(d: THREE.Vector3) {
    return d.clone().applyQuaternion(this.bodyQ.clone().invert());
  }
  toLane(p: THREE.Vector3) {
    return p.clone().applyQuaternion(this.bodyQ).add(this.bodyPos);
  }
  /** Lane-space position of a joint (current pose). */
  joint(name: string) {
    return this.toLane(this.rigPos(this.bones[name]));
  }
  /** Lane x of the coach's own left (+1) or right (−1) side. */
  private sideX(side: 1 | -1) {
    return Math.sign(X.clone().applyQuaternion(this.bodyQ).x || 1) * side;
  }

  // ── IK ─────────────────────────────────────────────────────────────
  /**
   * Rotate a bone so its axis (toward `child`) points along `axis` AND a reference direction
   * fixed to the bone (`refRest`, given in rig space at the rest pose) points as close as
   * possible to `ref`. Unlike a shortest-arc aim, this pins the bone's roll, so there is
   * no twist/flip however far the bone swings.
   */
  aimFrame(name: string, child: string, axis: THREE.Vector3, ref: THREE.Vector3, refRest: THREE.Vector3) {
    const b = this.bones[name];
    const qc = this.rigQ(b);
    const restQ = this.rest.rootQ.get(name)!;
    // reference vector carried by the bone in its current orientation
    const local = refRest.clone().applyQuaternion(restQ.clone().invert());
    const s0 = local.applyQuaternion(qc);
    const a0 = this.rigPos(this.bones[child]).sub(this.rigPos(b)).normalize();
    const basis = (a: THREE.Vector3, r: THREE.Vector3) => {
      const x = a.clone().normalize();
      const y = r.clone().sub(x.clone().multiplyScalar(r.dot(x)));
      if (y.lengthSq() < 1e-8) y.set(0, 0, 1).sub(x.clone().multiplyScalar(x.z));
      y.normalize();
      const z = x.clone().cross(y);
      return new THREE.Matrix4().makeBasis(x, y, z);
    };
    const B0 = basis(a0, s0);
    const B1 = basis(axis, ref);
    const R = new THREE.Quaternion().setFromRotationMatrix(B1.multiply(B0.transpose()));
    this.setRigQ(name, R.multiply(qc));
  }

  /**
   * Two-bone IK in rig space toward a lane-space target with a lane-space pole.
   * With `anterior` (rig-space rest direction the limb flexes toward, e.g. +z for the
   * elbow), the upper bone's roll is pinned to the bend plane — stable, flip-free.
   */
  limbIK(upper: string, mid: string, end: string, target: THREE.Vector3, pole: THREE.Vector3, anterior?: THREE.Vector3, ref?: {q: THREE.Quaternion; dir: THREE.Vector3}) {
    const R = this.rest.pos;
    const a = R[upper].distanceTo(R[mid]);
    const b = R[mid].distanceTo(R[end]);
    const H = this.rigPos(this.bones[upper]);
    const T = this.toRig(target);
    const P = this.dirToRig(pole).normalize();
    const D = T.clone().sub(H);
    const dist = D.length();
    const d = Math.min(Math.max(dist, Math.abs(a - b) + 1e-3), (a + b) * 0.9995);
    const u = D.normalize();
    const x = (a * a - b * b + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, a * a - x * x));
    const w = P.sub(u.clone().multiplyScalar(P.dot(u))).normalize();
    const K = H.clone().addScaledVector(u, x).addScaledVector(w, h);
    if (ref) {
      // swing from a known-good reference orientation (no roll drift)
      const arc = new THREE.Quaternion().setFromUnitVectors(ref.dir, K.clone().sub(H).normalize());
      this.setRigQ(upper, arc.multiply(ref.q.clone()));
    } else if (anterior) this.aimFrame(upper, mid, K.clone().sub(H), w.clone().negate(), anterior);
    else this.aim(upper, mid, K.clone().sub(H));
    this.aim(mid, end, H.clone().addScaledVector(u, d).sub(this.rigPos(this.bones[mid])));
  }

  /** Point the hand's fingers along `fingers` with the palm facing `palm` (lane space). */
  orientHand(side: 'Left' | 'Right', fingers: THREE.Vector3, palm: THREE.Vector3) {
    const s = side === 'Left' ? 1 : -1;
    const hand = `${side}Hand`;
    this.aim(hand, `${side}HandMiddle1`, this.dirToRig(fingers));
    const f = this.dirToRig(fingers).normalize();
    const across = this.rigPos(this.bones[`${side}HandPinky1`]).sub(this.rigPos(this.bones[`${side}HandIndex1`]));
    across.sub(f.clone().multiplyScalar(across.dot(f))).normalize();
    // palm normal for this hand = fingers × across (left) / across × fingers (right)
    const want = this.dirToRig(palm).normalize();
    const wantAcross = (s === 1 ? want.clone().cross(f) : f.clone().cross(want)).normalize();
    const ang = Math.atan2(across.clone().cross(wantAcross).dot(f), across.dot(wantAcross));
    this.rotateRig(hand, qAxis(f, ang));
  }

  // ── snapshots ──────────────────────────────────────────────────────
  snapshot(): PoseSnapshot {
    return {pos: this.bodyPos.clone(), q: this.bodyQ.clone(), bones: this.boneList.map((b) => b.quaternion.clone())};
  }
  apply(s: PoseSnapshot) {
    this.bodyPos.copy(s.pos);
    this.bodyQ.copy(s.q);
    this.boneList.forEach((b, i) => b.quaternion.copy(s.bones[i]));
    this.root.updateMatrixWorld(true);
  }
  blend(a: PoseSnapshot, b: PoseSnapshot, k: number) {
    this.bodyPos.lerpVectors(a.pos, b.pos, k);
    this.bodyQ.slerpQuaternions(a.q, b.q, k);
    this.boneList.forEach((bone, i) => bone.quaternion.slerpQuaternions(a.bones[i], b.bones[i], k));
    this.root.updateMatrixWorld(true);
  }

  // ── poses ──────────────────────────────────────────────────────────
  /** Rig-space toe tip used as the plank pivot. */
  static TOE = v(0, 0.012, 0.165);
  static HAND_Y = 0.05;

  /** Body pitch for a plank whose shoulder joints sit at height h. */
  private plankPitch(h: number) {
    const S = this.rest.pos.LeftArm.clone().sub(PoseRig.TOE);
    let lo = 0.4;
    let hi = Math.PI / 2 + 0.1;
    for (let i = 0; i < 40; i++) {
      const m = (lo + hi) / 2;
      const y = S.y * Math.cos(m) - S.z * Math.sin(m);
      if (y > h) lo = m;
      else hi = m;
    }
    return (lo + hi) / 2;
  }
  /** Lane-space z of the shoulders at the top of a push-up (hands go there). */
  private handZ() {
    const S = this.rest.pos.LeftArm.clone().sub(PoseRig.TOE);
    const th = this.plankPitch(PlankTop);
    return S.y * Math.sin(th) + S.z * Math.cos(th) + 0.03;
  }

  plank({depth, look = 0, sag = 0, shake = 0, time = 0}: PlankOpts) {
    this.reset();
    const h = PlankTop + (PlankBottom - PlankTop) * depth;
    const th = this.plankPitch(h);
    this.setBody(qAxis(X, th), PoseRig.TOE, v(0, 0, 0));
    if (sag) {
      this.rotateRig('Hips', qAxis(X, -sag * 0.4));
      this.rotateRig('Spine', qAxis(X, sag * 0.7));
    }
    if (shake) {
      const n = Math.sin(time * 47) * 0.6 + Math.sin(time * 83 + 1) * 0.4;
      this.rotateRig('Spine1', qAxis(X, n * shake));
    }
    const hz = this.handZ();
    for (const [side, s] of SIDES) {
      const sx = this.sideX(s);
      const target = v(sx * 0.27, PoseRig.HAND_Y, hz);
      this.limbIK(`${side}Arm`, `${side}ForeArm`, `${side}Hand`, target, v(sx * 0.8, 0.1, -1));
      this.orientHand(side, v(sx * 0.18, 0, 1), v(0, -1, 0));
    }
    // neutral neck, eyes a little ahead of the hands
    this.rotateRig('Neck', qAxis(X, -0.12));
    if (look) this.rotateRig('Neck', qAxis(this.dirToRig(v(0, 0, 1)), look));
    this.curlFingers(0.08);
  }

  /**
   * Pull-up on a bar (lane space: bar along x at height `bar`, z = 0, coach facing +z).
   * k: 0 = dead hang (arms straight), 1 = top (chin over the bar).
   * Hands stay locked on the bar; the body is placed so the shoulders sit where the arm
   * geometry puts them, elbows/shoulders follow by IK, legs hang slightly bent and swing.
   */
  pullUp({k, bar, swing = 0, time = 0}: {k: number; bar: number; swing?: number; kick?: number; time?: number}) {
    // pass 1: the dead hang defines each upper arm's reference orientation (its roll)
    const refs = k > 0 ? this.pullUpArmRefs(bar) : null;
    this.reset();
    const R = this.rest.pos;
    const grip = 0.36;
    const wristY = bar - 0.085;
    const wristZ = -0.035;
    // shoulder-joint height: dead hang (arms ~straight) → top (chin just over the bar)
    const armLen = R.LeftArm.distanceTo(R.LeftForeArm) + R.LeftForeArm.distanceTo(R.LeftHand);
    const dx = grip - R.LeftArm.x;
    const hangD = armLen * 0.975;
    const bodyZ = -0.08 - 0.05 * k; // chest comes toward the bar at the top
    const hangS = wristY - Math.sqrt(Math.max(0, hangD * hangD - dx * dx - (wristZ - bodyZ) ** 2));
    const topS = bar - 0.17;
    const S = hangS + (topS - hangS) * k;
    // Body orientation: ONLY a small pitch (pendulum swing about the bar axis).
    // No yaw or roll is ever applied to the hips/spine: the chest always faces +z.
    const q = qAxis(X, swing);
    this.setBody(q, v(0, R.LeftArm.y, R.LeftArm.z), v(0, S, bodyZ));
    // scapulae: elevated in the dead hang, depressed as the pull starts (rotation in the frontal plane only)
    for (const [side, s] of SIDES) this.rotateRig(`${side}Shoulder`, qAxis(v(0, 0, 1), s * (0.3 * (1 - k) - 0.05)));
    for (const [side, s] of SIDES) {
      const sx = this.sideX(s);
      const target = v(sx * grip, wristY, wristZ);
      // stable pole: elbows out and down, a little forward (never behind the body → no flip)
      this.limbIK(`${side}Arm`, `${side}ForeArm`, `${side}Hand`, target, v(sx * 1, -0.6, 0.25), undefined, refs?.[side]);
      // overhand grip: fingers up and over the bar, palm facing forward
      this.orientHand(side, v(sx * 0.05, 1, 0.1), v(0, 0, 1));
    }
    this.curlFingers(1.35);
    // head stays neutral (eyes forward); the chin clears the bar by height alone
    this.rotateRig('Neck', qAxis(X, 0.04 - 0.06 * k));
    // legs: relaxed, knees bent ~25°, ankles together; they swing opposite to the body (±5°)
    const legSwing = -swing * 1.9;
    const bend = (25 * Math.PI) / 180;
    const a = R.LeftUpLeg.distanceTo(R.LeftLeg);
    const b = R.LeftLeg.distanceTo(R.LeftFoot);
    const d = Math.sqrt(a * a + b * b - 2 * a * b * Math.cos(Math.PI - bend));
    for (const [side, s] of SIDES) {
      const sx = this.sideX(s);
      const hip = this.joint(`${side}UpLeg`);
      // ankle just under the pelvis centre, slightly behind (knees forward)
      const dir = v(sx * 0.06 - hip.x, -1, -0.12).normalize();
      dir.applyAxisAngle(X, legSwing);
      const foot = hip.clone().addScaledVector(dir, d);
      this.limbIK(`${side}UpLeg`, `${side}Leg`, `${side}Foot`, foot, v(0, 0.15, 1));
      this.aim(`${side}Foot`, `${side}ToeBase`, this.dirToRig(v(0, -0.8, 0.55).applyAxisAngle(X, legSwing)));
    }
    void time;
  }

  private pullUpArmRefs(bar: number) {
    this.pullUp({k: 0, bar});
    const out = {} as Record<'Left' | 'Right', {q: THREE.Quaternion; dir: THREE.Vector3}>;
    for (const [side] of SIDES) {
      out[side] = {
        q: this.rigQ(this.bones[`${side}Arm`]),
        dir: this.rigPos(this.bones[`${side}ForeArm`]).sub(this.rigPos(this.bones[`${side}Arm`])).normalize(),
      };
    }
    return out;
  }

  /** Sitting on the floor, knees up, forearms on the knees, head hanging. */
  sitTired(breath = 0) {
    this.reset();
    const yaw = -0.6; // turned toward the camera side of the lane
    const q = qAxis(Y, yaw).multiply(qAxis(X, 0.12));
    const H = v(0, 0.12, 0.85);
    this.setBody(q, this.rest.pos.Hips, H);
    const fwd = v(Math.sin(yaw), 0, Math.cos(yaw));
    const lat = v(Math.cos(yaw), 0, -Math.sin(yaw)); // coach's left
    for (const [side, s] of SIDES) {
      const foot = H.clone().addScaledVector(fwd, 0.5).addScaledVector(lat, s * 0.17).setY(0.1);
      this.limbIK(`${side}UpLeg`, `${side}Leg`, `${side}Foot`, foot, fwd.clone().add(v(0, 1.2, 0)));
    }
    this.rotateRig('Spine1', qAxis(X, 0.22 + breath * 0.04));
    this.rotateRig('Spine2', qAxis(X, 0.2 + breath * 0.03));
    for (const [side, s] of SIDES) {
      const hand = H.clone().addScaledVector(fwd, 0.55).addScaledVector(lat, s * 0.1).setY(0.36 + breath * 0.01);
      this.limbIK(`${side}Arm`, `${side}ForeArm`, `${side}Hand`, hand, lat.clone().multiplyScalar(s).add(v(0, -0.6, 0)));
    }
    this.rotateRig('Neck', qAxis(X, 0.5));
    this.rotateRig('Head', qAxis(X, 0.35));
    this.curlFingers(0.5);
  }

  /** Lying on the back, one knee up, holding a phone above the face. Returns the phone frame. */
  lieWithPhone(t: number) {
    this.reset();
    // rig (x, y, z) → lane (−x, z, y): face up, head toward +z
    const q = qAxis(X, Math.PI / 2).multiply(qAxis(Y, Math.PI));
    this.setBody(q, v(0, 0, 0), v(0, 0.135, 0.05));
    // right knee up (foot planted), left leg straight and relaxed
    const rs = this.sideX(-1);
    this.limbIK('RightUpLeg', 'RightLeg', 'RightFoot', v(rs * 0.16, 0.1, 0.55), v(0, 1, 0.4));
    this.rotateRig('LeftUpLeg', qAxis(this.dirToRig(v(0, 0, 1)), 0.08));
    // tap the raised foot
    this.rotateRig('RightFoot', qAxis(this.dirToRig(v(1, 0, 0)), 0.18 * Math.max(0, Math.sin(t * 5))));
    const phone = v(0.0, 0.5 + 0.01 * Math.sin(t * 1.3), 1.36);
    for (const [side, s] of SIDES) {
      const sx = this.sideX(s);
      this.limbIK(`${side}Arm`, `${side}ForeArm`, `${side}Hand`, phone.clone().add(v(sx * 0.055, -0.02, -0.04)), v(sx, -0.8, -0.4));
      this.orientHand(side, v(-sx * 0.3, 0.2, 1), v(-sx, 0.2, 0));
    }
    this.rotateRig('Neck', qAxis(X, 0.3));
    this.curlFingers(0.7);
    return {pos: phone, tilt: -0.75};
  }

  /** Flat on the floor face down, arms splayed — the collapse. */
  prone(t = 0) {
    this.reset();
    const q = qAxis(X, Math.PI / 2);
    this.setBody(q, v(0, 0, 0), v(0, 0.125, 0.02));
    for (const [side, s] of SIDES) {
      const sx = this.sideX(s);
      this.limbIK(`${side}Arm`, `${side}ForeArm`, `${side}Hand`, v(sx * 0.5, 0.05, 1.25), v(sx, 0.2, -0.6));
      this.orientHand(side, v(sx * 0.4, 0, 1), v(0, -1, 0));
      this.aim(`${side}Foot`, `${side}ToeBase`, this.dirToRig(v(sx * 0.2, -0.35, -1)));
    }
    this.rotateRig('Neck', qAxis(this.dirToRig(v(0, 0, 1)), 0.9));
    this.rotateRig('Neck', qAxis(X, -0.25));
    this.rotateRig('Spine1', qAxis(X, -0.03 * Math.sin(t * 2)));
    this.curlFingers(0.2);
  }
}

/** Shoulder-joint height at the top and bottom of a push-up (m). */
const PlankTop = 0.575;
const PlankBottom = 0.215;
