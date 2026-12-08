/**
 * Reel #10 v2 3D layer: ONE GoalCrush mannequin, seen from the front, running (later walking) toward the
 * camera on a dark road (treadmill: he stays in place, the road streams away behind him at his speed).
 * The camera only moves along one straight line (zoom in / zoom out). During the zoom-out km posts rise
 * along the road; in the drink beat a 2.9 km stretch of road lights up lime behind him.
 */
import {useFrame, useThree} from '@react-three/fiber';
import {ThreeCanvas} from '@remotion/three';
import React, {useLayoutEffect, useMemo} from 'react';
import * as THREE from 'three';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {mixGait, RUN, WALK_3MPH} from '../../coach/gait';
import {setupRig} from '../reel06/Reel06';
import {PoseCoach} from '../which-one/PoseCoach';
import {ACC, bez, C, E, EMPH, IN, INOUT, lerp, lin, OUT, S, scene, smooth, w, WALK_IN, WALK_OUT} from './story';

/** settle with a small overshoot */
const BOUNCE = bez(0.175, 0.885, 0.32, 1.275);
/** camera distance eased in log space: a pull-back / push-in reads at an even speed on screen */
const dolly = (a: number, b: number, k: number) => Math.exp(lerp(Math.log(a), Math.log(b), INOUT(k)));
/** the pull-back lands with the 110 km counter, 0.5 s before "110" is said */
export const Z_OUT = [E(5) + 0.05, w(6, '110') - 0.55] as const;
export const Z_IN = [S(7) - 0.1, S(7) + 0.6] as const;

const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** 0 = run, 1 = walk */
export const walkK = (t: number) => smooth(lin(t, WALK_IN[0], WALK_IN[1])) * (1 - smooth(lin(t, WALK_OUT[0], WALK_OUT[1])));
/** integrate gait phase and distance so the run ↔ walk blend never jumps */
const integrate = (t: number) => {
  let phase = 0, dist = 0;
  const dt = 1 / 60;
  for (let u = 0; u < t; u += dt) {
    const h = Math.min(dt, t - u);
    const k = walkK(u + h / 2);
    phase += h / lerp(RUN.period, WALK_3MPH.period, k);
    dist += h * lerp(RUN.speed, WALK_3MPH.speed, k);
  }
  return {phase, dist};
};

// ── camera: one straight line from the front (slightly above), only the distance changes ──
const DIR = v3(1, 0.3, 0).normalize();
const TARGET = v3(0, 1.5, 0);
export const camDist = (t: number) => {
  const loop = scene('loop');
  if (t < loop.start) return 10;
  if (t < Z_OUT[0]) return dolly(10, 7.5, lin(t, loop.start, S(4) - 0.2));
  if (t < Z_IN[0]) return dolly(7.5, 48, lin(t, Z_OUT[0], Z_OUT[1]));
  return dolly(48, 10, lin(t, Z_IN[0], Z_IN[1]));
};

const CameraRig: React.FC<{t: number}> = ({t}) => {
  const {camera, scene: sc} = useThree();
  const d = camDist(t);
  const place = () => {
    const cam = camera as THREE.PerspectiveCamera;
    cam.position.copy(TARGET).addScaledVector(DIR, d);
    cam.fov = 30;
    cam.near = 0.1;
    cam.far = 400;
    cam.lookAt(TARGET);
    cam.updateProjectionMatrix();
    sc.fog = new THREE.Fog(C.bg, d * 1.3, d * 4 + 12);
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
    return () => {
      env.dispose();
      pm.dispose();
    };
  }, [gl, sc]);
  return null;
};

