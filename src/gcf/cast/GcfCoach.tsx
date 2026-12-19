import React from 'react';
import * as THREE from 'three';
import type {Face} from '../../coach/face';
import type {GaitParams} from '../../coach/gait';
import {PoseRig} from '../../coach/poses';
import {getInputProps, useCurrentFrame} from 'remotion';
import {poseHands} from './hands';
import {styleGait} from './gaitStyle';
import {gaitHands} from './gaitHands';
import {poseHands as poseHandsDraft3} from './hands-draft3';
import {KitCoach} from '../../reels/pushup-types/KitCoach';
import type {FaceStyle} from '../types';

/**
 * The GoalCrush cast for the master template: the existing KitCoach (rig, kit, gait, x-ray), unchanged.
 * `faceStyle` only changes how the drawn face is shown, AFTER KitCoach has set it up:
 *   'cartoon' (default, the approved look) · 'refined' (same face, eyes slightly smaller and calmer, softer ink,
 *   subtle rim light; used by the pilot on request) · 'subtle' / 'none' (previews only, see FaceStyles).
 */
const SUBTLE: Partial<Face> = {open: 0.62, wide: 0.72, mouth: 0, teeth: 0, sweat: 0, blush: 0};
/** refined: keep every expression, only tone down the eyes and the line weight */
const refine = (f: Face): Face => ({...f, open: Math.min(f.open, 1) * 0.82, lid: Math.max(f.lid, 0.18), wide: f.wide * 0.9, smile: f.smile * 0.8});

/** the drawn face decal: the one non-skinned mesh KitCoach gives renderOrder 2 (found once, then cached) */
const findFace = (root: THREE.Object3D) => {
  if (root.userData.gcfFace !== undefined) return root.userData.gcfFace as THREE.Mesh | null;
  let hit: THREE.Mesh | null = null;
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!hit && m.isMesh && !(m as THREE.SkinnedMesh).isSkinnedMesh && m.renderOrder === 2) hit = m;
  });
  root.userData.gcfFace = hit;
  return hit as THREE.Mesh | null;
};

/**
 * X-ray cleanup. The see-through body drew every surface behind its front one too (far arm, inner hand, shorts
 * folds), and the material's contour shading turned each into a line: a wireframe-like tangle. Now, per body:
 *   8  depth pre-pass (same skinned geometry and skeleton, colour off) that also marks the body's pixels in the
 *      stencil buffer, so the colour pass keeps only the nearest surface: a clean glass silhouette;
 *   9  the body colour pass (KitCoach's material, unchanged) against that depth;
 *   10 depth reset to "far" inside the marked pixels (stencil cleared again), so the anatomy drawn next (vessels 10,
 *      heart 11/12) still draws over the glass as before, with its own correct depth order.
 * The coach material and KitCoach stay unchanged. Needs a stencil buffer (Stage canvas: stencil: true).
 */
const XRAY_PRE = 8;
const XRAY_GLASS = 0.32;
const xrayDepthMat = new THREE.MeshBasicMaterial({
  colorWrite: false,
  depthWrite: true,
  transparent: true,
  stencilWrite: true,
  stencilRef: 1,
  stencilFunc: THREE.AlwaysStencilFunc,
  stencilZPass: THREE.ReplaceStencilOp,
});
const xrayResetMat = new THREE.MeshBasicMaterial({
  colorWrite: false,
  depthWrite: true,
  depthFunc: THREE.AlwaysDepth,
  transparent: true,
  stencilWrite: true,
  stencilRef: 1,
  stencilFunc: THREE.EqualStencilFunc,
  stencilFail: THREE.KeepStencilOp,
  stencilZFail: THREE.ZeroStencilOp,
  stencilZPass: THREE.ZeroStencilOp,
});
xrayResetMat.onBeforeCompile = (sh) => {
  sh.fragmentShader = sh.fragmentShader.replace(/}\s*$/, '  gl_FragDepth = 1.0;\n}');
};
xrayResetMat.customProgramCacheKey = () => 'gcf-xray-depth-reset';
const skinnedCopy = (m: THREE.SkinnedMesh, mat: THREE.Material, order: number) => {
  const c = new THREE.SkinnedMesh(m.geometry, mat);
  c.userData.gcfPre = true;
  c.frustumCulled = false;
  c.castShadow = false;
  c.receiveShadow = false;
  c.renderOrder = order;
  m.add(c); // identity transform under the body mesh: same world matrix
  c.bind(m.skeleton, m.bindMatrix);
  return c;
};
const xrayPrepass = (root: THREE.Object3D, xray: number) => {
  // the drawn face (renderOrder 2) must still come after the glass body, as before
  const face = findFace(root);
  if (face) face.renderOrder = xray > 0.001 ? XRAY_PRE + 1 : 2;
  root.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (!m.isSkinnedMesh || m.userData.gcfPre === true) return;
    if (!m.userData.gcfPrepass) {
      m.userData.gcfPrepass = [skinnedCopy(m, xrayDepthMat, XRAY_PRE), skinnedCopy(m, xrayResetMat, XRAY_PRE + 2)];
    }
    const on = xray > 0.001;
    for (const c of m.userData.gcfPrepass as THREE.SkinnedMesh[]) c.visible = on;
    m.renderOrder = on ? XRAY_PRE + 1 : 0;
    if (on) {
      const mat = m.material as THREE.Material;
      mat.depthWrite = false;
      // one glass layer instead of several stacked ones: a little more opacity keeps the old visual density
      // (KitCoach: 1 − 0.5·x), so the set behind does not shine through the torso
      mat.opacity = 1 - XRAY_GLASS * xray;
    }
  });
};



