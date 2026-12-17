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
  /** hips joint (bind space): the shorts' side stripe runs at its depth */
  hip: new THREE.Vector3(),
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
  // aHand: skin weight on the hand + finger bones (a reel can hide the mesh hands and draw its own)
  const SI = geo.getAttribute('skinIndex') as THREE.BufferAttribute | undefined;
  const SW = geo.getAttribute('skinWeight') as THREE.BufferAttribute | undefined;
  const isHand = mesh.skeleton.bones.map((b) => /(Left|Right)Hand/.test(b.name));
  const hw = new Float32Array(P.count);
  if (SI && SW)
    for (let i = 0; i < P.count; i++) {
      let s = 0;
      for (let k = 0; k < 4; k++) if (isHand[SI.getComponent(i, k)]) s += SW.getComponent(i, k);
      hw[i] = s;
    }
  geo.setAttribute('aHand', new THREE.BufferAttribute(hw, 1));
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
    hip: J.Hips.clone(),
  });
  return H;
};


const gauss = (x: number, c: number, w: number) => Math.exp(-(((x - c) / w) ** 2));

/**
 * Puffy cheeks, jowls and a small double chin (bind space). Shared by the head mesh and the
 * face decal shell (see FaceDecal), so the drawn face rides on the same round cheeks.
 */
export const faceFat = (p: THREE.Vector3, out: THREE.Vector3) => {
  out.set(0, 0, 0);
  const B = BODY;
  const chin = B.headTop - 0.235;
  const hz = (B.headFront + B.headBack) / 2;
  const dx = p.x - B.cx;
  const ax = Math.abs(dx);
  const sx = Math.sign(dx) || 1;
  const fz = p.z - hz;
  const a = Math.atan2(ax, fz); // 0 = straight ahead, pi/2 = the side of the head
  const rx = Math.sin(a) * sx;
  const rz = Math.cos(a);
  // round cheeks: low on the face, to the sides of the mouth
  const cheek = gauss(p.y, chin + 0.065, 0.045) * gauss(a, 0.8, 0.4) * smooth(-0.02, 0.03, fz);
  // jowls: the lower face gets wider toward the jaw
  const jowl = gauss(p.y, chin + 0.04, 0.04) * smooth(0.6, 1.2, a) * (1 - smooth(1.9, 2.4, a));
  const puff = 0.048 * cheek + 0.016 * jowl;
  out.x += rx * puff * 0.75;
  out.z += rz * puff;
  // a slightly wider skull so the head stays round above the cheeks (no bell shape)
  const temple = gauss(p.y, chin + 0.15, 0.07) * smooth(0.5, 1.3, a);
  out.x += rx * 0.014 * temple;
  out.z += rz * 0.006 * temple;
  out.y -= 0.008 * cheek;
  // double chin: a soft roll under the jaw, in front of the neck (kept under the face shell)
  if (p.y < chin + 0.01) {
    const dc = gauss(p.y, chin - 0.02, 0.022) * smooth(B.neck.z - 0.01, B.neck.z + 0.05, p.z) * (1 - smooth(0.035, 0.075, ax));
    out.z += 0.04 * dc;
    out.y -= 0.014 * dc;
    out.x += sx * 0.012 * dc * smooth(0.01, 0.05, ax);
  }
  return out;
};

/**
 * "Fat" body shape as a morph target on OUR mesh (influence 0 = the standard coach,
 * 1 = round belly hanging over the waistband, soft chest, soft round arms, thick legs,
 * puffy cheeks and a double chin). Displacements are computed in bind space from the
 * skeleton, then the fat regions are smoothed (Taubin) so no muscle definition shows.
 * The shirt, shorts, logo and face keep using the original bind coordinates, so they follow.
 */
