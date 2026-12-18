import React from 'react';
import {GcfEpisode, VoManifest} from '../../Episode';
import SCRIPT from './script';
import VO from './vo.json';

/** GoalCrush Fit · GCF VS Ep 2 — 12-3-30 vs RUNNING (short, text-only) */
export const Run12330: React.FC<{faceStyle?: 'cartoon' | 'subtle' | 'none'; draft?: boolean}> = ({faceStyle, draft}) => <GcfEpisode e={SCRIPT} vo={VO as VoManifest} faceStyle={faceStyle} draft={draft} />;
export {SCRIPT as RUN_12330};
