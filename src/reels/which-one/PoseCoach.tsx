import {useThree} from '@react-three/fiber';
import React, {useLayoutEffect, useMemo, useState} from 'react';
import {continueRender, delayRender} from 'remotion';
import * as THREE from 'three';
import {cloneCoach, useCoachSource} from '../../coach/coachAsset';
import {Activation, createCoachMaterial, setActivation} from '../../coach/coachMaterial';
import {Face, FaceDecal} from '../../coach/face';
import {PoseRig} from '../../coach/poses';

/**
 * A GOALCRUSH coach posed by an arbitrary function (push-ups, sitting …),
 * with an accent-coloured outline glow. `pose` runs on every render and may
 * return extra lane-space props (e.g. the phone) rendered by `extras`.
 */
export const PoseCoach: React.FC<{
  pose: (rig: PoseRig) => void;
  accent: string;
  rim?: number;
  position: [number, number, number];
  rotationY?: number;
  /** plain T-shirt colour (null = shirtless) */
  shirt?: string | null;
  /** muscle glow (blue x-ray accent) */
  act?: Activation;
  /** cartoon face expression (none = blank mannequin head) */
  face?: Face;
  children?: React.ReactNode;
}> = ({pose, accent, rim = 1, position, rotationY = Math.PI / 2, shirt = null, act = {}, face, children}) => {
  const src = useCoachSource();
  const advance = useThree((s) => s.advance);
  const [mountHandle] = useState(() => delayRender('PoseCoach first draw'));
  const inst = useMemo(() => {
    if (!src) return null;
    const root = cloneCoach(src);
    const material = createCoachMaterial();
    root.traverse((o) => {
      const m = o as THREE.SkinnedMesh;
      if (m.isSkinnedMesh) {
        m.material = material;
        m.castShadow = true;
        m.receiveShadow = true;
        m.frustumCulled = false;
      }
    });
    return {root, material, rig: new PoseRig(root), face: new FaceDecal(root)};
  }, [src]);
  useLayoutEffect(() => {
    if (!inst) return;
    advance(performance.now());
    continueRender(mountHandle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inst]);
  if (!inst) return null;
  pose(inst.rig);
  inst.face.mesh.visible = Boolean(face);
  if (face) inst.face.set(face);
  setActivation(inst.material, act, act);
  inst.material.userData.uCrisp.value = 1;
  inst.material.userData.uShirtK.value = shirt ? 1 : 0;
  if (shirt) inst.material.userData.uShirt.value.set(shirt);
  inst.material.userData.uRim.value.set(accent);
  inst.material.userData.uRimK.value = rim;
  const {bodyPos, bodyQ} = inst.rig;
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <group position={bodyPos.toArray()} quaternion={bodyQ.toArray() as [number, number, number, number]}>
        <primitive object={inst.root} />
      </group>
      {children}
    </group>
  );
};
