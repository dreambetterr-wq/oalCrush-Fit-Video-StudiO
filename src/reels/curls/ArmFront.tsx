import React from 'react';
import {staticFile} from 'remotion';
import {LIME} from '../macro-test/MacroTest';

/**
 * Upper arm from shoulder to elbow (scripts/build-arm-front.py).
 * upper / lower: 0 red, 1 lime light, for the two zones of the muscle. The
 * light runs down through the zone, so red and lime never mix to orange.
 */
const tex = (n: string) => staticFile(`textures/arm/${n}.webp`);
const box = {x: -130, y: -50, width: 260, height: 300};
export const ArmCircle: React.FC<{id: string; x: number; y: number; r: number; upper?: number; lower?: number; ring?: number; children?: React.ReactNode}> = ({id, x, y, r, upper = 0, lower = 0, ring = 5, children}) => {
  // the zone that is not lit steps back a little
  const dim = 1 - 0.38 * Math.max(upper, lower) * (1 - Math.min(upper, lower));
  return (
    <g>
      <defs>
        <clipPath id={`${id}Clip`}><circle cx={x} cy={y} r={r} /></clipPath>
        <radialGradient id="acBack"><stop offset="0" stopColor="#1C4A2E" /><stop offset="1" stopColor="#07110B" /></radialGradient>
        {([['upper', upper, 26, 134], ['lower', lower, 90, 200]] as const).map(([n, k, a, b]) => (
          <clipPath key={n} id={`${id}${n}`}><rect x={-60} y={a - 10} width={140} height={10 + (b - a) * Math.min(1, k)} /></clipPath>
        ))}
        <filter id="acGlow" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation={5} /></filter>
      </defs>
      <circle cx={x} cy={y} r={r + 14} fill="#000" opacity={0.55} filter="url(#soft)" />
      <circle cx={x} cy={y} r={r} fill="url(#acBack)" />
      <g clipPath={`url(#${id}Clip)`}>
        <g transform={`translate(${x} ${y}) scale(${r / 122}) translate(-16 -96)`}>
          <image href={tex('skin')} {...box} />
          <image href={tex('red')} {...box} style={{filter: `brightness(${dim})`}} />
          {([['upper', upper], ['lower', lower]] as const).map(([n, k]) => (k > 0 ? (
            <g key={n} clipPath={k < 1 ? `url(#${id}${n})` : undefined}>
              <image href={tex(n)} {...box} filter="url(#acGlow)" opacity={0.9} />
              <image href={tex(n)} {...box} style={{filter: 'brightness(1.12)'}} />
            </g>
          ) : null))}
          {children}
        </g>
      </g>
      <circle cx={x} cy={y} r={r - ring / 2} fill="none" stroke={LIME} strokeWidth={ring} />
    </g>
  );
};
