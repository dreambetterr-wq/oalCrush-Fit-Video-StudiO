/**
 * GoalCrush Math 3D layer: the E01 mannequin running on the E01 road (dark asphalt, neon-lime edges).
 * He runs in place (treadmill): the road streams past at his running speed. New for the series: the
 * camera travels — front → push-in → orbit to his side → behind him → big pull-back for the reveal (km
 * posts rise along the road) → back to the opening shot, so the last frame loops into frame 0.
 */
import {useFrame, useThree} from '@react-three/fiber';
import {ThreeCanvas} from '@remotion/three';
import React, {useLayoutEffect, useMemo} from 'react';
import * as THREE from 'three';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {RUN} from '../../coach/gait';
import {setupRig} from '../reel06/Reel06';
import {PoseCoach} from '../which-one/PoseCoach';
import {ACC, bez, C, EMPH, INOUT, lerp, lin} from '../reel10v2/story';
import {B as B29, type Beats, SECONDS as S29} from './episodes';

const BOUNCE = bez(0.175, 0.885, 0.32, 1.275);
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const TARGET = v3(0, 1.4, 0);

/** camera keys: time, distance, azimuth (deg, 0 = in front of him, 90 = his left side, 180 = behind), height */
type Key = [number, number, number, number];
const keys = (B: Beats, SECONDS: number): Key[] => [
  [0, 10, 0, 0.3],
  [B.kcal, 9.2, 0, 0.3],
  [B.run - 0.2, 7.4, -18, 0.26],
  [B.run + (B.reveal - B.run) * 0.5, 8.6, 62, 0.18], // his side: the road streams past
  [B.reveal - 0.3, 10, 150, 0.32], // behind him, the road ahead
  [B.reveal + 1.6, 46, 12, 0.55], // the reveal: pull way back, the km posts behind him
  [B.twist - 0.4, 40, 4, 0.5],
  [B.twist + 0.9, 14, 0, 0.32],
  [B.tease, 13, 0, 0.3],
  [SECONDS, 10, 0, 0.3], // = frame 0 (loop)
];
export const camAt = (t: number, B: Beats = B29, SECONDS = S29) => {
  const KEYS = keys(B, SECONDS);
  let i = 0;
  while (i < KEYS.length - 2 && t >= KEYS[i + 1][0]) i++;
  const [ta, da, aa, ha] = KEYS[i];
  const [tb, db, ab, hb] = KEYS[i + 1];
  const k = INOUT(lin(t, ta, tb));
  // distance eased in log space so a big pull-back reads at an even speed
  return {d: Math.exp(lerp(Math.log(da), Math.log(db), k)), a: lerp(aa, ab, k), h: lerp(ha, hb, k)};
};

