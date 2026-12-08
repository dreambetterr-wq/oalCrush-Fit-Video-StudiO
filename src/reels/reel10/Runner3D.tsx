/**
 * Reel #10 3D layer: the GoalCrush mannequin running on a dark road (treadmill style: he runs in place,
 * the road markings stream past at his running speed, so the feet stay planted). One camera framing per
 * scene, eased between them. Hidden (opacity 0) during the pure 2D scenes.
 */
import {useFrame, useThree} from '@react-three/fiber';
import {ThreeCanvas} from '@remotion/three';
import React, {useLayoutEffect, useMemo} from 'react';
import * as THREE from 'three';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {RUN} from '../../coach/gait';
import {setupRig} from '../reel06/Reel06';
import {PoseCoach} from '../which-one/PoseCoach';
import {C, lerp, lin, scene, type SceneId, SCENES, smooth} from './story';

const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** which scenes show the runner */
export const SHOWS_3D: SceneId[] = ['hook', 'recap', 'maths', 'movement', 'end'];
export const HEAD = {pos: v3(0, 1.6, 0)};

type Shot = {pos: THREE.Vector3; at: THREE.Vector3; fov: number};
/** a shot = look-at point, direction from it to the camera, distance */
const shot = (at: THREE.Vector3, dir: THREE.Vector3, dist: number, fov: number): Shot => ({at, pos: at.clone().addScaledVector(dir.normalize(), dist), fov});
const SHOTS: Partial<Record<SceneId, Shot>> = {
  // 3/4 front: runner ~650 px tall in the middle, room above for the title, clear of the captions
  hook: shot(v3(0.3, 0.75, 0), v3(0.68, 0.25, 0.69), 10, 30),
  // side profile, head in the middle of the "previously" card
  recap: shot(v3(0.1, 1.35, 0), v3(0.12, 0.05, 1), 4.6, 22),
  // from behind-left: the road runs away to the horizon (distance)
  maths: shot(v3(1.2, 1.35, 0), v3(-0.85, 0.22, 0.42), 11, 32),
  // side, medium: room around him for the heart / muscle / lock icons
  movement: shot(v3(0, 0.75, 0), v3(0.05, 0.04, 1), 10.5, 30),
  // wide: small runner low, the logo above him
  end: shot(v3(0.3, 1.7, 0), v3(0.68, 0.25, 0.69), 14, 30),
};
export const shotAt = (t: number): Shot => {
  const i = SCENES.findIndex((s) => t >= s.start && t < s.end);
  const s = SCENES[Math.max(0, i)];
  const cur = SHOTS[s.id] ?? SHOTS.hook!;
  // slow push-in during each shot
  const k = smooth(lin(t, s.start, s.end));
  const push = cur.pos.clone().lerp(cur.at, 0.06 * k);
  return {pos: push, at: cur.at, fov: cur.fov};
};
const projCam = new THREE.PerspectiveCamera(30, 1080 / 1920, 0.1, 120);
/** screen position (px) of a world point at time t */
export const project = (t: number, p: THREE.Vector3) => {
  const c = shotAt(t);
  projCam.position.copy(c.pos);
  projCam.fov = c.fov;
  projCam.lookAt(c.at);
  projCam.updateProjectionMatrix();
  projCam.updateMatrixWorld(true);
  const q = p.clone().project(projCam);
  return {x: (q.x + 1) * 540, y: (1 - q.y) * 960};
};
export const visible3D = (t: number) => {
  const i = SCENES.findIndex((s) => t >= s.start && t < s.end);
  const s = SCENES[Math.max(0, i)];
  if (!SHOWS_3D.includes(s.id)) return 0;
  return Math.min(lin(t, s.start, s.start + 0.25), 1 - lin(t, s.end - 0.2, s.end)) || (s.id === 'hook' && t < 0.25 ? 1 : 0);
};

const CameraRig: React.FC<{t: number}> = ({t}) => {
  const {camera} = useThree();
  const c = shotAt(t);
  const place = () => {
    const cam = camera as THREE.PerspectiveCamera;
    cam.position.copy(c.pos);
    cam.fov = c.fov;
    cam.near = 0.1;
    cam.far = 120;
    cam.lookAt(c.at);
    cam.updateProjectionMatrix();
  };
  useLayoutEffect(place);
  useFrame(place, -1);
  return null;
};

const Env: React.FC = () => {
  const {gl, scene: sc} = useThree();
  useLayoutEffect(() => {
    const pm = new THREE.PMREMGenerator(gl);
    const env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    sc.environment = env;
    sc.environmentIntensity = 0.35;
    sc.fog = new THREE.Fog(C.bg, 14, 42);
    return () => {
      env.dispose();
      pm.dispose();
    };
  }, [gl, sc]);
  return null;
};

