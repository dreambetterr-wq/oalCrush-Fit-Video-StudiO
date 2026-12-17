import type {CameraSpec, Side} from '../types';

/**
 * Named camera moves shared by every episode (tuned on the GCF VS walk episode). Each returns a CameraSpec;
 * override any field in the episode script: `{...CAM.trackSide(), dist: 7}`.
 * az: 0 = in front of the walkers, + = toward their right (screen right in a front shot).
 */
export const CAM = {
  /** low hero push-in from the front, both walkers */
  heroFront: (o: Partial<CameraSpec> = {}): CameraSpec => ({follow: 'mid', az: 0.3, dist: 7.4, height: 0.9, lookY: 1.35, fov: 38, to: {dist: 6.2, height: 1.05}, lead: 0.4, ...o}),
  /** 3/4 tracking shot. A vertical frame is narrow: keep the walkers' z gap under ~1.5 m (cross them mid-shot) */
  trackSide: (o: Partial<CameraSpec> = {}): CameraSpec => ({follow: 'mid', az: 0.6, dist: 7.0, height: 1.4, lookY: 1.2, fov: 38, to: {az: 0.75, dist: 6.6}, lead: 0, ...o}),
  /** wide follow from behind and above (the street ahead) */
  rearHigh: (o: Partial<CameraSpec> = {}): CameraSpec => ({follow: 'mid', az: Math.PI - 0.3, dist: 8.0, height: 3.0, lookY: 1.0, fov: 40, to: {az: Math.PI - 0.12, height: 2.5}, lead: 0, ...o}),
  /** medium shot of one walker (waist up), from the side so the arm swings across the frame, not into the lens */
  medium: (side: Side, o: Partial<CameraSpec> = {}): CameraSpec => ({follow: side, az: side === 'a' ? -0.95 : 0.95, dist: 4.4, height: 1.45, lookY: 1.3, fov: 34, to: {az: side === 'a' ? -0.8 : 0.8, dist: 4.0}, ...o}),
  /** face/chest close-up of one walker */
  close: (side: Side, o: Partial<CameraSpec> = {}): CameraSpec => ({follow: side, az: side === 'a' ? -0.55 : 0.55, dist: 1.75, height: 1.55, lookY: 1.45, fov: 34, to: {dist: 1.6}, lead: 0.1, ...o}),
  /** low wide follow under a card: the street in the fog, walkers small at the bottom */
  lowWide: (o: Partial<CameraSpec> = {}): CameraSpec => ({follow: 'b', az: 0.2, dist: 7.0, height: 0.45, lookY: 1.6, fov: 40, to: {dist: 5.8}, ...o}),
  /** rising crane, for cards (the scene keeps moving under them) */
  crane: (o: Partial<CameraSpec> = {}): CameraSpec => ({follow: 'mid', az: 0.5, dist: 7.5, height: 2.4, lookY: 1.0, fov: 40, to: {height: 5.6, dist: 8.4, az: 0.2}, lead: 1.0, ...o}),
  /** lab two-shot (treadmills face +z): slow orbit */
  labOrbit: (o: Partial<CameraSpec> = {}): CameraSpec => ({follow: 'mid', az: -0.5, dist: 5.6, height: 1.75, lookY: 1.55, fov: 36, to: {az: -0.15, dist: 5.2}, ...o}),
};