export type Cam = {d: number; a: number; h: number};
const CameraRig: React.FC<{t: number; B: Beats; S: number; cam?: Cam}> = ({t, B, S, cam: fixed}) => {
  const {camera, scene: sc} = useThree();
  const place = () => {
    const {d, a, h} = fixed ?? camAt(t, B, S);
    const r = (a * Math.PI) / 180;
    const dir = v3(Math.cos(r), h, -Math.sin(r)).normalize();
    const cam = camera as THREE.PerspectiveCamera;
    cam.position.copy(TARGET).addScaledVector(dir, d);
    cam.fov = 30;
    cam.near = 0.1;
    cam.far = 500;
    cam.lookAt(TARGET);
    cam.updateProjectionMatrix();
    sc.fog = new THREE.Fog(C.bg, d * 1.3, d * 4 + 14);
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
/** posts: one per km (rounded up), rising one after another with the reveal */
const Road: React.FC<{t: number; km: number; B: Beats; accent: string; postT?: number}> = ({t, km, B, accent, postT}) => {
  const pt = postT ?? t;
  const dist = t * RUN.speed;
  const off = dist % DASH;
  const dashes = useMemo(() => Array.from({length: 170}, (_, i) => i), []);
  const n = Math.ceil(km - 1e-6);
  const gap = Math.min(7, 84 / n);
  const r0 = B.reveal + 0.15;
  const postsK = (i: number) => BOUNCE(lin(pt, r0 + (i * 1.2) / n, r0 + (i * 1.2) / n + 0.4)) * (1 - ACC(lin(pt, B.twist + 0.2, B.twist + 0.6)));
  // the distance lights up lime behind him at the reveal
  const stripK = EMPH(lin(pt, r0, r0 + 1.4)) * (1 - ACC(lin(pt, B.twist + 0.2, B.twist + 0.6)));
  const len = n * gap;
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0]} receiveShadow>
        <planeGeometry args={[60, 60]} />
        <shadowMaterial opacity={0.45} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-60, 0, 0]} receiveShadow>
        <planeGeometry args={[360, 2.6]} />
        <meshStandardMaterial color="#202226" roughness={0.95} />
      </mesh>
      {[-1.25, 1.25].map((z) => (
        <mesh key={z} rotation={[-Math.PI / 2, 0, 0]} position={[-60, 0.003, z]}>
          <planeGeometry args={[360, 0.06]} />
          <meshBasicMaterial color={accent} toneMapped={false} />
        </mesh>
      ))}
      {dashes.map((i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[110 - i * DASH - off, 0.003, 0]}>
          <planeGeometry args={[1.1, 0.06]} />
          <meshBasicMaterial color="#e8e8e8" transparent opacity={0.5} toneMapped={false} />
        </mesh>
      ))}
      {stripK > 0.001 ? (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-0.6 - (len * stripK) / 2, 0.006, 0]}>
          <planeGeometry args={[len * stripK, 1.6]} />
          <meshBasicMaterial color={accent} transparent opacity={0.3} toneMapped={false} />
        </mesh>
      ) : null}
      {Array.from({length: n}, (_, i) => {
        const k = postsK(i);
        if (k <= 0.001) return null;
        const x = -gap * (i + 1);
        return [-1.7, 1.7].map((z) => (
          <group key={`${i}${z}`} position={[x, 0, z]} scale={[1, k, 1]}>
            <mesh position={[0, 0.9, 0]} castShadow>
              <boxGeometry args={[0.16, 1.8, 0.16]} />
              <meshStandardMaterial color="#3a3d42" roughness={0.6} />
            </mesh>
            <mesh position={[0, 1.86, 0]}>
              <boxGeometry args={[0.24, 0.16, 0.24]} />
              <meshBasicMaterial color={accent} toneMapped={false} />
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

/** the E01 runner (same shirt, shorts, logo, gait) */
const Runner: React.FC<{t: number; accent: string}> = ({t, accent}) => (
  <PoseCoach
    accent={accent}
    rim={0.55}
    rimClothes={false}
    position={[0, 0, 0]}
    shirt="#16171b"
    shorts={{color: '#2a2c31', band: '#4a4e56'}}
    logo="reel-05/goalcrush-logo.png"
    logoW={0.15}
    pose={(rig) => {
      setupRig(rig, 0);
      // + 0.31 period: frame 0 is mid-stride (already moving, never a standing pose)
      rig.poseGait((t / RUN.period + 0.31) * RUN.period, RUN, 0, 0);
      for (const side of ['Left', 'Right'] as const) {
        rig.clampWrist(side, 12);
        rig.handShape(side, {curl: [1.0, 1.05, 1.1, 1.15], spread: 0, thumb: 0.45, thumbAcross: 0.5});
      }
    }}
  />
);

/** the 3D steps back (dims) while the twist and the tease are read */
export const dim3D = (t: number, B: Beats = B29, SECONDS = S29) => 1 - 0.62 * EMPH(lin(t, B.twist, B.twist + 0.5)) * (1 - EMPH(lin(t, SECONDS - 1.2, SECONDS - 0.2)));

/** cam: a fixed camera (the template's beat-cut angles) instead of the series' camera path; accent: lime tone */
export const Track3D: React.FC<{t: number; km: number; B?: Beats; S?: number; cam?: Cam; accent?: string; postT?: number}> = ({t, km, B = B29, S = S29, cam, accent = C.lime, postT}) => (
  <div style={{position: 'absolute', inset: 0, opacity: dim3D(t, B, S)}}>
    <ThreeCanvas
      linear
      width={1080}
      height={1920}
      style={{position: 'absolute', inset: 0}}
      shadows
      gl={{antialias: true, alpha: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.0, preserveDrawingBuffer: true}}
      camera={{fov: 30, position: [10, 4, 0], near: 0.1, far: 500}}
      onCreated={({gl}) => {
        gl.setClearColor(0x000000, 0);
        gl.shadowMap.enabled = true;
        gl.shadowMap.type = THREE.PCFSoftShadowMap;
      }}
    >
      <Env />
      <CameraRig t={t} B={B} S={S} cam={cam} />
      <Lights />
      <Road t={t} km={km} B={B} accent={accent} postT={postT} />
      <Runner t={t} accent={accent} />
    </ThreeCanvas>
  </div>
);
