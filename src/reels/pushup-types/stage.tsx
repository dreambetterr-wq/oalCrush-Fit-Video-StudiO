import {useThree} from '@react-three/fiber';
import {ThreeCanvas} from '@remotion/three';
import React from 'react';
import {AbsoluteFill, Img, staticFile} from 'remotion';
import * as THREE from 'three';
import type {CameraState} from '../../engine/camera';

export const W = 1080;
export const H = 1920;

/**
 * The cartoon Moroccan street from the 5-types reels (public/reel-05/bg/day.jpg, the plate reel 06 uses), softly blurred
 * like a shallow depth of field. `horizon` = screen y of the plate's horizon (its row 1154), `zoom` ≥ 1.
 * `rotate` (deg, about `origin`) follows a camera roll.
 */
const PLATE_HORIZON = 1154;
const PLATE_GATE_X = 586;
export const StreetBackdrop: React.FC<{horizon?: number; zoom?: number; blur?: number; rotate?: number; origin?: {x: number; y: number}; dim?: number}> = ({
  horizon = 900,
  zoom = 1.35,
  blur = 7,
  rotate = 0,
  origin = {x: W / 2, y: H / 2},
  dim = 0,
}) => {
  const s = zoom;
  const tx = Math.min(0, Math.max(W - W * s, W / 2 - PLATE_GATE_X * s));
  const ty = Math.min(0, Math.max(H - H * s, horizon - PLATE_HORIZON * s));
  return (
    <AbsoluteFill style={{overflow: 'hidden', background: '#d9c9a8'}}>
      <div style={{position: 'absolute', inset: 0, transformOrigin: `${origin.x}px ${origin.y}px`, transform: `rotate(${rotate}deg) scale(${rotate ? 1.45 : 1})`}}>
        <Img
          src={staticFile('reel-05/bg/day.jpg')}
          style={{position: 'absolute', left: 0, top: 0, width: W, height: H, transformOrigin: '0 0', transform: `translate(${tx}px, ${ty}px) scale(${s})`, filter: `blur(${blur}px) brightness(${1.03 - dim})`}}
        />
      </div>
    </AbsoluteFill>
  );
};

/** applies a CameraState to the canvas camera on every render (deterministic per frame) */
const CameraRig: React.FC<{cam: CameraState}> = ({cam}) => {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  camera.fov = cam.fov;
  camera.aspect = size.width / size.height;
  camera.near = 0.02;
  camera.far = 80;
  camera.position.set(...cam.position);
  camera.up.set(0, 1, 0);
  camera.lookAt(...cam.target);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
  return null;
};

/** a transparent 3D layer over the backdrop: daylight to match the plate, soft shadow on an invisible floor */
export const Stage3D: React.FC<{cam: CameraState; children: React.ReactNode; shadow?: number; floor?: boolean}> = ({cam, children, shadow = 0.32, floor = true}) => (
  <ThreeCanvas
    width={W}
    height={H}
    style={{position: 'absolute', inset: 0}}
    shadows
    gl={{antialias: true, alpha: true, toneMapping: THREE.ACESFilmicToneMapping, preserveDrawingBuffer: true}}
    onCreated={({gl}) => {
      gl.setClearColor(0x000000, 0);
      gl.shadowMap.enabled = true;
      gl.shadowMap.type = THREE.PCFSoftShadowMap;
    }}
  >
    <CameraRig cam={cam} />
    <hemisphereLight args={['#fff6e6', '#c9b48e', 1.0]} />
    <directionalLight position={[-2.2, 5, 3.2]} intensity={2.4} color="#fff3df" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-3} shadow-camera-right={3} shadow-camera-top={3} shadow-camera-bottom={-3} shadow-bias={-0.0004} />
    <directionalLight position={[3, 2.5, -1.5]} intensity={0.6} color="#dbe8ff" />
    {floor ? (
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow position={[0, 0.001, 0.8]}>
        <planeGeometry args={[12, 12]} />
        <shadowMaterial opacity={shadow} />
      </mesh>
    ) : null}
    {children}
  </ThreeCanvas>
);

/** project a world point with a CameraState (full frame) */
const scratch = new THREE.PerspectiveCamera();
export const project = (cam: CameraState, p: THREE.Vector3 | [number, number, number]) => {
  scratch.fov = cam.fov;
  scratch.aspect = W / H;
  scratch.near = 0.02;
  scratch.far = 80;
  scratch.position.set(...cam.position);
  scratch.up.set(0, 1, 0);
  scratch.lookAt(...cam.target);
  scratch.updateProjectionMatrix();
  scratch.updateMatrixWorld(true);
  const v = Array.isArray(p) ? new THREE.Vector3(...p) : p.clone();
  v.project(scratch);
  return {x: (v.x * 0.5 + 0.5) * W, y: (-v.y * 0.5 + 0.5) * H};
};
