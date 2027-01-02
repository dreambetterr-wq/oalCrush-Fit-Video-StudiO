import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {MannequinDefsTall} from '../../mannequin2d/Mannequin2D';
import {FlatDefs} from '../curls/flat/Figures';
import {Defs, FLOOR, Room} from '../macro-test/MacroTest';
import {FLOOR_Y, LegExtension, MachineDefs} from './Machine';

/**
 * Leg extension, one athlete, one camera, no text. Upright: two reps; the
 * backrest tilts; leaning back: two reps; the backrest returns to frame 0.
 */
const FPS = 30;
export const LEG_EXTENSION_FRAMES = 16 * FPS;
const AT = {tilt: 6, back: 8, up: 14, end: 16};
const soft = (x: number) => { const k = Math.min(1, Math.max(0, x)); return k * k * k * (k * (6 * k - 15) + 10); };
const REP = 3;
/** knee angle: 110 bent .. 0 straight */
export const flexAt = (t: number) => {
  const u = t < AT.tilt ? t : t >= AT.back && t < AT.up ? t - AT.back : 0;
  const x = (u % REP) / REP;
  return 110 * (x < 0.46 ? 1 - soft((x - 0.03) / 0.4) : x < 0.5 ? 0 : soft((x - 0.5) / 0.47));
};
export const leanAt = (t: number) => 50 * (soft((t - AT.tilt - 0.1) / 1.75) - soft((t - AT.up - 0.1) / 1.8));

const S = 1.255; // px per unit
const HIP_X = 432, GROUND = 1480;

export const LegExtensionReel: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  return (
    <AbsoluteFill style={{backgroundColor: '#030504'}}>
      <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0}}>
        <defs>
          <MannequinDefsTall /><FlatDefs /><MachineDefs />
          <radialGradient id="lxHalo"><stop offset="0" stopColor="#1F8A58" stopOpacity="0.5" /><stop offset="0.55" stopColor="#125437" stopOpacity="0.26" /><stop offset="1" stopColor="#0B2E1E" stopOpacity="0" /></radialGradient>
          <radialGradient id="lxPool"><stop offset="0" stopColor="#2F8A5E" stopOpacity="0.62" /><stop offset="1" stopColor="#2F8A5E" stopOpacity="0" /></radialGradient>
          <radialGradient id="lxShade"><stop offset="0" stopColor="#000" stopOpacity="0.85" /><stop offset="1" stopColor="#000" stopOpacity="0" /></radialGradient>
          <linearGradient id="lxDark" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#030A06" /><stop offset="0.9" stopColor="#030A06" /><stop offset="1" stopColor="#030A06" stopOpacity="0" /></linearGradient>
        </defs>
        <Defs />
        <g transform={`translate(540 ${GROUND}) scale(1.15) translate(-540 ${-FLOOR})`}><Room rack={false} /></g>
        <rect width={1080} height={606} fill="url(#lxDark)" />
        <g transform={`translate(${HIP_X} ${GROUND - FLOOR_Y * S}) scale(${S})`}>
          <ellipse cx={60} cy={-20} rx={440} ry={330} fill="url(#lxHalo)" />
          <ellipse cx={0} cy={238} rx={420} ry={26} fill="url(#lxPool)" /><ellipse cx={-10} cy={234} rx={330} ry={10} fill="url(#lxShade)" />
          <LegExtension lean={leanAt(t)} flex={flexAt(t)} breath={1.2 * Math.sin((2 * Math.PI * t) / 4)} />
        </g>
      </svg>
    </AbsoluteFill>
  );
};
