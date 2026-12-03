import {useThree} from '@react-three/fiber';
import React, {useLayoutEffect, useMemo, useState} from 'react';
import {continueRender, delayRender} from 'remotion';
import * as THREE from 'three';
import {cloneCoach, MuscleGroup, useCoachSource} from './coachAsset';
import {Activation, createCoachMaterial, setActivation} from './coachMaterial';
import {CoachRig, GaitParams} from './gait';

const fract = (x: number) => x - Math.floor(x);
const bump = (x: number, c: number, w: number) => Math.exp(-(((x - c) / w) ** 2));

/**
 * Gait-synchronised activation of the working leg muscles, per leg. The
 * profile is a simplified EMG pattern: glutes and quads in early stance,
 * calves in late stance (push-off), hamstrings in late swing. On an incline
 * the hip extensors and calves work harder. Levels are kept high enough that
 * the highlight pulses rather than flickers.
 */
export const gaitActivation = (time: number, g: GaitParams, incline: number, level = 1, phaseOffset = 0): {left: Activation; right: Activation} => {
  const legAct = (phi: number): Activation => {
    const u = phi / g.duty; // < 1 in stance
    const inc = Math.min(1, incline / 0.12);
    const early = bump(u, 0.15, 0.3);
    const late = bump(u, 0.75, 0.28);
    const lateSwing = bump(phi, 0.92, 0.12) + bump(phi, -0.08, 0.12);
    return {
      glutes: level * (0.45 + 0.55 * (early * (0.8 + 0.2 * inc))),
      quads: level * (0.4 + 0.6 * early),
      hamstrings: level * (0.35 + 0.4 * lateSwing + 0.25 * early * inc),
      calves: level * (0.4 + 0.6 * late),
    };
  };
  const phiL = fract(time / g.period + phaseOffset);
  return {left: legAct(phiL), right: legAct(fract(phiL + 0.5))};
};

export type CoachProps = {
  gait: GaitParams;
  time: number;
  slope?: number;
  phaseOffset?: number;
  activation?: {left: Activation; right: Activation};
  xray?: number;
  position?: [number, number, number];
  rotationY?: number;
  onRig?: (rig: CoachRig) => void;
};

/** The official GOALCRUSH 3D Coach, posed procedurally every frame. */
export const Coach: React.FC<CoachProps> = ({gait, time, slope = 0, phaseOffset = 0, activation, xray = 0, position = [0, 0, 0], rotationY = 0, onRig}) => {
  const src = useCoachSource();
  const advance = useThree((s) => s.advance);
  const [mountHandle] = useState(() => delayRender('Coach first draw'));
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
    return {root, material, rig: new CoachRig(root)};
  }, [src]);
  // The canvas only redraws on frame changes; draw once more when the
  // asynchronously loaded coach first appears, then release the frame.
  useLayoutEffect(() => {
    if (!inst) return;
    advance(performance.now());
    continueRender(mountHandle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inst]);
  if (!inst) return null;
  inst.rig.poseGait(time, gait, slope, phaseOffset);
  onRig?.(inst.rig);
  const act = activation ?? {left: {}, right: {}};
  setActivation(inst.material, act.left, act.right);
  inst.material.userData.uXray.value = xray;
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <primitive object={inst.root} />
    </group>
  );
};

export type {MuscleGroup};
