import {BRAND} from '../../brand';
import {RUN} from '../../../coach/gait';
import type {EpisodeSpec} from '../../types';

/**
 * GoalCrush Fit · GCF VS Ep 2 — "12-3-30 vs RUNNING" (short, text-only, one scene: the Ep 1 lab, two treadmills).
 * Reuses Ep 1 assets only: the lab set, the same two coaches, the same HUD style, the Ep 1 music bed and SFX.
 * Science: Wong et al., Int J Exerc Sci 2025 (16 enrolled, n = 14 completed both sessions and were analysed): 12-3-30 vs self-paced treadmill running, the two
 * sessions MATCHED FOR TOTAL ENERGY (~308 kcal). Table 1: energy expenditure rate 13.08 (run) vs 10.23 (12-3-30)
 * kcal/min; %FAT 33.12 vs 40.56. "More fat as fuel" = a larger SHARE of energy from fat (per minute, fat kcal are
 * about equal: 4.3 vs 4.2), so the screen says "% from fat" and "more fat as fuel", never "burns more fat per minute".
 */
const RED = BRAND.red;
const GREEN = BRAND.green;
/** shot boundaries (s), one location: the lab */
const B = [0, 2.0, 4.3, 6.2, 8.0, 11.0, 14.0, 18.5];
const LAB = {a: {z0: 0, inPlace: true}, b: {z0: 0, inPlace: true}};
/** side shots (2–6.2 s): the lanes are staggered along the belt so the near coach never covers the far one */
const SIDE = {a: {z0: -0.65, inPlace: true}, b: {z0: 0.65, inPlace: true}};
const cam = (follow: 'a' | 'b' | 'mid', az: number, dist: number, height: number, lookY: number, to: {az?: number; dist?: number; height?: number; lookY?: number}, fov = 36) => ({follow, az, dist, height, lookY, fov, to});

