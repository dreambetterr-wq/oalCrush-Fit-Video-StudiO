import {BRAND} from '../../brand';
import type {Beat, EpisodeSpec} from '../../types';

/**
 * GoalCrush Fit · GCF VS Ep 3 — "SITTING ALL DAY vs 5-MIN WALK BREAKS" (short, text-only, music bed only: the
 * voice-over is added later, so the master sits at −20 LUFS). One location: the Ep 2 lab (same navy look) with a
 * desk + chair per coach instead of the treadmills. RED (SIT) stays slumped on the phone; the GoalCrush kit (WALK)
 * gets up every "30 min" of a time-lapse clock and walks a few steps away, then is back at the desk (jump cuts).
 *
 * Science: Duran AT et al., Med Sci Sports Exerc 2023;55(5):847-855 (PMID 36728338), randomized crossover, 11
 * middle- and older-age adults, 8 h of sitting on 5 days: uninterrupted, or light walking every 30 or 60 min for 1 or
 * 5 min. Abstract: only 5 min every 30 min lowered the glucose response (iAUC) vs sitting; ALL break doses lowered
 * systolic BP (5 min / 30 min: −4.3 mmHg). So "every 60 min" = no BLOOD-SUGAR benefit (it still lowered BP).
 * The −58 % glucose figure is from the authors' university press release, not the abstract: claim marked 'press'.
 */
const RED = BRAND.red;
const GREEN = BRAND.green;
/** shot boundaries (s): hook, 7 time-lapse cuts (sit / walk ×3 / sit), data, rule, CTA */
const B = [0, 2.0, 2.5, 3.4, 3.9, 4.8, 5.3, 6.2, 7.0, 12.0, 15.0, 17.5];
const cam = (az: number, dist: number, height: number, lookY: number, to: {az?: number; dist?: number; height?: number; lookY?: number} = {}, fov = 38) => ({follow: 'origin' as const, az, dist, height, lookY, fov, to});
const SIT_A = {z0: 0, seat: {sleep: 0.4, open: 0.15}};
const SIT_B = {z0: 0, seat: {sleep: 0, open: 0}};
/** the break: up beside the chair (its outer side, clear of the chair and desk, 1.6 m from RED), a few steps away */
const WALK_B = {z0: 0.05, x: 0.83, heading: Math.PI};
const FF = cam(0, 6.4, 1.6, 0.8, {}, 40);
const ff = (id: string, i: number, walk: boolean): Beat => ({id, role: 'setup', from: B[i], to: B[i + 1], set: 'lab', cam: FF, walkers: {a: SIT_A, b: walk ? WALK_B : SIT_B}});

