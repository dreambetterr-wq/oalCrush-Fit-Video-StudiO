import React, {useMemo} from 'react';
import * as THREE from 'three';
import {Activation} from './coachMaterial';
import {Coach} from './Coach';
import {GaitParams} from './gait';
import {ConsoleDraw, treadmillAnchor, Treadmill} from './Treadmill';

/** Faint technical floor grid that fades out radially (no glow, no colour). */
const FloorGrid: React.FC<{opacity: number}> = ({opacity}) => {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: {uOpacity: {value: opacity}},
        vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);}`,
        fragmentShader: `varying vec2 vP; uniform float uOpacity;
          void main(){
            vec2 g = abs(fract(vP / 0.5) - 0.5);
            float w = fwidth(vP.x / 0.5) * 1.2;
            float line = 1.0 - smoothstep(0.0, w, 0.5 - max(g.x, g.y));
            float fade = smoothstep(4.2, 0.6, length(vP));
            gl_FragColor = vec4(vec3(1.0), line * fade * uOpacity);
          }`,
      }),
    [],
  );
  mat.uniforms.uOpacity.value = opacity;
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0.8]} material={mat}>
      <planeGeometry args={[9, 9]} />
    </mesh>
  );
};

export type LaneProps = {
  origin: [number, number, number];
  incline: number;
  gait: GaitParams;
  time: number; // gait clock (can be frozen)
  phaseOffset?: number;
  activation?: {left: Activation; right: Activation};
  xray?: number;
  drawConsole?: ConsoleDraw;
  consoleKey?: string;
  light?: number; // 0–1 lighting reveal
  keySide?: 1 | -1; // which side the key light comes from (camera side)
  grid?: number;
};

/**
 * One self-contained "lane": floor, treadmill, coach and a three-light
 * studio rig whose spotlights only reach this lane.
 */
export const Lane: React.FC<LaneProps> = ({origin, incline, gait, time, phaseOffset = 0, activation, xray = 0, drawConsole, consoleKey, light = 1, keySide = 1, grid = 0.05}) => {
  const anchor = treadmillAnchor(incline);
  const targets = useMemo(() => {
    const key = new THREE.Object3D();
    const rim = new THREE.Object3D();
    key.position.set(0, 1.0, 0.8);
    rim.position.set(0, 1.2, 0.8);
    return {key, rim};
  }, []);
  return (
    <group position={origin}>
      <primitive object={targets.key} />
      <primitive object={targets.rim} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0.8]} receiveShadow>
        <planeGeometry args={[14, 14]} />
        <meshStandardMaterial color="#0b0b0b" roughness={0.96} metalness={0} />
      </mesh>
      <FloorGrid opacity={grid * light} />
      {/* key: soft, slightly warm-neutral, from camera side & above — casts the grounding shadow */}
      <spotLight
        position={[keySide * 2.6, 4.2, 3.4]}
        target={targets.key}
        angle={0.55}
        penumbra={0.9}
        intensity={60 * light}
        distance={11}
        decay={1.6}
        color="#ffffff"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-radius={6}
      />
      {/* rim: from behind, separates the white figure from the black void */}
      <spotLight position={[-keySide * 1.8, 3.2, -2.6]} target={targets.rim} angle={0.6} penumbra={1} intensity={34 * light} distance={10} decay={1.6} color="#f2f4ff" />
      {/* low fill from the front */}
      <spotLight position={[keySide * 0.8, 1.4, 4.5]} target={targets.key} angle={0.7} penumbra={1} intensity={9 * light} distance={10} decay={1.6} color="#ffffff" />
      <Treadmill incline={incline} beltTravel={gait.speed * time} drawConsole={drawConsole} consoleKey={consoleKey} />
      <group position={[anchor.x, anchor.y, anchor.z]}>
        <Coach gait={gait} time={time} slope={incline} phaseOffset={phaseOffset} activation={activation} xray={xray} />
      </group>
    </group>
  );
};
