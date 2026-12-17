import {useThree} from '@react-three/fiber';
import {ThreeCanvas} from '@remotion/three';
import React, {useMemo} from 'react';
import * as THREE from 'three';
import type {CameraState} from '../engine/camera';
import type {EpisodeScript} from './types';

/**
 * Night city street for the GCF VS series: a long straight road along +z with a dashed centre line, sidewalks,
 * low-poly buildings with warm lit windows, street lamps, navy fog. Deterministic (seeded).
 */
const ROAD_W = 7.2;
const Z0 = -90;
const Z1 = 190;

const rand = (seed: number) => {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
};

/** facade texture: dark wall, a grid of windows, some lit warm */
const windowTexture = (seed: number, lit: string) => {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const g = c.getContext('2d')!;
  const r = rand(seed);
  g.fillStyle = '#000';
  g.fillRect(0, 0, 256, 512);
  const cols = 4;
  const rows = 10;
  for (let i = 0; i < cols; i++)
    for (let j = 0; j < rows; j++) {
      const on = r() < 0.42;
      g.fillStyle = on ? lit : '#0b0f1c';
      g.globalAlpha = on ? 0.55 + 0.45 * r() : 1;
      g.fillRect(22 + i * 58, 20 + j * 49, 30, 30);
    }
  g.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};

type Building = {x: number; z: number; w: number; d: number; h: number; tex: number; tint: number};
const buildings = (): Building[] => {
  const r = rand(4242);
  const out: Building[] = [];
  for (const side of [-1, 1])
    for (let z = Z0; z < Z1; ) {
      const d = 7 + r() * 8;
      const w = 7 + r() * 6;
      const h = 9 + r() * 26;
      out.push({x: side * (ROAD_W / 2 + 3.2 + w / 2 + r() * 1.5), z: z + d / 2, w, d, h, tex: Math.floor(r() * 3), tint: r()});
      z += d + 0.4 + r() * 1.2;
    }
  return out;
};

const LAMP_EVERY = 16;
const lampZs = () => Array.from({length: Math.ceil((Z1 - Z0) / LAMP_EVERY)}, (_, i) => Z0 + i * LAMP_EVERY);

export const Street: React.FC<{s: EpisodeScript; camZ: number}> = ({s, camZ}) => {
  const p = s.palette;
  const tex = useMemo(() => [0, 1, 2].map((i) => windowTexture(77 + i * 13, p.window)), [p.window]);
  const B = useMemo(buildings, []);
  const mats = useMemo(
    () =>
      B.map((b) => {
        const t = tex[b.tex].clone();
        t.needsUpdate = true;
        t.repeat.set(Math.max(1, Math.round(b.d / 5)), Math.max(1, Math.round(b.h / 6)));
        const col = new THREE.Color('#141b33').lerp(new THREE.Color('#252d4a'), b.tint);
        return new THREE.MeshStandardMaterial({color: col, roughness: 0.9, emissive: new THREE.Color('#ffffff'), emissiveMap: t, emissiveIntensity: 1.25, flatShading: true});
      }),
    [B, tex],
  );
  const dashes = useMemo(() => Array.from({length: Math.ceil((Z1 - Z0) / 6)}, (_, i) => Z0 + i * 6), []);
  const lamps = useMemo(lampZs, []);
  // a FIXED number of point lights (a changing count recompiles every material), moved to the lamps nearest the camera
  const N_LIT = 6;
  const lit = [...lamps].sort((x, y) => Math.abs(x - camZ + 4) - Math.abs(y - camZ + 4)).slice(0, N_LIT / 2);
  return (
    <group>
      {/* road, sidewalks, kerbs */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, (Z0 + Z1) / 2]} receiveShadow>
        <planeGeometry args={[ROAD_W, Z1 - Z0]} />
        <meshStandardMaterial color={p.road} roughness={0.82} metalness={0.05} />
      </mesh>
      {[-1, 1].map((sd) => (
        <group key={sd}>
          <mesh position={[sd * (ROAD_W / 2 + 1.6), 0.07, (Z0 + Z1) / 2]} receiveShadow>
            <boxGeometry args={[3.2, 0.14, Z1 - Z0]} />
            <meshStandardMaterial color="#20263a" roughness={0.9} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[sd * (ROAD_W / 2 - 0.25), 0.004, (Z0 + Z1) / 2]}>
            <planeGeometry args={[0.1, Z1 - Z0]} />
            <meshBasicMaterial color="#c9cfdf" />
          </mesh>
        </group>
      ))}
      {dashes.map((z) => (
        <mesh key={z} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, z]}>
          <planeGeometry args={[0.13, 2.6]} />
          <meshBasicMaterial color="#e9edf7" />
        </mesh>
      ))}
      {B.map((b, i) => (
        <mesh key={i} position={[b.x, b.h / 2, b.z]} material={mats[i]}>
          <boxGeometry args={[b.w, b.h, b.d]} />
        </mesh>
      ))}
      {lamps.map((z) =>
        [-1, 1].map((sd) => (
          <group key={`${z}${sd}`} position={[sd * (ROAD_W / 2 + 0.55), 0, z + (sd > 0 ? LAMP_EVERY / 2 : 0)]}>
            <mesh position={[0, 2.6, 0]}>
              <cylinderGeometry args={[0.06, 0.08, 5.2, 8]} />
              <meshStandardMaterial color="#0c1020" roughness={0.6} />
            </mesh>
            <mesh position={[-sd * 0.55, 5.15, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.04, 0.04, 1.1, 6]} />
              <meshStandardMaterial color="#0c1020" />
            </mesh>
            <mesh position={[-sd * 1.05, 5.05, 0]}>
              <boxGeometry args={[0.42, 0.1, 0.22]} />
              <meshBasicMaterial color={p.lamp} toneMapped={false} />
            </mesh>
          </group>
        )),
      )}
      {lit.map((z) =>
        [-1, 1].map((sd) => <pointLight key={`l${z}${sd}`} position={[sd * (ROAD_W / 2 - 0.5), 4.8, z + (sd > 0 ? LAMP_EVERY / 2 : 0)]} color={p.lamp} intensity={22} distance={16} decay={1.6} />),
      )}
    </group>
  );
};

