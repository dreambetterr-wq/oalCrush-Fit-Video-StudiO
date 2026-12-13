/** Review still: the Youssef coach design standing, plus a mid-curl inset (1080×1920). */
import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {Coach} from './Coach';
import {FONT, LIME} from './ui';

export const YouLook: React.FC = () => {
  const t = useCurrentFrame() / useVideoConfig().fps;
  return (
    <AbsoluteFill style={{background: 'radial-gradient(circle at 50% 42%, #2A4258 0%, #0C1822 75%)'}}>
      <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        <ellipse cx={540} cy={1650} rx={300} ry={34} fill="#000" opacity={0.3} />
        <g transform="translate(540 1010) scale(1.04) translate(-540 -960)">
          <Coach pose={{elbow: 164, dumbbell: false, look: 'youssef', stance: 'stand', confident: 0.6, breath: 0.5 + 0.5 * Math.sin(t * 2.5), uid: 'look'}} />
        </g>
      </svg>
      <div style={{position: 'absolute', left: 0, right: 0, top: 120, textAlign: 'center', font: `900 52px/1.1 ${FONT}`, color: '#fff', letterSpacing: 2}}>
        NEW COACH <span style={{color: LIME}}>· YOUSSEF</span>
      </div>
    </AbsoluteFill>
  );
};
