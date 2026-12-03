import React, {useMemo} from 'react';
import * as THREE from 'three';
import {Anatomy} from './anatomy';
import {createBoneMaterial, createHologramMaterial, createMuscleMaterial, createSculptureMaterial} from './materials';

/**
 * <AnatomyFigure> — one declarative component for every anatomy shot.
 * Scenes animate *props*; the figure maps them onto shader uniforms.
 */
export type AnatomyLook = {
  /** Realistic sculpted skin (physical material). */
  sculpture?: number;
  /** Holographic X-ray skin. */
  hologram?: number;
  /** Muscle layer opacity. */
  muscles?: number;
  /** Skeleton X-ray opacity. */
  bones?: number;
  /** Fat-layer inflation (1 = "before", 0 = lean). */
  fat?: number;
  /** Tint fat deposits amber on the hologram (0–1). */
  fatTint?: number;
  /** World-space Y of the scanning beam (−10 = off). */
  scanY?: number;
  /** Contour line intensity on the hologram. */
  grid?: number;
  /** Per-muscle activation 0–1, keyed by muscle id or group. */
  activation?: Record<string, number>;
  /** Global pulse 0–1 (e.g. heart-beat synced). */
  pulse?: number;
  /** Muscles are shown above this world Y (animate downward for a top-down paint-in). −10 = fully shown. */
  revealY?: number;
  /** Only show these muscle ids (default: all). */
  onlyMuscles?: string[];
};

export const AnatomyFigure: React.FC<{
  anatomy: Anatomy;
  look: AnatomyLook;
  rotationY?: number;
  position?: [number, number, number];
  scale?: number;
}> = ({anatomy, look, rotationY = 0, position = [0, 0, 0], scale = 1}) => {
  const fatUniform = useMemo(() => ({value: 0}), []);
  const sculptMat = useMemo(() => createSculptureMaterial(fatUniform), [fatUniform]);
  const holoMat = useMemo(() => createHologramMaterial(), []);
  const boneMat = useMemo(() => createBoneMaterial(), []);
  const fleshMat = useMemo(() => {
    const m = createMuscleMaterial([0, 1, 0]);
    m.uniforms.uInset.value = 0.0045;
    m.uniforms.uFlesh.value = 1;
    return m;
  }, []);
  const muscleMats = useMemo(
    () => Object.fromEntries(anatomy.muscles.map((m) => [m.id, createMuscleMaterial(m.meta.fiber)])),
    [anatomy],
  );

  const sculpture = look.sculpture ?? 0;
  const hologram = look.hologram ?? 0;
  const muscles = look.muscles ?? 0;
  const bones = look.bones ?? 0;

  fatUniform.value = look.fat ?? 0;
  sculptMat.opacity = sculpture;
  sculptMat.depthWrite = sculpture > 0.98;
  holoMat.uniforms.uOpacity.value = hologram;
  holoMat.uniforms.uFat.value = look.fat ?? 0;
  holoMat.uniforms.uFatTint.value = look.fatTint ?? 0;
  holoMat.uniforms.uScanY.value = look.scanY ?? -10;
  holoMat.uniforms.uGrid.value = look.grid ?? 1;
  boneMat.uniforms.uOpacity.value = bones;

  fleshMat.uniforms.uOpacity.value = muscles;
  fleshMat.uniforms.uRevealY.value = look.revealY ?? -10;
  fleshMat.transparent = muscles < 0.999;
  fleshMat.depthWrite = muscles > 0.5;
  for (const m of anatomy.muscles) {
    const mat = muscleMats[m.id] as THREE.ShaderMaterial;
    const act = look.activation?.[m.id] ?? look.activation?.[m.meta.group] ?? 0;
    mat.uniforms.uActivation.value = act;
    mat.uniforms.uPulse.value = look.pulse ?? 0;
    mat.uniforms.uOpacity.value = muscles;
    mat.uniforms.uRevealY.value = look.revealY ?? -10;
    mat.transparent = muscles < 0.999;
    mat.depthWrite = muscles > 0.5;
  }

  return (
    <group position={position} rotation={[0, rotationY, 0]} scale={scale}>
      {bones > 0.001 ? <mesh geometry={anatomy.skeleton} material={boneMat} renderOrder={1} /> : null}
      {muscles > 0.001 && !look.onlyMuscles ? <mesh geometry={anatomy.skin} material={fleshMat} renderOrder={2} /> : null}
      {muscles > 0.001
        ? anatomy.muscles
            .filter((m) => !look.onlyMuscles || look.onlyMuscles.includes(m.id))
            .map((m) => <mesh key={m.id} geometry={m.geometry} material={muscleMats[m.id]} renderOrder={2} />)
        : null}
      {sculpture > 0.001 ? <mesh geometry={anatomy.skin} material={sculptMat} renderOrder={3} /> : null}
      {hologram > 0.001 ? <mesh geometry={anatomy.skin} material={holoMat} renderOrder={4} /> : null}
    </group>
  );
};