export const SCRIPT: EpisodeSpec = {
  id: 'sitting-vs-walk-breaks',
  format: 'short',
  title: 'SITTING ALL DAY vs 5-MIN WALK BREAKS',
  fps: 30,
  seconds: 17.5,
  width: 1080,
  height: 1920,
  takeaway: 'In a small lab study (11 adults, 8 h of sitting), 5-minute light walks every 30 minutes blunted the blood-sugar rise after meals and lowered blood pressure; hourly breaks lowered blood pressure but not blood sugar (Duran et al., 2023).',
  voice: {name: 'en-US-AndrewNeural', rate: '+6%'},
  gaits: {
    // an easy office walk, with the Ep 1 walking limits (pelvis yaw ±0.05 rad, roll 0.03, sway ±0.8 cm)
    walk: {speed: 1.2, period: 1.12, duty: 0.62, armSwing: 0.26, elbow: 0.45, elbowSwing: 0.1, lean: 0.04, lift: 0.065, hipDrop: 0.06, pelvisYaw: 0.05, pelvisRoll: 0.03, sway: 0.008},
  },
  characters: {
    // RED: the Ep 1 SLOW tired face; GoalCrush kit: the Ep 1 BRISK smile
    a: {label: 'SIT', shirt: RED, color: RED, face: {lid: 0.68, open: 0.9, brow: -0.35, tilt: -0.25, smile: -0.32, mouth: 0, wide: 0.8, smirk: -0.12, lookX: -0.3, lookY: -0.4}, gait: 'walk', x: -0.75, desk: true, fingersTogether: true},
    b: {label: 'WALK', shirt: null, color: GREEN, face: {lid: 0.1, open: 1.05, brow: 0.15, tilt: 0.15, smile: 0.8, mouth: 0.08, smirk: 0.12, wide: 1.05}, gait: 'walk', x: 0.35, desk: true, fingersTogether: true},
  },
  heart: {beatHz: {a: 1.2, b: 1.4}, flow: {a: 0.7, b: 0.9}},
  beats: [
    {id: 'hook', role: 'hook', from: B[0], to: B[1], set: 'lab', cam: cam(0, 6.9, 1.6, 0.8, {dist: 6.4}, 40), walkers: {a: SIT_A, b: SIT_B}},
    ff('ff-sit-1', 1, false),
    ff('ff-walk-1', 2, true),
    ff('ff-sit-2', 3, false),
    ff('ff-walk-2', 4, true),
    ff('ff-sit-3', 5, false),
    ff('ff-walk-3', 6, true),
    ff('ff-sit-4', 7, false),
    {id: 'data', role: 'data', from: B[8], to: B[9], set: 'lab', cam: cam(0, 6.6, 1.45, 0.72, {dist: 6.2}, 40), walkers: {a: SIT_A, b: SIT_B}},
    {id: 'rule', role: 'rule', from: B[9], to: B[10], set: 'lab', cam: cam(0, 6.6, 1.45, 0.72, {dist: 6.3}, 40), walkers: {a: SIT_A, b: WALK_B}},
    {id: 'cta', role: 'cta', from: B[10], to: B[11], set: 'lab', cam: cam(0, 6.6, 1.4, 0.8, {dist: 7.2, height: 1.6}, 40), walkers: {a: SIT_A, b: SIT_B}, dim: 0.25},
  ],
  overlays: [
    {kind: 'title', from: 0, to: B[1], text: 'Sitting 8h\na day?', sub: 'Do THIS every 30 min.'},
    // time-lapse clock: 25 min of sitting fly by, the 5-min walks run slower ([t, minutes since midnight])
    {kind: 'clock', from: B[1], to: B[8], label: 'FAST-FORWARD ▸▸', keys: [[B[1], 540], [B[2], 570], [B[3], 575], [B[4], 600], [B[5], 605], [B[6], 630], [B[7], 635], [B[8], 660]]},
    {kind: 'hud', from: B[1] + 0.1, to: B[8], y: 1.62, rows: [
      {at: B[1], text: {a: 'still sitting', b: 'sitting'}},
      {at: B[2], text: {a: 'still sitting', b: '5-min walk'}},
      {at: B[3], text: {a: 'still sitting', b: 'back to work'}},
      {at: B[4], text: {a: 'still sitting', b: '5-min walk'}},
      {at: B[5], text: {a: 'still sitting', b: 'back to work'}},
      {at: B[6], text: {a: 'still sitting', b: '5-min walk'}},
      {at: B[7], text: {a: 'still sitting', b: 'back to work'}},
    ]},
    {kind: 'bars', from: B[8], to: B[9], title: 'Blood sugar spike after meals', color: GREEN, noteColor: GREEN, note: 'WALK: blood pressure ↓ too (≈ 4 mmHg)', bars: [
      {label: 'SIT all day', value: 100, text: '100%', cue: '', color: RED},
      {label: 'WALK 5 min every 30 min', value: 42, text: '−58%', cue: '', color: GREEN},
    ]},
    {kind: 'chip', from: 9.8, to: 11.8, text: 'How many hours do YOU sit? 👇', color: '#ffffff', y: 1400, plain: true},
    {kind: 'chip', from: B[8] + 0.3, to: B[10], text: 'Duran et al., 2023 · Med Sci Sports Exerc · 11 adults, 8h sitting · small lab study', color: GREEN, y: 1560},
    {kind: 'rule', from: B[9], to: B[10], title: 'The rule', rows: [
      {text: '5-min walk every 30 min', ok: true},
      {text: 'every 60 min', sub: 'no blood-sugar benefit', ok: false},
    ]},
    {kind: 'cta', from: B[10], to: B[11], lead: [], text: ['Team SIT', 'or Team WALK?', '👇']},
  ],
  vo: [],
  claims: [
    {
      id: 'design',
      statement: '11 adults sat for 8 hours (small randomized crossover lab study, 2023).',
      numbers: ['11', '8', '2023'],
      source: {cite: 'Duran AT, Friel CP, Serafini MA, et al. Breaking Up Prolonged Sitting to Improve Cardiometabolic Risk: Dose-Response Analysis of a Randomized Crossover Trial. Med Sci Sports Exerc 2023;55(5):847-855.', pmid: '36728338', doi: '10.1249/MSS.0000000000003109'},
      pico: '11 middle- and older-age adults · 8 h sitting, light walking breaks every 30 or 60 min for 1 or 5 min · vs uninterrupted sitting · glucose iAUC, blood pressure',
      verified: 'abstract',
    },
    {
      id: 'dose',
      statement: 'Only 5-min walks every 30 min lowered the blood-sugar response; breaks every 60 min did not (blood sugar).',
      numbers: ['5', '30', '60'],
      source: {cite: 'Duran et al., Med Sci Sports Exerc 2023, abstract: glucose iAUC significantly attenuated only for every 30 min for 5 min (−11.8 [4.7], P = 0.017)', pmid: '36728338', doi: '10.1249/MSS.0000000000003109'},
      verified: 'abstract',
      caveat: 'Every-60-min breaks still lowered blood pressure: say "no blood-sugar benefit", never "no benefit".',
    },
    {
      id: 'glucose-58',
      statement: 'Blood-sugar spike after meals: −58% with 5-min walks every 30 min vs sitting all day (shown as 100% vs −58%).',
      numbers: ['100%', '58%'],
      source: {cite: 'Columbia University Irving Medical Center press release on Duran et al. 2023 (Jan 2023): walking 5 min every 30 min reduced blood sugar spikes after large meals by 58%', pmid: '36728338', doi: '10.1249/MSS.0000000000003109'},
      verified: 'press',
      caveat: 'Percentage not in the abstract (it reports the iAUC difference only); check the full text before publishing.',
    },
    {
      id: 'bp',
      statement: 'Walk breaks lowered blood pressure (5 min every 30 min: about −4 mmHg systolic vs sitting).',
      numbers: ['4'],
      source: {cite: 'Duran et al., Med Sci Sports Exerc 2023, abstract: systolic BP −4.3 (1.4) mmHg for every 30 min for 5 min; all break doses lowered systolic BP vs control', pmid: '36728338', doi: '10.1249/MSS.0000000000003109'},
      verified: 'abstract',
    },
  ],
  // music only (the voice-over is added later): the Ep 1 bed, no SFX, no foley; master −20 LUFS for VO headroom
  music: {file: 'audio/gcf/slow-vs-brisk/music.wav', gain: 0.45, duckDb: 0},
  sfx: [],
  master: {lufs: -20},
};
export default SCRIPT;
