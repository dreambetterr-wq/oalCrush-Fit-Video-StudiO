import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {SplitStage} from '../../engine/SplitStage';
import {KitCoach} from './KitCoach';
import {BEIGE} from './matchCut';
import {TYPES, TypeId} from './types';

const IDS: TypeId[] = ['worm', 'nodder', 'mountain', 'half'];
/** QC: the four wrong-form push-ups side by side (2×2), side view from the coach's right */
export const PoseLab: React.FC = () => {
  const t = useCurrentFrame() / useVideoConfig().fps;
  const panels = IDS.map((id, i) => {
    const lane: [number, number, number] = [0, 0, i * 40];
    return {rect: {x: (i % 2) * 540, y: Math.floor(i / 2) * 960, w: 540, h: 960}, lane, camera: {position: [-6.2, 0.9, 0.75] as [number, number, number], target: [0, 0.35, 0.75] as [number, number, number], fov: 34}};
  });
  return (
    <AbsoluteFill style={{background: BEIGE}}>
      <SplitStage background={BEIGE} fog={[30, 60]} panels={panels}>
        <hemisphereLight args={['#fff8ee', '#cbb89a', 0.9]} />
        <directionalLight position={[-2.5, 4, 2.5]} intensity={2.2} />
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[400, 400]} />
          <meshStandardMaterial color={BEIGE} roughness={0.95} />
        </mesh>
        {IDS.map((id, i) => (
          <KitCoach key={id} position={[0, 0, i * 40]} shirt={TYPES[id].shirt ?? undefined} face={TYPES[id].face} pose={(rig) => TYPES[id].pose!(rig, t)} />
        ))}
      </SplitStage>
    </AbsoluteFill>
  );
};
