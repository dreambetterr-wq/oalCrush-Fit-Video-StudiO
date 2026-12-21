import {BRAND} from '../../brand';
import type {CameraSpec, EpisodeSpec, Side, WalkerCue} from '../../types';
import {DIAGNOSTIC} from './diagnostic';

/**
 * GCF VS · INCLINE WALK vs STAIRMASTER — the full reel (≈ 39 s), dark lab, the approved V3 cast, gaits and gym
 * machines (diagnostic.ts) reused as they are. Hook → conflict (split screen, energy meters) → science (incline:
 * glutes + calves; StairMaster: quads lead with glutes + calves; heart rate ≠ calories) → payoff (no universal
 * winner: the one you work harder at and keep doing) → comment CTA. No calorie numbers anywhere.
 */
const RED = BRAND.red;
const GREEN = BRAND.green;

/** shot boundaries (s) */
const B = [0, 2.0, 3.7, 6.5, 9.2, 11.4, 13.75, 16.4, 18.95, 22.95, 26.25, 28.9, 31.7, 33.6, 35.9, 40];
/** voice-line starts (s) */
const VO = [0.1, 3.75, 7.6, 11.4, 13.75, 19.0, 23.05, 26.35, 31.85, 36.0];

const cam = (follow: Side | 'mid', az: number, dist: number, height: number, lookY: number, to: CameraSpec['to'] = {}, fov = 38): CameraSpec => ({follow, az, dist, height, lookY, fov, to});
const FRONT: Record<Side, WalkerCue> = {a: {z0: 0, inPlace: true}, b: {z0: 0, inPlace: true}};
const SIDE: Record<Side, WalkerCue> = {a: {z0: -0.75, inPlace: true}, b: {z0: 0.75, inPlace: true}};
const ONLY_A: Record<Side, WalkerCue> = {a: {z0: 0, inPlace: true}, b: {z0: 0, inPlace: true, hidden: true}};
const ONLY_B: Record<Side, WalkerCue> = {a: {z0: 0, inPlace: true, hidden: true}, b: {z0: 0, inPlace: true}};
const MUSCLES_A: WalkerCue['muscles'] = ['glutes', 'hamstrings', 'calves'];
const MUSCLES_B: WalkerCue['muscles'] = ['quads', 'glutes', 'calves'];
const XRAY_A: Record<Side, WalkerCue> = {a: {z0: 0, inPlace: true, muscles: MUSCLES_A}, b: ONLY_A.b};
const XRAY_B: Record<Side, WalkerCue> = {a: ONLY_B.a, b: {z0: 0, inPlace: true, muscles: MUSCLES_B}};

