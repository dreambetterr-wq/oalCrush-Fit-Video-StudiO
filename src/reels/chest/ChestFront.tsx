import React from 'react';
import {staticFile} from 'remotion';
import {LIME} from './SmithPress';

/**
 * Muscular chest seen from the front (scripts/build-chest-front.py), in
 * mannequin units: y down, x = 0 the middle of the body, shoulders y = -212.
 * upper / lower: 0..1 light in the two parts. squeeze: 0..1 contraction.
 */
const tex = (n: string) => staticFile(`textures/chest/${n}.webp`);
export const ChestFront: React.FC<{upper: number; lower: number; squeeze?: number}> = ({upper, lower, squeeze = 0}) => (
  <g>
    <image href={tex('skin')} x={-150} y={-290} width={300} height={290} />
    {(['l', 'r'] as const).map((t) => {
      const m = t === 'r' ? 1 : -1;
      const box = {x: t === 'r' ? 0 : -120, y: -236, width: 120, height: 120};
      return (
        // contracts toward the breastbone: a little shorter, a little fuller
        <g key={t} transform={`translate(${m * 3} -180) scale(${1 - 0.02 * squeeze} ${1 + 0.02 * squeeze}) translate(${m * -3} 180)`}>
          <image href={tex(`pec-${t}`)} {...box} style={{filter: `brightness(${0.62 + 0.55 * lower})`}} />
          <image href={tex(`upper-${t}`)} {...box} style={{filter: `brightness(${0.5 + 0.56 * upper})`}} />
          <image href={tex(`glow-${t}`)} {...box} opacity={upper * (0.45 + 0.55 * squeeze)} />
        </g>
      );
    })}
  </g>
);

/** the chest circle, with two thin lines to a point on the mannequin */
export const CircleLines: React.FC<{x: number; y: number; r: number; to: {x: number; y: number}}> = ({x, y, r, to}) => {
  const d = Math.hypot(to.x - x, to.y - y);
  const mid = Math.atan2(to.y - y, to.x - x);
  const open = Math.acos(r / d) * 0.62; // inside the tangents, so the lines stay clear of the arm
  return (
    <g stroke={LIME} strokeWidth={3} strokeLinecap="round" fill="none">
      {[1, -1].map((s) => <path key={s} d={`M${x + r * Math.cos(mid + s * open)} ${y + r * Math.sin(mid + s * open)} L${to.x} ${to.y}`} />)}
      <circle cx={to.x} cy={to.y} r={5} fill={LIME} stroke="none" />
    </g>
  );
};
/** id: needed when several circles are on screen; children: drawn on the chest, in mannequin units */
export const ChestCircle: React.FC<{x: number; y: number; r: number; upper: number; lower: number; squeeze?: number; ring?: number; id?: string; children?: React.ReactNode}> = ({x, y, r, ring = 6, id = 'cc', children, ...muscle}) => (
  <g>
    <defs>
      <clipPath id={`${id}Clip`}><circle cx={x} cy={y} r={r} /></clipPath>
      <radialGradient id="ccBack"><stop offset="0" stopColor="#1C4A2E" /><stop offset="1" stopColor="#07110B" /></radialGradient>
    </defs>
    <circle cx={x} cy={y} r={r + 14} fill="#000" opacity={0.55} filter="url(#soft)" />
    <circle cx={x} cy={y} r={r} fill="url(#ccBack)" />
    <g clipPath={`url(#${id}Clip)`}><g transform={`translate(${x} ${y}) scale(${r / 116}) translate(0 172)`}><ChestFront {...muscle} />{children}</g></g>
    <circle cx={x} cy={y} r={r - ring / 2} fill="none" stroke={LIME} strokeWidth={ring} />
  </g>
);
