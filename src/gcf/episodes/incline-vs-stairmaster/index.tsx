import React from 'react';
import {GcfEpisode, VoManifest} from '../../Episode';
import {DIAGNOSTIC, DIAGNOSTIC_RIAD} from './diagnostic';
import SCRIPT from './script';
import VO from './vo.json';

const NO_VO: VoManifest = {lines: []};

/** GCF VS · INCLINE WALK vs STAIRMASTER — the full reel (dark lab, V3 cast and machines) */
export const InclineVsStairmaster: React.FC<{faceStyle?: 'cartoon' | 'subtle' | 'none'; draft?: boolean}> = ({faceStyle, draft}) => <GcfEpisode e={SCRIPT} vo={VO as VoManifest} faceStyle={faceStyle} draft={draft} />;
export {SCRIPT as INCLINE_VS_STAIR};

/** GCF VS · INCLINE WALK vs STAIRMASTER — animation diagnostic (no graphics, no sound) */
export const InclineVsStairDiagnostic: React.FC<{faceStyle?: 'cartoon' | 'subtle' | 'none'; draft?: boolean}> = ({faceStyle, draft}) => <GcfEpisode e={DIAGNOSTIC} vo={NO_VO} faceStyle={faceStyle} draft={draft} />;
export {DIAGNOSTIC as INCLINE_VS_STAIR_DIAG};

const RIAD = DIAGNOSTIC_RIAD();
/** the same diagnostic in the Moroccan gym photo plate */
export const InclineVsStairRiad: React.FC<{faceStyle?: 'cartoon' | 'subtle' | 'none'; draft?: boolean}> = ({faceStyle, draft}) => <GcfEpisode e={RIAD} vo={NO_VO} faceStyle={faceStyle} draft={draft} />;
