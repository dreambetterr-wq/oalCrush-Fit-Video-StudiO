import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import * as THREE from 'three';
import {face} from '../coach/face';
import {Panel, SplitStage} from '../engine/SplitStage';
import {PoseCoach} from '../reels/which-one/PoseCoach';
import {Chair, Phone} from '../reels/which-one/ReelWhichOne';

/** TOMORROW's hands on the chair: phone hold, knee, wave, "Tomorrow!", stretch, sleep (QC). */
const STATES = [{}, {wave: 1}, {raise: 1}, {laugh: 1}, {stretch: 1}, {sleep: 1}];
export const HandLab: React.FC<{zoom?: number; test?: boolean; cams?: {position: [number, number, number]; target: [number, number, number]; fov: number}[]; state?: number}> = ({zoom = 1, test = false, cams, state = 0}) => {
  const frame = useCurrentFrame();
  const t = frame / 30 + 0.3;
  const panels: Panel[] = cams
    ? cams.map((c, i) => ({rect: {x: (i % 2) * 540, y: Math.floor(i / 2) * 640, w: 540, h: 640}, camera: c, lane: [state * 3, 0, 0] as [number, number, number]}))
    : STATES.map((_, i) => ({
    rect: {x: (i % 2) * 540, y: Math.floor(i / 2) * 640, w: 540, h: 640},
    camera: zoom > 1 ? {position: [0.15, 1.3, 0.4 + 1.9 / zoom], target: [0, 0.82, 0.35], fov: 34} : {position: [0.25, 1.25, 2.1], target: [0, 1.0, 0.2], fov: 34},
    lane: [i * 3, 0, 0],
  }));
  if (test)
    return (
      <AbsoluteFill style={{background: '#333'}}>
        <SplitStage panels={[{rect: {x: 0, y: 0, w: 1080, h: 1920}, camera: {position: [0.9, 2.2, 1.6], target: [0, 1.2, 0.4], fov: 40}, lane: [0, 0, 0]}]} background="#3a3a3a">
          <hemisphereLight args={['#fff1dc', '#555', 1.1]} />
          <directionalLight position={[1.6, 5, 4.5]} intensity={2.2} />
          <PoseCoach accent="#A3A9B3" rim={0.3} position={[0, 0, 0]} rotationY={0} pose={(rig) => rig.palmTest()} />
        </SplitStage>
      </AbsoluteFill>
    );
  return (
    <AbsoluteFill style={{background: '#333'}}>
      <SplitStage panels={panels} background="#3a3a3a">
        <hemisphereLight args={['#fff1dc', '#555', 1.1]} />
        <directionalLight position={[1.6, 5, 4.5]} intensity={2.2} />
        {STATES.map((w, i) => {
          let phone: {pos: THREE.Vector3; quat: THREE.Quaternion} | null = null;
          return (
            <PoseCoach key={i} accent="#A3A9B3" rim={0.3} shirt="#565d6b" position={[i * 3, 0, 0]} rotationY={0} face={face({})} pose={(rig) => (phone = rig.sitChair(t, w))}>
              <Chair />
              <PhoneSlot get={() => phone} t={t} />
            </PoseCoach>
          );
        })}
      </SplitStage>
    </AbsoluteFill>
  );
};
const PhoneSlot: React.FC<{get: () => {pos: THREE.Vector3; quat: THREE.Quaternion} | null; t: number}> = ({get, t}) => {
  const p = get();
  return p ? <Phone pos={p.pos} quat={p.quat} t={t} night={0} /> : null;
};
