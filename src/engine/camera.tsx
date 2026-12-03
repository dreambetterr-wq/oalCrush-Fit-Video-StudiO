import {useThree} from '@react-three/fiber';
import {useLayoutEffect} from 'react';
import * as THREE from 'three';

/**
 * A camera is pure data, computed from the current frame. The same data drives
 * the WebGL camera *and* the 2D overlay projection, so labels lock perfectly
 * onto 3D anatomy without reading back from the GPU.
 */
export type CameraState = {
  position: readonly [number, number, number];
  target: readonly [number, number, number];
  fov: number;
  roll?: number;
};

const applyCamera = (cam: THREE.PerspectiveCamera, s: CameraState, aspect: number) => {
  cam.fov = s.fov;
  cam.aspect = aspect;
  cam.near = 0.005;
  cam.far = 100;
  cam.position.set(...s.position);
  cam.up.set(Math.sin(s.roll ?? 0), Math.cos(s.roll ?? 0), 0);
  cam.lookAt(...s.target);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld(true);
};

/** Drives the R3F default camera from a CameraState. */
export const CameraRig: React.FC<{state: CameraState}> = ({state}) => {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  useLayoutEffect(() => {
    applyCamera(camera, state, size.width / size.height);
  });
  return null;
};

const scratchCam = new THREE.PerspectiveCamera();
const v = new THREE.Vector3();

/** Project a world-space point to pixel coordinates of the composition. */
export const projectToScreen = (
  point: readonly [number, number, number],
  state: CameraState,
  width: number,
  height: number,
): {x: number; y: number; visible: boolean; depth: number} => {
  applyCamera(scratchCam, state, width / height);
  v.set(...point);
  const depth = v.distanceTo(scratchCam.position);
  v.project(scratchCam);
  return {x: (v.x * 0.5 + 0.5) * width, y: (-v.y * 0.5 + 0.5) * height, visible: v.z < 1, depth};
};

/** Orbit helper: position on a circle around a target. */
export const orbit = (
  target: readonly [number, number, number],
  radius: number,
  angle: number,
  height: number,
): [number, number, number] => [target[0] + Math.sin(angle) * radius, height, target[2] + Math.cos(angle) * radius];

/**
 * Standard full-body "hero" framing for 9:16: long lens, figure in the lower
 * two-thirds so headlines sit above the head.
 */
export const heroFrame = (angle: number, push = 0): CameraState => ({
  position: orbit([0, 0, 0], 6.6 - push, angle, 1.3),
  target: [0, 1.06 - push * 0.02, 0],
  fov: 30,
});