const SPEED = RUN.speed;
const DASH = 2.4; // centre-line dash spacing
const POST = 6; // edge posts spacing
/** the road: dark asphalt, lime edge lines, white centre dashes and small posts streaming past */
const Road: React.FC<{t: number}> = ({t}) => {
  const off = (SPEED * t) % DASH;
  const offP = (SPEED * t) % POST;
  const dashes = useMemo(() => Array.from({length: 40}, (_, i) => i), []);
  const posts = useMemo(() => Array.from({length: 16}, (_, i) => i), []);
  return (
    <group>
      {/* shadow catcher only: the 2D background shows through, no floor edge */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0]} receiveShadow>
        <planeGeometry args={[60, 60]} />
        <shadowMaterial opacity={0.45} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[400, 2.6]} />
        <meshStandardMaterial color="#202226" roughness={0.95} />
      </mesh>
      {[-1.25, 1.25].map((z) => (
        <mesh key={z} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.003, z]}>
          <planeGeometry args={[400, 0.05]} />
          <meshBasicMaterial color={C.lime} toneMapped={false} />
        </mesh>
      ))}
      {dashes.map((i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[-20 + i * DASH - off, 0.003, 0.42]}>
          <planeGeometry args={[1.1, 0.045]} />
          <meshBasicMaterial color="#e8e8e8" transparent opacity={0.55} toneMapped={false} />
        </mesh>
      ))}
      {posts.map((i) =>
        [-1.55, 1.55].map((z) => (
          <mesh key={`${i}${z}`} position={[-24 + i * POST - offP, 0.18, z]} castShadow>
            <boxGeometry args={[0.06, 0.36, 0.06]} />
            <meshStandardMaterial color="#3a3d42" roughness={0.6} />
          </mesh>
        )),
      )}
    </group>
  );
};

const Lights: React.FC = () => {
  const target = useMemo(() => new THREE.Object3D(), []);
  return (
    <>
      <hemisphereLight args={['#dfe6ee', '#0b0b0c', 0.45]} />
      <primitive object={target} />
      <directionalLight
        position={[-2, 8, 5]}
        intensity={2.4}
        color="#fff6e8"
        target={target}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-5}
        shadow-camera-right={5}
        shadow-camera-top={5}
        shadow-camera-bottom={-5}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />
      {/* cool back rim so the dark shirt reads against the dark background */}
      <directionalLight position={[-6, 3, -5]} intensity={1.6} color="#a9d3ff" />
    </>
  );
};

const Runner: React.FC<{t: number}> = ({t}) => (
  <PoseCoach
    accent={C.lime}
    rim={0.55}
    rimClothes={false}
    position={[0, 0, 0]}
    shirt="#16171b"
    shorts={{color: '#2a2c31', band: '#4a4e56'}}
    logo="reel-05/goalcrush-logo.png"
    logoW={0.15}
    pose={(rig) => {
      setupRig(rig, 0);
      rig.poseGait(t, RUN, 0, 0);
      // relaxed runner's fists: wrists straight, fingers curled, thumb resting on the index finger
      for (const side of ['Left', 'Right'] as const) {
        rig.clampWrist(side, 12);
        rig.handShape(side, {curl: [1.0, 1.05, 1.1, 1.15], spread: 0, thumb: 0.45, thumbAcross: 0.5});
      }
      rig.root.updateMatrixWorld(true);
      rig.root.updateMatrixWorld(true);
      HEAD.pos.copy(rig.bones.Head.getWorldPosition(new THREE.Vector3()));
    }}
  />
);

export const Runner3D: React.FC<{t: number}> = ({t}) => {
  const vis = visible3D(t);
  return (
    <div style={{position: 'absolute', inset: 0, opacity: vis}}>
      <ThreeCanvas
        linear
        width={1080}
        height={1920}
        style={{position: 'absolute', inset: 0}}
        shadows
        gl={{antialias: true, alpha: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.0, preserveDrawingBuffer: true}}
        camera={{fov: 30, position: [5, 2, 5], near: 0.1, far: 120}}
        onCreated={({gl}) => {
          gl.setClearColor(0x000000, 0);
          gl.shadowMap.enabled = true;
          gl.shadowMap.type = THREE.PCFSoftShadowMap;
        }}
      >
        <Env />
        <CameraRig t={t} />
        <Lights />
        <Road t={t} />
        <Runner t={t} />
      </ThreeCanvas>
    </div>
  );
};
export {scene, lerp};
