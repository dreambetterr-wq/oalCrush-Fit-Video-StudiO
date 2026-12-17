import React from 'react';
import {GcfEpisode, VoManifest} from '../../Episode';
import SCRIPT from './script';
import VO from './vo.json';

/** GoalCrush Fit · Pilot — SLOW vs BRISK WALK (master template) */
export const SlowVsBrisk: React.FC<{faceStyle?: 'cartoon' | 'subtle' | 'none'}> = ({faceStyle}) => <GcfEpisode e={SCRIPT} vo={VO as VoManifest} faceStyle={faceStyle} />;
export {SCRIPT as SLOW_VS_BRISK};
