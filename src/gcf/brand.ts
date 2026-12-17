/**
 * GoalCrush Fit master brand tokens: one place for colours, type, glass cards and safe zones, shared by every
 * episode. Episodes never set colours of the UI themselves; only their characters' team colours.
 */
export const BRAND = {
  /** GoalCrush green (kit trim, results, accent) */
  green: '#8CF24A',
  red: '#E5322D',
  white: '#ffffff',
  dimText: 'rgba(255,255,255,0.42)',
  label: 'rgba(205,215,255,0.72)',
  /** small text on glass (≥ 28 px): higher contrast */
  labelHi: 'rgba(222,230,255,0.9)',
  glass: 'rgba(10,16,38,0.74)',
  glassLine: 'rgba(150,175,255,0.2)',
  title: '"Outfit", "Cairo", "Inter", sans-serif',
  body: '"Inter", "Cairo", sans-serif',
  W: 1080,
  H: 1920,
  /** vertical safe zone: platform UI covers the top ~140 px and the bottom ~380 px (caption bar, buttons) */
  safe: {top: 150, bottom: 1540, left: 60, right: 1020},
  /** caption baseline (inside the safe zone, below the centre where the characters' heads are) */
  captionY: 1300,
} as const;

/** per-location palettes (sky, fog, ground, lights) */
export const SETS = {
  street: {sky: '#0b1433', fog: '#1a2547', road: '#1b2033', window: '#ffc27a', lamp: '#ffd59a'},
  lab: {sky: '#05070f', fog: '#070b18', floor: '#0b0f1d', grid: '#2a3a6e', light: '#cfe0ff'},
  park: {sky: '#2a2350', horizon: '#ff9a62', fog: '#5a4468', grass: '#2d4a2f', path: '#a8957d', light: '#ffc58a'},
} as const;
