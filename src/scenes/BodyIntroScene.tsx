import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {format} from '../brand/theme';
import {Captions} from '../components/Captions';
import {Headline, Kicker} from '../components/Typography';
import {AnatomyFigure} from '../engine/AnatomyFigure';
import {useAnatomy} from '../engine/anatomy';
import {CameraState, orbit} from '../engine/camera';
import {Stage} from '../engine/Stage';
import {progress, track} from '../engine/timeline';
import type {SceneOf} from '../videos/schema';

/**
 * 01 — Opening. The sculpted body emerges from darkness under light shafts;
 * the camera cranes down from a close, high angle to a heroic full-body
 * orbit; a holographic scan sweeps the figure as the question lands.
 */
export const BodyIntroScene: React.FC<{scene: SceneOf<'bodyIntro'>}> = ({scene}) => {
  const frame = useCurrentFrame();
  const anatomy = useAnatomy();
  const D = scene.durationInFrames;

  const angle = track([{at: 0, value: -1.05}, {at: 120, value: -0.28, ease: 'power3.inOut'}, {at: D, value: 0.18, ease: 'none'}], frame);
  const radius = track([{at: 0, value: 1.5}, {at: 120, value: 6.4, ease: 'power3.inOut'}, {at: D, value: 6.7, ease: 'none'}], frame);
  const height = track([{at: 0, value: 1.75}, {at: 120, value: 1.3, ease: 'power3.inOut'}], frame);
  const targetY = track([{at: 0, value: 1.48}, {at: 120, value: 1.06, ease: 'power3.inOut'}], frame);
  const camera: CameraState = {
    position: orbit([0, 0, 0], radius, angle, height),
    target: [0, targetY, 0],
    fov: track([{at: 0, value: 30}, {at: 120, value: 30}], frame),
  };

  const emerge = progress(frame, 0, 50, 'power2.out');
  const scanY = track([{at: 120, value: 1.95}, {at: 200, value: -0.1, ease: 'power1.inOut'}], frame);
  const holo = progress(frame, 115, 135) * (1 - progress(frame, 195, D));

  return (
    <AbsoluteFill>
      <Stage camera={camera}>
        {anatomy ? (
          <AnatomyFigure anatomy={anatomy} rotationY={frame * 0.0025} look={{sculpture: emerge, hologram: holo * 0.55, scanY, grid: 0.5}} />
        ) : null}
      </Stage>
      <AbsoluteFill style={{top: format.safe.top + 60, alignItems: 'center'}}>
        <Kicker text={scene.kicker} start={18} />
        <div style={{height: 26}} />
        <Headline text={scene.headline} start={26} size={96} stagger={4} />
      </AbsoluteFill>
      <Captions cues={scene.captions} />
    </AbsoluteFill>
  );
};
