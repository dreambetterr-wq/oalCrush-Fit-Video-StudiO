import {useThree} from '@react-three/fiber';
import {ThreeCanvas} from '@remotion/three';
import React, {useMemo} from 'react';
import * as THREE from 'three';
import type {CameraState} from '../engine/camera';
import {Street} from '../gcf-vs/City';
import type {EpisodeScript} from '../gcf-vs/types';
import {BRAND, SETS} from './brand';
import {Lab} from './sets/Lab';
import {Park} from './sets/Park';
import {Riad} from './sets/Riad';
import {staticFile} from 'remotion';
import type {SetId} from './types';

/**
 * One 3D stage for every location. Each set has a light preset (sky, fog, hemisphere, moon/sun, key) and the
 * same light count (1 hemi + 2 directional + 6 point), so switching sets never recompiles the materials.
 * The night street is the GCF VS street (src/gcf-vs/City.tsx), reused as is.
 */
export const LIGHTS: Record<SetId, {bg: string; fog: [string, number, number]; hemi: [string, string, number]; moon: [string, number, [number, number, number]]; key: [string, number]; /** the front key casts shadows (default true) */ keyShadow?: boolean; /** photo plates: blur the plate (px) for a shallow depth of field behind the 3D */ plateBlur?: number}> = {
  street: {
    bg: `linear-gradient(180deg, #050a1c 0%, ${SETS.street.sky} 45%, ${SETS.street.fog} 75%)`,
    fog: [SETS.street.fog, 14, 95],
    hemi: ['#3b4f9a', '#0d1022', 0.9],
    moon: ['#8fa8ff', 0.9, [-6, 14, -10]],
    key: ['#ffe2b8', 1.9],
  },
  lab: {
    bg: `radial-gradient(ellipse 80% 55% at 50% 40%, #121a36 0%, ${SETS.lab.sky} 75%)`,
    fog: [SETS.lab.fog, 8, 30],
    hemi: ['#4c5fae', '#05070f', 0.6],
    moon: ['#7f9dff', 1.4, [0, 6, -8]],
    key: ['#f3f6ff', 1.6],
  },
  // the Moroccan gym photo plate (src/gcf/sets/Riad.tsx): warm sky, no fog, the window light comes from the set
  riad: {
    bg: `#1a120c url(${staticFile('gcf/sets/riad-gym.webp')}) center / cover no-repeat`,
    fog: ['#2a1a10', 60, 200],
    hemi: ['#ffcf9e', '#24170f', 0.32],
    moon: ['#ff9a50', 1.6, [-2.5, 3.5, -6]],
    key: ['#ffe2c0', 0.5],
    keyShadow: false,
    plateBlur: 2.2,
  },
  park: {
    bg: `linear-gradient(180deg, #171a3f 0%, ${SETS.park.sky} 38%, #8a4f6e 62%, ${SETS.park.horizon} 78%)`,
    fog: [SETS.park.fog, 18, 110],
    hemi: ['#8f86c9', '#2a2420', 0.85],
    moon: ['#ffb27a', 1.5, [3, 5, 40]],
    key: ['#ffe8cc', 1.5],
  },
};

const streetShim = {palette: {road: SETS.street.road, window: SETS.street.window, lamp: SETS.street.lamp}} as unknown as EpisodeScript;

const CameraRig: React.FC<{cam: CameraState}> = ({cam}) => {
  const camera = useThree((st) => st.camera) as THREE.PerspectiveCamera;
  const size = useThree((st) => st.size);
  camera.fov = cam.fov;
  camera.aspect = size.width / size.height;
  camera.near = 0.03;
  camera.far = 240;
  camera.position.set(...cam.position);
  camera.up.set(0, 1, 0);
  camera.lookAt(...cam.target);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
  return null;
};

