import React from 'react';
import {staticFile} from 'remotion';
import {ART, C, SHIN_ROUND, SHORTS_HEM, SHORTS_LEG} from '../../mannequin2d/Mannequin2D';
import {STAND, standAt} from './fields';
import {squat} from './Squat';

/**
 * The legs of the flat mannequin from the front, standing. Same thigh, shin,
 * knee and shorts shapes as the side view: the front of the limb (+x) points
 * to the outside here. Origin: the floor between the feet, which never move.
 */
const rad = Math.PI / 180;
const HIP = 47, FOOT = 92;
const VOL = 'url(#m2d-vol)', VOL_S = 'url(#m2d-vol-s)';
const PELVIS = 'M-71 -58 C-30 -51 30 -51 71 -58 C84 -43 95 -22 98 8 C99 20 60 30 47 34 C30 40 10 44 0 44 C-10 44 -30 40 -47 34 C-60 30 -99 24 -98 8 C-95 -22 -84 -43 -71 -58 Z';
const BAND = 'M-71 -59 C-30 -52 30 -52 71 -59 C74 -54 77 -48 80 -42 C36 -33 -36 -33 -80 -42 C-77 -48 -74 -54 -71 -59 Z';
const BELLY = 'M-72 -40 C-69 -62 -64 -84 -64 -108 C-64 -134 -70 -160 -76 -190 L76 -190 C70 -160 64 -134 64 -108 C64 -84 69 -62 72 -40 Z';

export const FrontLegs: React.FC<{knee: number; pulse: number}> = ({knee, pulse}) => {
  const s = squat(knee);
  const b = Math.cos(s.shin * rad); // the shin tilts toward the viewer
  const ankle = {x: FOOT, y: -30};
  const hip = {x: HIP, y: s.hip.y};
  const k0 = {y: ankle.y - 180 * b, x: 72 + 26 * Math.sin(s.thigh * rad)}; // knees open a little, over the toes
  const bone = (p: {x: number; y: number}, q: {x: number; y: number}, len: number) => `translate(${p.x} ${p.y}) rotate(${-Math.atan2(q.x - p.x, q.y - p.y) / rad}) scale(1 ${Math.hypot(q.x - p.x, q.y - p.y) / len})`;
  const thigh = bone(hip, k0, 186), shin = bone(k0, ankle, 180);
  const both = (f: () => React.ReactNode) => [-1, 1].map((m) => <g key={m} transform={`scale(${m} 1)`}>{f()}</g>);
  const look = {filter: `brightness(${1.02 + 0.34 * pulse}) saturate(${1 + 0.2 * pulse})`};
  return (
    <g>
      <g filter={VOL}>{both(() => <g transform={shin}><path d={SHIN_ROUND} fill={C.body} /><path d={ART.shinShade} fill={C.shade} opacity={0.45} /></g>)}</g>
      <g filter={VOL_S}>{both(() => (
        <g transform={`translate(${ankle.x} ${ankle.y})`}>
          <path d="M-19 -21 C-24 -22 -26 -18 -27 -12 C-30 0 -32 12 -30 24 L50 24 C53 9 45 0 35 -6 C28 -10 25 -15 23 -20 C20 -25 17 -23 14 -20 C6 -15 -9 -15 -19 -21 Z" fill={C.body} />
          <path d="M-31 16 L52 16 C53 25 50 30 44 30 L-25 30 C-31 30 -33 24 -31 16 Z" fill={C.shade} />
        </g>
      ))}</g>
      <g filter={VOL}><path d={BELLY} transform={`translate(0 ${hip.y})`} fill={C.body} /></g>
      <g filter={VOL}>{both(() => <g transform={thigh}><path d={ART.thigh} fill={C.body} /><path d={ART.thighShade} fill={C.shade} opacity={0.45} /></g>)}</g>
      {both(() => <circle cx={k0.x + 3} cy={k0.y} r={12} fill="none" stroke={C.seam} strokeWidth={2} opacity={0.75} />)}
      <g filter={VOL}>
        {both(() => <g transform={thigh}><path d={SHORTS_LEG} fill={C.shorts} /><path d={SHORTS_HEM} fill="none" stroke="#4A525D" strokeWidth={2} /></g>)}
        <g transform={`translate(0 ${hip.y})`}><path d={PELVIS} fill={C.shorts} /><path d={BAND} fill="#3A414B" /></g>
      </g>
      {both(() => (
        <g transform={thigh}>
          <ellipse cx={standAt.x} cy={standAt.y} rx={26} ry={80} transform={`rotate(-7 ${standAt.x} ${standAt.y})`} fill="#FF3B3B" opacity={0.12 + 0.3 * pulse} filter="url(#glow)" />
          <image href={staticFile('textures/adductor-stand.webp')} x={standAt.x - STAND.box / 2} y={standAt.y - STAND.box / 2} width={STAND.box} height={STAND.box} style={look} />
        </g>
      ))}
    </g>
  );
};
