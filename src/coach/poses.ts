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

/** Pull-up tuning (metres / radians), checked numerically against the bar (CollisionLab). */
export const PULL = {z0: -0.12, z1: -0.05, top: 0.09, lean: 0.17};

export class PoseRig extends CoachRig {
  /** Rig → lane transform. */
  readonly bodyPos = new THREE.Vector3();
  readonly bodyQ = new THREE.Quaternion();
  /** half the distance between the hands on a pull-up bar (m) */
  gripW = 0.36;
  /** hand bone scale the caller applies (the bar grip offset follows it) */
  handS = 1;
  /** 0: elbows flare out (default) · 1: elbows forward, close to the body (narrower silhouette) */
  elbowFwd = 0;
  /** finger radius multiplier for grip contact (thicker mitten fingers drawn by the reel), default 1 */
  fingerR = 1;
  /** finger length factor (phalanges 2..tip), set with setFingerLength */
  fingerLen = 1;
  /** finger spread of the phone grip (0 = fingers side by side), default 1 */
  fingerSpread = 1;
  private boneList: THREE.Bone[];

  constructor(root: THREE.Object3D) {
    super(root);
    this.boneList = Object.values(this.bones);
  }

  /** Shorter fingers (opt-in): scales the rest offsets of the phalanges and tips (persists through reset). */
  setFingerLength(k: number) {
    if (Math.abs(k - this.fingerLen) < 1e-6) return;
    for (const side of ['Left', 'Right'])
      for (const F of ['Index', 'Middle', 'Ring', 'Pinky', 'Thumb'])
        for (let j = 2; j <= 4; j++) {
          const b = this.bones[`${side}Hand${F}${j}`];
          if (!b) {
            // the tip end (…4) is a plain node under the last phalanx (not reset by reset())
            const end = j === 4 ? this.bones[`${side}Hand${F}3`]?.children[0] : undefined;
            end?.position.multiplyScalar(k / this.fingerLen);
            continue;
          }
          const p = this.rest.p.get(b)!;
          p.multiplyScalar(k / this.fingerLen);
          b.position.copy(p);
        }
    this.fingerLen = k;
    this.gripCache.clear();
    this.root.updateMatrixWorld(true);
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
  /** Rig-space orientation that aimFrame would give (without applying it). */
  frameQuat(name: string, child: string, axis: THREE.Vector3, ref: THREE.Vector3, refRest: THREE.Vector3) {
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
    return R.multiply(qc);
  }
  aimFrame(name: string, child: string, axis: THREE.Vector3, ref: THREE.Vector3, refRest: THREE.Vector3) {
    this.setRigQ(name, this.frameQuat(name, child, axis, ref, refRest));
  }

  /** Rest palm normal (rig space): the A-pose palm faces the body (medial). */
  private restPalm(side: 'Left' | 'Right') {
    const R = this.rest.pos;
    const s = side === 'Left' ? 1 : -1;
    const f = R[`${side}HandMiddle1`].clone().sub(R[`${side}Hand`]).normalize();
    const across = R[`${side}HandPinky1`].clone().sub(R[`${side}HandIndex1`]);
    const n = across.cross(f).normalize();
    if (n.x * s > 0) n.negate();
    return n;
  }

  /**
   * Overhand grip on a bar running along lane x at height `bar`, z = 0.
   * The hand gets a full target orientation (fingers `f`, palm forward); the twist about
   * the forearm axis is split: the hand takes at most ±30°, the forearm the rest, so the
   * wrist never candy-wraps. Fingers then wrap around the bar on a path that stays
   * outside the bar surface, the thumb wraps underneath, opposite the fingers.
   */
  gripBar(side: 'Left' | 'Right', f: THREE.Vector3, n: THREE.Vector3, barCentre: THREE.Vector3) {
    const hand = `${side}Hand`;
    const sx = this.sideX(side === 'Left' ? 1 : -1);
    // 1. target hand orientation (rig space)
    const qt = this.frameQuat(hand, `${side}HandMiddle1`, this.dirToRig(f), this.dirToRig(n), this.restPalm(side));
    // 2. twist about the forearm axis → split between forearm and hand
    const qc = this.rigQ(this.bones[hand]);
    const delta = qt.clone().multiply(qc.clone().invert());
    const axis = this.rigPos(this.bones[hand]).sub(this.rigPos(this.bones[`${side}ForeArm`])).normalize();
    const proj = delta.x * axis.x + delta.y * axis.y + delta.z * axis.z;
    let tau = 2 * Math.atan2(proj, delta.w);
    if (tau > Math.PI) tau -= 2 * Math.PI;
    if (tau < -Math.PI) tau += 2 * Math.PI;
    const lim = (30 * Math.PI) / 180;
    const handTw = Math.max(-lim, Math.min(lim, tau / 2));
    this.rotateRig(`${side}ForeArm`, qAxis(axis, tau - handTw));
    this.setRigQ(hand, qt);
    // 3. fingers: spiral over the top of the bar toward the front (lane +z)
    const xR = this.dirToRig(X);
    const rEnd = 0.034;
    for (const F of ['Index', 'Middle', 'Ring', 'Pinky']) {
      const names = [1, 2, 3].map((j) => `${side}Hand${F}${j}`);
      if (!names.every((nm) => this.bones[nm])) continue;
      const R = this.rest.pos;
      // the hand bone may be scaled (handS): the phalanges are that much shorter
      const lens = [R[names[0]].distanceTo(R[names[1]]) * this.handS, R[names[1]].distanceTo(R[names[2]]) * this.handS, 0.022 * this.handS];
      const K = this.joint(names[0]);
      const rel = (p: THREE.Vector3) => ({r: Math.hypot(p.y - barCentre.y, p.z - barCentre.z), phi: Math.atan2(p.y - barCentre.y, p.z - barCentre.z)});
      let {r, phi} = rel(K);
      const pts: THREE.Vector3[] = [];
      for (let j = 0; j < 3; j++) {
        const r1 = r + (rEnd - r) * (1 / (3 - j));
        const dphi = 2 * Math.asin(Math.min(1, lens[j] / (r + r1)));
        phi -= dphi;
        r = r1;
        pts.push(v(K.x, barCentre.y + r * Math.sin(phi), barCentre.z + r * Math.cos(phi)));
      }
      this.aim(names[0], names[1], this.dirToRig(pts[0].clone().sub(this.joint(names[0]))));
      this.aim(names[1], names[2], this.dirToRig(pts[1].clone().sub(this.joint(names[1]))));
      // last phalanx has no child bone: bend it about the bar axis by the remaining wrap
      const d2 = pts[1].clone().sub(this.joint(names[1]));
      const d3 = pts[2].clone().sub(pts[1]);
      const bend = Math.atan2(d2.clone().cross(d3).x, d2.dot(d3));
      this.rotateRig(names[2], qAxis(xR, bend));
    }
    // 4. thumb: forward under the bar, opposite the fingers, tip curling up the front
    const T1 = this.joint(`${side}HandThumb1`);
    const pt = (phiDeg: number, r: number, dx: number) => {
      const ph = (phiDeg * Math.PI) / 180;
      return v(T1.x - sx * dx, barCentre.y + r * Math.sin(ph), barCentre.z + r * Math.cos(ph));
    };
    this.aim(`${side}HandThumb1`, `${side}HandThumb2`, this.dirToRig(pt(285, 0.05, 0.008).sub(T1)));
    this.aim(`${side}HandThumb2`, `${side}HandThumb3`, this.dirToRig(pt(330, 0.037, 0.014).sub(this.joint(`${side}HandThumb2`))));
    this.rotateRig(`${side}HandThumb3`, qAxis(xR, -0.7));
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

  /** Current palm frame (rig space): fingers f, across (index → pinky), palm normal n (out of the palm). */
  palmFrame(side: 'Left' | 'Right') {
    const Hp = this.rigPos(this.bones[`${side}Hand`]);
    const f = this.rigPos(this.bones[`${side}HandMiddle1`]).sub(Hp).normalize();
    const across = this.rigPos(this.bones[`${side}HandPinky1`]).sub(this.rigPos(this.bones[`${side}HandIndex1`]));
    across.sub(f.clone().multiplyScalar(across.dot(f))).normalize();
    // anatomical palm: the rest (A-pose) palm faces the body; rotations keep the handedness
    const R = this.rest.pos;
    const f0 = R[`${side}HandMiddle1`].clone().sub(R[`${side}Hand`]).normalize();
    const a0 = R[`${side}HandPinky1`].clone().sub(R[`${side}HandIndex1`]);
    const sgn = Math.sign(a0.cross(f0).dot(this.restPalm(side))) || 1;
    const n = across.clone().cross(f).multiplyScalar(sgn).normalize();
    return {f, across, n};
  }

  /** Hand with fingers along `f` and the (anatomical) palm facing `n` (lane space), like the bar grip. */
  orientPalm(side: 'Left' | 'Right', f: THREE.Vector3, n: THREE.Vector3) {
    this.setRigQ(`${side}Hand`, this.frameQuat(`${side}Hand`, `${side}HandMiddle1`, this.dirToRig(f), this.dirToRig(n), this.restPalm(side)));
  }

  /** Limit the wrist bend (angle between forearm and hand) to `maxDeg`. */
  clampWrist(side: 'Left' | 'Right', maxDeg = 30) {
    const fa = this.rigPos(this.bones[`${side}Hand`]).sub(this.rigPos(this.bones[`${side}ForeArm`])).normalize();
    const hd = this.rigPos(this.bones[`${side}HandMiddle1`]).sub(this.rigPos(this.bones[`${side}Hand`])).normalize();
    const ang = fa.angleTo(hd);
    const max = (maxDeg * Math.PI) / 180;
    if (ang <= max) return;
    const axis = hd.clone().cross(fa).normalize();
    this.rotateRig(`${side}Hand`, qAxis(axis, ang - max));
  }

  /**
   * Pose every finger bone of one hand from scratch: fingers spread apart (no mitten), each
   * joint curled toward the palm (`curl` per finger, index → pinky, ~radians at the middle joint),
   * the thumb flexed (`thumb`) and swung across the palm (`thumbAcross`).
   */
  handShape(side: 'Left' | 'Right', {curl = [0.35, 0.38, 0.42, 0.46], spread = 0.1, thumb = 0.3, thumbAcross = 0.2}: {curl?: number[]; spread?: number; thumb?: number; thumbAcross?: number} = {}) {
    const F = ['Index', 'Middle', 'Ring', 'Pinky'];
    for (const f of [...F, 'Thumb'])
      for (let j = 1; j <= 3; j++) {
        const b = this.bones[`${side}Hand${f}${j}`];
        if (b) b.quaternion.copy(this.rest.q.get(b)!);
      }
    this.bones[`${side}Hand`].updateMatrixWorld(true);
    const {n, across} = this.palmFrame(side);
    const dirOf = (name: string, next: string, prev: string) => {
      const nb = this.bones[next];
      return nb ? this.rigPos(nb).sub(this.rigPos(this.bones[name])).normalize() : this.rigPos(this.bones[name]).sub(this.rigPos(this.bones[prev])).normalize();
    };
    const off: Record<string, number> = {Index: -1, Middle: -0.1, Ring: 0.75, Pinky: 1.5};
    const jointK = [0.85, 1.15, 0.85];
    F.forEach((f, i) => {
      const b1 = `${side}Hand${f}1`;
      if (!this.bones[b1]) return;
      // spread: swing the first phalanx about the palm normal, away from the middle finger
      const d1 = dirOf(b1, `${side}Hand${f}2`, `${side}Hand`);
      const sgn = Math.sign(n.clone().cross(d1).dot(across)) || 1;
      this.rotateRig(b1, qAxis(n, sgn * spread * off[f]));
      for (let j = 1; j <= 3; j++) {
        const nm = `${side}Hand${f}${j}`;
        if (!this.bones[nm]) continue;
        const d = dirOf(nm, `${side}Hand${f}${j + 1}`, `${side}Hand${f}${j - 1}`);
        const axis = d.clone().cross(n).normalize();
        this.rotateRig(nm, qAxis(axis, (curl[i] ?? 0.4) * jointK[j - 1]));
      }
    });
    // thumb: across the palm, then flexed
    const t1 = `${side}HandThumb1`;
    if (this.bones[t1]) {
      const d = dirOf(t1, `${side}HandThumb2`, `${side}Hand`);
      const sgn = Math.sign(n.clone().cross(d).dot(across)) || 1;
      this.rotateRig(t1, qAxis(n, sgn * thumbAcross));
      for (let j = 1; j <= 3; j++) {
        const nm = `${side}HandThumb${j}`;
        if (!this.bones[nm]) continue;
        const dj = dirOf(nm, `${side}HandThumb${j + 1}`, `${side}HandThumb${j - 1}`);
        this.rotateRig(nm, qAxis(dj.clone().cross(n).normalize(), thumb * (j === 1 ? 0.5 : 0.8)));
      }
    }
  }

  /** QC: both arms forward, palms requested UP, fingers curled (left hand bent more). */
  palmTest() {
    this.standIdle(0);
    for (const [side, s] of SIDES) {
      const sx = this.sideX(s);
      this.limbIK(`${side}Arm`, `${side}ForeArm`, `${side}Hand`, v(sx * 0.2, 1.1, 0.4), v(sx, -1, 0));
      this.orientPalm(side, v(0, 0, 1), v(0, 1, 0));
      this.handShape(side, {curl: side === 'Left' ? [0.9, 0.9, 0.9, 0.9] : [0.4, 0.4, 0.4, 0.4], spread: 0.15, thumb: 0.2, thumbAcross: 0});
    }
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
   * Opt-in (push-up types): a plank bent at the hips. Toes pinned on the floor at the lane origin, the shoulder joints at
   * height `h` (m), hands on the floor under the shoulders (+`reach` toward the head).
   *   hinge > 0: hips flexed, butt up (pike) · hinge < 0: the lower back sags, belly toward the floor
   * The body pitch is solved for the bent shape, so the toes never leave the floor.
   */
  hingePlank({h, hinge = 0, reach = 0.03}: {h: number; hinge?: number; reach?: number}) {
    this.reset();
    if (hinge > 0) {
      // hip flexion: the thighs swing toward the chest (rig space: rotate the legs about −x)
      for (const [side] of SIDES) this.rotateRig(`${side}UpLeg`, qAxis(X, -hinge));
    } else if (hinge < 0) {
      this.rotateRig('Spine', qAxis(X, hinge * 0.55));
      this.rotateRig('Spine1', qAxis(X, hinge * 0.45));
    }
    this.root.updateMatrixWorld(true);
    const R = this.rest.pos;
    const toeNow = this.rigPos(this.bones.LeftToeBase).add(this.rigPos(this.bones.RightToeBase)).multiplyScalar(0.5);
    const toeRest = R.LeftToeBase.clone().add(R.RightToeBase).multiplyScalar(0.5);
    const toe = PoseRig.TOE.clone().add(toeNow.sub(toeRest));
    const S = this.rigPos(this.bones.LeftArm).add(this.rigPos(this.bones.RightArm)).multiplyScalar(0.5).sub(toe);
    let lo = -0.2;
    let hi = Math.PI / 2 + 0.4;
    for (let i = 0; i < 40; i++) {
      const m = (lo + hi) / 2;
      if (S.y * Math.cos(m) - S.z * Math.sin(m) > h) lo = m;
      else hi = m;
    }
    const th = (lo + hi) / 2;
    this.setBody(qAxis(X, th), toe, v(0, 0, 0));
    const hz = S.y * Math.sin(th) + S.z * Math.cos(th) + reach;
    for (const [side, s] of SIDES) {
      const sx = this.sideX(s);
      this.limbIK(`${side}Arm`, `${side}ForeArm`, `${side}Hand`, v(sx * 0.27, PoseRig.HAND_Y, hz), v(sx * 0.8, 0.1, -1));
      // palm flat on the floor (anatomical palm facing down), fingers forward and a little out
      this.orientPalm(side, v(sx * 0.18, 0, 1).normalize(), v(0, -1, 0));
    }
    this.rotateRig('Neck', qAxis(X, -0.12));
    this.curlFingers(0.04);
  }

  /**
   * Pull-up on a bar (lane space: bar along x at height `bar`, z = 0, coach facing +z).
   * k: 0 = dead hang (arms straight), 1 = top (chin over the bar).
   * Hands stay locked on the bar; the body is placed so the shoulders sit where the arm
   * geometry puts them, elbows/shoulders follow by IK, legs hang slightly bent and swing.
   */
  /**
   * `struggle` 0..1 (opt-in, default 0 = unchanged): a heavy body fighting the bar — the body
   * trembles, legs kick (alternating, driven by `kick`), the head strains back a little.
   */
  pullUp({k, bar, swing = 0, kick = 0, time = 0, struggle = 0}: {k: number; bar: number; swing?: number; kick?: number; time?: number; struggle?: number}) {
    // pass 1: the dead hang defines each upper arm's reference orientation (its roll)
    const refs = k > 0 ? this.pullUpArmRefs(bar) : null;
    this.reset();
    const R = this.rest.pos;
    const grip = this.gripW;
    // hand frame on the bar: metacarpals nearly vertical, palm facing forward (away from the coach);
    // the bar sits in the palm just under the base of the fingers
    const handF = v(0, 1, 0.05).normalize();
    const handN = v(0, 0, 1).sub(handF.clone().multiplyScalar(handF.z)).normalize();
    const wristOff = handF.clone().multiplyScalar(-0.105 * this.handS).addScaledVector(handN, -0.047 * this.handS);
    const wristY = bar + wristOff.y;
    const wristZ = wristOff.z;
    // shoulder-joint height: dead hang (arms ~straight) → top (chin just over the bar)
    const armLen = R.LeftArm.distanceTo(R.LeftForeArm) + R.LeftForeArm.distanceTo(R.LeftHand);
    const dx = grip - R.LeftArm.x;
    const hangD = armLen * 0.975;
    // the body stays behind the bar so the head clears it: the chest comes toward the bar,
    // the upper body leans back ~10° and the face passes just behind the bar
    const bodyZ = PULL.z0 + PULL.z1 * k;
    const hangS = wristY - Math.sqrt(Math.max(0, hangD * hangD - dx * dx - (wristZ - bodyZ) ** 2));
    const topS = bar - PULL.top;
    const st = Math.max(0, Math.min(1, struggle));
    const shiver = st > 0 ? 0.6 * Math.sin(time * 31) + 0.4 * Math.sin(time * 47.3 + 1) : 0;
    const S = hangS + (topS - hangS) * k + st * 0.005 * shiver * (0.3 + k);
    swing += st * 0.014 * shiver;
    // Body orientation: ONLY a small pitch (pendulum swing about the bar axis).
    // No yaw or roll is ever applied to the hips/spine: the chest always faces +z.
    const kl = Math.min(1, k / 0.55);
    const lean = PULL.lean * kl * (2 - kl);
    const q = qAxis(X, swing - lean);
    this.setBody(q, v(0, R.LeftArm.y, R.LeftArm.z), v(0, S, bodyZ));
    // scapulae: elevated in the dead hang, depressed as the pull starts (rotation in the frontal plane only)
    for (const [side, s] of SIDES) this.rotateRig(`${side}Shoulder`, qAxis(v(0, 0, 1), s * (0.3 * (1 - k) - 0.05)));
    for (const [side, s] of SIDES) {
      const sx = this.sideX(s);
      const target = v(sx * grip, wristY, wristZ);
      // stable pole: elbows out and down, a little forward (never behind the body → no flip)
      this.limbIK(`${side}Arm`, `${side}ForeArm`, `${side}Hand`, target, v(sx * (1 - 0.75 * this.elbowFwd), -0.6, 0.25 + 1.1 * this.elbowFwd), undefined, refs?.[side]);
      // overhand grip: palm forward, knuckles on top of the bar, fingers wrapped
      const f = handF.clone().add(v(sx * 0.04, 0, 0)).normalize();
      this.gripBar(side, f, handN, v(sx * grip, bar, 0));
    }
    // head stays neutral (eyes forward); the chin clears the bar by height alone
    this.rotateRig('Neck', qAxis(X, 0.04 - 0.06 * k - st * (0.08 + 0.03 * shiver)));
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
      // struggle: the knees come up in alternating kicks while he pulls
      const ks = st * (0.2 + 0.8 * Math.max(0, Math.min(1, kick))) * (0.5 + 0.5 * Math.sin(time * 7.5 + (s > 0 ? 0 : Math.PI)));
      const dir = v(sx * 0.06 - hip.x, -1, -0.12 + 0.75 * ks).normalize();
      dir.applyAxisAngle(X, legSwing);
      const bk = bend + 0.9 * ks;
      const dk = st > 0 ? Math.sqrt(a * a + b * b - 2 * a * b * Math.cos(Math.PI - bk)) : d;
      const foot = hip.clone().addScaledVector(dir, dk);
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
  sitTired(breath = 0, yaw = -0.6, at = v(0, 0.12, 0.85)) {
    this.reset();
    const q = qAxis(Y, yaw).multiply(qAxis(X, 0.12));
    const H = at.clone();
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
      const hand = H.clone().addScaledVector(fwd, 0.55).addScaledVector(lat, s * 0.135).setY(0.36 + breath * 0.01);
      this.limbIK(`${side}Arm`, `${side}ForeArm`, `${side}Hand`, hand, lat.clone().multiplyScalar(s).add(v(0, -0.6, 0)));
    }
    this.rotateRig('Neck', qAxis(X, 0.5));
    this.rotateRig('Head', qAxis(X, 0.35));
    // hands hang over the knees: palms down/back, fingers forward-down, never turned in toward each other
    const fH = fwd.clone().multiplyScalar(0.55).add(v(0, -0.83, 0)).normalize();
    const nH = v(0, -1, 0).addScaledVector(fwd, -0.66).normalize();
    for (const [side] of SIDES) {
      this.orientPalm(side, fH, nH);
      this.clampWrist(side, 30);
      this.handShape(side, {curl: [0.4, 0.45, 0.5, 0.55], spread: 0.08, thumb: 0.25, thumbAcross: 0.1});
    }
  }

  /** Sitting on the floor facing +z, knees up, both hands holding a phone; returns the phone frame. */
  sitPhone(t: number, at = v(0, 0.12, 0.4)) {
    this.reset();
    const H = at.clone();
    this.setBody(qAxis(X, 0.1), this.rest.pos.Hips, H);
    for (const [side, s] of SIDES) {
      const sx = this.sideX(s);
      this.limbIK(`${side}UpLeg`, `${side}Leg`, `${side}Foot`, v(H.x + sx * 0.2, 0.1, H.z + 0.5), v(sx * 0.3, 1.2, 1));
    }
    this.rotateRig('Spine1', qAxis(X, 0.15));
    this.rotateRig('Spine2', qAxis(X, 0.12));
    const phone = v(H.x, 0.6 + 0.008 * Math.sin(t * 1.3), H.z + 0.36);
    for (const [side, s] of SIDES) {
      const sx = this.sideX(s);
      this.limbIK(`${side}Arm`, `${side}ForeArm`, `${side}Hand`, phone.clone().add(v(sx * 0.06, -0.03, -0.02)), v(sx, -1, -0.2));
      this.orientHand(side, v(-sx * 0.25, 0.7, 0.5), v(-sx, 0.1, 0));
    }
    this.curlFingers(0.75);
    this.rotateRig('Neck', qAxis(X, 0.42));
    this.rotateRig('Head', qAxis(X, 0.15));
    return {pos: phone, tilt: 2.1};
  }

  /** Turn the head: yaw (+ = toward the coach's left), pitch (+ = chin down), roll. */
  /**
   * Pitch the head so the face looks straight ahead in lane space (k = how much of the current
   * chin-down/up to undo, `pitch` = remaining chin-down, rad). Opt-in; call after the pose.
   */
  levelHead(k = 1, pitch = 0) {
    const dq = this.rigQ(this.bones.Head).multiply(this.rest.rootQ.get('Head')!.clone().invert());
    const f = v(0, 0, 1).applyQuaternion(dq).applyQuaternion(this.bodyQ);
    const cur = Math.atan2(-f.y, Math.hypot(f.x, f.z)); // + = chin down
    this.rotateRig('Head', qAxis(X, (pitch - cur) * k));
  }

  look(yaw = 0, pitch = 0, roll = 0) {
    if (yaw) this.rotateRig('Head', qAxis(Y, yaw * 0.6));
    if (yaw) this.rotateRig('Neck', qAxis(Y, yaw * 0.4));
    if (pitch) this.rotateRig('Head', qAxis(X, pitch));
    if (roll) this.rotateRig('Head', qAxis(new THREE.Vector3(0, 0, 1), roll));
  }

  /**
   * Sitting on a chair (seat ~0.46 m), facing +z. The coach's LEFT hand holds a phone (thumb on
   * the screen), the RIGHT hand rests on the right knee. Weights blend the actions:
   * wave (right hand up, open, waving), stretch (yawn, both arms up), sleep (slumped, phone on
   * the lap), laugh (head back, right hand patting the knee), raise (right index up: "Tomorrow!").
   * The two hands never meet. Returns the phone frame (lane space).
   */
  sitChair(t: number, w: {wave?: number; stretch?: number; sleep?: number; laugh?: number; raise?: number; /** 0..1 knees apart, leaning back (a big belly shows) */ open?: number} = {}, at = v(0, 0.52, 0)) {
    this.reset();
    const open = w.open ?? 0;
    const wave = w.wave ?? 0;
    const stretch = w.stretch ?? 0;
    const sleep = w.sleep ?? 0;
    const laugh = w.laugh ?? 0;
    const raise = w.raise ?? 0;
    const H = at.clone();
    const shake = laugh * 0.05 * Math.sin(t * 19);
    // lean back into the chair; slump forward when asleep
    this.setBody(qAxis(X, -0.14 - 0.12 * open + sleep * 0.1 - laugh * 0.08 + shake * 0.5), this.rest.pos.Hips, H);
    for (const [side, s] of SIDES) {
      const sx = this.sideX(s);
      this.limbIK(`${side}UpLeg`, `${side}Leg`, `${side}Foot`, v(H.x + sx * (0.15 + 0.12 * open), 0.08, H.z + 0.5 + 0.08 * open), v(sx * (0.2 + 0.5 * open), 0.5, 1));
      this.aim(`${side}Foot`, `${side}ToeBase`, this.dirToRig(v(0, -0.25, 1)));
    }
    this.rotateRig('Spine1', qAxis(X, 0.1 + sleep * 0.18));
    this.rotateRig('Spine2', qAxis(X, 0.08 + sleep * 0.12 + shake));
    // phone in the RIGHT hand (P), the LEFT hand (Q) rests on the knee, pats it, waves, points
    const P = 'Right' as const;
    const Q = 'Left' as const;
    const sP = this.sideX(-1);
    const sQ = this.sideX(1);
    const orth = (f: THREE.Vector3, n: THREE.Vector3) => f.clone().sub(n.clone().multiplyScalar(f.dot(n))).normalize();
    // ── phone hand: in front of the chest, screen toward the face, fingers wrapped behind it
    const face = v(H.x, H.y + 0.74, H.z + 0.08);
    const ph = v(H.x + sP * 0.1, H.y + 0.47 + 0.006 * Math.sin(t * 1.3), H.z + 0.42);
    ph.lerp(v(H.x + sP * 0.13, H.y + 0.17, H.z + 0.34), sleep);
    ph.lerp(v(H.x + sP * 0.27, H.y + 1.22, H.z + 0.02), stretch);
    const nP = face.clone().sub(ph).normalize().lerp(v(0, 0.25, -1), 0.2).normalize();
    nP.lerp(v(sP * 0.2, 1, 0.1), sleep).lerp(v(0, 0, 1), stretch).normalize();
    // fingers point across the body (toward his left) and a little up: the phone stands upright
    const fP = orth(v(-sP, 0.35, 0.3).lerp(v(-sP * 0.3, 0.1, 1), sleep).lerp(v(-sP * 0.2, 1, 0), stretch), nP);
    const wristP = ph.clone().addScaledVector(fP, -0.075).addScaledVector(nP, -0.03);
    this.limbIK(`${P}Arm`, `${P}ForeArm`, `${P}Hand`, wristP, v(sP, -0.7, -0.25).lerp(v(sP, -0.2, -0.6), stretch));
    this.orientPalm(P, fP, nP);
    this.clampWrist(P, 30);
    const phone = this.holdPhone(P);
    // ── free hand: on the knee (patting when he laughs), up to wave / point, up to stretch
    const knee = this.joint(`${Q}Leg`);
    const pat = laugh * 0.05 * Math.abs(Math.sin(t * 13));
    const target = knee.clone().add(v(sQ * 0.01, 0.075 + pat, -0.06));
    let fQ = v(0, -0.5, 1).normalize();
    let nQ = orth(v(0, -1, -0.4), fQ);
    const up = Math.max(wave, raise);
    if (up > 0) {
      const wv = wave > 0 ? Math.sin(t * 13) * 0.07 * wave : 0;
      target.lerp(v(H.x + sQ * 0.33 + wv, H.y + 0.92, H.z + 0.16), up);
      fQ = fQ.lerp(v(sQ * 0.1 + wv * 2, 1, 0.1), up).normalize();
      nQ = orth(nQ.clone().lerp(v(0, 0, 1), up), fQ);
    }
    if (stretch > 0) {
      target.lerp(v(H.x + sQ * 0.27, H.y + 1.22, H.z + 0.02), stretch);
      fQ = fQ.lerp(v(sQ * 0.1, 1, 0), stretch).normalize();
      nQ = orth(nQ.clone().lerp(v(0, 0, 1), stretch), fQ);
    }
    const poleQ = v(sQ, -0.6, -0.2).lerp(v(sQ, -0.2, -0.6), Math.max(up, stretch));
    this.limbIK(`${Q}Arm`, `${Q}ForeArm`, `${Q}Hand`, target, poleQ);
    this.orientPalm(Q, fQ, nQ);
    this.clampWrist(Q, 30);
    const openH = Math.max(wave, stretch);
    const relaxed = 0.45 - 0.33 * openH;
    this.handShape(Q, {
      curl: [relaxed * (1 - raise) + 0.05 * raise, relaxed + 0.8 * raise, relaxed + 0.85 * raise, relaxed + 0.9 * raise],
      spread: 0.1 + 0.1 * openH,
      thumb: 0.3 + 0.5 * raise,
      thumbAcross: 0.15 + 0.35 * raise,
    });
    // head: down at the phone; up to the camera when waving / talking; back for the yawn / laugh
    const toCam = Math.max(wave, raise);
    this.rotateRig('Neck', qAxis(X, 0.3 * (1 - toCam) * (1 - stretch) * (1 - laugh) + sleep * 0.32 - laugh * 0.2 - stretch * 0.35));
    if (sleep > 0) this.rotateRig('Head', qAxis(new THREE.Vector3(0, 0, 1), -0.32 * sleep));
    return phone;
  }

  /** desk legs: the chair pose's legs (knees ~90°, feet flat), `apart` m between the feet */
  private deskLegs(H: THREE.Vector3, apart = 0.16) {
    for (const [side, s] of SIDES) {
      const sx = this.sideX(s);
      this.limbIK(`${side}UpLeg`, `${side}Leg`, `${side}Foot`, v(H.x + sx * apart, 0.08, H.z + 0.5), v(sx * 0.25, 0.5, 1));
      this.aim(`${side}Foot`, `${side}ToeBase`, this.dirToRig(v(0, -0.25, 1)));
    }
  }

  /**
   * Slumped on a desk chair (seat ~0.46 m, facing +z): pelvis rolled back, spine flexed into a C, head down over a
   * phone held in landscape with BOTH hands (palms behind it, fingers together, thumbs on the glass). The phone is
   * kept high enough (chest level) to read over a laptop lid. Returns the phone frame (lane space; screen = local −y).
   */
  deskPhone(t: number, at = v(0, 0.52, 0.04)) {
    this.reset();
    const H = at.clone();
    const br = Math.sin(t * 1.15);
    this.setBody(qAxis(X, -0.2), this.rest.pos.Hips, H);
    this.deskLegs(H, 0.17);
    this.rotateRig('Spine', qAxis(X, 0.12));
    this.rotateRig('Spine1', qAxis(X, 0.2 + 0.012 * br));
    this.rotateRig('Spine2', qAxis(X, 0.15 + 0.01 * br));
    this.rotateRig('Neck', qAxis(X, 0.26));
    this.rotateRig('Head', qAxis(X, 0.12));
    this.look(-0.14, 0, -0.05);
    const {w: PW, t: PT, l: PL} = PoseRig.PHONE;
    // chest height, in front: above the laptop lid as seen from the front camera
    const P = v(H.x + this.sideX(-1) * 0.04, H.y + 0.46 + 0.004 * br, H.z + 0.4);
    const eye = this.joint('Head').add(v(0, 0.04, 0.1));
    // screen half toward the eyes, half toward the chest: the phone stands ~45°, its back visible from the front
    const ns = eye.clone().sub(P).normalize().add(v(0, 0, -1)).normalize();
    const xL = v(1, 0, 0).sub(ns.clone().multiplyScalar(ns.x)).normalize();
    const up = ns.clone().cross(xL).normalize();
    if (up.y < 0) up.negate();
    // phone basis: local z = long side (landscape, across the body), local −y = screen toward the eyes
    const py = ns.clone().negate();
    const px = py.clone().cross(xL).normalize();
    const quat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(px, py, xL));
    const orth = (f: THREE.Vector3, n: THREE.Vector3) => f.clone().sub(n.clone().multiplyScalar(f.dot(n))).normalize();
    for (const [side, s] of SIDES) {
      const sx = this.sideX(s);
      // each hand holds one short end (fingers up behind the phone, thumb on the glass): the middle of the
      // phone stays uncovered, so its back reads from the front camera
      // the phone rests on both hands: palms up under its bottom corners, fingers together along the bottom edge
      // toward the middle, thumbs over the glass; its whole back stays visible from the front camera
      const palm = P.clone().addScaledVector(up, -(PW / 2 + 0.017)).addScaledVector(xL, sx * (PL / 2 - 0.035));
      const nH = up.clone().addScaledVector(ns, 0.25).normalize();
      const fH = orth(xL.clone().multiplyScalar(-sx).addScaledVector(ns, -0.35), nH);
      const wrist = palm.clone().addScaledVector(fH, -0.055);
      this.limbIK(`${side}Arm`, `${side}ForeArm`, `${side}Hand`, wrist, v(sx, -0.8, -0.35));
      this.orientPalm(side, fH, nH);
      this.clampWrist(side, 35);
      this.handShape(side, {curl: [0.22, 0.25, 0.28, 0.31], spread: 0, thumb: 0.95, thumbAcross: 0.85});
    }
    void PW;
    return {pos: P, quat};
  }

  /**
   * Upright on a desk chair, hands on a laptop keyboard (lane space: keys at height `keyY`, from `keyZ` forward),
   * palms down, fingers together, a light typing bob; eyes on the screen.
   */
  deskType(t: number, at = v(0, 0.52, 0.12), keyY = 0.79, keyZ = 0.6) {
    this.reset();
    const H = at.clone();
    this.setBody(qAxis(X, 0.06), this.rest.pos.Hips, H);
    this.deskLegs(H, 0.15);
    this.rotateRig('Spine1', qAxis(X, 0.03));
    this.rotateRig('Spine2', qAxis(X, -0.02));
    this.rotateRig('Neck', qAxis(X, 0.12));
    const orth = (f: THREE.Vector3, n: THREE.Vector3) => f.clone().sub(n.clone().multiplyScalar(f.dot(n))).normalize();
    for (const [side, s] of SIDES) {
      const sx = this.sideX(s);
      const tap = 0.007 * Math.max(0, Math.sin(t * 9.5 + (s > 0 ? 0 : 1.9)));
      const nH = v(0, -1, -0.05).normalize();
      const fH = orth(v(-sx * 0.18, -0.12, 1), nH);
      const wrist = v(H.x + sx * 0.12, keyY + 0.012 + tap, keyZ - 0.02);
      this.limbIK(`${side}Arm`, `${side}ForeArm`, `${side}Hand`, wrist, v(sx * 0.7, -1, -0.3));
      this.orientPalm(side, fH, nH);
      this.clampWrist(side, 30);
      this.handShape(side, {curl: [0.32, 0.35, 0.38, 0.41], spread: 0, thumb: 0.25, thumbAcross: 0.1});
    }
  }

  /** Stair-climber geometry (lane space, the climber faces +z): tread rise / run, the landing tread's top and centre */
  static readonly STAIR = {rise: 0.2, run: 0.28, topY: 0.72, topZ: 0.2}; // top step 0.72 m: 3–4 steps show above the base

  /**
   * Climbing a stair-climber (a revolving staircase whose treads move down and back at one tread per `period` s),
   * in place, facing +z. Each foot lands flat on the tread arriving at the landing height, rides it down while the
   * leg extends (so it never slides on the tread), then lifts — up first, then forward over the nosing — to the next
   * landing tread. Legs alternate (left at t = 0), ~70 % stance, so both feet are on treads most of the cycle. The
   * hips stay level (a small bob and pelvis roll), the trunk leans in slightly, arms swing opposite to the legs with
   * the elbows bent, fingers together. Returns the staircase travel (treads) for the machine to match.
   */
  stairClimb(t: number, {period = 0.78, at = v(0, 0, 0)}: {period?: number; at?: THREE.Vector3} = {}) {
    this.reset();
    const {rise, run, topY, topZ} = PoseRig.STAIR;
    const travel = t / period;
    // Biomechanics (StairMaster): each foot lands on the next tread with the knee bent ~90°, then presses down as the
    // tread sinks until the leg is almost straight (~10°); only then does it lift, so the two feet alternate with a short
    // double support. The pelvis rises as the stance leg extends and settles when the other foot takes the weight, and
    // shifts over the stance foot.
    const D = 0.62; // stance share of one leg cycle (two treads): 1.24 treads of push, then a quick lift
    const ankleH = 0.08; // ankle above the tread surface (foot flat)
    const ankleBack = 0.08; // ankle behind the tread centre: heel on the tread's back edge, toes short of the riser above
    const smooth = (x: number) => {
      const k = Math.max(0, Math.min(1, x));
      return k * k * (3 - 2 * k);
    };
    const footAt = (tr: number, side: 'Left' | 'Right') => {
      const p = (((tr + (side === 'Left' ? 0 : 1)) / 2) % 1 + 1) % 1;
      let sy: number;
      let sz: number;
      let lift = 0;
      let swing = 0;
      const stance = p < D;
      if (stance) {
        sy = sz = p * 2; // riding the tread down: exactly the tread's own travel
      } else {
        const q = (p - D) / (1 - D);
        const s0 = D * 2;
        sy = s0 * (1 - smooth(q * 1.35)); // knee drives up first…
        sz = s0 * (1 - smooth((q - 0.15) / 0.85)); // …then the foot reaches forward over the nosing
        lift = 0.07 * Math.sin(Math.PI * q);
        swing = Math.sin(Math.PI * q);
      }
      return {y: topY + ankleH - rise * sy + lift, z: topZ - ankleBack - run * sz, swing, s: sz, stance};
    };
    const leg = this.rest.thigh + this.rest.shin;
    const hipZ = at.z - 0.03;
    const hipOff = this.rest.pos.Hips.y - this.rest.pos.LeftUpLeg.y;
    // pelvis bob, one per tread: lowest just after a foot lands (loading), highest late in the push
    const AMP = 0.03;
    const bobAt = (tr: number) => -AMP * 0.5 * (1 + Math.cos(Math.PI * 2 * (tr - 0.12)));
    // base height: the highest pelvis that keeps every stance leg at most ~11° short of straight over a cycle
    const reach = 0.985 * leg;
    let base = Infinity;
    for (let i = 0; i < 64; i++) {
      const tr = (i / 64) * 2;
      for (const sd of ['Left', 'Right'] as const) {
        const f = footAt(tr, sd);
        if (!f.stance) continue;
        base = Math.min(base, f.y + Math.sqrt(Math.max(0.01, reach * reach - (hipZ - f.z) ** 2)) - bobAt(tr));
      }
    }
    const F = {Left: footAt(travel, 'Left'), Right: footAt(travel, 'Right')};
    const foot = (side: 'Left' | 'Right') => ({...F[side], pos: v(at.x + this.sideX(side === 'Left' ? 1 : -1) * 0.1, F[side].y, F[side].z)});
    const cyc = Math.PI * 2 * travel;
    // weight shift: over the left foot while it pushes (travel 0→1), over the right one next
    const shift = 0.022 * Math.cos(Math.PI * (travel - 0.55));
    const H = v(at.x + this.sideX(1) * shift, base + bobAt(travel) + hipOff, hipZ);
    const roll = 0.04 * Math.sin(cyc / 2); // the swing side's hip drops a little
    this.setBody(qAxis(X, 0.1).multiply(qAxis(v(0, 0, 1), roll)).multiply(qAxis(Y, 0.05 * Math.sin(cyc / 2))), this.rest.pos.Hips, H);
    const FP = {Left: foot('Left'), Right: foot('Right')};
    for (const [side, s] of SIDES) {
      const sx = this.sideX(s);
      const f = FP[side];
      this.limbIK(`${side}UpLeg`, `${side}Leg`, `${side}Foot`, f.pos, v(sx * 0.12, 0.3, 1));
      this.aim(`${side}Foot`, `${side}ToeBase`, this.dirToRig(v(0, -0.25 - 0.4 * f.swing, 1)));
    }
    this.rotateRig('Spine1', qAxis(X, 0.04));
    this.rotateRig('Spine2', qAxis(X, -0.03 - roll * 0.5));
    // arms: relaxed, swinging opposite to the legs (forward with the other leg's rising knee), elbows ~45°
    for (const [side, s] of SIDES) {
      const sx = this.sideX(s);
      const other = side === 'Left' ? FP.Right : FP.Left;
      const fwd = 1 - other.s / D; // +1 with the other foot high and forward, −1 with it low and back
      const sh = this.joint(`${side}Arm`);
      const hand = sh.clone().add(v(sx * 0.07, -0.47 + 0.02 * Math.abs(fwd), 0.07 + 0.11 * fwd));
      this.limbIK(`${side}Arm`, `${side}ForeArm`, `${side}Hand`, hand, v(sx * 0.3, -0.2, -1));
      const fH = v(-sx * 0.1, -0.85, 0.5).normalize();
      const nH = v(-sx, 0.05, -0.1).normalize();
      this.orientPalm(side, fH, nH.sub(fH.clone().multiplyScalar(nH.dot(fH))).normalize());
      this.clampWrist(side, 25);
      this.handShape(side, {curl: [0.3, 0.35, 0.4, 0.45], spread: 0, thumb: 0.3, thumbAcross: 0.2});
    }
    this.levelHead(1, 0.06);
    return travel;
  }

  /** Phone lying in the palm of `side`: centre and orientation (lane space; local y = palm → back). */
  /** Phone size (m): width, thickness, length; the screen is on the local −y face. */
  static readonly PHONE = {w: 0.078, t: 0.011, l: 0.156};

  /**
   * Hold a phone in the palm (portrait, long side index → pinky). The phone is fixed in the
   * hand's frame (it moves with the hand bone): its back on the palm, far edge just short of
   * the middle knuckles. Each finger then closes joint by joint until it touches the phone
   * (wrapping round its far edge), never entering it; the thumb reaches over the near edge
   * and rests its tip on the glass. Returns the phone frame (lane space).
   */
  holdPhone(side: 'Left' | 'Right') {
    const {w, t: th, l} = PoseRig.PHONE;
    const half = v(w / 2, th / 2, l / 2);
    const J = (nm: string) => this.joint(`${side}Hand${nm}`);
    const pf = this.palmFrame(side);
    const f = pf.f.clone().applyQuaternion(this.bodyQ).normalize();
    const a = pf.across.clone().applyQuaternion(this.bodyQ).normalize();
    const n = pf.n.clone().applyQuaternion(this.bodyQ).normalize();
    // reset the fingers so the palm geometry is measured with straight fingers
    for (const F of ['Index', 'Middle', 'Ring', 'Pinky', 'Thumb'])
      for (let j = 1; j <= 3; j++) {
        const b = this.bones[`${side}Hand${F}${j}`];
        if (b) b.quaternion.copy(this.rest.q.get(b)!);
      }
    this.bones[`${side}Hand`].updateMatrixWorld(true);
    const W0 = this.joint(`${side}Hand`);
    const M1 = J('Middle1');
    const M2 = J('Middle2');
    const I1 = J('Index1');
    const K1 = J('Pinky1');
    // back of the phone clears the palm (palm half-thickness ~1.6 cm at the knuckles)
    const knuckN = Math.max(...[W0, I1, M1, J('Ring1'), K1].map((p) => p.dot(n)));
    // far edge along the proximal phalanges: the fingers wrap round it, pads on the edge / bezel
    const farF = M1.dot(f) + 0.7 * M1.distanceTo(M2);
    const C = new THREE.Vector3()
      .addScaledVector(f, farF - w / 2)
      .addScaledVector(n, knuckN + 0.021 + th / 2)
      .addScaledVector(a, I1.clone().lerp(K1, 0.5).dot(a) + 0.012);
    // phone axes: x across its width (along the fingers), y out of the back (into the palm), z its length
    const y = n.clone().negate();
    const z = a.clone().sub(y.clone().multiplyScalar(a.dot(y))).normalize();
    const x = y.clone().cross(z).normalize();
    const quat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
    const inv = quat.clone().invert();
    /** signed distance from a lane point to the phone box */
    const sd = (p: THREE.Vector3) => {
      const q = p.clone().sub(C).applyQuaternion(inv);
      const d = v(Math.abs(q.x) - half.x, Math.abs(q.y) - half.y, Math.abs(q.z) - half.z);
      const out = v(Math.max(d.x, 0), Math.max(d.y, 0), Math.max(d.z, 0)).length();
      return out + Math.min(Math.max(d.x, d.y, d.z), 0);
    };
    /** points along a finger from joint j to the tip (lane space) */
    /** lane direction of the last phalanx (no child bone): its rest direction carried by its rotation */
    const tipDir = (F: string) => {
      const nm3 = `${side}Hand${F}3`;
      const Rp = this.rest.pos;
      const d0 = Rp[nm3].clone().sub(Rp[`${side}Hand${F}2`]).normalize();
      const q = this.rigQ(this.bones[nm3]).multiply(this.rest.rootQ.get(nm3)!.clone().invert());
      return d0.applyQuaternion(q).applyQuaternion(this.bodyQ).normalize();
    };
    const chain = (F: string, from: number) => {
      const js = [1, 2, 3].map((j) => J(`${F}${j}`));
      const tip = js[2].clone().addScaledVector(tipDir(F), (F === 'Thumb' ? 0.024 : 0.022) * this.fingerLen);
      const nodes = [...js, tip];
      const pts: THREE.Vector3[] = [];
      for (let i = from - 1; i < 3; i++) for (let k = 1; k <= 4; k++) pts.push(nodes[i].clone().lerp(nodes[i + 1], k / 4));
      return pts;
    };
    const clear = (F: string, from: number, r: number) => Math.min(...chain(F, from).map(sd)) - r;
    // fingers: a little spread, then each joint closes until the finger touches the phone
    const R: Record<string, number> = {Index: 0.0085 * this.fingerR, Middle: 0.0088 * this.fingerR, Ring: 0.0082 * this.fingerR, Pinky: 0.0074 * this.fingerR};
    const off: Record<string, number> = {Index: -1, Middle: -0.1, Ring: 0.75, Pinky: 1.5};
    const nR = this.dirToRig(n);
    const aR = this.dirToRig(a);
    const dbg: string[] = [];
    const cache = this.gripCache.get(side);
    for (const F of ['Index', 'Middle', 'Ring', 'Pinky']) {
      const names = [1, 2, 3].map((j) => `${side}Hand${F}${j}`);
      if (!names.every((nm) => this.bones[nm])) continue;
      if (cache) {
        names.forEach((nm, i) => this.bones[nm].quaternion.copy(cache[F][i]));
        this.bones[names[0]].updateMatrixWorld(true);
        continue;
      }
      // spread a little (fingers apart), then search the knuckle and middle-joint bends (the last
      // joint follows at 0.7×) for the most natural pose whose pad touches the phone, nothing inside it
      const d1 = this.rigPos(this.bones[names[1]]).sub(this.rigPos(this.bones[names[0]])).normalize();
      const sg = Math.sign(nR.clone().cross(d1).dot(aR)) || 1;
      this.rotateRig(names[0], qAxis(nR, sg * 0.07 * this.fingerSpread * off[F]));
      const base = names.map((nm) => this.bones[nm].quaternion.clone());
      const axisOf = (j: number) => {
        const nm = names[j];
        const nx = this.bones[names[j + 1]];
        const d = (nx ? this.rigPos(nx).sub(this.rigPos(this.bones[nm])) : this.rigPos(this.bones[nm]).sub(this.rigPos(this.bones[names[j - 1]]))).normalize();
        return d.cross(nR).normalize();
      };
      const setPose = (a1: number, a2: number) => {
        names.forEach((nm, i) => this.bones[nm].quaternion.copy(base[i]));
        this.bones[names[0]].updateMatrixWorld(true);
        this.rotateRig(names[0], qAxis(axisOf(0), a1));
        this.rotateRig(names[1], qAxis(axisOf(1), a2));
        this.rotateRig(names[2], qAxis(axisOf(2), 0.7 * a2));
      };
      let best = {score: Infinity, a1: 0.3, a2: 0.6};
      for (let a1 = -0.25; a1 <= 1.0; a1 += 0.05)
        for (let a2 = 0; a2 <= 1.75; a2 += 0.05) {
          setPose(a1, a2);
          const c = clear(F, 1, R[F]);
          if (c < 0.0003) continue;
          // the last phalanx (pad) should rest on the phone
          const gap = clear(F, 3, R[F]);
          const score = Math.abs(gap) + 0.004 * Math.abs(a1 - 0.3) + (gap > 0.002 ? 1 : 0);
          if (score < best.score) best = {score, a1, a2};
        }
      setPose(best.a1, best.a2);
      dbg.push(`${F}: a1=${best.a1.toFixed(2)} a2=${best.a2.toFixed(2)} s=${(best.score * 1000).toFixed(1)}`);
    }
    // thumb: over the near edge, tip resting on the screen (upper half, toward the index side)
    const rT = 0.0095 * this.fingerR;
    const T = C.clone().addScaledVector(n, th / 2 + rT * 1.25).addScaledVector(f, -w / 2 + 0.032).addScaledVector(a, -0.022);
    const dTip = f.clone().multiplyScalar(0.75).addScaledVector(n, -0.35).addScaledVector(a, -0.25).normalize();
    const T3 = T.clone().addScaledVector(dTip, -0.024);
    const pole = n.clone().multiplyScalar(0.8).addScaledVector(f, -0.5).addScaledVector(a, -0.3);
    this.limbIK(`${side}HandThumb1`, `${side}HandThumb2`, `${side}HandThumb3`, T3, pole);
    const t3 = this.joint(`${side}HandThumb3`);
    // the last phalanx has no child: turn it from its current direction onto the tip target
    const cur = tipDir('Thumb');
    const want = T.clone().sub(t3).normalize();
    this.rotateRig(`${side}HandThumb3`, new THREE.Quaternion().setFromUnitVectors(this.dirToRig(cur), this.dirToRig(want)));
    if (!this.gripCache.has(side)) {
      const c: Record<string, THREE.Quaternion[]> = {};
      for (const F of ['Index', 'Middle', 'Ring', 'Pinky']) c[F] = [1, 2, 3].map((j) => this.bones[`${side}Hand${F}${j}`].quaternion.clone());
      this.gripCache.set(side, c);
    }
    this.lastGrip = {C, quat, sd, clear, tipDir, dbg};
    return {pos: C, quat};
  }
  /** finger poses of the phone grip, solved once per hand (the phone is fixed in the hand's frame) */
  private gripCache = new Map<string, Record<string, THREE.Quaternion[]>>();
  /** QC: the last phone grip (phone centre/orientation and its distance helpers). */
  lastGrip: {C: THREE.Vector3; quat: THREE.Quaternion; sd: (p: THREE.Vector3) => number; clear: (F: string, from: number, r: number) => number; tipDir: (F: string) => THREE.Vector3; dbg?: string[]} | null = null;

  phoneFrame(side: 'Left' | 'Right') {
    // held in portrait: the fingers wrap across its back, its long side runs index → pinky
    const Hj = this.joint(`${side}Hand`);
    const M = this.joint(`${side}HandMiddle1`);
    const {n, across} = this.palmFrame(side);
    const q = this.bodyQ;
    const nl = n.clone().applyQuaternion(q).normalize();
    const al = across.clone().applyQuaternion(q).normalize();
    const fl = M.clone().sub(Hj).normalize();
    const pos = Hj.clone().lerp(M, 0.75).addScaledVector(fl, 0.022).addScaledVector(nl, 0.024).addScaledVector(al, 0.012);
    const y = nl.clone().negate();
    const z = al.clone().sub(y.clone().multiplyScalar(al.dot(y))).normalize();
    const x = y.clone().cross(z).normalize();
    const quat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
    return {pos, quat};
  }

  /** Slumped on the floor after a fall: legs out, leaning back on the hands, head down. */
  sitBack(t = 0, at = v(0, 0.11, 0.35), reach = 0.82, lean = 0.38) {
    this.reset();
    const H = at.clone();
    this.setBody(qAxis(X, -lean), this.rest.pos.Hips, H);
    for (const [side, s] of SIDES) {
      const sx = this.sideX(s);
      this.limbIK(`${side}UpLeg`, `${side}Leg`, `${side}Foot`, v(H.x + sx * 0.16, 0.09, H.z + reach), v(0, 1, 0.3));
      this.limbIK(`${side}Arm`, `${side}ForeArm`, `${side}Hand`, v(H.x + sx * 0.26, 0.05, H.z - 0.32), v(sx * 0.5, 0, -1));
    }
    this.rotateRig('Neck', qAxis(X, 0.55 + 0.03 * Math.sin(t * 1.7)));
    this.curlFingers(0.3);
  }

  /** Standing, arms hanging, a little slouched. Feet on the floor at `at`. */
  standIdle(t = 0, at = v(0, 0, 0)) {
    this.reset();
    this.setBody(new THREE.Quaternion(), v(0, 0, 0), at);
    for (const [side, s] of SIDES) {
      const sx = this.sideX(s);
      this.aim(`${side}Arm`, `${side}ForeArm`, this.dirToRig(v(sx * 0.22, -1, 0.02)));
      this.aim(`${side}ForeArm`, `${side}Hand`, this.dirToRig(v(sx * 0.12, -1, 0.12)));
    }
    this.rotateRig('Spine2', qAxis(X, 0.1 + 0.02 * Math.sin(t * 4)));
    this.rotateRig('Neck', qAxis(X, 0.3));
    this.curlFingers(0.4);
  }

  /**
   * Let go of the bar: the hang pose at `k`, falling under gravity for `tau` seconds until
   * the feet reach the floor. Returns whether it has landed and when.
   */
  dropFromBar(k: number, bar: number, tau: number) {
    this.pullUp({k, bar});
    if (tau > 0) {
      // let go: the fingers open and the hands come back off the bar before the body drops
      for (const [side] of SIDES) this.handShape(side, {curl: [0.15, 0.15, 0.18, 0.2], spread: 0.08, thumb: 0.1, thumbAcross: 0});
      this.bodyPos.z -= 0.06;
    }
    const low = Math.min(this.joint('LeftToeBase').y, this.joint('RightToeBase').y) - 0.06;
    const h = Math.max(0, low);
    const fall = 4.9 * Math.max(0, tau) ** 2;
    this.bodyPos.y -= Math.min(fall, h);
    this.root.updateMatrixWorld(true);
    return {landed: fall >= h, landT: Math.sqrt(h / 4.9)};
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
export const PlankTop = 0.575;
export const PlankBottom = 0.215;