export const GcfCoach: React.FC<{
  gait: {g: GaitParams; phase: number};
  shirt?: string;
  face: Face;
  faceStyle?: FaceStyle;
  position: [number, number, number];
  xray?: number;
  /** 'draft3': walk exactly as in the approved draft 3 (draft-3 hand pass, no style pass) */
  motion?: 'draft3';
  /** treadmill incline (radians): the gait is re-solved on the slope */
  slope?: number;
  /** finger spread (rad, default 0.05); 0 = fingers together */
  spread?: number;
  /** finger curl override (rad per joint) */
  curl?: number;
  attach?: (root: THREE.Object3D, rig: PoseRig) => React.ReactNode;
  /** facing (rad about +y): the whole coach turns, every pass runs in its own frame */
  rotationY?: number;
  /** seated on a desk chair instead of walking (PoseRig.sitChair at time `t`): phone in the right hand,
   * left hand on the knee with the fingers together; the gait is ignored */
  seat?: {t: number; sleep?: number; open?: number};
}> = ({faceStyle = 'cartoon', face, seat, ...p}) => {
  const frame = useCurrentFrame();
  const ip = getInputProps() as {probe?: boolean; hands?: 'gait' | 'relaxed'; handSteps?: string};
  const probe = Boolean(ip.probe);
  const relaxedHands = ip.hands !== 'gait';
  const f = faceStyle === 'subtle' ? ({...face, ...SUBTLE, smile: Math.min(0.15, face.smile), brow: face.brow * 0.5, tilt: face.tilt * 0.5} as Face) : faceStyle === 'refined' ? refine(face) : face;
  if (seat) {
    // seated: PoseRig.sitChair, the left hand's fingers together; the phone is a child of the coach's root, placed
    // from the lane-space frame sitChair returns (so it renders with the coach, whenever the coach renders)
    let held: {pos: THREE.Vector3; quat: THREE.Quaternion} | null = null;
    let body: {pos: THREE.Vector3; quat: THREE.Quaternion} | null = null;
    return (
      <KitCoach
        {...p}
        face={f}
        attach={undefined}
        pose={(rig) => {
          held = rig.sitChair(seat.t, {sleep: seat.sleep ?? 0, open: seat.open ?? 0});
          body = {pos: rig.bodyPos.clone(), quat: rig.bodyQ.clone()};
          const c = 0.42 + 0.1 * (seat.sleep ?? 0);
          rig.handShape('Left', {curl: [c, c + 0.03, c + 0.06, c + 0.09], spread: 0, thumb: 0.3, thumbAcross: 0.15});
        }}
        onPose={(root) => {
          if (held && body) placePhone(root, held, body);
          if (faceStyle === 'cartoon') return;
          const m = findFace(root);
          if (!m) return;
          if (faceStyle === 'none') m.visible = false;
          else (m.material as THREE.MeshStandardMaterial).opacity = faceStyle === 'refined' ? 0.86 : 0.72;
        }}
      />
    );
  }
  return (
    <KitCoach
      {...p}
      face={f}
      attach={(root, rig) => {
        // every body pass runs here: KitCoach calls attach with the rig right after posing, before the frame draws
        if (p.slope) rig.poseGait(0, p.gait.g, p.slope, p.gait.phase); // same gait, solved on the incline
        xrayPrepass(root, p.xray ?? 0);
        if (p.motion === 'draft3') {
          // draft 3: CoachRig.poseGait curls the fingers by 1.0 (run) or 0.45 (walk); poseHands undoes that amount
          if (relaxedHands) poseHandsDraft3(root, p.gait.g.run ? 1.0 : 0.45, ip.handSteps);
        } else {
          styleGait(root, p.gait.g, p.gait.phase, rig);
          if (relaxedHands) {
            gaitHands(rig, p.gait.g, p.spread, p.curl);
            poseHands(root, 0, 'a'); // thigh clearance only (upper-arm abduction)
          }
        }
        if (probe) {
          // QA probe (input prop `probe`): foot and hand positions in world space, logged per frame
          root.updateMatrixWorld(true);
          const r0 = root.getWorldPosition(new THREE.Vector3());
          const out: Record<string, number[]> = {};
          const hand = ['ForeArm', 'Hand', ...['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'].flatMap((f) => [1, 2, 3, 4].map((j) => `Hand${f}${j}`))];
          for (const b of ['LeftToeBase', 'RightToeBase', 'LeftFoot', 'RightFoot', 'Hips', 'Spine', 'LeftUpLeg', 'LeftLeg', 'RightUpLeg', 'RightLeg', ...hand.map((h) => `Left${h}`), ...hand.map((h) => `Right${h}`)]) {
            const o = root.getObjectByName(`mixamorig${b}`);
            if (!o) continue;
            const w = o.getWorldPosition(new THREE.Vector3()).sub(r0).add(new THREE.Vector3(...p.position));
            out[b] = [w.x, w.y, w.z].map((v) => Math.round(v * 10000) / 10000);
          }
          const qs: Record<string, number[]> = {};
          for (const b of ['Hips', 'Spine2', 'Head']) {
            const o = root.getObjectByName(`mixamorig${b}`);
            if (o) qs[b] = o.getWorldQuaternion(new THREE.Quaternion()).toArray().map((v) => Math.round(v * 1e5) / 1e5);
          }
          for (const b of ['LeftArm', 'RightArm', 'LeftForeArm', 'RightForeArm', 'Head']) {
            const o = root.getObjectByName(`mixamorig${b}`);
            if (o) out[b] = o.getWorldPosition(new THREE.Vector3()).sub(r0).add(new THREE.Vector3(...p.position)).toArray().map((v) => Math.round(v * 10000) / 10000);
          }
          console.log('PROBE', JSON.stringify({f: frame, x: p.position[0], bones: out, q: qs}));
        }
        return p.attach ? p.attach(root, rig) : null;
      }}
      onPose={(root) => {
        if (faceStyle === 'cartoon') return;
        if (faceStyle === 'refined' && !p.xray) {
          // premium look: a cool, subtle rim light on the body (the coach material's own rim term)
          root.traverse((o) => {
            const sm = o as THREE.SkinnedMesh;
            const ud = sm.isSkinnedMesh ? ((sm.material as THREE.Material).userData as Record<string, {value: unknown}>) : null;
            if (ud?.uRimK) {
              ud.uRimK.value = 0.32;
              (ud.uRim.value as THREE.Color).set('#c4d4ff');
            }
          });
        }
        const m = findFace(root);
        if (!m) return;
        if (faceStyle === 'none') m.visible = false;
        else (m.material as THREE.MeshStandardMaterial).opacity = faceStyle === 'refined' ? 0.86 : 0.72;
      }}
    />
  );
};

