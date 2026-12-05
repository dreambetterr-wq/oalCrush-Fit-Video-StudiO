import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import React, {useLayoutEffect} from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import * as THREE from 'three';
import {face} from '../coach/face';
import {PoseCoach} from '../reels/which-one/PoseCoach';
import {BAR_Y} from '../reels/which-one/pullup';

/** Fat body check (compare with assets/ref/fat-body.jpg). 0: standing front · 1: standing side · 2: face · 3: hanging on the bar · 4: sitting */
const VIEWS = [
  {pos: [0.9, 1.05, 3.9], look: [0, 0.98, 0]},
  {pos: [3.9, 1.05, 0], look: [0, 0.98, 0]},
  {pos: [0, 1.75, 1.1], look: [0, 1.75, 0]},
  {pos: [0, 1.55, 3.4], look: [0, 1.55, 0]},
  {pos: [0.4, 0.75, 3.2], look: [0, 0.55, 0.5]},
] as const;
const Cam: React.FC<{v: number}> = ({v}) => {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  useLayoutEffect(() => {
    const V = VIEWS[v];
    camera.fov = 34;
    camera.position.set(...(V.pos as [number, number, number]));
    camera.lookAt(...(V.look as [number, number, number]));
    camera.updateProjectionMatrix();
  });
  return null;
};
const TIRED = face({chub: 1, lid: 0.45, brow: 0.1, tilt: -0.55, smile: -0.45, mouth: 0.08, open: 0.95, sweat: 0.5});
export const FatLab: React.FC<{fat: number; yellow?: boolean}> = ({fat, yellow = false}) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: 'linear-gradient(#e4e7ee, #c9cdd6)'}}>
      <ThreeCanvas width={1080} height={1920} gl={{antialias: true, toneMapping: THREE.ACESFilmicToneMapping, preserveDrawingBuffer: true}} camera={{fov: 34, position: [0, 1.5, 3.4]}}>
        <Cam v={f} />
        <hemisphereLight args={['#c9d6ff', '#4a4a66', 0.8]} />
        <directionalLight position={[-3, 6, 4]} intensity={2.2} color="#fff2dc" />
        <directionalLight position={[2, 3, 9]} intensity={0.5} />
        {f === 3 && <mesh position={[0, BAR_Y, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.019, 0.019, 1.6, 16]} />
          <meshStandardMaterial color="#222" metalness={0.6} roughness={0.4} />
        </mesh>}
        <PoseCoach
          accent={yellow ? '#FFD23F' : '#3FA9FF'}
          rim={0.7}
          rimClothes={false}
          position={[0, 0, 0]}
          rotationY={0}
          pose={(rig) => (f === 3 ? rig.pullUp({k: 0.9, bar: BAR_Y, swing: 0, kick: 0, time: 0}) : f === 4 ? rig.sitTired(0, 0, new THREE.Vector3(0, 0.12, 0.5)) : rig.standIdle(0))}
          shirt={yellow ? '#FFD23F' : '#121318'}
          logo={yellow ? undefined : 'reel-05/goalcrush-logo.png'}
          logoW={0.155}
          face={TIRED}
          fat={fat}
        />
      </ThreeCanvas>
    </AbsoluteFill>
  );
};
