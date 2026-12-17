import {useThree} from '@react-three/fiber';
import React, {useLayoutEffect, useMemo, useState} from 'react';
import {continueRender, delayRender, staticFile} from 'remotion';
import * as THREE from 'three';
import {BODY, cloneCoach, loadClip, useCoachSource} from '../../coach/coachAsset';
import {Activation, createCoachMaterial, setActivation} from '../../coach/coachMaterial';
import {face, Face, FaceDecal} from '../../coach/face';
import {PoseRig} from '../../coach/poses';
import type {GaitParams} from '../../coach/gait';

/** GoalCrush kit colours (reused: BRAND_SHIRT from reels 06/07/09, trim green from earlier episodes). */
export const KIT = {shirt: '#121318', shorts: '#0b0c0e', stripe: '#8CF24A', logo: 'brand/mark-full-green.png'};
/** The calm face from the which-one reel (src/reels/which-one/story.ts), with a small soft smile. */
export const CALM: Face = face({lid: 0.2, brow: -0.15, tilt: 0.25, smile: 0.45, wide: 0.95, lookY: 0.1}) // which-one calm (smile 0.1) with a soft smile;

const useAsync = <T,>(make: () => Promise<T>, label: string) => {
  const [v, setV] = useState<T | null>(null);
  const [h] = useState(() => delayRender(label));
  useLayoutEffect(() => {
    make().then((x) => {
      setV(x);
      continueRender(h);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return v;
};

/**
 * The dressed GOALCRUSH coach (black brand tee, G chest print, neon trim, black shorts with side stripe,
 * cartoon calm face) playing a baked clip at an exact time, or posed every frame by `pose` (PoseRig, procedural).
 * `shirt` swaps the kit for a plain coloured tee (no trim, no print); the black shorts stay. `onPose` gets the posed root.
 */
export const KitCoach: React.FC<{
  clip?: string;
  time?: number;
  /** procedural pose (replaces the clip) */
  pose?: (rig: PoseRig) => void;
  /** plain T-shirt colour instead of the GoalCrush kit */
  shirt?: string;
  face?: Face;
  position?: [number, number, number];
  rotationY?: number;
  /** muscle highlight (electric blue); none by default */
  act?: Activation;
  onPose?: (root: THREE.Object3D) => void;
  /** walking: CoachRig.poseGait at gait phase `phase` (strides, integrated by the caller so speed changes stay smooth) */
  gait?: {g: GaitParams; phase: number};
  /** 0..1 x-ray look (translucent dark body, rim light) */
  xray?: number;
  /** extra objects in the coach's own space (heart, vessels…), rendered with the posed root */
  attach?: (root: THREE.Object3D, rig: PoseRig) => React.ReactNode;
}> = ({clip, time = 0, pose, shirt, act = {}, face: f = CALM, position = [0, 0, 0], rotationY = 0, onPose, gait, xray = 0, attach}) => {
  const src = useCoachSource();
  const anim = useAsync(() => (clip ? loadClip(clip) : Promise.resolve(null)), `clip ${clip ?? 'none'}`);
  const logo = useAsync(
    () =>
      new Promise<THREE.Texture>((res) => {
        const t = new THREE.TextureLoader().load(staticFile(KIT.logo), () => res(t), undefined, () => res(t));
        t.anisotropy = 8;
      }),
    'kit logo',
  );
  const advance = useThree((s) => s.advance);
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
    return {root, material, mixer: new THREE.AnimationMixer(root), face: new FaceDecal(root), rig: new PoseRig(root)};
  }, [src]);
  const action = useMemo(() => (inst && anim ? inst.mixer.clipAction(anim).play() : null), [inst, anim]);
  useLayoutEffect(() => {
    if (inst && logo && (anim || !clip)) advance(performance.now());
  }, [inst, anim, logo, advance, clip]);
  if (!inst || !logo || (clip && !action)) return null;
  if (pose) {
    pose(inst.rig);
  } else if (gait) {
    inst.rig.poseGait(0, gait.g, 0, gait.phase);
  } else {
    inst.mixer.setTime(time);
  }
  inst.root.updateMatrixWorld(true);
  setActivation(inst.material, act, act);
  const ud = inst.material.userData;
  ud.uCrisp.value = 1;
  ud.uShirtK.value = 1;
  ud.uShirt.value.set(shirt ?? KIT.shirt);
  ud.uShortsCol.value.set(KIT.shorts);
  ud.uStripe.value.set(KIT.stripe);
  ud.uStripeK.value = shirt ? 0 : 1;
  ud.uLogo.value = logo;
  ud.uLogoK.value = shirt ? 0 : 1;
  ud.uLogoW.value = 0.075;
  ud.uLogoX.value = 0.085;
  ud.uLogoY.value = BODY.neck.y - 0.135;
  ud.uSmoothSeam.value = 1;
  ud.uRimK.value = 0;
  ud.uXray.value = xray;
  inst.material.transparent = xray > 0.001;
  inst.material.opacity = 1 - 0.5 * xray;
  inst.material.depthWrite = xray < 0.5;
  inst.face.mesh.visible = true;
  inst.face.set(f);
  onPose?.(inst.root);
  const body = pose ? (
    <group position={inst.rig.bodyPos.toArray()} quaternion={inst.rig.bodyQ.toArray() as [number, number, number, number]}>
      <primitive object={inst.root} />
    </group>
  ) : (
    <>
      <primitive object={inst.root} />
      {attach ? attach(inst.root, inst.rig) : null}
    </>
  );
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {body}
    </group>
  );
};