/** the phone in a seated coach's hand: a child of the root, at the lane-space frame mapped through the body */
const placePhone = (root: THREE.Object3D, held: {pos: THREE.Vector3; quat: THREE.Quaternion}, body: {pos: THREE.Vector3; quat: THREE.Quaternion}) => {
  let ph = root.userData.gcfPhone as THREE.Group | undefined;
  if (!ph) {
    const {w, t, l} = PoseRig.PHONE;
    ph = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, t, l), new THREE.MeshStandardMaterial({color: '#0c0e14', roughness: 0.35, metalness: 0.5}));
    box.castShadow = true;
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.9, l * 0.92), new THREE.MeshBasicMaterial({color: '#5b7cd6', toneMapped: false, side: THREE.DoubleSide}));
    screen.position.y = -t / 2 - 0.0006;
    screen.rotation.x = Math.PI / 2;
    ph.add(box, screen);
    root.add(ph);
    root.userData.gcfPhone = ph;
  }
  // lane → root local: undo the body placement (bodyPos, bodyQ) and the root's own transform
  root.updateMatrix();
  const toRoot = new THREE.Matrix4().compose(body.pos, body.quat, new THREE.Vector3(1, 1, 1)).multiply(root.matrix).invert();
  const m = new THREE.Matrix4().compose(held.pos, held.quat, new THREE.Vector3(1, 1, 1)).premultiply(toRoot);
  m.decompose(ph.position, ph.quaternion, ph.scale);
  ph.visible = true;
};
