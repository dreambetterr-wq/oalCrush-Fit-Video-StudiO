import {BRAND} from '../../brand';
import type {EpisodeSpec} from '../../types';

/**
 * GCF VS · INCLINE WALK vs STAIRMASTER — DIAGNOSTIC (animation check only, no graphics, no sound).
 * RED walks on the Ep 2 treadmill at a 15 % incline (the Ep 2 slope-solved walk); the GoalCrush kit climbs a
 * stair-climber (PoseRig.stairClimb, ~75 steps/min). 0–3 s front three-quarter, 3–5.5 s side from the left,
 * 5.5–8 s side from the right (lanes staggered in depth for the side shots, as in Ep 2).
 */
const RED = BRAND.red;
const GREEN = BRAND.green;
const FRONT = {a: {z0: 0, inPlace: true}, b: {z0: 0, inPlace: true}};
const SIDE = {a: {z0: -0.75, inPlace: true}, b: {z0: 0.75, inPlace: true}};
const cam = (az: number, dist: number, height: number, lookY: number, to: {az?: number; dist?: number; height?: number; lookY?: number} = {}, fov = 38) => ({follow: 'mid' as const, az, dist, height, lookY, fov, to});

export const DIAGNOSTIC: EpisodeSpec = {
  id: 'incline-vs-stairmaster-diagnostic',
  format: 'short',
  title: 'INCLINE WALK vs STAIRMASTER — diagnostic',
  fps: 30,
  seconds: 8,
  width: 1080,
  height: 1920,
  takeaway: 'Animation diagnostic only.',
  voice: {name: 'en-US-AndrewNeural', rate: '+6%'},
  gaits: {
    // the Ep 2 incline walk (3 mph, arms bent), never a run
    incline: {speed: 1.34, period: 1.05, duty: 0.62, hipDrop: 0.065, armSwing: 0.43, armBias: -0.13, elbow: 1.5, elbowSwing: 0.06, lean: 0.16, lift: 0.08, pelvisYaw: 0.05, pelvisRoll: 0.03, sway: 0.008},
  },
  characters: {
    a: {label: 'INCLINE WALK', shirt: RED, color: RED, face: {lid: 0.15, open: 1.05, brow: 0.1, tilt: 0.4, smile: 0.05, mouth: 0.35, wide: 0.85, sweat: 0.25}, gait: 'incline', x: -0.55, incline: 0.15, fingersTogether: true, handCurl: 0.45},
    b: {label: 'STAIRMASTER', shirt: null, color: GREEN, face: {lid: 0.1, open: 1.05, brow: 0.15, tilt: 0.15, smile: 0.8, mouth: 0.08, smirk: 0.12, wide: 1.05}, gait: 'incline', x: 0.55, stair: {period: 0.8}, fingersTogether: true},
  },
  heart: {beatHz: {a: 1.6, b: 1.7}, flow: {a: 0.9, b: 0.9}},
  beats: [
    {id: 'front', role: 'hook', from: 0, to: 3, set: 'lab', cam: cam(-0.28, 6.0, 1.45, 1.2, {az: -0.2, dist: 5.6}), walkers: FRONT},
    {id: 'side-left', role: 'setup', from: 3, to: 5.5, set: 'lab', cam: cam(-1.5, 6.2, 1.0, 1.05, {az: -1.42}, 40), walkers: SIDE},
    {id: 'side-right', role: 'setup', from: 5.5, to: 8, set: 'lab', cam: cam(1.5, 6.2, 1.0, 1.05, {az: 1.42}, 40), walkers: SIDE},
  ],
  overlays: [],
  vo: [],
  claims: [],
  music: {file: 'audio/gcf/slow-vs-brisk/music.wav', gain: 0, duckDb: 0},
  sfx: [],
};
