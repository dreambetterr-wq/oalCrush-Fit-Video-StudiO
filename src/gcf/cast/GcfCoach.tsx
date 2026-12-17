import React from 'react';
import * as THREE from 'three';
import type {Face} from '../../coach/face';
import type {GaitParams} from '../../coach/gait';
import type {PoseRig} from '../../coach/poses';
import {KitCoach} from '../../reels/pushup-types/KitCoach';
import type {FaceStyle} from '../types';

/**
 * The GoalCrush cast for the master template: the existing KitCoach (rig, kit, gait, x-ray), unchanged.
 * `faceStyle` only changes how the drawn face is shown, AFTER KitCoach has set it up:
 *   'cartoon' (default, the approved look) · 'subtle' (smaller, calmer, softer features) · 'none' (smooth mannequin head).
 * 'subtle' and 'none' are previews (see the FaceStyles composition) until approved.
 */
const SUBTLE: Partial<Face> = {open: 0.62, wide: 0.72, mouth: 0, teeth: 0, sweat: 0, blush: 0};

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
  const f = faceStyle === 'subtle' ? ({...face, ...SUBTLE, smile: Math.min(0.15, face.smile), brow: face.brow * 0.5, tilt: face.tilt * 0.5} as Face) : face;
  return (
    <KitCoach
      {...p}
      face={f}
      onPose={(root) => {
        if (faceStyle === 'cartoon') return;
        const m = findFace(root);
        if (!m) return;
        if (faceStyle === 'none') m.visible = false;
        else {
          const mat = m.material as THREE.MeshStandardMaterial;
          mat.opacity = 0.72;
        }
      }}
    />
  );
};
