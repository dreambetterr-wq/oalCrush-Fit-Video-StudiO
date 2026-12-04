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

export const loadCoach = () => {
  if (!cache) {
    cache = (async () => {
      const buf = await fetch(staticFile('coach/coach3.glb')).then((r) => r.arrayBuffer());
      const gltf = await new GLTFLoader().parseAsync(buf, '');
      let height = 1.9;
      gltf.scene.traverse((o) => {
        if ((o as THREE.SkinnedMesh).isSkinnedMesh) height = bakeAttributes(o as THREE.SkinnedMesh);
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
