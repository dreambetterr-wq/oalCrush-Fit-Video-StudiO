import type {GaitParams} from '../coach/gait';
import type {Face} from '../coach/face';

/**
 * GoalCrush Fit master template: the shape of one episode. An episode is ONE data file
 * (src/gcf/episodes/<id>/script.ts, no React) that lists beats (shots), overlays (motion graphics) and claims
 * (every number with its source). The shared renderer (src/gcf/Episode.tsx) turns it into a video.
 * Times are seconds on the composition clock.
 */
export type Side = 'a' | 'b';
export type SetId = 'street' | 'lab' | 'park' | 'riad';
/** 'refined' = the approved face, eyes slightly smaller and calmer, softer ink, plus a subtle rim light */
export type FaceStyle = 'cartoon' | 'refined' | 'subtle' | 'none';

export type Character = {
  label: string;
  /** null = GoalCrush kit; otherwise a plain shirt colour */
  shirt: string | null;
  color: string;
  face: Partial<Face>;
  /** key into EpisodeSpec.gaits */
  gait: string;
  /** lateral lane (m) */
  x: number;
  /** 'draft3': the approved draft-3 walk (its gait values, its hand pass, no later style pass) */
  motion?: 'draft3';
  /** treadmill grade (rise/run, e.g. 0.12 = 12 %): the deck tilts and the gait is solved on the slope */
  incline?: number;
  /** fingers held together (no spread) */
  fingersTogether?: boolean;
  /** finger curl (rad per joint, default: by speed, 0.15 slow … 0.35 brisk) */
  handCurl?: number;
  /** works at a desk: a desk + office chair stand at the lane (x, z 0); the lab draws no treadmill for it */
  desk?: boolean;
  /** climbs a stair-climber at one tread per `period` s (PoseRig.stairClimb); the lab draws a StairMaster at the lane */
  stair?: {period: number};
};

export type WalkerCue = {
  /** start position along the path (m) */
  z0: number;
  gait?: string;
  rampTo?: string;
  rampAt?: number;
  rampDur?: number;
  faceTo?: Partial<Face>;
  faceAt?: number;
  hidden?: boolean;
  /** walk in place (treadmill): position stays at z0, the belt moves */
  inPlace?: boolean;
  /** lateral position for this beat only (m); default: the character's x */
  x?: number;
  /** seated on the desk chair (PoseRig.sitChair) instead of walking: `sleep` slumps, `open` leans back */
  seat?: {sleep?: number; open?: number; /** 'phone': slumped, phone in both hands · 'type': upright, hands on the laptop (default: sitChair) */ pose?: 'phone' | 'type'};
  /** x-ray legs beat ('legs' anatomy): 'off' = muscles idle, sugar piles up in the vessels · 'on' = muscles work and soak it up */
  sugar?: 'off' | 'on';
  /** walking direction (rad about +y; 0 = +z toward the front camera, π = away) */
  heading?: number;
  /** x-ray legs beat: light only these muscles, in the character's colour (mode 'work', no sugar particles) */
  muscles?: ('glutes' | 'quads' | 'hamstrings' | 'calves' | 'shins')[];
};

export type CameraSpec = {
  /** 'origin': a fixed frame centred on x 0, z 0 (walkers may leave and return) */
  follow: Side | 'mid' | 'origin';
  az: number;
  dist: number;
  height: number;
  lookY: number;
  fov: number;
  to?: Partial<Pick<CameraSpec, 'az' | 'dist' | 'height' | 'lookY' | 'fov'>>;
  lead?: number;
  /** sideways offset of the framing centre (m, 'origin' follow) */
  x?: number;
};

export type Beat = {
  id: string;
  from: number;
  to: number;
  set: SetId;
  cam: CameraSpec;
  walkers: Record<Side, WalkerCue>;
  xray?: {at: number; dur: number; /** what the x-ray shows: the heart (default) or leg muscles + blood sugar */ anatomy?: 'heart' | 'legs'};
  dim?: number;
  /** photo-plate sets: a slow 2D push on the whole frame (plate + 3D together, so they never drift): scale from → to,
   * centred on (x, y) as a fraction of the frame */
  push?: {from: number; to: number; x?: number; y?: number};
  /** split screen (9:16 stacked): the top half shows character a through camera `a`, the bottom half character b
   * through camera `b`; each half is the middle band of a full-frame render. `labels`: a tag in each half */
  split?: {a: CameraSpec; b: CameraSpec; labels?: Record<Side, string>};
  /** what this beat is for (shown in the rhythm report) */
  role: 'hook' | 'setup' | 'mechanism' | 'data' | 'study' | 'result' | 'nuance' | 'rule' | 'cta';
};

