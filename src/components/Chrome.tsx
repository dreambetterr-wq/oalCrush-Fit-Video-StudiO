import React, {useMemo} from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {brand, format} from '../brand/theme';
import {clamp01, ease, rng} from '../engine/timeline';

/**
 * Persistent "broadcast chrome" over the whole video: chapter progress bar,
 * brand bug, chapter tag, film grain and vignette.
 */

export const BrandMark: React.FC<{size?: number; glow?: number}> = ({size = 40, glow = 0.6}) => (
  <svg width={size} height={size} viewBox="0 0 100 100" style={{filter: `drop-shadow(0 0 ${12 * glow}px rgba(53,255,140,${glow}))`}}>
    <defs>
      <linearGradient id="gc-g" x1="0" x2="1" y1="0" y2="1">
        <stop offset="0%" stopColor="#7dffb6" />
        <stop offset="100%" stopColor="#13c463" />
      </linearGradient>
    </defs>
    {/* Hexagonal crest with an upward "crush" chevron */}
    <path d="M50 4 L90 27 L90 73 L50 96 L10 73 L10 27 Z" fill="none" stroke="url(#gc-g)" strokeWidth={7} strokeLinejoin="round" />
    <path d="M28 62 L50 38 L72 62" fill="none" stroke="#f4fbf7" strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
    <path d="M36 74 L50 59 L64 74" fill="none" stroke="url(#gc-g)" strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const Hud: React.FC<{chapters: {title: string; from: number; to: number}[]; total: number}> = ({chapters, total}) => {
  const frame = useCurrentFrame();
  const appear = ease('power3.out')(clamp01((frame - 8) / 20));
  const outro = chapters[chapters.length - 1];
  const hide = 1 - clamp01((frame - outro.from) / 15);
  const current = chapters.find((c) => frame >= c.from && frame < c.to) ?? chapters[0];
  const idx = chapters.indexOf(current);
  const local = frame - current.from;
  const tagIn = ease('expo.out')(clamp01(local / 18));
  return (
    <AbsoluteFill style={{opacity: appear * hide, pointerEvents: 'none'}}>
      {/* progress segments */}
      <div style={{position: 'absolute', top: 120, left: format.safe.side, right: format.safe.side, display: 'flex', gap: 10}}>
        {chapters.slice(0, -1).map((c, i) => {
          const p = clamp01((frame - c.from) / (c.to - c.from));
          return (
            <div key={i} style={{flex: 1, height: 5, borderRadius: 3, background: 'rgba(255,255,255,0.14)', overflow: 'hidden'}}>
              <div style={{width: `${p * 100}%`, height: '100%', background: brand.colors.green, boxShadow: `0 0 10px ${brand.colors.green}`}} />
            </div>
          );
        })}
      </div>
      {/* brand bug + chapter tag */}
      <div style={{position: 'absolute', top: 150, left: format.safe.side, right: format.safe.side, display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
        <div style={{display: 'flex', alignItems: 'center', gap: 14}}>
          <BrandMark size={44} />
          <span style={{fontFamily: brand.fonts.display, fontWeight: 700, fontSize: 28, letterSpacing: '0.06em', color: brand.colors.white}}>
            GOALCRUSH<span style={{color: brand.colors.green}}> FIT</span>
          </span>
        </div>
        {idx < chapters.length - 1 ? (
          <div
            style={{
              fontFamily: brand.fonts.mono,
              fontSize: 22,
              letterSpacing: '0.2em',
              textTransform: 'uppercase',
              color: brand.colors.muted,
              opacity: tagIn,
              transform: `translateY(${(1 - tagIn) * -12}px)`,
            }}
          >
            <span style={{color: brand.colors.green}}>{String(idx + 1).padStart(2, '0')}</span> / {current.title}
          </div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};

/** Deterministic film grain: a seeded noise tile, re-offset each frame. */
export const FilmGrain: React.FC<{opacity?: number}> = ({opacity = 0.07}) => {
  const frame = useCurrentFrame();
  const url = useMemo(() => {
    if (typeof document === 'undefined') return '';
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const ctx = c.getContext('2d')!;
    const img = ctx.createImageData(256, 256);
    const r = rng(1337);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.floor(r() * 255);
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return c.toDataURL();
  }, []);
  const r = rng(frame * 7919 + 1);
  return (
    <AbsoluteFill
      style={{
        backgroundImage: `url(${url})`,
        backgroundPosition: `${Math.floor(r() * 256)}px ${Math.floor(r() * 256)}px`,
        opacity,
        mixBlendMode: 'overlay',
        pointerEvents: 'none',
      }}
    />
  );
};

export const Vignette: React.FC<{strength?: number}> = ({strength = 0.7}) => (
  <AbsoluteFill
    style={{
      background: `radial-gradient(ellipse 75% 60% at 50% 48%, rgba(0,0,0,0) 55%, rgba(0,0,0,${strength}) 100%)`,
      pointerEvents: 'none',
    }}
  />
);

/** Bright flash used to punctuate cuts / zoom-throughs. */
export const Flash: React.FC<{at: number; duration?: number; color?: string; peak?: number}> = ({at, duration = 16, color = '#d9ffe9', peak = 0.85}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  void fps;
  const t = (frame - at) / duration;
  if (t < -0.5 || t > 1) return null;
  const v = t < 0 ? ease('power2.in')(clamp01(1 + t * 2)) : 1 - ease('power2.out')(clamp01(t));
  return <AbsoluteFill style={{background: `radial-gradient(circle at 50% 50%, ${color}, rgba(53,255,140,0.4) 60%, rgba(0,0,0,0) 100%)`, opacity: v * peak, mixBlendMode: 'screen'}} />;
};
