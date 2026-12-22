import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import * as THREE from 'three';
import {AnatomicalArm, OrbitRig} from '../science/AnatomicalArm';

/** dev: the anatomical arm at fixed poses / views (one per frame) for checking the anatomy */
const CASES = [
  {pose: {flex: 0, pron: 0}, cam: {az: 0, el: 5, dist: 150, target: [0, -30, 0] as [number, number, number], fov: 30}},
  {pose: {flex: 0, pron: 0}, cam: {az: 35, el: 10, dist: 85, target: [0, -14, 2] as [number, number, number], fov: 30}},
  {pose: {flex: 100, pron: 0}, cam: {az: 80, el: 5, dist: 120, target: [0, -26, 6] as [number, number, number], fov: 30}},
  {pose: {flex: 90, pron: 150}, cam: {az: 30, el: 35, dist: 110, target: [0, -30, 12] as [number, number, number], fov: 30}},
  {pose: {flex: 90, pron: 0}, cam: {az: 30, el: 35, dist: 110, target: [0, -30, 12] as [number, number, number], fov: 30}},
  {pose: {flex: 60, pron: 75}, cam: {az: 95, el: 8, dist: 115, target: [0, -28, 6] as [number, number, number], fov: 30}},
];
export const ArmTest: React.FC = () => {
  const c = CASES[useCurrentFrame() % CASES.length];
  return (
    <AbsoluteFill style={{background: '#0a0d16'}}>
      <ThreeCanvas width={1080} height={1920} gl={{antialias: true, alpha: true, toneMapping: THREE.ACESFilmicToneMapping, preserveDrawingBuffer: true}}>
        <OrbitRig cam={c.cam} />
        <ambientLight intensity={0.35} />
        <hemisphereLight args={['#dfe7ff', '#1a1410', 0.6]} />
        <directionalLight position={[40, 60, 80]} intensity={2.2} />
        <directionalLight position={[-60, 10, -40]} intensity={1.2} color="#8CF24A" />
        <directionalLight position={[60, -20, -50]} intensity={1.0} color="#E5322D" />
        <AnatomicalArm pose={c.pose} look={{biceps: 1, heads: 1, brachialis: frameLook(c), brachioradialis: frameLook(c), bicepsOpacity: 1, context: 0.9, palm: 1}} />
      </ThreeCanvas>
    </AbsoluteFill>
  );
};
const frameLook = (c: (typeof CASES)[number]) => (c.pose.pron === 75 ? 1 : 0);