const bakeFat = (mesh: THREE.SkinnedMesh, headTop: number) => {
  const geo = mesh.geometry;
  const P = geo.getAttribute('position') as THREE.BufferAttribute;
  geo.computeBoundingBox();
  const bb = geo.boundingBox!;
  const cx = (bb.max.x + bb.min.x) / 2;
  const bodyH = bb.max.y - bb.min.y;
  /** bottom edge of the shirt = the waistband line (see shirtMask in coachMaterial) */
  const hemY = bb.min.y + 0.555 * bodyH;
  const J = bindPositions(mesh);
  const hip = J.Hips;
  const sp2 = J.Spine2;
  const neck = J.Neck;
  const chin = headTop - 0.235;
  const shX = Math.abs(J.LeftArm.x - cx);
  const g = gauss;
  const d = new Float32Array(P.count * 3);
  /** how much each vertex may be smoothed (0 = hands, feet, head) */
  const wS = new Float32Array(P.count);
  /** 1 = limb fat (arms, legs), 0 = trunk fat (belly, waist, chest, neck, face): two morph targets */
  const wL = new Float32Array(P.count);
  /** arms (upper arm + forearm, not the hand): extra plain smoothing → soft round tubes, no elbow crease */
  const wA = new Float32Array(P.count);
  const p = new THREE.Vector3();
  const off = new THREE.Vector3();
  const ff = new THREE.Vector3();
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
    const isArm = Math.max((1 - smooth(0.08, 0.11, arm.dist)) * smooth(-0.1, 0.1, arm.t), (1 - smooth(0.06, 0.09, fore.dist)) * smooth(0.0, 0.1, fore.t));
    const isLeg = (1 - smooth(hip.y - 0.12, hip.y - 0.02, p.y)) * (1 - smooth(0.16, 0.2, ax));
    const crotch = 1 - (1 - smooth(0.03, 0.09, ax)) * (1 - smooth(hip.y - 0.06, hip.y + 0.03, p.y));
    const trunkU = crotch * (1 - isArm) * (1 - smooth(neck.y - 0.03, neck.y + 0.02, p.y)) * (1 - smooth(shX + 0.02, shX + 0.08, ax));
    const trunk = trunkU * smooth(hip.y - 0.14, hip.y - 0.04, p.y);
    if (trunkU > 0) {
      const above = smooth(hemY - 0.07, hemY + 0.04, p.y); // 0 on the shorts, 1 on the shirt
      const front = smooth(-0.06, 0.05, fz);
      // THE BELLY: one big round ball on the LOWER torso, pushed forward, centred just above
      // the waistband. Upper flank fades out well below the chest (chest stays almost normal);
      // lower flank is short and sags down over the shorts.
      const bc = hemY + 0.11;
      // radial push from a point inside the belly → a round dome (no flat shelf), whose
      // underside goes down-and-forward over the waistband
      const C = new THREE.Vector3(cx, bc + 0.02, hip.z - 0.01);
      const rv = p.clone().sub(C);
      rv.x *= 0.65;
      const rd = rv.normalize();
      const facing = smooth(-0.35, 0.45, rd.z);
      const prof = p.y >= bc ? g(p.y, bc, 0.22) : g(p.y, bc, 0.16);
      // continuous across the waistband: the shorts follow the belly down and tuck in smoothly
      const belly = trunkU * smooth(hip.y - 0.3, hip.y - 0.02, p.y) * facing * prof * (0.75 + 0.25 * above);
      const amt = 0.2 * belly;
      off.x += rd.x * amt * 0.32;
      // wide soft waist / love handles around the navel (not under the arms)
      const hc = bc + 0.0;
      const handles = trunk * (p.y >= hc ? g(p.y, hc, 0.12) : g(p.y, hc, 0.065)) * smooth(0.05, 0.15, ax);
      off.x += sx * 0.035 * handles;
      off.y += rd.y * amt * (rd.y < 0 ? 1.1 : 0.4);
      off.z += rd.z * amt + 0.03 * belly * front;
      // overhang: the bottom of the ball droops down and forward over the waistband
      const lower = trunk * front * above * g(p.y, hemY + 0.03, 0.05) * (0.4 + 0.6 * g(ax, 0, 0.15));
      off.y -= 0.022 * lower;
      off.z += 0.02 * lower;
      // chest: only slightly soft (a little forward and drooping), no inflation
      const chest = trunk * g(p.y, sp2.y - 0.06, 0.06) * smooth(0.0, 0.06, p.z - sp2.z) * smooth(0.02, 0.06, ax) * (1 - smooth(0.11, 0.16, ax));
      off.z += 0.026 * chest;
      off.y -= 0.016 * chest;
      off.x += sx * 0.01 * chest;
      // a soft lower back
      const back = trunk * smooth(0.0, -0.06, fz) * g(p.y, hemY + 0.12, 0.12);
      off.z -= 0.025 * back;
    }
    // hips and bottom: wide and round (the shorts fill out, still narrower than the belly)
    const hips = crotch * (1 - isArm) * g(p.y, hip.y - 0.13, 0.08) * (1 - smooth(0.19, 0.24, ax));
    off.x += sx * 0.022 * hips * smooth(0.04, 0.14, ax);
    off.z -= 0.01 * hips * smooth(0.0, -0.06, fz);
    off.z += 0.01 * hips * smooth(0.0, 0.06, fz);
    // thighs and calves: thick soft tubes, thickest at the top, tapering to the knee
    if (isLeg > 0) {
      const ti = (1 - smooth(0.13, 0.18, thigh.dist)) * smooth(-0.15, 0.05, thigh.t) * (1 - smooth(1.0, 1.15, thigh.t));
      const tt = Math.max(0, Math.min(1, thigh.t));
      // thinner at the very top (under the shorts: no balloon), thickest mid-thigh
      const amt = 0.085 * (0.55 + 0.45 * smooth(0.0, 0.4, tt)) * (1 - 0.4 * tt);
      const td = thigh.dir.clone();
      if (td.x * sx < 0) td.x *= 0.35;
      if (td.z < 0) td.z *= 0.5; // not much on the back of the thighs (no big bottom) // inner thighs a bit fuller (they nearly touch)
      off.addScaledVector(td, amt * ti * isLeg * (1 - 0.5 * (1 - smooth(0.03, 0.08, ax)) * (1 - smooth(0.0, 0.25, thigh.t))));
      const sh = (1 - smooth(0.09, 0.12, shank.dist)) * smooth(0.0, 0.1, shank.t) * (1 - smooth(0.75, 0.9, shank.t));
      off.addScaledVector(shank.dir, 0.048 * sh * isLeg * g(shank.t, 0.3, 0.45));
    }
    // arms: thick soft round tubes (even all round → no biceps bump), nothing on top of the shoulder
    // a long gradual ramp through the sleeve (no step at the sleeve end, no lump at the armpit when the arms go up)
    const ua = (1 - smooth(0.09, 0.12, arm.dist)) * smooth(0.0, 0.38, arm.t) * (1 - smooth(0.95, 1.1, arm.t));
    const upish = Math.max(0, arm.dir.y) * (1 - smooth(-0.05, 0.12, arm.t)); // only the top of the shoulder cap
    // fill the arm toward a soft round tube (valleys filled more than the muscle bumps → no biceps)
    const Rt = 0.086 - 0.012 * Math.max(0, Math.min(1, arm.t));
    const uaR = Math.min(0.045, Math.max(0, Rt - arm.dist)) * 0.85 + 0.006;
    off.addScaledVector(arm.dir, uaR * ua * (1 - 0.6 * upish));
    const fa = (1 - smooth(0.07, 0.1, fore.dist)) * smooth(-0.1, 0.05, fore.t) * (1 - smooth(0.7, 0.9, fore.t));
    const Rf = 0.064 - 0.02 * Math.max(0, Math.min(1, fore.t));
    off.addScaledVector(fore.dir, (Math.min(0.03, Math.max(0, Rf - fore.dist)) * 0.9 + 0.004) * fa);
    // neck: a little thicker, kept under the chin
    const neckBand = smooth(neck.y - 0.05, neck.y - 0.01, p.y) * (1 - smooth(chin - 0.03, chin, p.y)) * (1 - smooth(0.07, 0.1, ax)) * (1 - isArm);
    if (neckBand > 0) {
      const r0 = new THREE.Vector2(p.x - cx, p.z - neck.z);
      const r = r0.clone().normalize().multiplyScalar(smooth(0.01, 0.04, r0.length()));
      off.x += r.x * 0.034 * neckBand;
      off.z += r.y * 0.024 * neckBand;
    }
    // face: cheeks, jowls, double chin
    if (p.y > neck.y - 0.02) off.add(faceFat(p, ff));
    d.set([off.x, off.y, off.z], i * 3);
    {
      const armW = Math.max((1 - smooth(0.1, 0.15, arm.dist)) * smooth(0.0, 0.25, arm.t), (1 - smooth(0.08, 0.12, fore.dist)) * smooth(-0.1, 0.1, fore.t));
      const legW = 1 - smooth(hip.y - 0.2, hip.y - 0.1, p.y);
      wL[i] = Math.max(armW, legW);
      wA[i] = Math.max((1 - smooth(0.09, 0.12, arm.dist)) * smooth(0.1, 0.3, arm.t), (1 - smooth(0.07, 0.1, fore.dist)) * (1 - smooth(0.75, 0.9, fore.t)));
    }
    // smoothing weight: body only (not the hands, the feet, the head above the jaw)
    const hand = Math.min(p.distanceTo(J.LeftHand), p.distanceTo(J.RightHand));
    const foot = Math.min(p.distanceTo(J.LeftFoot), p.distanceTo(J.RightFoot));
    wS[i] = smooth(0.05, 0.1, hand) * smooth(0.1, 0.16, foot) * (1 - smooth(chin - 0.04, chin - 0.01, p.y)) * smooth(bb.min.y + 0.1, bb.min.y + 0.16, p.y);
  }
  // weld split vertices (seams) by position
  const key = (i: number) => `${P.getX(i).toFixed(5)},${P.getY(i).toFixed(5)},${P.getZ(i).toFixed(5)}`;
  const weld = new Map<string, number>();
  const rep = new Int32Array(P.count);
  const uniq: number[] = [];
  for (let i = 0; i < P.count; i++) {
    const k = key(i);
    if (!weld.has(k)) {
      weld.set(k, uniq.length);
      uniq.push(i);
    }
    rep[i] = weld.get(k)!;
  }
  const U = uniq.length;
  const idx = geo.getIndex();
  const tri = idx ? idx.count / 3 : P.count / 3;
  const vi = (t: number, k: number) => (idx ? idx.getX(t * 3 + k) : t * 3 + k);
  // Taubin smoothing of the fat shape on the welded mesh (removes muscle definition, keeps volume)
  const X = new Float64Array(U * 3);
  const Wt = new Float64Array(U);
  const WA = new Float64Array(U);
  for (let u = 0; u < U; u++) {
    const i = uniq[u];
    X[u * 3] = P.getX(i) + d[i * 3];
    X[u * 3 + 1] = P.getY(i) + d[i * 3 + 1];
    X[u * 3 + 2] = P.getZ(i) + d[i * 3 + 2];
    Wt[u] = wS[i];
    WA[u] = wA[i] * wS[i];
  }
  // per-vertex normals of the (unsmoothed) fat shape, welded
  const NU = new Float64Array(U * 3);
  {
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
    for (let t = 0; t < tri; t++) {
      const r0 = rep[vi(t, 0)], r1 = rep[vi(t, 1)], r2 = rep[vi(t, 2)];
      a.set(X[r0 * 3], X[r0 * 3 + 1], X[r0 * 3 + 2]);
      b.set(X[r1 * 3], X[r1 * 3 + 1], X[r1 * 3 + 2]);
      c.set(X[r2 * 3], X[r2 * 3 + 1], X[r2 * 3 + 2]);
      n.subVectors(c, b).cross(a.sub(b));
      for (const r of [r0, r1, r2]) { NU[r * 3] += n.x; NU[r * 3 + 1] += n.y; NU[r * 3 + 2] += n.z; }
    }
    for (let u = 0; u < U; u++) {
      const l = Math.hypot(NU[u * 3], NU[u * 3 + 1], NU[u * 3 + 2]) || 1;
      NU[u * 3] /= l; NU[u * 3 + 1] /= l; NU[u * 3 + 2] /= l;
    }
  }
  const edges = new Set<number>();
  const ea: number[] = [];
  for (let t = 0; t < tri; t++)
    for (let k = 0; k < 3; k++) {
      const a = rep[vi(t, k)];
      const b = rep[vi(t, (k + 1) % 3)];
      if (a === b) continue;
      const lo = Math.min(a, b);
      const hi = Math.max(a, b);
      const h = lo * U + hi;
      if (edges.has(h)) continue;
      edges.add(h);
      ea.push(lo, hi);
    }
  const acc = new Float64Array(U * 3);
  const cnt = new Float64Array(U);
  const step = (lam: number, Wv: Float64Array = Wt) => {
    acc.fill(0);
    cnt.fill(0);
    for (let e = 0; e < ea.length; e += 2) {
      const a = ea[e];
      const b = ea[e + 1];
      for (let c = 0; c < 3; c++) {
        acc[a * 3 + c] += X[b * 3 + c];
        acc[b * 3 + c] += X[a * 3 + c];
      }
      cnt[a]++;
      cnt[b]++;
    }
    for (let u = 0; u < U; u++) {
      if (!cnt[u] || Wv[u] <= 0) continue;
      const k = lam * Wv[u];
      // only along the normal: vertices never slide over the surface, so the
      // shirt / shorts / logo edges (drawn from the bind position) stay clean
      let dot = 0;
      for (let c = 0; c < 3; c++) dot += (acc[u * 3 + c] / cnt[u] - X[u * 3 + c]) * NU[u * 3 + c];
      for (let c = 0; c < 3; c++) X[u * 3 + c] += k * dot * NU[u * 3 + c];
    }
  };
  for (let it = 0; it < 90; it++) {
    step(0.5);
    step(-0.53);
  }
  // arms: plain (shrinking) smoothing on top — fills the elbow crease and the muscle grooves
  for (let it = 0; it < 40; it++) step(0.5, WA);
  for (let i = 0; i < P.count; i++) {
    const u = rep[i];
    d[i * 3] = X[u * 3] - P.getX(i);
    d[i * 3 + 1] = X[u * 3 + 1] - P.getY(i);
    d[i * 3 + 2] = X[u * 3 + 2] - P.getZ(i);
  }
  // normals of the fat shape (welded, so seams stay smooth)
  const nacc = new Float32Array(U * 3);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  for (let t = 0; t < tri; t++) {
    const r0 = rep[vi(t, 0)], r1 = rep[vi(t, 1)], r2 = rep[vi(t, 2)];
    a.set(X[r0 * 3], X[r0 * 3 + 1], X[r0 * 3 + 2]);
    b.set(X[r1 * 3], X[r1 * 3 + 1], X[r1 * 3 + 2]);
    c.set(X[r2 * 3], X[r2 * 3 + 1], X[r2 * 3 + 2]);
    n.subVectors(c, b).cross(a.clone().sub(b));
    for (const r of [r0, r1, r2]) { nacc[r * 3] += n.x; nacc[r * 3 + 1] += n.y; nacc[r * 3 + 2] += n.z; }
  }
  const N0 = geo.getAttribute('normal') as THREE.BufferAttribute;
  const dn = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) {
    const r = rep[i];
    n.set(nacc[r * 3], nacc[r * 3 + 1], nacc[r * 3 + 2]).normalize();
    const moved = Math.max(wS[i], Math.min(1, Math.hypot(d[i * 3], d[i * 3 + 1], d[i * 3 + 2]) / 0.006));
    const o = new THREE.Vector3().fromBufferAttribute(N0, i);
    const m = o.clone().lerp(n, moved).normalize();
    dn.set([m.x - o.x, m.y - o.y, m.z - o.z], i * 3);
  }
  // split into trunk (target 0) and limb (target 1) fat; equal influences = the full fat body
  const dT = new Float32Array(d.length), dL = new Float32Array(d.length);
  const nT = new Float32Array(d.length), nL = new Float32Array(d.length);
  for (let i = 0; i < P.count; i++) {
    const w = wL[i];
    for (let c = 0; c < 3; c++) {
      dL[i * 3 + c] = d[i * 3 + c] * w;
      dT[i * 3 + c] = d[i * 3 + c] * (1 - w);
      nL[i * 3 + c] = dn[i * 3 + c] * w;
      nT[i * 3 + c] = dn[i * 3 + c] * (1 - w);
    }
  }
  geo.morphAttributes.position = [new THREE.BufferAttribute(dT, 3), new THREE.BufferAttribute(dL, 3)];
  geo.morphAttributes.normal = [new THREE.BufferAttribute(nT, 3), new THREE.BufferAttribute(nL, 3)];
  geo.morphTargetsRelative = true;
  mesh.updateMorphTargets();
  mesh.morphTargetInfluences![0] = 0;
  mesh.morphTargetInfluences![1] = 0;
};

/** Fat amount: one number (whole body) or {trunk, limbs} (belly/waist/chest/face · arms/legs), 0 = athletic coach, 1 = fat. */
export type Fat = number | {trunk: number; limbs: number};
export const fatParts = (f: Fat) => (typeof f === 'number' ? {trunk: f, limbs: f} : f);
/** Body shape of one coach instance (see bakeFat). Also the face shell (follows the trunk). */
export const setFat = (root: THREE.Object3D, f: Fat) => {
  const {trunk, limbs} = fatParts(f);
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.morphTargetInfluences || !m.morphTargetInfluences.length) return;
    m.morphTargetInfluences[0] = trunk;
    if (m.morphTargetInfluences.length > 1) m.morphTargetInfluences[1] = limbs;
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
