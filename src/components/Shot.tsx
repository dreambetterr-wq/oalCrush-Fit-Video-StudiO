import React from 'react';
import {AbsoluteFill, Sequence, useCurrentFrame} from 'remotion';
import {clamp01} from '../engine/timeline';

/**
 * A shot inside a scene: mounts its own 3D canvas only while on screen and
 * cross-dissolves with the neighbouring shot (fadeIn/fadeOut frames).
 */
export const Shot: React.FC<{from: number; to: number; fadeIn?: number; fadeOut?: number; children: React.ReactNode}> = ({from, to, fadeIn = 10, fadeOut = 10, children}) => (
  <Sequence from={from} durationInFrames={to - from} layout="none">
    <ShotFade length={to - from} fadeIn={fadeIn} fadeOut={fadeOut}>
      {children}
    </ShotFade>
  </Sequence>
);

const ShotFade: React.FC<{length: number; fadeIn: number; fadeOut: number; children: React.ReactNode}> = ({length, fadeIn, fadeOut, children}) => {
  const f = useCurrentFrame();
  const o = Math.min(fadeIn ? clamp01(f / fadeIn) : 1, fadeOut ? clamp01((length - f) / fadeOut) : 1);
  return <AbsoluteFill style={{opacity: o}}>{children}</AbsoluteFill>;
};