/** motion-graphics layers; each has its own window */
export type Overlay =
  | {kind: 'title'; from: number; to: number; text: string; sub?: string}
  | {kind: 'tags'; from: number; to: number}
  | {kind: 'gauge'; from: number; to: number; title: string; zones: string[]; needles: Record<Side, number>; source: string}
  | {kind: 'lineChart'; from: number; to: number; title: string; level: Record<Side, number>; wiggle: Record<Side, number>; /** heart-rate trace: a pulse spike per beat at this rate (beats per second of the chart's 4 s window) */ ecg?: Record<Side, number>; /** small note under the chart */ note?: string; /** card top (px, default 170) */ top?: number}
  /** energy meters: one bar per character in its colour, no numbers; levels sway so neither bar stays ahead */
  | {kind: 'meter'; from: number; to: number; title: string; level: Record<Side, number>; /** sway amplitude (0..1, default 0.08) */ sway?: number; note?: string; /** card top (px) */ top?: number; labels?: Record<Side, string>}
  | {kind: 'pointer'; from: number; to: number; side: Side; text: string; at: [number, number, number]; dx: number; dy: number}
  | {kind: 'study'; from: number; to: number; tag: string; title: string; lines: string[]; /** spoken word that reveals each line ('' = after the previous) */ cues?: string[]}
  | {kind: 'bars'; from: number; to: number; title: string; bars: {label: string; value: number; text: string; cue: string; /** this bar's colour (default: the card's) */ color?: string}[]; note: string; color: string; /** note colour (default: label grey) */ noteColor?: string}
  | {kind: 'chip'; from: number; to: number; text: string; color: string; y: number; plain?: boolean}
  | {kind: 'iconRow'; from: number; to: number; title?: string; sub?: string; items: {icon: 'talk' | 'sing' | 'walk' | 'heart' | 'clock'; label: string; ok: boolean; cue: string}[]}
  /** CTA: every line but the last is big (team names in team colours), the last is the underlined call */
  | {kind: 'cta'; from: number; to: number; text: string[]; /** smaller takeaway lines above the question */ lead?: string[]}
  /** a label above each walker; each row replaces the previous one at its time */
  | {kind: 'hud'; from: number; to: number; rows: {at: number; text: Record<Side, string>}[]; /** anchor height above the floor (m, default 2.0), or one per side */ y?: number | Record<Side, number>; /** text size (px, default 64; smaller text wraps on a newline) */ size?: number}
  /** time-lapse clock (top centre): `keys` [t (s), minutes since midnight], linear between keys */
  | {kind: 'clock'; from: number; to: number; keys: [number, number][]; label?: string}
  /** rule card: a title and rows marked ✅ / ❌ */
  | {kind: 'rule'; from: number; to: number; title: string; rows: {text: string; sub?: string; ok: boolean}[]};

export type VoLine = {text: string; at: number; keys: string[]; /** caption only the first n words (the rest is heard, not shown) */ captionWords?: number};

/** one scientific claim: every number shown or spoken must belong to one */
export type Claim = {
  id: string;
  /** exactly what the video says */
  statement: string;
  /** numbers this claim allows on screen / in the voice (as written, e.g. "24%", "50,225") */
  numbers: string[];
  source: {cite: string; pmid?: string; doi?: string; url?: string};
  /** population · exposure · comparison · outcome (PICO) as the source states it */
  pico?: string;
  /** how it was checked: 'abstract' (PubMed abstract read), 'fulltext', 'press' (the figure is from the authors'
   * institution press release, not in the abstract: human check before publish), or 'pending' (build fails) */
  verified: 'abstract' | 'fulltext' | 'guideline' | 'press' | 'pending';
  /** limits the video must respect */
  caveat?: string;
};

export type EpisodeSpec = {
  id: string;
  /** 'short' (12–20 s, may be text-only, no voice-over); default: the 35–45 s explainer */
  format?: 'short';
  title: string;
  fps: number;
  seconds: number;
  width: number;
  height: number;
  /** the one takeaway (shown in reports) */
  takeaway: string;
  voice: {name: string; rate: string};
  gaits: Record<string, Partial<GaitParams>>;
  characters: Record<Side, Character>;
  /** face drawing style (default 'cartoon' = the approved character look) */
  faceStyle?: FaceStyle;
  heart: {beatHz: Record<Side, number>; flow: Record<Side, number>};
  beats: Beat[];
  overlays: Overlay[];
  vo: VoLine[];
  claims: Claim[];
  /** music bed; `duckDb` (≤ 0): automatic ducking under the voice, from the word timings (default −10 dB) */
  music: {file: string; gain: number; duckDb?: number};
  /** generated foley/ambience track (scripts/gcf/build-foley.mjs) */
  /** `mix`: relative layer levels baked by the builder (default 1 each) */
  foley?: {file: string; gain: number; mix?: {ambience?: number; steps?: number; heart?: number}};
  sfx: {at: number; k: string; v: number}[];
  /** master loudness (integrated LUFS, default −14). Lower for a music bed that a voice-over is added to later */
  master?: {lufs: number};
};
