import React from 'react';
import {GcfVsEpisode, VoManifest} from '../Episode';
import SCRIPT from './script';
import VO from './vo.json';

/** GCF VS · Ep 1 — SLOW vs BRISK WALK */
export const VsWalk: React.FC = () => <GcfVsEpisode s={SCRIPT} vo={VO as VoManifest} />;
export {SCRIPT as VS_WALK};
