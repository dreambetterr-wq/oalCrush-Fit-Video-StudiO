import {useFrame, useThree} from '@react-three/fiber';
import {ThreeCanvas} from '@remotion/three';
import React, {useMemo} from 'react';
import {useVideoConfig} from 'remotion';
import * as THREE from 'three';
import type {CameraState} from './camera';

/**
 * <SplitStage> renders one shared 3D scene through several cameras into
 * scissored viewports of a single WebGL canvas. Panels are plain data:
 * their rectangles and cameras can animate freely for split-screen
 * transitions. Each panel looks at its own "lane", a world-space origin,
 * so the two coaches never see each other.
 *
 * Overlays use `projectPanel` with the same data, so labels lock to 3D
 * points inside each panel.
 */
export type Rect = {x: number; y: number; w: number; h: number};
export type Panel = {rect: Rect; camera: CameraState; lane: [number, number, number]};

const applyCam = (cam: THREE.PerspectiveCamera, s: CameraState, lane: [number, number, number], aspect: number, filmOffsetX = 0) => {
  cam.fov = s.fov;
  cam.aspect = aspect;
  cam.near = 0.02;
  cam.far = 80;
  cam.position.set(s.position[0] + lane[0], s.position[1] + lane[1], s.position[2] + lane[2]);
  cam.up.set(Math.sin(s.roll ?? 0), Math.cos(s.roll ?? 0), 0);
  cam.lookAt(s.target[0] + lane[0], s.target[1] + lane[1], s.target[2] + lane[2]);
  cam.filmOffset = filmOffsetX;
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld(true);
};

const Renderer: React.FC<{panels: Panel[]; background: string; exposure: number}> = ({panels, background, exposure}) => {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const size = useThree((s) => s.size);
  const cams = useMemo(() => Array.from({length: 8}, () => new THREE.PerspectiveCamera()), []);
  useFrame(() => {
    gl.toneMappingExposure = exposure;
    gl.autoClear = false;
    gl.setScissorTest(false);
    gl.setClearColor(background, 1);
    gl.clear(true, true, true);
    gl.setScissorTest(true);
    panels.forEach((p, i) => {
      const {x, y, w, h} = p.rect;
      if (w < 1 || h < 1) return;
      const cam = cams[i];
      applyCam(cam, p.camera, p.lane, w / h);
      const by = size.height - y - h;
      gl.setViewport(x, by, w, h);
      gl.setScissor(x, by, w, h);
      gl.clear(true, true, true);
      gl.render(scene, cam);
    });
    gl.setScissorTest(false);
  }, 1);
  return null;
};

export const SplitStage: React.FC<{panels: Panel[]; children: React.ReactNode; background?: string; exposure?: number; fog?: [number, number]}> = ({
  panels,
  children,
  background = '#050505',
  exposure = 1,
  fog = [9, 22],
}) => {
  const {width, height} = useVideoConfig();
  return (
    <ThreeCanvas
      width={width}
      height={height}
      style={{position: 'absolute', inset: 0}}
      shadows
      gl={{antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: exposure, preserveDrawingBuffer: true}}
      camera={{fov: 30, position: [0, 1, 5], near: 0.02, far: 80}}
      onCreated={({gl}) => {
        gl.shadowMap.enabled = true;
        gl.shadowMap.type = THREE.PCFSoftShadowMap;
      }}
    >
      <color attach="background" args={[background]} />
      <fog attach="fog" args={[background, fog[0], fog[1]]} />
      {children}
      <Renderer panels={panels} background={background} exposure={exposure} />
    </ThreeCanvas>
  );
};

const scratch = new THREE.PerspectiveCamera();
const v = new THREE.Vector3();
/** Project a lane-local 3D point into composition pixels for a panel. */
export const projectPanel = (point: readonly [number, number, number] | THREE.Vector3, panel: Panel) => {
  const {x, y, w, h} = panel.rect;
  applyCam(scratch, panel.camera, panel.lane, w / h);
  if (point instanceof THREE.Vector3) v.copy(point);
  else v.set(point[0], point[1], point[2]);
  v.x += panel.lane[0];
  v.y += panel.lane[1];
  v.z += panel.lane[2];
  v.project(scratch);
  return {x: x + (v.x * 0.5 + 0.5) * w, y: y + (-v.y * 0.5 + 0.5) * h, visible: v.z < 1};
};
