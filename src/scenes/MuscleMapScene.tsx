import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {format} from '../brand/theme';
import {Callout} from '../components/Callout';
import {Captions} from '../components/Captions';
import {StatCard} from '../components/Diagrams';
import {Headline} from '../components/Typography';
import {AnatomyFigure} from '../engine/AnatomyFigure';
import {useAnatomy} from '../engine/anatomy';
import {CameraState, heroFrame} from '../engine/camera';
import {Stage} from '../engine/Stage';
import {progress, track} from '../engine/timeline';
import type {SceneOf} from '../videos/schema';

/**
 * 02 — Muscular system. The skin dissolves while a scan front "paints" the
 * muscle layer top-to-bottom; callouts lock onto real 3D anchors.
 */
export const MuscleMapScene: React.FC<{scene: SceneOf<'muscleMap'>}> = ({scene}) => {
  const frame = useCurrentFrame();
  const anatomy = useAnatomy();
  const D = scene.durationInFrames;

  const angle = track([{at: 0, value: 0.2}, {at: D, value: -0.22, ease: 'sine.inOut'}], frame);
  const camera: CameraState = heroFrame(angle, track([{at: 0, value: 0}, {at: D, value: 0.6}], frame));

  const reveal = track([{at: 6, value: 1.85}, {at: 70, value: -0.05, ease: 'power2.inOut'}, {at: 71, value: -10}], frame);
  const sculpt = 1 - progress(frame, 0, 40);
  const muscles = progress(frame, 4, 20);
  // subtle "breathing" activation shimmer across the whole system
  const shimmer = 0.06 + 0.05 * Math.sin(frame * 0.12);

  return (
    <AbsoluteFill>
      <Stage camera={camera}>
        {anatomy ? (
          <AnatomyFigure
            anatomy={anatomy}
            look={{sculpture: sculpt, muscles, hologram: 0.35, revealY: reveal, grid: 0.3, activation: {chest: shimmer, core: shimmer}}}
          />
        ) : null}
      </Stage>
      {anatomy
        ? scene.callouts.map((c) => {
            const m = anatomy.muscleById[c.muscle];
            if (!m) return null;
            const anchor: [number, number, number] = c.side === 'left' ? [-m.meta.anchor[0], m.meta.anchor[1], m.meta.anchor[2]] : m.meta.anchor;
            return <Callout key={c.muscle} camera={camera} spec={{...c, anchor}} />;
          })
        : null}
      <AbsoluteFill style={{top: format.safe.top + 50, alignItems: 'center'}}>
        <Headline text={scene.headline} start={6} size={84} end={D} />
      </AbsoluteFill>
      <div style={{position: 'absolute', right: format.safe.side, bottom: 610}}>
        <StatCard {...scene.stat} start={120} end={D} size={96} style={{width: 420}} />
      </div>
      <Captions cues={scene.captions} />
    </AbsoluteFill>
  );
};
