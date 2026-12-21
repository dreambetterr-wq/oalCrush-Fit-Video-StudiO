import React from 'react';
import {useThree} from '@react-three/fiber';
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
  seat?: {t: number; sleep?: number; open?: number; pose?: 'phone' | 'type'};
  /** x-ray legs beat: leg muscles lit (grey 'off' / green 'on') and blood-sugar particles in the leg vessels */
  legs?: LegsXray;
  /** climbing a stair-climber in place (PoseRig.stairClimb at time `t`, one tread per `period` s); the gait is ignored */
  climb?: {t: number; period: number};
}> = ({faceStyle = 'cartoon', face, seat, legs, climb, ...p}) => {
  const frame = useCurrentFrame();
  const ip = getInputProps() as {probe?: boolean; hands?: 'gait' | 'relaxed'; handSteps?: string};
  const probe = Boolean(ip.probe);
  const relaxedHands = ip.hands !== 'gait';
  const act = legs ? legAct(legs, climb ? climb.t / climb.period / 2 : p.gait.phase) : undefined;
  const f = faceStyle === 'subtle' ? ({...face, ...SUBTLE, smile: Math.min(0.15, face.smile), brow: face.brow * 0.5, tilt: face.tilt * 0.5} as Face) : faceStyle === 'refined' ? refine(face) : face;
  if (climb) {
    // KitCoach (src/reels, kept as is) renders no `attach` in pose mode: the heart is drawn here, in a sibling that
    // React renders right after KitCoach's subtree (so after the pose), placed in the same body frame
    const cap: LateCap = {root: null, rig: null};
    return (
      <>
      <KitCoach
        {...p}
        face={f}
        act={act}
        attach={undefined}
        pose={(rig) => {
          rig.stairClimb(climb.t, {period: climb.period});
          cap.rig = rig;
        }}
        onPose={(root) => {
          cap.root = root;
          // KitCoach can pose after a later, self-triggered render (its kit logo loads async): tell the heart
          if (cap.notify) queueMicrotask(cap.notify);
          bodyLook(root, false, legs);
          xrayPrepass(root, p.xray ?? 0);
          legSugar(root, legs);
          if (probe) probeLog(root, frame, p.position);
          if (faceStyle === 'cartoon') return;
          const m = findFace(root);
          if (!m) return;
          if (faceStyle === 'none') m.visible = false;
          else (m.material as THREE.MeshStandardMaterial).opacity = faceStyle === 'refined' ? 0.86 : 0.72;
        }}
      />
      {p.attach ? (
        <Late
          cap={cap}
          render={() => (
            cap.root && cap.rig ? (
              <group position={p.position} rotation={[0, p.rotationY ?? 0, 0]}>
                <group position={cap.rig.bodyPos.toArray()} quaternion={cap.rig.bodyQ.toArray() as [number, number, number, number]}>
                  {p.attach!(cap.root, cap.rig)}
                </group>
              </group>
            ) : null)
          }
        />
      ) : null}
      </>
    );
  }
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
        act={act}
        pose={(rig) => {
          if (seat.pose === 'phone') held = rig.deskPhone(seat.t);
          else if (seat.pose === 'type') rig.deskType(seat.t);
          else {
            held = rig.sitChair(seat.t, {sleep: seat.sleep ?? 0, open: seat.open ?? 0});
            const c = 0.42 + 0.1 * (seat.sleep ?? 0);
            rig.handShape('Left', {curl: [c, c + 0.03, c + 0.06, c + 0.09], spread: 0, thumb: 0.3, thumbAcross: 0.15});
          }
          body = {pos: rig.bodyPos.clone(), quat: rig.bodyQ.clone()};
        }}
        onPose={(root) => {
          placePhone(root, held, body);
          bodyLook(root, true, legs);
          xrayPrepass(root, p.xray ?? 0);
          legSugar(root, legs);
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
      act={act}
      attach={(root, rig) => {
        legSugar(root, legs);
        // every body pass runs here: KitCoach calls attach with the rig right after posing, before the frame draws
        if (p.slope) rig.poseGait(0, p.gait.g, p.slope, p.gait.phase); // same gait, solved on the incline
        if (probe) console.log(`SHORT ${frame} ${rig.shortfall.toFixed(4)}`);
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
        if (probe) probeLog(root, frame, p.position);
        return p.attach ? p.attach(root, rig) : null;
      }}
      onPose={(root) => {
        bodyLook(root, false, legs);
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

/** renders `render()` after the coach has posed: at its own turn in React's work loop, and again whenever the coach
 * poses later on its own (cap.notify) */
type LateCap = {root: THREE.Object3D | null; rig: PoseRig | null; notify?: () => void};
const Late: React.FC<{cap: LateCap; render: () => React.ReactNode}> = ({cap, render}) => {
  const [n, bump] = React.useState(0);
  cap.notify = () => bump((k) => k + 1);
  // a late re-render is not drawn on its own (the canvas renders on demand): redraw, as KitCoach does after its logo loads
  const advance = useThree((st) => st.advance);
  React.useLayoutEffect(() => {
    if (n > 0) advance(performance.now());
  }, [n, advance]);
  return <>{render()}</>;
};

/** the phone in a seated coach's hand(s): a child of the root, at the lane-space frame mapped through the body */
const placePhone = (root: THREE.Object3D, held: {pos: THREE.Vector3; quat: THREE.Quaternion} | null, body: {pos: THREE.Vector3; quat: THREE.Quaternion} | null) => {
  let ph = root.userData.gcfPhone as THREE.Group | undefined;
  if (!held || !body) {
    if (ph) ph.visible = false;
    return;
  }
  if (!ph) {
    const {w, t, l} = PoseRig.PHONE;
    ph = new THREE.Group();
    // a black case with a thin lit edge: it reads against the white hands, the red shirt and the navy set
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, t, l), new THREE.MeshStandardMaterial({color: '#07080c', roughness: 0.35, metalness: 0.3}));
    const edge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w * 1.01, t * 1.05, l * 1.01)), new THREE.LineBasicMaterial({color: '#7f9cff', toneMapped: false}));
    box.castShadow = true;
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.9, l * 0.92), new THREE.MeshBasicMaterial({color: '#6f8ff0', toneMapped: false, side: THREE.DoubleSide}));
    screen.position.y = -t / 2 - 0.0006;
    screen.rotation.x = Math.PI / 2;
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.009, 20), new THREE.MeshBasicMaterial({color: '#5a6378'}));
    lens.position.set(w * 0.3, t / 2 + 0.0006, l * 0.38);
    lens.rotation.x = -Math.PI / 2;
    ph.add(box, edge, screen, lens);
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