export const SCRIPT: EpisodeSpec = {
  id: 'incline-vs-stairmaster',
  title: 'INCLINE WALK vs STAIRMASTER',
  fps: 30,
  seconds: 40,
  width: 1080,
  height: 1920,
  takeaway: 'Both are hard, uphill lower-body work. Calories depend on body weight, intensity and time, so the better machine is the one you can work harder on and keep doing.',
  voice: {name: 'en-US-AndrewNeural', rate: '+6%'},
  gaits: DIAGNOSTIC.gaits,
  characters: DIAGNOSTIC.characters,
  heart: {beatHz: {a: 2.3, b: 2.4}, flow: {a: 1.2, b: 1.25}},
  beats: [
    // HOOK: both machines at once, then a push in
    {id: 'hook', role: 'hook', from: B[0], to: B[1], set: 'lab', cam: cam('mid', -0.28, 6.0, 1.45, 1.2, {az: -0.22, dist: 5.6}), walkers: FRONT},
    {id: 'hook-push', role: 'hook', from: B[1], to: B[2], set: 'lab', cam: cam('mid', 0.3, 5.2, 1.35, 1.15, {az: 0.22, dist: 4.6}), walkers: FRONT},
    // CONFLICT: split screen, RED on top, GREEN below; side profiles (the slope and the staircase read), then front
    {id: 'split-side', role: 'setup', from: B[2], to: B[3], set: 'lab', cam: cam('mid', 0, 5, 1.3, 1.1), walkers: FRONT,
      split: {a: cam('a', -1.42, 4.6, 1.3, 1.25, {az: -1.3, dist: 4.3}, 62), b: cam('b', 1.42, 4.6, 1.3, 1.3, {az: 1.3, dist: 4.3}, 62), labels: {a: 'INCLINE WALK', b: 'STAIRMASTER'}}},
    {id: 'split-front', role: 'setup', from: B[3], to: B[4], set: 'lab', cam: cam('mid', 0, 5, 1.3, 1.1), walkers: FRONT,
      split: {a: cam('a', -0.85, 3.9, 1.7, 1.3, {az: -0.95, dist: 3.6}, 62), b: cam('b', 0.45, 3.9, 1.6, 1.4, {az: 0.6, dist: 3.6}, 62), labels: {a: 'INCLINE WALK', b: 'STAIRMASTER'}}},
    {id: 'who', role: 'setup', from: B[4], to: B[5], set: 'lab', cam: cam('mid', -1.5, 6.2, 1.1, 1.1, {az: -1.38, dist: 5.8}, 40), walkers: SIDE},
    // SCIENCE A: the incline
    {id: 'incline', role: 'mechanism', from: B[5], to: B[6], set: 'lab', cam: cam('a', 1.5, 3.9, 1.15, 1.05, {az: 1.36, dist: 3.6}, 40), walkers: ONLY_A},
    {id: 'incline-xray', role: 'mechanism', from: B[6], to: B[7], set: 'lab', cam: cam('a', 1.25, 3.3, 1.1, 0.95, {az: 1.05, dist: 3.1}, 40), walkers: XRAY_A, xray: {at: 0.15, dur: 0.5, anatomy: 'legs'}},
    {id: 'incline-xray-back', role: 'mechanism', from: B[7], to: B[8], set: 'lab', cam: cam('a', -2.45, 3.0, 1.15, 0.85, {az: -2.25, dist: 2.8}, 38), walkers: XRAY_A, xray: {at: 0, dur: 0, anatomy: 'legs'}},
    // SCIENCE B: the StairMaster
    {id: 'stair', role: 'mechanism', from: B[8], to: B[9], set: 'lab', cam: cam('b', -1.5, 4.0, 1.3, 1.25, {az: -1.36, dist: 3.7}, 42), walkers: ONLY_B},
    {id: 'stair-xray', role: 'mechanism', from: B[9], to: B[10], set: 'lab', cam: cam('b', -1.15, 3.6, 1.25, 1.1, {az: -0.95, dist: 3.3}, 42), walkers: XRAY_B, xray: {at: 0.15, dur: 0.5, anatomy: 'legs'}},
    // SCIENCE C: effort — heart x-ray on both, heart-rate trace; then what calories depend on
    {id: 'heart', role: 'data', from: B[10], to: B[11], set: 'lab', cam: cam('mid', 0.15, 4.8, 2.15, 1.45, {az: 0.05, dist: 4.5}), walkers: FRONT, xray: {at: 0.1, dur: 0.5}},
    {id: 'rule', role: 'rule', from: B[11], to: B[12], set: 'lab', cam: cam('mid', -0.35, 6.4, 1.2, 1.0, {az: -0.25}), walkers: FRONT, dim: 0.45},
    // PAYOFF
    {id: 'payoff', role: 'result', from: B[12], to: B[13], set: 'lab', cam: cam('mid', 1.45, 6.0, 1.2, 1.1, {az: 1.3, dist: 5.5}, 40), walkers: SIDE},
    {id: 'payoff-close', role: 'result', from: B[13], to: B[14], set: 'lab', cam: cam('mid', 0.2, 4.9, 1.45, 1.4, {az: 0.08, dist: 4.5}), walkers: FRONT},
    {id: 'cta', role: 'cta', from: B[14], to: B[15], set: 'lab', cam: cam('mid', -0.2, 6.2, 1.3, 1.05, {az: -0.12, dist: 6.6}), walkers: FRONT, dim: 0.5},
  ],
  overlays: [
    {kind: 'title', from: 0, to: B[2] - 0.05, text: 'INCLINE WALK\nvs STAIRMASTER', sub: 'Which burns more?'},
    {kind: 'meter', from: B[3] + 0.15, to: B[4], title: 'Energy demand', level: {a: 0.7, b: 0.72}, sway: 0.09, top: 862, labels: {a: 'INCLINE', b: 'STAIRMASTER'}},
    {kind: 'chip', from: B[4] + 0.1, to: B[5], text: 'Who works harder?', color: '#ffffff', y: 300, plain: true},
    {kind: 'tags', from: B[4] + 0.1, to: B[5]},
    {kind: 'pointer', from: B[5] + 0.2, to: B[5] + 1.2, side: 'a', text: 'STEEP INCLINE', at: [0, 0.05, -0.2], dx: 170, dy: 210},
    {kind: 'pointer', from: B[5] + 1.1, to: B[6], side: 'a', text: 'LIFT YOUR BODY', at: [0, 1.0, 0], dx: 190, dy: -280},
    {kind: 'chip', from: B[6] + 0.2, to: B[8], text: 'vs flat walking · same speed', color: RED, y: 250},
    {kind: 'pointer', from: B[6] + 0.7, to: B[7], side: 'a', text: 'GLUTES', at: [0, 0.92, -0.1], dx: -200, dy: -220},
    {kind: 'pointer', from: B[6] + 1.3, to: B[7], side: 'a', text: 'CALVES', at: [0, 0.3, -0.05], dx: -210, dy: 160},
    {kind: 'pointer', from: B[7] + 0.2, to: B[8], side: 'a', text: 'MORE MUSCLE WORK', at: [0, 0.75, -0.1], dx: -210, dy: -300},
    {kind: 'pointer', from: B[8] + 0.3, to: B[9], side: 'b', text: 'STEP UP vs GRAVITY', at: [0, 1.0, 0], dx: 60, dy: -330},
    {kind: 'chip', from: B[9] + 0.2, to: B[10], text: 'Every step lifts your body weight', color: GREEN, y: 250},
    {kind: 'pointer', from: B[9] + 0.4, to: B[10], side: 'b', text: 'QUADS', at: [0, 0.78, 0.12], dx: -200, dy: -200},
    {kind: 'pointer', from: B[9] + 1.0, to: B[10], side: 'b', text: 'GLUTES', at: [0, 0.95, -0.12], dx: 210, dy: -260},
    {kind: 'pointer', from: B[9] + 1.6, to: B[10], side: 'b', text: 'CALVES', at: [0, 0.35, -0.08], dx: 240, dy: -40},
    {kind: 'lineChart', from: B[10] + 0.1, to: B[11], title: 'Heart rate', level: {a: 0.38, b: 0.42}, wiggle: {a: 0.5, b: 0.5}, ecg: {a: 2.3, b: 2.45}, note: 'Shows effort, not calories burned'},
    {kind: 'rule', from: B[11], to: B[12], title: 'Calories burned depend on', rows: [
      {text: 'Body weight', ok: true},
      {text: 'Intensity', sub: 'how hard you push', ok: true},
      {text: 'Duration', sub: 'how long you keep going', ok: true},
    ]},
    {kind: 'chip', from: B[13] + 0.15, to: B[14], text: 'The one YOU work harder at\nand stick with', color: '#ffffff', y: 210, plain: true},
    {kind: 'cta', from: B[14], to: B[15], text: ['INCLINE WALK', 'or STAIRMASTER?', 'Which one are you? 👇']},
  ],
  vo: [
    {at: VO[0], text: 'Which burns more calories: walking uphill, or climbing stairs?', keys: ['uphill', 'stairs']},
    {at: VO[1], text: 'Red walks a steep incline. Green climbs the StairMaster.', keys: ['incline', 'StairMaster']},
    {at: VO[2], text: 'Both feel brutal. So who works harder?', keys: ['harder']},
    {at: VO[3], text: 'Walking uphill lifts your body with every step.', keys: ['lifts']},
    {at: VO[4], text: 'Versus flat walking at the same speed, your glutes and calves work harder, and burn more energy.', keys: ['glutes', 'calves', 'energy']},
    {at: VO[5], text: 'The StairMaster makes you step up, again and again, against gravity.', keys: ['gravity']},
    {at: VO[6], text: 'Your quads lead, with glutes and calves driving every step.', keys: ['quads', 'glutes', 'calves']},
    {at: VO[7], text: 'Heart rate shows effort, not calories. Calories depend on body weight, intensity and time.', keys: ['effort', 'weight', 'intensity', 'time']},
    {at: VO[8], text: 'So, which one wins? The one that lets you work harder, and stay consistent.', keys: ['you', 'consistent']},
    {at: VO[9], text: 'Incline walk or StairMaster? Tell me in the comments.', keys: ['comments']},
  ],
  claims: [
    {
      id: 'incline-cost',
      statement: 'Walking uphill costs more energy than walking on the flat; the cost per metre rises with the gradient.',
      numbers: [],
      source: {cite: 'Minetti AE, Moia C, Roi GS, Susta D, Ferretti G. Energy cost of walking and running at extreme uphill and downhill slopes. J Appl Physiol 2002;93(3):1039-46.', pmid: '12183501', doi: '10.1152/japplphysiol.01177.2001'},
      pico: 'P: 10 runners. E: treadmill walking/running at gradients −0.45…+0.45. C: level. O: cost of walking 1.64 J/kg/m level, rising on positive slopes to 17.33 J/kg/m at +0.45.',
      verified: 'abstract',
      caveat: 'Small sample of runners; the video shows no numbers and claims only the direction (more energy uphill than flat).',
    },
    {
      id: 'incline-muscles',
      statement: 'Compared with level walking at the same speed, uphill walking increases hip (glutes, hamstrings), knee and ankle (calf) extensor muscle activity.',
      numbers: [],
      source: {cite: 'Franz JR, Kram R. The effects of grade and speed on leg muscle activations during walking. Gait Posture 2012;35(1):143-7.', pmid: '21962846', doi: '10.1016/j.gaitpost.2011.08.025'},
      pico: 'P: 10 young adults. E: treadmill walking up to +9° at 0.75–1.75 m/s. C: level walking at the same speed. O: stance EMG up — GMAX +345%, BF +635%, VM +366%, MG +175%, SOL +136% at +9°.',
      verified: 'abstract',
      caveat: 'EMG activity, not calories. The quads (VM, RF) also rise; the video highlights glutes, hamstrings and calves for the incline.',
    },
    {
      id: 'stair-muscles',
      statement: 'Climbing stairs is driven mainly by the knee extensors (quads) with the ankle plantar flexors (calves); the hip extensors (glutes) contribute.',
      numbers: [],
      source: {cite: 'McFadyen BJ, Winter DA. An integrated biomechanical analysis of normal stair ascent and descent. J Biomech 1988;21(9):733-44.', pmid: '3182877', doi: '10.1016/0021-9290(88)90282-5'},
      pico: 'P: 3 healthy men. E: stair ascent (22 cm riser). O: EMG + kinetics: knee extensors dominant with ankle plantar flexors; hip patterns the most variable.',
      verified: 'abstract',
      caveat: 'Tiny sample on a fixed staircase, not a stepmill; glute role stated as "helping", not leading.',
    },
    {
      id: 'stair-intensity',
      statement: 'Stair climbing is vigorous work: repeatedly lifting the body against gravity raises oxygen uptake and heart rate high.',
      numbers: [],
      source: {cite: 'Teh KC, Aziz AR. Heart rate, oxygen uptake, and energy cost of ascending and descending the stairs. Med Sci Sports Exerc 2002;34(4):695-9.', pmid: '11932581', doi: '10.1097/00005768-200204000-00021'},
      pico: 'P: 103 adults. E: ascending 11 storeys (180 steps). O: VO2 33.5 mL/kg/min, HR 159 bpm in the last 30 s (≈ 9.6 METs).',
      verified: 'abstract',
      caveat: 'Public staircase, not a StairMaster; no numbers are shown and no head-to-head with incline walking is claimed.',
    },
    {
      id: 'hr-not-calories',
      statement: 'Heart rate reflects effort, but it is not a calorie count: wrist devices track heart rate fairly well yet estimate energy expenditure poorly.',
      numbers: [],
      source: {cite: 'Shcherbina A, Mattsson CM, Waggott D, et al. Accuracy in wrist-worn, sensor-based measurements of heart rate and energy expenditure in a diverse cohort. J Pers Med 2017;7(2):3.', pmid: '28538708', doi: '10.3390/jpm7020003'},
      pico: 'P: 60 adults. E: 7 wrist devices vs ECG and indirect calorimetry. O: HR median error < 5% (cycling) for 6 devices; no device had EE error < 20%.',
      verified: 'abstract',
      caveat: 'The heart-rate graphic has no axis or numbers.',
    },
    {
      id: 'calorie-factors',
      statement: 'Calories burned depend on body weight, intensity and duration (energy = METs × body mass × time).',
      numbers: [],
      source: {cite: 'Ainsworth BE, Haskell WL, Herrmann SD, et al. 2011 Compendium of Physical Activities: a second update of codes and MET values. Med Sci Sports Exerc 2011;43(8):1575-81.', pmid: '21681120', doi: '10.1249/MSS.0b013e31821ece12'},
      verified: 'guideline',
      caveat: 'The kcal = MET × kg × h relation is the Compendium method, not stated in the abstract. Fitness enters through how hard and how long a person can work.',
    },
  ],
  music: {file: 'audio/gcf/slow-vs-brisk/music.wav', gain: 0.38, duckDb: -12},
  foley: {file: 'audio/gcf/incline-vs-stairmaster/foley.wav', gain: 1, mix: {ambience: 0.45, steps: 0.24, heart: 0.32}},
  sfx: [
    {at: B[2] - 0.15, k: 'whoosh', v: 0.16},
    {at: B[3] + 0.15, k: 'blip', v: 0.12},
    {at: B[6] + 0.1, k: 'xray', v: 0.2},
    {at: B[9] + 0.1, k: 'xray', v: 0.2},
    {at: B[10] + 0.1, k: 'thump', v: 0.18},
    {at: B[11] - 0.1, k: 'whoosh', v: 0.12},
    {at: B[14] - 0.2, k: 'rise', v: 0.16},
  ],
  master: {lufs: -14},
};

export default SCRIPT;
