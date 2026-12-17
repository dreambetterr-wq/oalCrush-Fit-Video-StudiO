import React from 'react';
import {AbsoluteFill} from 'remotion';
import {SplitStage} from '../../engine/SplitStage';
import {KitCoach} from './KitCoach';

export const BEIGE = '#EFE6D6';

/** QC still: the dressed coach standing, front 3/4 view, on the beige set. */
export const KitStill: React.FC<{clip: string; time: number; az: number}> = ({clip, time, az}) => {
  const dist = 4.4;
  return (
    <AbsoluteFill style={{background: BEIGE}}>
      <SplitStage background={BEIGE} fog={[30, 60]} panels={[{rect: {x: 0, y: 0, w: 1080, h: 1920}, lane: [0, 0, 0], camera: {position: [Math.sin(az) * dist, 1.15, Math.cos(az) * dist], target: [0, 0.98, 0], fov: 32}}]}>
        <hemisphereLight args={['#fff8ee', '#cbb89a', 0.9]} />
        <directionalLight position={[2.5, 4, 3.5]} intensity={2.2} castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-2} shadow-camera-right={2} shadow-camera-top={3} shadow-camera-bottom={-1} />
        <directionalLight position={[-3, 2, -2]} intensity={0.7} color="#fff1dc" />
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[40, 40]} />
          <meshStandardMaterial color={BEIGE} roughness={0.95} />
        </mesh>
        <KitCoach clip={clip} time={time} />
      </SplitStage>
    </AbsoluteFill>
  );
};
