import type {TransitionPresentation, TransitionPresentationComponentProps} from '@remotion/transitions';
import React from 'react';
import {AbsoluteFill} from 'remotion';
import {ease} from '../engine/timeline';

/**
 * "Push-through" cinematic dissolve: the outgoing shot accelerates toward the
 * lens and dissolves to light while the incoming shot settles back from a
 * slight over-scale. Reads like a continuous camera move between scenes.
 */
type Props = {intensity?: number};

const PushThrough: React.FC<TransitionPresentationComponentProps<Props>> = ({children, presentationDirection, presentationProgress, passedProps}) => {
  const k = passedProps.intensity ?? 1;
  const p = presentationProgress;
  if (presentationDirection === 'exiting') {
    const e = ease('power2.in')(p);
    return (
      <AbsoluteFill style={{transform: `scale(${1 + 0.18 * e * k})`, opacity: 1 - ease('power1.in')(p), filter: `brightness(${1 + 0.8 * e}) blur(${6 * e * k}px)`}}>
        {children}
      </AbsoluteFill>
    );
  }
  const e = ease('power3.out')(p);
  return (
    <AbsoluteFill style={{transform: `scale(${1.08 - 0.08 * e})`, opacity: ease('power1.out')(p), filter: `blur(${(1 - e) * 8 * k}px)`}}>
      {children}
    </AbsoluteFill>
  );
};

export const pushThrough = (props: Props = {}): TransitionPresentation<Props> => ({component: PushThrough, props});
