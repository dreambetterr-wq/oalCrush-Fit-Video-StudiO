import React from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import {brand} from '../brand/theme';
import {CameraState, projectToScreen} from '../engine/camera';
import {clamp01, ease} from '../engine/timeline';

export type CalloutSpec = {
  /** World-space anchor. */
  anchor: readonly [number, number, number];
  title: string;
  detail?: string;
  /** Which side of the screen the label sits on. */
  side: 'left' | 'right';
  /** Vertical position of the label (px). Defaults to the anchor's y. */
  labelY?: number;
  start: number;
  end: number;
};

/** Rotate a point around the Y axis (to follow a rotating figure). */
export const rotateY = (p: readonly [number, number, number], a: number): [number, number, number] => [
  p[0] * Math.cos(a) + p[2] * Math.sin(a),
  p[1],
  -p[0] * Math.sin(a) + p[2] * Math.cos(a),
];

/**
 * A scientific label locked to a 3D point: pulsing anchor dot, elbow leader
 * line that draws itself, and a typographic label block.
 */
export const Callout: React.FC<{spec: CalloutSpec; camera: CameraState; rotation?: number}> = ({spec, camera, rotation = 0}) => {
  const frame = useCurrentFrame();
  const {width, height} = useVideoConfig();
  const p = projectToScreen(rotateY(spec.anchor, rotation), camera, width, height);
  const t = clamp01((frame - spec.start) / 26);
  const out = 1 - ease('power2.in')(clamp01((frame - (spec.end - 12)) / 12));
  if (t <= 0 || out <= 0 || !p.visible) return null;
  const draw = ease('power3.inOut')(t);
  const labelX = spec.side === 'left' ? 110 : width - 110;
  const labelY = spec.labelY ?? p.y;
  const elbowX = spec.side === 'left' ? labelX + 150 : labelX - 150;
  const d = `M ${p.x} ${p.y} L ${elbowX} ${labelY} L ${labelX} ${labelY}`;
  const len = Math.hypot(elbowX - p.x, labelY - p.y) + Math.abs(labelX - elbowX);
  const textT = ease('expo.out')(clamp01((frame - spec.start - 14) / 20));
  const pulse = 0.5 + 0.5 * Math.sin(frame * 0.25);
  return (
    <div style={{position: 'absolute', inset: 0, opacity: out}}>
      <svg width={width} height={height} style={{position: 'absolute', inset: 0}}>
        <circle cx={p.x} cy={p.y} r={18 + pulse * 10} fill="none" stroke={brand.colors.green} strokeOpacity={0.35 * (1 - pulse) * draw} strokeWidth={2} />
        <circle cx={p.x} cy={p.y} r={7 * draw} fill={brand.colors.green} style={{filter: 'drop-shadow(0 0 8px #35ff8c)'}} />
        <path d={d} fill="none" stroke={brand.colors.white} strokeOpacity={0.85} strokeWidth={2} strokeDasharray={len} strokeDashoffset={len * (1 - draw)} />
        <circle cx={labelX} cy={labelY} r={4 * textT} fill={brand.colors.white} />
      </svg>
      <div
        style={{
          position: 'absolute',
          top: labelY - 100,
          left: spec.side === 'left' ? labelX - 30 : undefined,
          right: spec.side === 'right' ? width - labelX - 30 : undefined,
          textAlign: spec.side,
          opacity: textT,
          transform: `translateX(${(spec.side === 'left' ? -1 : 1) * (1 - textT) * 30}px)`,
          width: 360,
        }}
      >
        <div style={{fontFamily: brand.fonts.display, fontWeight: 700, fontSize: 40, color: brand.colors.white, letterSpacing: '-0.02em', lineHeight: 1.05, textShadow: '0 2px 20px rgba(0,0,0,0.8)'}}>
          {spec.title}
        </div>
        {spec.detail ? (
          <div style={{fontFamily: brand.fonts.mono, fontSize: 21, color: brand.colors.green, letterSpacing: '0.08em', textTransform: 'uppercase', marginTop: 8, textShadow: '0 2px 12px rgba(0,0,0,0.9)'}}>
            {spec.detail}
          </div>
        ) : null}
      </div>
    </div>
  );
};
