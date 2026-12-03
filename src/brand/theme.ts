/**
 * GOALCRUSH FIT — brand design tokens.
 * Every scene and overlay reads from here so a re-brand is a one-file change.
 */
export const brand = {
  name: 'GOALCRUSH FIT',
  wordmark: ['GOALCRUSH', 'FIT'] as const,
  tagline: 'Crush your goals. Backed by science.',
  handle: '@goalcrushfit',
  colors: {
    bg: '#030605',
    bgDeep: '#000000',
    panel: 'rgba(8, 18, 14, 0.62)',
    panelBorder: 'rgba(53, 255, 140, 0.22)',
    green: '#35ff8c',
    greenSoft: '#1fd170',
    greenDeep: '#0a5f35',
    white: '#f4fbf7',
    muted: 'rgba(230, 245, 238, 0.62)',
    faint: 'rgba(230, 245, 238, 0.28)',
    fat: '#ffc24a',
    fatDeep: '#d9861a',
    muscle: '#b3192f',
    blood: '#c8102e',
    oxygen: '#7fd8ff',
    warning: '#ff5a3c',
  },
  three: {
    green: 0x35ff8c,
    white: 0xf4fbf7,
    fat: 0xffc24a,
    muscle: 0x9c1428,
  },
  fonts: {
    display: '"Space Grotesk", "Inter", sans-serif',
    body: '"Inter", sans-serif',
    mono: '"JetBrains Mono", monospace',
  },
} as const;

export type Brand = typeof brand;

/** 9:16 vertical master. Safe zones keep copy clear of platform UI (Reels / TikTok / Shorts). */
export const format = {
  width: 1080,
  height: 1920,
  fps: 30,
  safe: {top: 210, bottom: 380, side: 72},
} as const;