const KeyLight: React.FC<{cam: CameraState; color: string; intensity: number; shadow?: boolean}> = ({cam, color, intensity, shadow = true}) => {
  const target = useMemo(() => new THREE.Object3D(), []);
  target.position.set(...cam.target);
  target.updateMatrixWorld();
  const [cx, , cz] = cam.position;
  const [tx, , tz] = cam.target;
  return (
    <>
      <primitive object={target} />
      <directionalLight
        position={[tx + (cx - tx) * 0.7 + 2.5, 7, tz + (cz - tz) * 0.7 + 1]}
        target={target}
        intensity={intensity}
        color={color}
        castShadow={shadow}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-7}
        shadow-camera-right={7}
        shadow-camera-top={7}
        shadow-camera-bottom={-7}
        shadow-camera-far={40}
      />
    </>
  );
};

export const Stage: React.FC<{
  set: SetId;
  cam: CameraState;
  dim?: number;
  lanes: {x: number; z: number; dist: number; slope?: number; desk?: boolean; ghost?: number; stair?: boolean; accent?: string; yaw?: number; gym?: boolean}[];
  width?: number;
  height?: number;
  /** WebGL pixel density: 1 final, 0.5 draft (4× fewer pixels to shade on CPU) */
  dpr?: number;
  /** 2D push on the whole frame (photo-plate sets): scale s about (x, y), fractions of the frame */
  push?: {s: number; x: number; y: number};
  children: React.ReactNode;
}> = ({set, cam, dim = 0, lanes, width = BRAND.W, height = BRAND.H, dpr = 1, push, children}) => {
  const L = LIGHTS[set];
  return (
    <div style={{position: 'absolute', inset: 0, background: L.plateBlur ? '#000' : L.bg, overflow: 'hidden', transform: push ? `scale(${push.s})` : undefined, transformOrigin: push ? `${push.x * 100}% ${push.y * 100}%` : undefined}}>
      {L.plateBlur ? <div style={{position: 'absolute', inset: -12, background: L.bg, filter: `blur(${L.plateBlur}px)`}} /> : null}
      <ThreeCanvas
        width={width}
        height={height}
        style={{position: 'absolute', inset: 0}}
        dpr={dpr}
        shadows
        gl={{antialias: true, alpha: true, stencil: true, toneMapping: THREE.ACESFilmicToneMapping, preserveDrawingBuffer: true}}
        onCreated={({gl}) => {
          gl.setClearColor(0x000000, 0);
          gl.shadowMap.enabled = true;
          gl.shadowMap.type = THREE.PCFSoftShadowMap;
        }}
      >
        <CameraRig cam={cam} />
        <fog attach="fog" args={L.fog} />
        <hemisphereLight args={L.hemi} />
        <directionalLight position={L.moon[2]} intensity={L.moon[1]} color={L.moon[0]} />
        <KeyLight cam={cam} color={L.key[0]} intensity={L.key[1]} shadow={L.keyShadow ?? true} />
        {set === 'street' ? <Street s={streetShim} camZ={cam.position[2]} /> : null}
        {set === 'lab' ? <Lab lanes={lanes} /> : null}
        {set === 'park' ? <Park camZ={cam.position[2]} /> : null}
        {set === 'riad' ? <Riad lanes={lanes} /> : null}
        {children}
      </ThreeCanvas>
      {dim > 0 ? <div style={{position: 'absolute', inset: 0, background: `rgba(3,6,18,${dim})`}} /> : null}
    </div>
  );
};

const scratch = new THREE.PerspectiveCamera();
/** project a world point to frame pixels */
export const project = (cam: CameraState, p: [number, number, number], width: number = BRAND.W, height: number = BRAND.H) => {
  scratch.fov = cam.fov;
  scratch.aspect = width / height;
  scratch.near = 0.03;
  scratch.far = 240;
  scratch.position.set(...cam.position);
  scratch.up.set(0, 1, 0);
  scratch.lookAt(...cam.target);
  scratch.updateProjectionMatrix();
  scratch.updateMatrixWorld(true);
  const v = new THREE.Vector3(...p).project(scratch);
  return {x: (v.x * 0.5 + 0.5) * width, y: (-v.y * 0.5 + 0.5) * height, behind: v.z > 1};
};
