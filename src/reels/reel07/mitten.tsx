import React, {useMemo} from 'react';
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {PoseRig} from '../../coach/poses';

/**
 * Simple mannequin "mitten" hands for Reel #07. The mesh hands are hidden (PoseCoach hideHands)
 * and each hand is drawn from the rig's own joints: a rounded palm block, four thick fingers
 * side by side (grouped, no gaps), and a separate, thicker thumb. Because they sit exactly on
 * the bones, every grip the poses solve (phone, book, chicken, dumbbells) stays valid.
 */
export const MITT = {
  /** finger radius (m) at hand scale 0.86 */
  r: 0.0112,
  pinky: 0.0102,
  thumb: 0.0125,
  /** finger length factor (phalanges), applied with rig.setFingerLength */
  len: 0.86,
  /** palm thickness */
  palmT: 0.031,
  /** grip contact radius multiplier for the phone solver (pose radius ≈ 0.0086) */
  gripR: 1.3,
};

type Ball = {c: THREE.Vector3; r: number};
type Seg = {a: THREE.Vector3; b: THREE.Vector3; r: number};
export type MittData = {palm: {pos: THREE.Vector3; quat: THREE.Quaternion; size: THREE.Vector3}; balls: Ball[]; segs: Seg[]};

/** call right after setupRig (hand scale set): shorter fingers + thicker grip contact */
export const mittenRig = (rig: PoseRig) => {
  rig.setFingerLength(MITT.len);
  rig.fingerR = MITT.gripR;
  rig.fingerSpread = 0;
};

export const mittData = (rig: PoseRig, side: 'Left' | 'Right'): MittData => {
  const k = rig.handS / 0.86;
  const J = (n: string) => {
    if (rig.bones[`${side}Hand${n}`]) return rig.joint(`${side}Hand${n}`);
    // the tip ends (…4) are plain nodes under the last phalanx, not skin bones
    const b3 = rig.bones[`${side}Hand${n.slice(0, -1)}3`];
    const end = b3.children.find((c) => c.name.endsWith(`${side}Hand${n}`)) ?? b3.children[0];
    rig.root.updateMatrixWorld(true);
    const inv = rig.root.matrixWorld.clone().invert();
    return rig.toLane(new THREE.Vector3().setFromMatrixPosition(end.matrixWorld).applyMatrix4(inv));
  };
  const W = rig.joint(`${side}Hand`);
  const balls: Ball[] = [];
  const segs: Seg[] = [];
  const chain = (F: string, r: number) => {
    const p = [1, 2, 3, 4].map((j) => J(`${F}${j}`));
    p.forEach((c) => balls.push({c, r}));
    for (let i = 0; i < 3; i++) segs.push({a: p[i], b: p[i + 1], r});
    return p;
  };
  const K = ['Index', 'Middle', 'Ring', 'Pinky'].map((F) => chain(F, (F === 'Pinky' ? MITT.pinky : MITT.r) * k)[0]);
  const th = chain('Thumb', MITT.thumb * k);
  // thumb root: a soft pad joining it to the palm
  balls.push({c: th[0].clone().lerp(th[1], 0.35), r: MITT.thumb * k * 1.35});
  const mid = K.reduce((s, p) => s.add(p), new THREE.Vector3()).multiplyScalar(1 / K.length);
  const f = mid.clone().sub(W).normalize();
  const pf = rig.palmFrame(side);
  const n = pf.n.clone().applyQuaternion(rig.bodyQ);
  const y = n.sub(f.clone().multiplyScalar(n.dot(f))).normalize();
  const x = new THREE.Vector3().crossVectors(y, f).normalize();
  const width = K[0].distanceTo(K[3]) + 2 * MITT.r * k;
  const len = mid.distanceTo(W) + 0.016 * k;
  const pos = W.clone().lerp(mid, 0.5).addScaledVector(f, -0.002);
  const quat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, f));
  // the wrist: a round joint over the cut of the mesh hand
  balls.push({c: W.clone().addScaledVector(f, 0.006), r: 0.021 * k});
  return {palm: {pos, quat, size: new THREE.Vector3(width, MITT.palmT * k, len)}, balls, segs};
};

const SPHERE = new THREE.SphereGeometry(1, 28, 20);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 28, 1, true);
const BOX = new RoundedBoxGeometry(1, 1, 1, 4, 0.42);
const UPY = new THREE.Vector3(0, 1, 0);

export const Mittens: React.FC<{hands?: MittData[]}> = ({hands}) => {
  const mat = useMemo(() => new THREE.MeshStandardMaterial({color: new THREE.Color(1, 1, 1.02), roughness: 0.62, metalness: 0}), []);
  if (!hands) return null;
  return (
    <>
      {hands.map((h, i) => (
        <group key={i}>
          <mesh geometry={BOX} material={mat} position={h.palm.pos} quaternion={h.palm.quat} scale={h.palm.size} castShadow receiveShadow />
          {h.balls.map((b, j) => (
            <mesh key={`b${j}`} geometry={SPHERE} material={mat} position={b.c} scale={b.r} castShadow receiveShadow />
          ))}
          {h.segs.map((s, j) => {
            const d = s.b.clone().sub(s.a);
            const L = d.length();
            if (L < 1e-5) return null;
            return (
              <mesh
                key={`s${j}`}
                geometry={CYL}
                material={mat}
                position={s.a.clone().lerp(s.b, 0.5)}
                quaternion={new THREE.Quaternion().setFromUnitVectors(UPY, d.normalize())}
                scale={[s.r, L, s.r]}
                castShadow
                receiveShadow
              />
            );
          })}
        </group>
      ))}
    </>
  );
};
