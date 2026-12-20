import React from 'react';
import {GcfEpisode, VoManifest} from '../../Episode';
import {DIAGNOSTIC, DIAGNOSTIC_RIAD} from './diagnostic';

const NO_VO: VoManifest = {lines: []};

/** GCF VS · INCLINE WALK vs STAIRMASTER — animation diagnostic (no graphics, no sound) */
export const InclineVsStairDiagnostic: React.FC<{faceStyle?: 'cartoon' | 'subtle' | 'none'; draft?: boolean}> = ({faceStyle, draft}) => <GcfEpisode e={DIAGNOSTIC} vo={NO_VO} faceStyle={faceStyle} draft={draft} />;
export {DIAGNOSTIC as INCLINE_VS_STAIR_DIAG};

const RIAD = DIAGNOSTIC_RIAD();
/** the same diagnostic in the Moroccan gym photo plate */
export const InclineVsStairRiad: React.FC<{faceStyle?: 'cartoon' | 'subtle' | 'none'; draft?: boolean}> = ({faceStyle, draft}) => <GcfEpisode e={RIAD} vo={NO_VO} faceStyle={faceStyle} draft={draft} />;