const DASH = 2.4;
const POST_GAP = 7;
/** the road streams away behind him (−x) as he runs toward the camera (+x) */
const Road: React.FC<{t: number; dist: number}> = ({t, dist}) => {
  const off = dist % DASH;
  const dashes = useMemo(() => Array.from({length: 90}, (_, i) => i), []);
  // km posts: rise one after another during the zoom-out, sink again on the zoom back in
  const postsK = (i: number) => BOUNCE(lin(t, Z_OUT[0] + i * 0.1, Z_OUT[0] + i * 0.1 + 0.4)) * (1 - ACC(lin(t, Z_IN[0], Z_IN[0] + 0.3)));
  // the 2.9 km stretch of road, behind him, during the drink beat
  const stripK = EMPH(lin(t, E(8) + 0.05, E(8) + 0.65)) * (1 - ACC(lin(t, scene('drink').end - OUT, scene('drink').end)));
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0]} receiveShadow>
        <planeGeometry args={[60, 60]} />
        <shadowMaterial opacity={0.45} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-100, 0, 0]} receiveShadow>
        <planeGeometry args={[240, 2.6]} />
        <meshStandardMaterial color="#202226" roughness={0.95} />
      </mesh>
      {[-1.25, 1.25].map((z) => (
        <mesh key={z} rotation={[-Math.PI / 2, 0, 0]} position={[-100, 0.003, z]}>
          <planeGeometry args={[240, 0.06]} />
          <meshBasicMaterial color={C.lime} toneMapped={false} />
        </mesh>
      ))}
      {dashes.map((i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[8 - i * DASH - off, 0.003, 0]}>
          <planeGeometry args={[1.1, 0.06]} />
          <meshBasicMaterial color="#e8e8e8" transparent opacity={0.5} toneMapped={false} />
        </mesh>
      ))}
      {stripK > 0.001 ? (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-0.9 - 4.5 * stripK, 0.006, 0]}>
          <planeGeometry args={[9 * stripK, 1.6]} />
          <meshBasicMaterial color={C.lime} transparent opacity={0.28} toneMapped={false} />
        </mesh>
      ) : null}
      {Array.from({length: 12}, (_, i) => {
        const k = postsK(i);
        if (k <= 0.001) return null;
        const x = -POST_GAP * (i + 1);
        return [-1.7, 1.7].map((z) => (
          <group key={`${i}${z}`} position={[x, 0, z]} scale={[1, k, 1]}>
            <mesh position={[0, 0.9, 0]} castShadow>
              <boxGeometry args={[0.16, 1.8, 0.16]} />
              <meshStandardMaterial color="#3a3d42" roughness={0.6} />
            </mesh>
            <mesh position={[0, 1.86, 0]}>
              <boxGeometry args={[0.24, 0.16, 0.24]} />
              <meshBasicMaterial color={C.lime} toneMapped={false} />
            </mesh>
          </group>
        ));
      })}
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
        position={[5, 8, 3]}
        intensity={2.4}
        color="#fff6e8"
        target={target}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-camera-top={6}
        shadow-camera-bottom={-6}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />
      <directionalLight position={[-6, 3, -4]} intensity={1.5} color="#a9d3ff" />
    </>
  );
};

const Runner: React.FC<{t: number; phase: number}> = ({t, phase}) => {
  const k = walkK(t);
  const g = k <= 0 ? RUN : k >= 1 ? WALK_3MPH : mixGait(RUN, WALK_3MPH, k);
  return (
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
        rig.poseGait(phase * g.period, g, 0, 0);
        // runner's fists → relaxed walking hands
        for (const side of ['Left', 'Right'] as const) {
          rig.clampWrist(side, 12);
          const c = lerp(1.0, 0.35, k);
          rig.handShape(side, {curl: [c, c + 0.05, c + 0.1, c + 0.15], spread: 0.02 * k, thumb: lerp(0.45, 0.3, k), thumbAcross: lerp(0.5, 0.2, k)});
        }
      }}
    />
  );
};

/** 3D visibility: he fully leaves for the 30-drink grid (nothing of his scene stays on screen) */
export const vis3D = (t: number) => {
  const g = scene('grid');
  return Math.max(1 - ACC(lin(t, g.start - OUT, g.start)), EMPH(lin(t, g.end, g.end + IN))) * (t >= g.start && t < g.end ? 0 : 1);
};

export const Road3D: React.FC<{t: number}> = ({t}) => {
  const v = vis3D(t);
  const {phase, dist} = integrate(t);
  if (v <= 0.001) return null;
  return (
    <div style={{position: 'absolute', inset: 0, opacity: v}}>
      <ThreeCanvas
        linear
        width={1080}
        height={1920}
        style={{position: 'absolute', inset: 0}}
        shadows
        gl={{antialias: true, alpha: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.0, preserveDrawingBuffer: true}}
        camera={{fov: 30, position: [10, 4, 0], near: 0.1, far: 400}}
        onCreated={({gl}) => {
          gl.setClearColor(0x000000, 0);
          gl.shadowMap.enabled = true;
          gl.shadowMap.type = THREE.PCFSoftShadowMap;
        }}
      >
        <Env />
        <CameraRig t={t} />
        <Lights />
        <Road t={t} dist={dist} />
        <Runner t={t} phase={phase} />
      </ThreeCanvas>
    </div>
  );
};
export {w};
