import {useThree} from '@react-three/fiber';
import React, {useLayoutEffect, useMemo, useState} from 'react';
import {continueRender, delayRender, staticFile} from 'remotion';
import * as THREE from 'three';
import {BODY, cloneCoach, Fat, setFat, useCoachSource} from '../../coach/coachAsset';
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
  /** chest print on the T-shirt (public path of a transparent PNG) and its width in metres */
  logo?: string;
  logoW?: number;
  /** cartoon face expression (none = blank mannequin head) */
  face?: Face;
  /** body shape: 0 = standard (athletic) coach, 1 = fat; or {trunk, limbs} */
  fat?: Fat;
  /** false: the outline glow stays off the shorts and only a thin line on the shirt */
  rimClothes?: boolean;
  /** hide the mesh hands (the caller draws its own) */
  hideHands?: boolean;
  /** shorts colour, bottom hem (fraction of body height, default 0.385) and a waistband under the shirt */
  shorts?: {color: string; bottom?: number; band?: string};
  children?: React.ReactNode;
}> = ({pose, accent, rim = 1, position, rotationY = Math.PI / 2, shirt = null, act = {}, face, logo, logoW = 0.15, fat = 0, rimClothes = true, hideHands = false, shorts, children}) => {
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
  const logoTex = useMemo(() => {
    if (!logo) return null;
    const h = delayRender('shirt logo');
    // redraw once the image is in, otherwise a frame can be captured before the print shows
    const done = () => {
      tex.needsUpdate = true;
      advance(performance.now());
      continueRender(h);
    };
    const tex = new THREE.TextureLoader().load(staticFile(logo), done, undefined, () => continueRender(h));
    tex.anisotropy = 8;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    return tex;
  }, [logo]);
  if (!inst) return null;
  setFat(inst.root, fat);
  pose(inst.rig);
  if (logoTex) {
    inst.material.userData.uLogo.value = logoTex;
    inst.material.userData.uLogoK.value = 1;
    inst.material.userData.uLogoW.value = logoW;
    inst.material.userData.uLogoY.value = BODY.neck.y - 0.17;
  }
  inst.face.mesh.visible = Boolean(face);
  if (face) inst.face.set(face);
  setActivation(inst.material, act, act);
  inst.material.userData.uCrisp.value = 1;
  const ud = inst.material.userData;
  ud.uHideHands.value = hideHands ? 1 : 0;
  if (shorts) ud.uShortsCol.value.set(shorts.color);
  else ud.uShortsCol.value.setRGB(0.035, 0.035, 0.0357);
  ud.uShortsBot.value = shorts?.bottom ?? 0.385;
  ud.uBand.value = shorts?.band ? 1 : 0;
  if (shorts?.band) ud.uBandCol.value.set(shorts.band);
  inst.material.userData.uShirtK.value = shirt ? 1 : 0;
  if (shirt) inst.material.userData.uShirt.value.set(shirt);
  inst.material.userData.uRim.value.set(accent);
  inst.material.userData.uRimK.value = rim;
  inst.material.userData.uRimCloth.value = rimClothes ? 1 : 0;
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