/** leg-muscle activation for the x-ray legs beat: idle grey ('off'), working green with the steps ('on') */
const legAct = (legs: LegsXray, phase: number) => {
  const a = legs.mode !== 'off' ? (0.82 + 0.18 * Math.abs(Math.sin(phase * Math.PI * 2))) * legs.k : 0.5 * legs.k;
  if (legs.mode !== 'work') return {glutes: a, quads: a, hamstrings: a, calves: a, shins: a};
  // 'work': only the listed muscles light up (in the team colour); the rest stay faint
  const lo = 0.12 * legs.k;
  const on = new Set(legs.muscles ?? []);
  return {glutes: on.has('glutes') ? a : lo, quads: on.has('quads') ? a : lo, hamstrings: on.has('hamstrings') ? a : lo, calves: on.has('calves') ? a : lo, shins: on.has('shins') ? a : lo};
};

export type LegMuscle = 'glutes' | 'quads' | 'hamstrings' | 'calves' | 'shins';
/** x-ray legs beat: 'off' grey idle muscles + sugar · 'on' green working + sugar · 'work' the listed muscles lit in `color`, no sugar */
export type LegsXray = {k: number; u: number; mode: 'off' | 'on' | 'work'; muscles?: LegMuscle[]; color?: string};

const MUSCLE_ON = new THREE.Color('#8CF24A');
const MUSCLE_OFF = new THREE.Color('#5d6474');
const MUSCLE_DEFAULT = new THREE.Color('#3D7BFF');
/** per-frame material state: shirt hem (raised when seated), muscle colour of the legs beat */
const WORK = new THREE.Color();
const bodyLook = (root: THREE.Object3D, seated: boolean, legs?: LegsXray) => {
  if (legs?.mode === 'work') WORK.set(legs.color ?? '#8CF24A');
  root.traverse((o) => {
    const sm = o as THREE.SkinnedMesh;
    if (!sm.isSkinnedMesh || sm.userData.gcfPre === true) return;
    const ud = (sm.material as THREE.Material).userData as Record<string, {value: unknown}>;
    if (ud.uHem) ud.uHem.value = seated ? 0.582 : 0.555;
    if (ud.uBlue) (ud.uBlue.value as THREE.Color).copy(legs ? (legs.mode === 'work' ? WORK : legs.mode === 'on' ? MUSCLE_ON : MUSCLE_OFF) : MUSCLE_DEFAULT);
  });
};

