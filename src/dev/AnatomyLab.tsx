import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {AnatomyFigure} from '../engine/AnatomyFigure';
import {useAnatomy} from '../engine/anatomy';
import {orbit} from '../engine/camera';
import {Stage} from '../engine/Stage';

/** Dev composition: inspect the generated anatomy from every angle / look. */
export const AnatomyLab: React.FC<{mode: 'sculpture' | 'hologram' | 'muscles' | 'xray'}> = ({mode}) => {
  const anatomy = useAnatomy();
  const frame = useCurrentFrame();
  const angle = (frame / 120) * Math.PI * 2;
  const look =
    mode === 'sculpture' ? {sculpture: 1} :
    mode === 'hologram' ? {hologram: 1, fatTint: 1, fat: 1} :
    mode === 'muscles' ? {muscles: 1, hologram: 0.5} :
    {hologram: 0.7, bones: 1, muscles: 0.0};
  return (
    <AbsoluteFill style={{background: '#000'}}>
      <Stage camera={{position: orbit([0, 0.95, 0], 3.1, angle, 1.1), target: [0, 0.92, 0], fov: 38}}>
        {anatomy ? <AnatomyFigure anatomy={anatomy} look={look} /> : null}
      </Stage>
    </AbsoluteFill>
  );
};