export const SCRIPT: EpisodeSpec = {
  id: '12-3-30-vs-running',
  format: 'short',
  title: '12-3-30 vs RUNNING',
  fps: 30,
  seconds: 18.5,
  width: 1080,
  height: 1920,
  takeaway: 'Matched for total calories, running burned calories faster, while 12-3-30 drew a larger share of its energy from fat (Wong et al., 2025, n = 14).',
  voice: {name: 'en-US-AndrewNeural', rate: '+6%'},
  gaits: {
    // RED: running (the shared RUN gait), at a self-paced treadmill speed; elbows ~75°
    run: {...RUN, speed: 2.6},
    // BLACK: 12-3-30 = 3 mph (1.34 m/s) up a 12 % grade, brisk-walk arms (elbows ~90°), leaning into the hill.
    // Same walking limits as Ep 1: pelvis yaw ±0.05 rad, roll 0.03, sway ±0.8 cm
    incline: {speed: 1.34, period: 1.05, duty: 0.62, hipDrop: 0.065, armSwing: 0.43, armBias: -0.13, elbow: 1.5, elbowSwing: 0.06, lean: 0.16, lift: 0.08, pelvisYaw: 0.05, pelvisRoll: 0.03, sway: 0.008},
  },
  characters: {
    a: {label: 'RUN', shirt: RED, color: RED, face: {lid: 0.15, open: 1.05, brow: 0.1, tilt: 0.4, smile: 0.05, mouth: 0.35, wide: 0.85, sweat: 0.35}, gait: 'run', x: -0.55, fingersTogether: true, handCurl: 0.5},
    b: {label: '12-3-30', shirt: null, color: GREEN, face: {lid: 0.1, open: 1.05, brow: 0.15, tilt: 0.15, smile: 0.8, mouth: 0.08, smirk: 0.12, wide: 1.05}, gait: 'incline', x: 0.55, incline: 0.12, fingersTogether: true, handCurl: 0.45},
  },
  heart: {beatHz: {a: 2.6, b: 2.2}, flow: {a: 1, b: 0.85}},
  beats: [
    {id: 'hook', role: 'hook', from: B[0], to: B[1], set: 'lab', cam: cam('mid', -0.22, 6.2, 1.3, 1.15, {dist: 5.6, az: -0.28}), walkers: LAB},
    {id: 'incline', role: 'setup', from: B[1], to: B[2], set: 'lab', cam: cam('mid', -1.5, 5.6, 0.6, 0.85, {az: -1.4, dist: 5.2}, 40), walkers: SIDE},
    {id: 'run', role: 'setup', from: B[2], to: B[3], set: 'lab', cam: cam('mid', 1.5, 5.6, 1.0, 1.0, {az: 1.4, dist: 5.2}, 40), walkers: SIDE},
    {id: 'both', role: 'setup', from: B[3], to: B[4], set: 'lab', cam: cam('mid', -0.4, 5.6, 1.6, 1.25, {az: -0.25, dist: 5.3}), walkers: LAB},
    {id: 'calories', role: 'data', from: B[4], to: B[5], set: 'lab', cam: cam('mid', -0.24, 6.4, 1.2, 1.55, {az: -0.3, dist: 6.0}), walkers: LAB},
    {id: 'fat', role: 'data', from: B[5], to: B[6], set: 'lab', cam: cam('mid', -0.3, 6.0, 1.2, 1.55, {az: -0.36, dist: 6.3}), walkers: LAB},
    {id: 'cta', role: 'cta', from: B[6], to: B[7], set: 'lab', cam: cam('mid', -0.26, 6.6, 1.05, 1.55, {dist: 7.4, height: 1.25, az: -0.3}), walkers: LAB, dim: 0.25},
  ],
  overlays: [
    {kind: 'title', from: 0, to: B[1], text: 'Viral 12-3-30\nvs RUNNING', sub: 'which uses more FAT as fuel?'},
    {kind: 'tags', from: B[3], to: B[4]},
    {kind: 'pointer', from: B[1] + 0.3, to: B[2], side: 'b', text: '12% INCLINE · 3 MPH', at: [0.4, 0.17, 0.3], dx: 190, dy: -170},
    {kind: 'pointer', from: B[2] + 0.3, to: B[3], side: 'a', text: 'SELF-PACED RUN', at: [0, 1.0, 0.2], dx: 150, dy: -300},
    {kind: 'hud', from: B[4], to: B[6], rows: [
      {at: B[4], text: {a: '13 cal/min', b: '10 cal/min'}},
      {at: B[5], text: {a: '33% from fat', b: '41% from fat'}},
    ]},
    {kind: 'chip', from: B[4] + 0.4, to: B[6], text: 'Wong et al., Int J Exerc Sci 2025 · n = 14 analysed (16 enrolled) · Sessions matched for total calories', color: GREEN, y: 1530},
    // science line: fuel share during the session is not body-fat loss
    {kind: 'chip', from: 12.0, to: 14.0, text: 'More fat used during exercise\n≠ more body fat lost', color: '#ffffff', y: 330, plain: true},
    {kind: 'cta', from: B[6], to: B[7], lead: ['Running = more calories.', '12-3-30 = more fat as fuel.'], text: ['Team 12-3-30', 'or Team RUNNING?', '👇']},
  ],
  vo: [],
  claims: [
    {
      id: 'protocol',
      statement: '12-3-30 = walking at a 12% grade at 3 mph for 30 minutes.',
      numbers: ['12', '3', '30', '12%'],
      source: {cite: 'Wong MWH, Davis DW, Perez OR, et al. An Exploratory Study Comparing the Metabolic Responses between the 12-3-30 Treadmill Workout and Self-Paced Treadmill Running. Int J Exerc Sci 2025;18(6):56-64.', pmid: '39917588', doi: '10.70252/UBIX5911'},
      verified: 'fulltext',
    },
    {
      id: 'energy-rate',
      statement: 'Energy expenditure rate: self-paced running 13 kcal/min vs 12-3-30 10 kcal/min (sessions matched for total energy).',
      numbers: ['13', '10', '2025', '14', '16'],
      source: {cite: 'Wong et al., Int J Exerc Sci 2025, Table 1: 13.08 (2.60) vs 10.23 (1.96) kcal/min, n = 14', pmid: '39917588', doi: '10.70252/UBIX5911'},
      pico: '14 recreationally active adults · 12-3-30 vs self-paced treadmill run, matched for total energy (~308 kcal) · energy expenditure rate',
      verified: 'fulltext',
      caveat: 'Small exploratory study; single sessions; self-paced run speed varied by person.',
    },
    {
      id: 'fat-share',
      statement: 'Share of energy from fat: running 33% vs 12-3-30 41%.',
      numbers: ['33%', '41%'],
      source: {cite: 'Wong et al., Int J Exerc Sci 2025, Table 1: %FAT 33.12 (run) vs 40.56 (12-3-30)', pmid: '39917588', doi: '10.70252/UBIX5911'},
      verified: 'fulltext',
      caveat: 'A share of the energy, not fat lost: per minute, fat kcal were about equal (≈4.3 run vs ≈4.2 12-3-30). Say "more fat as fuel", not "burns more fat".',
    },
  ],
  // Ep 1 assets: the same documentary music bed and SFX set (no voice, so no ducking)
  music: {file: 'audio/gcf/slow-vs-brisk/music.wav', gain: 0.45, duckDb: 0},
  sfx: [
    {at: 0.05, k: 'whoosh', v: 0.14},
    {at: B[4] + 0.05, k: 'thump', v: 0.22},
    {at: B[5] + 0.05, k: 'thump', v: 0.22},
    {at: B[6] - 0.5, k: 'rise', v: 0.2},
    {at: B[6] + 1.5, k: 'blip', v: 0.24},
  ],
};
export default SCRIPT;
