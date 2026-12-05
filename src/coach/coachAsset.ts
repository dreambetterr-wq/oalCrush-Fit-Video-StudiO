import {useEffect, useState} from 'react';
import {cancelRender, continueRender, delayRender, staticFile} from 'remotion';
import * as THREE from 'three';
import {GLTF, GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

/**
 * GOALCRUSH FIT official 3D Coach (coach3.glb — Mixamo rig, 52 joints).
 *
 * At load time we bake two brand-specific vertex attributes into the bind
 * pose geometry (once, then shared by every clone):
 *   color  — black athletic shorts (kit spec: 0.385–0.585 of height, |x| < 0.16·H)
 *   aM0/aM1 — soft muscle-group masks (8 groups) for electric-blue activation
 * and keep the bind-pose landmarks (BODY) for per-pixel masks in the material:
 * crisp shorts edges and a plain T-shirt painted on the skin, so it follows the
 * skinning exactly (no stretching, no clipping)
 */

export const MUSCLES = ['glutes', 'quads', 'hamstrings', 'calves', 'core', 'shins', 'arms', 'back'] as const;
export type MuscleGroup = (typeof MUSCLES)[number];

type CoachSource = {gltf: GLTF; height: number};

/** Bind-pose landmarks of the coach mesh (filled at load). */
export const BODY = {
  ready: false,
  minY: 0,
  H: 1.8,
  cx: 0,
  shoulderX: 0.18,
  neck: new THREE.Vector3(),
  armL0: new THREE.Vector3(),
  armL1: new THREE.Vector3(),
  armR0: new THREE.Vector3(),
  armR1: new THREE.Vector3(),
  /** head (bind space): top of the skull, front/back z and half width around the eye band */
  headTop: 1.8,
  headFront: 0.1,
  headBack: -0.1,
  headHalfW: 0.08,
};
let cache: Promise<CoachSource> | null = null;

const smooth = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Bone positions in mesh bind space (from the inverse bind matrices). */
const bindPositions = (mesh: THREE.SkinnedMesh) => {
  const out: Record<string, THREE.Vector3> = {};
  mesh.skeleton.bones.forEach((b, i) => {
    const m = mesh.skeleton.boneInverses[i].clone().invert();
    out[b.name.replace('mixamorig', '')] = new THREE.Vector3().setFromMatrixPosition(m);
  });
  return out;
};

/** Segment-relative coordinates: t along a→b, and the outward unit direction. */
const segment = (p: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3) => {
  const ab = b.clone().sub(a);
  const t = p.clone().sub(a).dot(ab) / ab.lengthSq();
  const axis = a.clone().addScaledVector(ab, t);
  const r = p.clone().sub(axis);
  const dist = r.length();
  return {t, dist, dir: r.normalize()};
};

const bakeAttributes = (mesh: THREE.SkinnedMesh) => {
  const geo = mesh.geometry;
  const P = geo.getAttribute('position') as THREE.BufferAttribute;
  geo.computeBoundingBox();
  const bb = geo.boundingBox!;
  const H = bb.max.y - bb.min.y;
  const cx = (bb.max.x + bb.min.x) / 2;
  const J = bindPositions(mesh);
  const col = new Float32Array(P.count * 3);
  const m0 = new Float32Array(P.count * 4);
  const m1 = new Float32Array(P.count * 4);
  const p = new THREE.Vector3();
  const L = (n: string) => J[`Left${n}`];
  const R = (n: string) => J[`Right${n}`];
  for (let i = 0; i < P.count; i++) {
    p.fromBufferAttribute(P, i);
    // shorts (official kit rule)
    const yn = (p.y - bb.min.y) / H;
    const shorts = yn > 0.385 && yn < 0.585 && Math.abs(p.x - cx) < 0.16 * H;
    const c = shorts ? 0.035 : 1;
    col[i * 3] = c;
    col[i * 3 + 1] = c;
    col[i * 3 + 2] = c * 1.02;

    const left = p.x >= cx;
    const S = left ? L : R;
    const thigh = segment(p, S('UpLeg'), S('Leg'));
    const shank = segment(p, S('Leg'), S('Foot'));
    // soft tubes around the bones (no hard cut-offs → no blotches)
    const onThigh = (1 - smooth(0.11, 0.16, thigh.dist)) * smooth(-0.1, 0.0, thigh.t) * (1 - smooth(0.98, 1.08, thigh.t));
    const onShank = (1 - smooth(0.08, 0.12, shank.dist)) * smooth(-0.05, 0.05, shank.t) * (1 - smooth(0.95, 1.05, shank.t));
    const hip = J.Hips;
    const spine2 = J.Spine2;
    const ax = Math.abs(p.x - cx);
    // lower body
    const quads = onThigh * smooth(0.04, 0.22, thigh.t) * (1 - smooth(0.8, 0.97, thigh.t)) * smooth(-0.55, 0.15, thigh.dir.z);
    const hams = onThigh * smooth(0.12, 0.3, thigh.t) * (1 - smooth(0.78, 0.95, thigh.t)) * smooth(-0.1, 0.5, -thigh.dir.z);
    const glutes = smooth(-0.0, -0.06, p.z - hip.z) * smooth(0.0, 0.04, ax) * (1 - smooth(0.17, 0.22, ax)) * smooth(hip.y - 0.24, hip.y - 0.14, p.y) * (1 - smooth(hip.y + 0.04, hip.y + 0.12, p.y));
    const calves = onShank * smooth(0.02, 0.14, shank.t) * (1 - smooth(0.5, 0.72, shank.t)) * smooth(-0.2, 0.45, -shank.dir.z);
    const shins = onShank * smooth(0.1, 0.25, shank.t) * (1 - smooth(0.75, 0.92, shank.t)) * smooth(0.2, 0.7, shank.dir.z);
    // trunk
    const trunkBand = smooth(hip.y + 0.04, hip.y + 0.12, p.y) * (1 - smooth(spine2.y - 0.04, spine2.y + 0.06, p.y));
    const core = trunkBand * smooth(0.02, 0.08, p.z - hip.z) * (1 - smooth(0.09, 0.15, ax));
    const back = trunkBand * smooth(-0.02, -0.09, p.z - hip.z) * (1 - smooth(0.08, 0.14, ax));
    // arms: upper arm
    const arm = segment(p, S('Arm'), S('ForeArm'));
    const arms = (1 - smooth(0.07, 0.1, arm.dist)) * smooth(-0.2, 0.05, arm.t) * (1 - smooth(0.85, 1.0, arm.t));
    m0.set([glutes, quads, hams, calves], i * 4);
    m1.set([core, shins, arms, back], i * 4);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aM0', new THREE.BufferAttribute(m0, 4));
  geo.setAttribute('aM1', new THREE.BufferAttribute(m1, 4));
  // head landmarks: the band just under the top of the skull (eyes)
  let headTop = -Infinity;
  for (let i = 0; i < P.count; i++) {
    p.fromBufferAttribute(P, i);
    if (Math.abs(p.x - cx) < 0.12 && p.y > J.Neck.y) headTop = Math.max(headTop, p.y);
  }
  let headFront = -Infinity;
  let headBack = Infinity;
  let headHalfW = 0;
  for (let i = 0; i < P.count; i++) {
    p.fromBufferAttribute(P, i);
    if (Math.abs(p.x - cx) > 0.13 || p.y < headTop - 0.15 || p.y > headTop - 0.07) continue;
    headFront = Math.max(headFront, p.z);
    headBack = Math.min(headBack, p.z);
    headHalfW = Math.max(headHalfW, Math.abs(p.x - cx));
  }
  Object.assign(BODY, {
    ready: true,
    headTop,
    headFront,
    headBack,
    headHalfW,
    minY: bb.min.y,
    H,
    cx,
    shoulderX: Math.abs(J.LeftArm.x - cx),
    neck: J.Neck.clone(),
    armL0: J.LeftArm.clone(),
    armL1: J.LeftForeArm.clone(),
    armR0: J.RightArm.clone(),
    armR1: J.RightForeArm.clone(),
  });
  return H;
};


/**
 * "Fat" body shape as a morph target on OUR mesh (influence 0 = the standard coach,
 * 1 = big belly, soft chest, love handles, thick arms/legs, neck and jowls).
 * Displacements are computed in bind space from the skeleton; the shirt, shorts,
 * logo and face keep using the original bind coordinates, so they follow the shape.
 */
const bakeFat = (mesh: THREE.SkinnedMesh, headTop: number) => {
  const geo = mesh.geometry;
  const P = geo.getAttribute('position') as THREE.BufferAttribute;
  geo.computeBoundingBox();
  const bb = geo.boundingBox!;
  const cx = (bb.max.x + bb.min.x) / 2;
  const J = bindPositions(mesh);
  const hip = J.Hips;
  const sp2 = J.Spine2;
  const neck = J.Neck;
  const chin = headTop - 0.235;
  const shX = Math.abs(J.LeftArm.x - cx);
  const g = (x: number, c: number, w: number) => Math.exp(-(((x - c) / w) ** 2));
  const d = new Float32Array(P.count * 3);
  const p = new THREE.Vector3();
  const off = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) {
    p.fromBufferAttribute(P, i);
    off.set(0, 0, 0);
    const left = p.x >= cx;
    const S = (n: string) => J[`${left ? 'Left' : 'Right'}${n}`];
    const ax = Math.abs(p.x - cx);
    const sx = Math.sign(p.x - cx) || 1;
    const fz = p.z - hip.z; // + front
    const arm = segment(p, S('Arm'), S('ForeArm'));
    const fore = segment(p, S('ForeArm'), S('Hand'));
    const thigh = segment(p, S('UpLeg'), S('Leg'));
    const shank = segment(p, S('Leg'), S('Foot'));
    // which part the vertex belongs to (soft)
    const isArm = Math.max((1 - smooth(0.08, 0.11, arm.dist)) * smooth(-0.1, 0.1, arm.t), (1 - smooth(0.06, 0.09, fore.dist)) * smooth(0.0, 0.1, fore.t));
    const isLeg = (1 - smooth(hip.y - 0.12, hip.y - 0.02, p.y)) * (1 - smooth(0.16, 0.2, ax));
    const crotch = 1 - (1 - smooth(0.03, 0.09, ax)) * (1 - smooth(hip.y - 0.06, hip.y + 0.03, p.y));
    const trunk = crotch * (1 - isArm) * smooth(hip.y - 0.14, hip.y - 0.04, p.y) * (1 - smooth(neck.y - 0.03, neck.y + 0.02, p.y)) * (1 - smooth(shX + 0.02, shX + 0.08, ax));
    if (trunk > 0) {
      // overall inflate around the spine axis
      const r0 = new THREE.Vector2(p.x - cx, (p.z - hip.z) * 1.1);
      const r = r0.clone().normalize();
      const inflate = smooth(0.01, 0.06, r0.length()) * 0.05 * trunk * (0.55 + 0.45 * g(p.y, hip.y + 0.08, 0.2));
      off.x += r.x * inflate;
      off.z += r.y * inflate;
      // the belly: big, round, low, sagging a little
      const belly = trunk * g(p.y, hip.y + 0.07, 0.16) * smooth(-0.05, 0.07, fz) * (1 - smooth(0.1, 0.22, ax));
      off.z += 0.22 * belly;
      off.x += sx * 0.03 * belly * smooth(0.02, 0.12, ax);
      off.y -= 0.055 * belly * smooth(hip.y - 0.02, hip.y + 0.1, p.y);
      // love handles
      const handles = trunk * g(p.y, hip.y + 0.06, 0.1) * smooth(0.06, 0.13, ax) * (1 - smooth(-0.02, 0.06, Math.abs(fz)) * 0.3);
      off.x += sx * 0.035 * handles;
      // soft chest
      const chest = trunk * g(p.y, sp2.y - 0.03, 0.07) * smooth(0.0, 0.06, p.z - sp2.z) * smooth(0.02, 0.06, ax) * (1 - smooth(0.12, 0.17, ax));
      off.z += 0.05 * chest;
      off.y -= 0.025 * chest;
      // wider back
      const back = trunk * smooth(0.0, -0.06, fz) * g(p.y, sp2.y - 0.05, 0.15);
      off.z -= 0.025 * back;
    }
    // hips and bottom
    const hips = crotch * (1 - isArm) * g(p.y, hip.y - 0.07, 0.09) * (1 - smooth(0.17, 0.22, ax));
    off.x += sx * 0.045 * hips * smooth(0.04, 0.14, ax);
    off.z -= 0.06 * hips * smooth(0.0, -0.06, fz);
    off.z += 0.03 * hips * smooth(0.0, 0.06, fz);
    // thighs and calves: thicker tubes, thickest at the top
    if (isLeg > 0) {
      const ti = (1 - smooth(0.12, 0.17, thigh.dist)) * smooth(-0.15, 0.05, thigh.t) * (1 - smooth(0.95, 1.05, thigh.t));
      const amt = 0.065 * (1 - 0.55 * Math.max(0, Math.min(1, thigh.t)));
      // inner thighs: barely inward, so the two legs never cross at the crotch
      const td = thigh.dir.clone();
      if (td.x * sx < 0) td.x *= 0.15;
      off.addScaledVector(td, amt * ti * isLeg * (1 - 0.6 * (1 - smooth(0.03, 0.08, ax)) * (1 - smooth(0.0, 0.25, thigh.t))));
      const sh = (1 - smooth(0.09, 0.12, shank.dist)) * smooth(0.0, 0.1, shank.t) * (1 - smooth(0.75, 0.9, shank.t));
      off.addScaledVector(shank.dir, 0.028 * sh * isLeg * g(shank.t, 0.35, 0.35));
    }
    // arms: thick upper arm, softer forearm (hands untouched)
    const ua = (1 - smooth(0.08, 0.11, arm.dist)) * smooth(-0.05, 0.12, arm.t) * (1 - smooth(0.9, 1.05, arm.t));
    off.addScaledVector(arm.dir, 0.042 * ua * (1 - 0.3 * Math.max(0, Math.min(1, arm.t))) * (0.7 + 0.3 * Math.max(0, -arm.dir.y)));
    const fa = (1 - smooth(0.06, 0.09, fore.dist)) * smooth(-0.05, 0.1, fore.t) * (1 - smooth(0.75, 0.92, fore.t));
    off.addScaledVector(fore.dir, 0.022 * fa);
    // neck: a little thicker, kept under the chin (the face shell starts just above it)
    const neckBand = smooth(neck.y - 0.05, neck.y - 0.01, p.y) * (1 - smooth(chin - 0.03, chin, p.y)) * (1 - smooth(0.07, 0.1, ax)) * (1 - isArm);
    if (neckBand > 0) {
      const r0 = new THREE.Vector2(p.x - cx, p.z - neck.z);
      const r = r0.clone().normalize().multiplyScalar(smooth(0.01, 0.04, r0.length()));
      off.x += r.x * 0.022 * neckBand;
      off.z += r.y * 0.018 * neckBand;
    }
    // jowls: only on the sides of the jaw, outside the face shell (|angle| > ~65 deg from the front)
    const hz = (BODY.headFront + BODY.headBack) / 2;
    const side = smooth(1.1, 1.35, Math.atan2(ax, p.z - hz));
    const jowl = g(p.y, chin + 0.04, 0.035) * side * smooth(0.03, 0.06, ax) * smooth(neck.y + 0.02, neck.y + 0.06, p.y);
    off.x += sx * 0.02 * jowl;
    d.set([off.x, off.y, off.z], i * 3);
  }
  // normals of the fat shape: welded by position so split seams stay smooth
  const fat = geo.clone();
  const fp = fat.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < fp.count; i++) fp.setXYZ(i, fp.getX(i) + d[i * 3], fp.getY(i) + d[i * 3 + 1], fp.getZ(i) + d[i * 3 + 2]);
  const key = (i: number) => `${P.getX(i).toFixed(5)},${P.getY(i).toFixed(5)},${P.getZ(i).toFixed(5)}`;
  const weld = new Map<string, number>();
  const rep = new Int32Array(P.count);
  for (let i = 0; i < P.count; i++) {
    const k = key(i);
    if (!weld.has(k)) weld.set(k, i);
    rep[i] = weld.get(k)!;
  }
  const acc = new Float32Array(P.count * 3);
  const idx = geo.getIndex();
  const tri = idx ? idx.count / 3 : P.count / 3;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  for (let t = 0; t < tri; t++) {
    const i0 = idx ? idx.getX(t * 3) : t * 3, i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1, i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
    a.fromBufferAttribute(fp, i0); b.fromBufferAttribute(fp, i1); c.fromBufferAttribute(fp, i2);
    n.subVectors(c, b).cross(a.clone().sub(b));
    for (const v of [i0, i1, i2]) { const r = rep[v]; acc[r * 3] += n.x; acc[r * 3 + 1] += n.y; acc[r * 3 + 2] += n.z; }
  }
  const N0 = geo.getAttribute('normal') as THREE.BufferAttribute;
  const dn = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) {
    const r = rep[i];
    n.set(acc[r * 3], acc[r * 3 + 1], acc[r * 3 + 2]).normalize();
    // only where the shape actually moved: elsewhere keep the authored normals
    const moved = Math.min(1, Math.hypot(d[i * 3], d[i * 3 + 1], d[i * 3 + 2]) / 0.006);
    const o = new THREE.Vector3().fromBufferAttribute(N0, i);
    const m = o.clone().lerp(n, moved).normalize();
    dn.set([m.x - o.x, m.y - o.y, m.z - o.z], i * 3);
  }
  fat.dispose();
  geo.morphAttributes.position = [new THREE.BufferAttribute(d, 3)];
  geo.morphAttributes.normal = [new THREE.BufferAttribute(dn, 3)];
  geo.morphTargetsRelative = true;
  mesh.updateMorphTargets();
  mesh.morphTargetInfluences![0] = 0;
};

