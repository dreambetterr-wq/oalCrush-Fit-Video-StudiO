import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {face} from '../coach/face';
import {Panel, SplitStage} from '../engine/SplitStage';
import {PoseCoach} from '../reels/which-one/PoseCoach';

/** Face decal check: four expressions, head close-ups (+ one full body). */
const EXPR = [
  face({lid: 0.45, smile: 0.7, smirk: 0.6, lookX: -0.6, brow: 0.2, tilt: 0.1}),
  face({tilt: 1, open: 0.8, teeth: 1, smile: -0.6, brow: -0.3}),
  face({open: 1.45, brow: 1, mouth: 0.8, wide: 0.6, smile: -0.2}),
  face({happy: 1, mouth: 0.75, smile: 1, blush: 1}),
];
export const FaceLab: React.FC = () => {
  const frame = useCurrentFrame();
  const panels: Panel[] = EXPR.map((_, i) => ({
    rect: {x: (i % 2) * 540, y: Math.floor(i / 2) * 960, w: 540, h: 960},
    camera: i === 3 ? {position: [0.4, 1.3, 3.6], target: [0, 1.1, 0], fov: 34} : {position: [0.12 * (i - 1), 1.62, 0.75], target: [0, 1.6, 0], fov: 30},
    lane: [i * 3, 0, 0],
  }));
  return (
    <AbsoluteFill style={{background: '#333'}}>
      <SplitStage panels={panels} background="#3a3a3a">
        <hemisphereLight args={['#fff1dc', '#555', 1.1]} />
        <directionalLight position={[1.6, 5, 4.5]} intensity={2.2} />
        {EXPR.map((f, i) => (
          <PoseCoach key={i} accent="#3D7BFF" rim={0.3} position={[i * 3, 0, 0]} rotationY={0} face={f} pose={(rig) => rig.standIdle(frame / 30)} />
        ))}
      </SplitStage>
    </AbsoluteFill>
  );
};
