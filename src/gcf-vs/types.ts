import type {GaitParams} from '../coach/gait';
import type {Face} from '../coach/face';

/**
 * "GCF VS" series: the shape of one episode's script. Every text, number, colour and time of an episode lives in its
 * script.ts (pure data, no React), so a new episode = a new script file. Times are seconds on the composition clock.
 */
export type Side = 'a' | 'b';

/** gait overrides on top of WALK_3MPH */
export type GaitSpec = Partial<GaitParams>;

export type Character = {
  /** name on screen (team tags, legend) */
  label: string;
  /** null = the GoalCrush kit (black shirt, neon trim, logo); otherwise a plain shirt colour */
  shirt: string | null;
  /** accent for tags, chart line, bars */
  color: string;
  face: Partial<Face>;
  gait: GaitSpec;
  /** lateral lane position (m, +x = screen left in a front shot) */
  x: number;
};

/** what a walker does in a shot: starting offset along the road (m) and gait, optionally ramping to another gait */
export type WalkerShot = {
  z0: number;
  /** gait key ('a' | 'b' = that character's own gait) */
  gait?: Side;
  /** ramp to this gait between `rampAt` and `rampAt + rampDur` (local seconds) */
  rampTo?: Side;
  rampAt?: number;
  rampDur?: number;
  /** face switch at local time */
  faceTo?: Partial<Face>;
  faceAt?: number;
  /** hide this walker in the shot */
  hidden?: boolean;
};

export type CameraSpec = {
  /** who the camera follows: a walker or the midpoint of both */
  follow: Side | 'mid';
  /** azimuth from the walkers' front (rad, + toward screen right = −x), distance (m), camera height, look-at height */
  az: number;
  dist: number;
  height: number;
  lookY: number;
  fov: number;
  /** optional move: values at the end of the shot (linear-eased) */
  to?: Partial<Pick<CameraSpec, 'az' | 'dist' | 'height' | 'lookY' | 'fov'>>;
  /** extra look-ahead along the road (m), shifts the target forward */
  lead?: number;
};

export type Shot = {
  id: string;
  from: number;
  to: number;
  cam: CameraSpec;
  walkers: Record<Side, WalkerShot>;
  /** x-ray amount: [local time start, ramp duration] → 0..1 */
  xray?: {at: number; dur: number};
  /** darken the 3D for a card (0..1) */
  dim?: number;
};

export type VoLine = {
  text: string;
  /** start time (s) */
  at: number;
  /** words underlined in the captions (match without punctuation, case-insensitive) */
  keys: string[];
};

export type EpisodeScript = {
  id: string;
  title: string;
  fps: number;
  seconds: number;
  width: number;
  height: number;
  voice: {name: string; rate: string};
  palette: {sky: string; fog: string; road: string; window: string; lamp: string; text: string; dimText: string; glass: string; glassLine: string; accent: string};
  characters: Record<Side, Character>;
  shots: Shot[];
  vo: VoLine[];
  /** big title cards */
  titles: {text: string; from: number; to: number; sub?: string}[];
  /** team tags above the walkers */
  tags: {from: number; to: number}[];
  /** heart-rate HUD: level 0..1 of each line, beat wiggle, shown window */
  hud: {label: string; from: number; to: number; level: Record<Side, number>; wiggle: Record<Side, number>};
  /** x-ray heart: beats per second of each heart, blood flow speed (m/s along the vessels) */
  heart: {beatHz: Record<Side, number>; flow: Record<Side, number>; label: string};
  study: {from: number; to: number; tag: string; title: string; lines: string[]};
  results: {from: number; to: number; title: string; bars: {label: string; value: number; text: string}[]; note: string; color: string};
  cta: {from: number; text: string[]; follow?: string};
  music: {file: string; gain: number};
  sfx: {at: number; k: string; v: number}[];
};
