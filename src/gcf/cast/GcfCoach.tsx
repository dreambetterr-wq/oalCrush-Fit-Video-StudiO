import React from 'react';
import * as THREE from 'three';
import type {Face} from '../../coach/face';
import type {GaitParams} from '../../coach/gait';
import type {PoseRig} from '../../coach/poses';
import {getInputProps, useCurrentFrame} from 'remotion';
import {poseHands} from './hands';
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

const findFace = (root: THREE.Object3D) => {
  let hit: THREE.Mesh | null = null;
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!hit && m.isMesh && !(m as THREE.SkinnedMesh).isSkinnedMesh && m.renderOrder === 2) hit = m;
  });
  return hit as THREE.Mesh | null;
};

export const GcfCoach: React.FC<{
  gait: {g: GaitParams; phase: number};
  shirt?: string;
  face: Face;
  faceStyle?: FaceStyle;
  position: [number, number, number];
  xray?: number;
  attach?: (root: THREE.Object3D, rig: PoseRig) => React.ReactNode;
}> = ({faceStyle = 'cartoon', face, ...p}) => {
  const frame = useCurrentFrame();
  const ip = getInputProps() as {probe?: boolean; hands?: 'gait' | 'relaxed'; handSteps?: string};
  const probe = Boolean(ip.probe);
  const relaxedHands = ip.hands !== 'gait';
  const f = faceStyle === 'subtle' ? ({...face, ...SUBTLE, smile: Math.min(0.15, face.smile), brow: face.brow * 0.5, tilt: face.tilt * 0.5} as Face) : faceStyle === 'refined' ? refine(face) : face;
  return (
    <KitCoach
      {...p}
      face={f}
      onPose={(root) => {
        // CoachRig.poseGait curls the fingers by 1.0 (run) or 0.45 (walk); poseHands undoes that exact amount
        if (relaxedHands) poseHands(root, p.gait.g.run ? 1.0 : 0.45, ip.handSteps);
        if (probe) {
          // QA probe (input prop `probe`): foot and hand positions in world space, logged per frame
          root.updateMatrixWorld(true);
          const r0 = root.getWorldPosition(new THREE.Vector3());
          const out: Record<string, number[]> = {};
          const hand = ['ForeArm', 'Hand', ...['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'].flatMap((f) => [1, 2, 3, 4].map((j) => `Hand${f}${j}`))];
          for (const b of ['LeftToeBase', 'RightToeBase', 'LeftFoot', 'RightFoot', ...hand.map((h) => `Left${h}`), ...hand.map((h) => `Right${h}`)]) {
            const o = root.getObjectByName(`mixamorig${b}`);
            if (!o) continue;
            const w = o.getWorldPosition(new THREE.Vector3()).sub(r0).add(new THREE.Vector3(...p.position));
            out[b] = [w.x, w.y, w.z].map((v) => Math.round(v * 10000) / 10000);
          }
          console.log('PROBE', JSON.stringify({f: frame, x: p.position[0], bones: out}));
        }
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