/** Body shape of one coach instance: 0 = standard, 1 = fat (see bakeFat). */
export const setFat = (root: THREE.Object3D, k: number) => {
  root.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (m.isSkinnedMesh && m.morphTargetInfluences) m.morphTargetInfluences[0] = k;
  });
};

export const loadCoach = () => {
  if (!cache) {
    cache = (async () => {
      const buf = await fetch(staticFile('coach/coach3.glb')).then((r) => r.arrayBuffer());
      const gltf = await new GLTFLoader().parseAsync(buf, '');
      let height = 1.9;
      gltf.scene.traverse((o) => {
        if ((o as THREE.SkinnedMesh).isSkinnedMesh) {
          height = bakeAttributes(o as THREE.SkinnedMesh);
          bakeFat(o as THREE.SkinnedMesh, BODY.headTop);
        }
      });
      return {gltf, height};
    })();
  }
  return cache;
};

export const useCoachSource = () => {
  const [src, setSrc] = useState<CoachSource | null>(null);
  const [handle] = useState(() => delayRender('Loading GOALCRUSH Coach'));
  useEffect(() => {
    loadCoach()
      .then(setSrc)
      .catch((e) => cancelRender(e));
  }, []);
  // release the frame only after the coach has been committed to the scene
  useEffect(() => {
    if (src) continueRender(handle);
  }, [src, handle]);
  return src;
};

/** A fresh, independently posable instance (shared geometry, own skeleton). */
export const cloneCoach = (src: CoachSource) => SkeletonUtils.clone(src.gltf.scene) as THREE.Group;

const clipCache = new Map<string, Promise<THREE.AnimationClip>>();
export const loadClip = (name: string) => {
  if (!clipCache.has(name)) {
    clipCache.set(
      name,
      fetch(staticFile(`coach/anims/${name}.anim.json`))
        .then((r) => r.json())
        .then((j) => THREE.AnimationClip.parse(j)),
    );
  }
  return clipCache.get(name)!;
};