/**
 * Blood sugar in the legs (x-ray legs beat): a thin vessel along each thigh and shin with glowing sugar particles.
 * 'off' (muscles idle): the particles drift slowly in the vessel and pile up (more of them, larger, over the beat).
 * 'on' (muscles working): they flow down the vessel, then leave it into the muscle beside it and fade (taken up).
 * Built once per coach (children of the root), placed from the posed bones every frame.
 */
const SEGS: [string, string, 'thigh' | 'shin'][] = [
  ['LeftUpLeg', 'LeftLeg', 'thigh'],
  ['LeftLeg', 'LeftFoot', 'shin'],
  ['RightUpLeg', 'RightLeg', 'thigh'],
  ['RightLeg', 'RightFoot', 'shin'],
];
const NP = 14;
const hash = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const legSugar = (root: THREE.Object3D, legs?: LegsXray) => {
  type Sugar = {grp: THREE.Group; core: THREE.InstancedMesh; halo: THREE.InstancedMesh; vessels: THREE.Mesh[]};
  let S = root.userData.gcfSugar as Sugar | undefined;
  if (!legs || legs.mode === 'work') {
    if (S) S.grp.visible = false;
    return;
  }
  if (!S) {
    const grp = new THREE.Group();
    const geo = new THREE.SphereGeometry(1, 10, 8);
    const glow = (c: string, o: number) => new THREE.MeshBasicMaterial({color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false});
    const core = new THREE.InstancedMesh(geo, glow('#fff3c4', 1), SEGS.length * NP);
    const halo = new THREE.InstancedMesh(geo, glow('#ffb12e', 0.45), SEGS.length * NP);
    for (const m of [core, halo]) {
      m.frustumCulled = false;
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(SEGS.length * NP * 3), 3);
    }
    core.renderOrder = 12;
    halo.renderOrder = 11;
    const vmat = new THREE.MeshBasicMaterial({color: '#d8344e', transparent: true, opacity: 0.6, depthWrite: false, toneMapped: false});
    const vgeo = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true);
    const vessels = SEGS.map(() => {
      const m = new THREE.Mesh(vgeo, vmat);
      m.renderOrder = 10;
      m.frustumCulled = false;
      return m;
    });
    grp.add(core, halo, ...vessels);
    root.add(grp);
    S = {grp, core, halo, vessels};
    root.userData.gcfSugar = S;
  }
  S.grp.visible = true;
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  const rs = root.getWorldScale(new THREE.Vector3()).x;
  const rq = root.getWorldQuaternion(new THREE.Quaternion()).invert();
  const W = (n: string) => root.getObjectByName(`mixamorig${n}`)!.getWorldPosition(new THREE.Vector3());
  const up = new THREE.Vector3(0, 1, 0);
  const fwd = W('LeftToeBase').sub(W('LeftFoot')).add(W('RightToeBase').sub(W('RightFoot'))).setY(0).normalize();
  const perp = (d: THREE.Vector3, u: THREE.Vector3) => d.clone().addScaledVector(u, -d.dot(u));
  const {k, u: lu, mode} = legs;
  const t = lu;
  const pile = Math.min(1, lu / 2.4);
  const mtx = new THREE.Matrix4();
  const col = new THREE.Color();
  const I = new THREE.Quaternion();
  SEGS.forEach(([a, b, kind], si) => {
    const A = W(a);
    const B = W(b);
    const other = W(a.startsWith('Left') ? a.replace('Left', 'Right') : a.replace('Right', 'Left'));
    const ax = B.clone().sub(A);
    const len = ax.length();
    const u = ax.normalize();
    const med = perp(other.sub(A), u).normalize();
    let fr = perp(fwd, u);
    if (fr.length() < 0.45) fr = perp(up, u);
    fr.normalize();
    const vOff = med.clone().multiplyScalar(0.03).addScaledVector(fr, 0.012);
    const mOff = med.clone().multiplyScalar(-0.006).addScaledVector(fr, kind === 'thigh' ? 0.04 : -0.035);
    const s0 = 0.1;
    const s1 = 0.9;
    // vessel
    const vm = S!.vessels[si];
    const mid = A.clone().addScaledVector(u, len * (s0 + s1) / 2).add(vOff);
    vm.position.copy(mid.applyMatrix4(inv));
    vm.quaternion.copy(rq.clone().multiply(new THREE.Quaternion().setFromUnitVectors(up, u)));
    vm.scale.set(0.0055 / rs, (len * (s1 - s0)) / rs, 0.0055 / rs);
    (vm.material as THREE.MeshBasicMaterial).opacity = 0.6 * k;
    // particles
    const side = new THREE.Vector3().crossVectors(u, med).normalize();
    for (let i = 0; i < NP; i++) {
      const id = si * NP + i;
      const h1 = hash(id + 1);
      const h2 = hash(id + 77);
      let s: number;
      let off = vOff.clone();
      let bright = 1;
      let r = 0.0075;
      if (mode === 'off') {
        // sluggish: barely moving, more and bigger as the beat goes on (sugar stays in the blood)
        const shown = h1 < 0.35 + 0.65 * pile;
        s = (i + 0.5) / NP + 0.015 * Math.sin(t * 1.4 + id);
        r *= 1 + 0.5 * pile;
        bright = shown ? 1 : 0;
      } else {
        const ph = (h1 + t / 1.3) % 1;
        if (ph < 0.42) {
          s = ((i + 0.5) / NP + t * 0.32) % 1;
        } else {
          const q = Math.min(1, (ph - 0.42) / 0.5);
          const e = q * q * (3 - 2 * q);
          s = ((i + 0.5) / NP + (t - (ph - 0.42) * 1.3) * 0.32) % 1; // frozen where it left the vessel
          off = vOff.clone().lerp(mOff, e);
          bright = 1 - e;
          r *= 1 - 0.55 * e;
        }
      }
      const ang = h2 * Math.PI * 2;
      const pos = A.clone()
        .addScaledVector(u, len * (s0 + (s1 - s0) * s))
        .add(off)
        .addScaledVector(med, 0.004 * Math.cos(ang))
        .addScaledVector(side, 0.004 * Math.sin(ang))
        .applyMatrix4(inv);
      const b = bright * k;
      mtx.compose(pos, I, new THREE.Vector3(1, 1, 1).multiplyScalar(r / rs));
      S!.core.setMatrixAt(id, mtx);
      S!.core.setColorAt(id, col.setRGB(b, b, b));
      mtx.compose(pos, I, new THREE.Vector3(1, 1, 1).multiplyScalar((r * 2.3) / rs));
      S!.halo.setMatrixAt(id, mtx);
      S!.halo.setColorAt(id, col.setRGB(b, b, b));
    }
  });
  for (const m of [S.core, S.halo]) {
    m.instanceMatrix.needsUpdate = true;
    m.instanceColor!.needsUpdate = true;
  }
};

