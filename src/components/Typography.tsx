import React from 'react';
import {useCurrentFrame} from 'remotion';
import {brand} from '../brand/theme';
import {clamp01, ease} from '../engine/timeline';

/**
 * Kinetic headline: words rise in with blur → sharp, staggered.
 * Wrap a word in *asterisks* to accent it in brand green.
 */
export const Headline: React.FC<{
  text: string;
  start?: number;
  end?: number;
  size?: number;
  align?: 'left' | 'center';
  stagger?: number;
  weight?: number;
  style?: React.CSSProperties;
  lineHeight?: number;
}> = ({text, start = 0, end = Infinity, size = 92, align = 'center', stagger = 3, weight = 700, style, lineHeight = 1.02}) => {
  const frame = useCurrentFrame();
  const lines = text.split('\n');
  let wi = 0;
  const out = 1 - ease('power2.in')(clamp01((frame - (end - 14)) / 14));
  return (
    <div
      style={{
        fontFamily: brand.fonts.display,
        fontWeight: weight,
        fontSize: size,
        lineHeight,
        letterSpacing: '-0.035em',
        color: brand.colors.white,
        textAlign: align,
        opacity: out,
        textShadow: '0 4px 40px rgba(0,0,0,0.65)',
        ...style,
      }}
    >
      {lines.map((line, li) => (
        <div key={li} style={{whiteSpace: 'nowrap'}}>
          {line.split(' ').map((raw, i) => {
            const idx = wi++;
            const accent = raw.startsWith('*') && raw.endsWith('*');
            const word = accent ? raw.slice(1, -1) : raw;
            const t = ease('expo.out')(clamp01((frame - start - idx * stagger) / 22));
            return (
              <span
                key={i}
                style={{
                  display: 'inline-block',
                  marginRight: '0.24em',
                  opacity: t,
                  transform: `translateY(${(1 - t) * 0.45}em)`,
                  filter: `blur(${(1 - t) * 14}px)`,
                  color: accent ? brand.colors.green : undefined,
                  textShadow: accent ? `0 0 34px rgba(53,255,140,0.45)` : undefined,
                }}
              >
                {word}
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
};

/** Small mono uppercase eyebrow with a drawing rule. */
export const Kicker: React.FC<{text: string; start?: number; end?: number; style?: React.CSSProperties; align?: 'left' | 'center'}> = ({
  text,
  start = 0,
  end = Infinity,
  style,
  align = 'center',
}) => {
  const frame = useCurrentFrame();
  const t = ease('power3.out')(clamp01((frame - start) / 20));
  const out = 1 - clamp01((frame - (end - 10)) / 10);
  const chars = Math.round(text.length * clamp01((frame - start) / 18));
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: align === 'center' ? 'center' : 'flex-start',
        gap: 18,
        fontFamily: brand.fonts.mono,
        fontSize: 26,
        letterSpacing: '0.28em',
        textTransform: 'uppercase',
        color: brand.colors.green,
        opacity: t * out,
        ...style,
      }}
    >
      <span style={{width: 64 * t, height: 2, background: brand.colors.green, boxShadow: `0 0 12px ${brand.colors.green}`}} />
      <span>{text.slice(0, chars)}</span>
      {align === 'center' ? <span style={{width: 64 * t, height: 2, background: brand.colors.green, boxShadow: `0 0 12px ${brand.colors.green}`}} /> : null}
    </div>
  );
};

/** Animated number with tabular digits and easing. */
export const AnimatedNumber: React.FC<{
  value: number;
  start: number;
  duration?: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  style?: React.CSSProperties;
  easing?: string;
  from?: number;
}> = ({value, start, duration = 40, decimals = 0, prefix = '', suffix = '', style, easing = 'expo.out', from = 0}) => {
  const frame = useCurrentFrame();
  const t = ease(easing)(clamp01((frame - start) / duration));
  const n = from + (value - from) * t;
  const formatted = n.toLocaleString('en-US', {minimumFractionDigits: decimals, maximumFractionDigits: decimals});
  return (
    <span style={{fontVariantNumeric: 'tabular-nums', ...style}}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
};
