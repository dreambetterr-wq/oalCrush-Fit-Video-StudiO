import React from 'react';
import {GcfEpisode, VoManifest} from '../../Episode';
import SCRIPT from './script';
import VO from './vo.json';

/** GoalCrush Fit · GCF VS Ep 3 — SITTING ALL DAY vs 5-MIN WALK BREAKS (short, music only; voice-over added later) */
export const SittingVsWalkBreaks: React.FC<{faceStyle?: 'cartoon' | 'subtle' | 'none'; draft?: boolean}> = ({faceStyle, draft}) => <GcfEpisode e={SCRIPT} vo={VO as VoManifest} faceStyle={faceStyle} draft={draft} />;
export {SCRIPT as SITTING_VS_WALK};