/** QA probe (input prop `probe`): foot, hand and hip positions in world space, logged per frame */
const probeLog = (root: THREE.Object3D, frame: number, position: [number, number, number]) => {
          root.updateMatrixWorld(true);
          const r0 = root.getWorldPosition(new THREE.Vector3());
          const out: Record<string, number[]> = {};
          const hand = ['ForeArm', 'Hand', ...['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'].flatMap((f) => [1, 2, 3, 4].map((j) => `Hand${f}${j}`))];
          for (const b of ['LeftToeBase', 'RightToeBase', 'LeftFoot', 'RightFoot', 'Hips', 'Spine', 'LeftUpLeg', 'LeftLeg', 'RightUpLeg', 'RightLeg', ...hand.map((h) => `Left${h}`), ...hand.map((h) => `Right${h}`)]) {
            const o = root.getObjectByName(`mixamorig${b}`);
            if (!o) continue;
            const w = o.getWorldPosition(new THREE.Vector3()).sub(r0).add(new THREE.Vector3(...position));
            out[b] = [w.x, w.y, w.z].map((v) => Math.round(v * 10000) / 10000);
          }
          const qs: Record<string, number[]> = {};
          for (const b of ['Hips', 'Spine2', 'Head']) {
            const o = root.getObjectByName(`mixamorig${b}`);
            if (o) qs[b] = o.getWorldQuaternion(new THREE.Quaternion()).toArray().map((v) => Math.round(v * 1e5) / 1e5);
          }
          for (const b of ['LeftArm', 'RightArm', 'LeftForeArm', 'RightForeArm', 'Head']) {
            const o = root.getObjectByName(`mixamorig${b}`);
            if (o) out[b] = o.getWorldPosition(new THREE.Vector3()).sub(r0).add(new THREE.Vector3(...position)).toArray().map((v) => Math.round(v * 10000) / 10000);
          }
          console.log('PROBE', JSON.stringify({f: frame, x: position[0], bones: out, q: qs}));
        };
