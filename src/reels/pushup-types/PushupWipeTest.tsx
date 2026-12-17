import React from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import {MatchCutShot, TEST_CFG} from './matchCut';

/**
 * 4 s push-up test (1080×1920, beige), approved: wide side view → 1.5 s push-in on the right elbow → iris at the matched
 * elbow angle (rising, ~93°) → the time-remapped AI anatomy card with Triceps / Elbow / Forearm labels.
 */
export const PushupWipeTest: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  return <MatchCutShot c={TEST_CFG} t={frame / fps} />;
};
