import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import React, {useLayoutEffect} from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import * as THREE from 'three';
import {face} from '../coach/face';
import {PoseCoach} from '../reels/which-one/PoseCoach';
import {BAR_Y} from '../reels/which-one/pullup';

/** Fat body check. frame 0: front on the bar (like assets/ref/fat-on-bar.jpg) · 1: side · 2: face · 3: yellow tee */
const VIEWS = [
  {pos: [0, 1.55, 3.4], look: [0, 1.55, 0]},
  {pos: [3.4, 1.55, 0], look: [0, 1.55, 0]},
  {pos: [0, 2.62, 1.1], look: [0, 2.62, 0]},
  {pos: [0, 1.55, 3.4], look: [0, 1.55, 0]},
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
export const FatLab: React.FC<{fat: number}> = ({fat}) => {
  const f = useCurrentFrame();
  const yellow = f === 3;
  return (
    <AbsoluteFill style={{background: 'linear-gradient(#3b4a7a, #1b2238)'}}>
      <ThreeCanvas width={1080} height={1920} gl={{antialias: true, toneMapping: THREE.ACESFilmicToneMapping, preserveDrawingBuffer: true}} camera={{fov: 34, position: [0, 1.5, 3.4]}}>
        <Cam v={f} />
        <hemisphereLight args={['#c9d6ff', '#4a4a66', 0.8]} />
        <directionalLight position={[-3, 6, 4]} intensity={2.2} color="#fff2dc" />
        <directionalLight position={[2, 3, 9]} intensity={0.5} />
        <mesh position={[0, BAR_Y, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.019, 0.019, 1.6, 16]} />
          <meshStandardMaterial color="#222" metalness={0.6} roughness={0.4} />
        </mesh>
        <PoseCoach
          accent={yellow ? '#FFD23F' : '#3FA9FF'}
          rim={0.7}
          rimClothes={false}
          position={[0, 0, 0]}
          rotationY={0}
          pose={(rig) => rig.pullUp({k: 0.9, bar: BAR_Y, swing: 0, kick: 0, time: 0})}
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
