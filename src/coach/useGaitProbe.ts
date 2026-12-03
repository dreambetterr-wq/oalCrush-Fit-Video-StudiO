import {useMemo} from 'react';
import * as THREE from 'three';
import {cloneCoach, useCoachSource} from './coachAsset';
import {CoachRig, GaitParams} from './gait';

/**
 * Headless twin of an on-screen coach. It is posed with exactly the same
 * parameters, so 2D overlays (leader lines) can lock onto live joint
 * positions without reading anything back from the GPU.
 */
export const useGaitProbe = () => {
  const src = useCoachSource();
  return useMemo(() => {
    if (!src) return null;
    const rig = new CoachRig(cloneCoach(src));
    return {
      /** Bone positions in rig space for the given pose. */
      pose(time: number, g: GaitParams, slope: number, phaseOffset = 0) {
        rig.poseGait(time, g, slope, phaseOffset);
        rig.root.updateMatrixWorld(true);
        return (bone: string, offset: [number, number, number] = [0, 0, 0], lerpTo?: string, k = 0.5) => {
          const p = new THREE.Vector3().setFromMatrixPosition(rig.bones[bone].matrixWorld);
          if (lerpTo) p.lerp(new THREE.Vector3().setFromMatrixPosition(rig.bones[lerpTo].matrixWorld), k);
          return p.add(new THREE.Vector3(...offset));
        };
      },
    };
  }, [src]);
};