const CameraRig: React.FC<{cam: CameraState}> = ({cam}) => {
  const camera = useThree((st) => st.camera) as THREE.PerspectiveCamera;
  const size = useThree((st) => st.size);
  camera.fov = cam.fov;
  camera.aspect = size.width / size.height;
  camera.near = 0.03;
  camera.far = 220;
  camera.position.set(...cam.position);
  camera.up.set(0, 1, 0);
  camera.lookAt(...cam.target);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
  return null;
};

/** warm key from the camera side (so faces read at night), aimed at the camera target, casting the walkers' shadows */
const KeyLight: React.FC<{cam: CameraState}> = ({cam}) => {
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
        intensity={1.9}
        color="#ffe2b8"
        castShadow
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

/** the night stage: sky gradient behind a transparent canvas, fog, moon + warm key on the walkers */
export const NightStage: React.FC<{s: EpisodeScript; cam: CameraState; children: React.ReactNode; dim?: number}> = ({s, cam, children, dim = 0}) => {
  const p = s.palette;
  return (
    <div style={{position: 'absolute', inset: 0, background: `linear-gradient(180deg, #050a1c 0%, ${p.sky} 45%, ${p.fog} 75%)`}}>
      <ThreeCanvas
        width={s.width}
        height={s.height}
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
        <fog attach="fog" args={[p.fog, 14, 95]} />
        <hemisphereLight args={['#3b4f9a', '#0d1022', 0.9]} />
        <directionalLight position={[-6, 14, -10]} intensity={0.9} color="#8fa8ff" />
        <KeyLight cam={cam} />
        <Street s={s} camZ={cam.position[2]} />
        {children}
      </ThreeCanvas>
      {dim > 0 ? <div style={{position: 'absolute', inset: 0, background: `rgba(3,6,18,${dim})`}} /> : null}
    </div>
  );
};

/** project a world point with a CameraState (full frame px) */
const scratch = new THREE.PerspectiveCamera();
export const project = (s: EpisodeScript, cam: CameraState, p: [number, number, number]) => {
  scratch.fov = cam.fov;
  scratch.aspect = s.width / s.height;
  scratch.near = 0.03;
  scratch.far = 220;
  scratch.position.set(...cam.position);
  scratch.up.set(0, 1, 0);
  scratch.lookAt(...cam.target);
  scratch.updateProjectionMatrix();
  scratch.updateMatrixWorld(true);
  const v = new THREE.Vector3(...p).project(scratch);
  return {x: (v.x * 0.5 + 0.5) * s.width, y: (-v.y * 0.5 + 0.5) * s.height, behind: v.z > 1};
};
