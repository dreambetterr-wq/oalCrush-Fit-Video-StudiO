import {BRAND} from '../../brand';
import {CAM} from '../../presets/camera';
import type {EpisodeSpec} from '../../types';

/**
 * GoalCrush Fit · Pilot — "SLOW vs BRISK WALK" (master template re-cut of GCF VS Ep 1).
 * Science: the main study compares walkers by their own walking pace (Stamatakis et al., BJSM 2018).
 * It does NOT compare the same walk at two speeds, so the script says "compared with slow walkers" and never
 * "same walk, only the speed differs". Every number below belongs to a claim at the bottom of this file.
 */
const RED = BRAND.red;
const GREEN = BRAND.green;

/** voice line starts (s), set from the measured line lengths (no overlaps: checked by lint) */
const VO = [0.05, 1.75, 6.2, 9.25, 12.55, 16.3, 25.85, 28.6, 34.4];
/** shot boundaries (s): a cut every 1.5–3.3 s */
const B = [0, 1.75, 4.0, 6.2, 9.25, 11.0, 12.55, 14.7, 16.3, 19.2, 22.5, 25.85, 28.6, 31.0, 34.35, 37.1, 40.0];
const SAME = {a: {z0: 0}, b: {z0: 0}};
const LAB = {a: {z0: 0, inPlace: true}, b: {z0: 0, inPlace: true}};
const CALMER = {lid: 0.3, open: 1, brow: -0.1, tilt: 0.1, smile: 0.1, lookX: 0, lookY: 0};
const SMILE = {lid: 0.12, brow: -0.15, tilt: 0.45, smile: 0.35, wide: 0.95, lookX: 0, lookY: 0};

export const SCRIPT: EpisodeSpec = {
  id: 'slow-vs-brisk',
  title: 'SLOW vs BRISK WALK',
  fps: 30,
  seconds: 40,
  width: 1080,
  height: 1920,
  takeaway: 'Walk fast enough that you can talk but not sing: in a large observational study, a brisk pace was associated with a lower risk of death than a slow one.',
  voice: {name: 'en-US-AndrewNeural', rate: '+6%'},
  gaits: {
    // every angle in radians. Pelvis yaw ±0.05 (≈3°), thorax counter-yaw ∓0.07 (≈4°, cast/gaitStyle.ts), pelvis
    // drop (roll) 0.03 with the thorax kept level, lateral sway ±0.8 cm, head held forward; hipDrop (m) keeps
    // slack in the knee at heel strike so it does not snap straight (no per-step pop)
    // slow: relaxed arms (elbow 0.2–0.26 rad ≈ 11–15°, swing ±0.175 ≈ ±10°), bob ±0.7 cm; slouch from gaitStyle
    slow: {speed: 0.85, period: 1.4, duty: 0.66, hipDrop: 0.055, armSwing: 0.175, armBias: -0.02, elbow: 0.2, elbowSwing: 0.06, lean: 0.0, lift: 0.045, pelvisYaw: 0.05, pelvisRoll: 0.03, sway: 0.008, bob: 0.007},
    avg: {speed: 1.3, period: 1.15, duty: 0.62, hipDrop: 0.06, armSwing: 0.28, elbow: 0.5, elbowSwing: 0.1, lean: 0.04, lift: 0.065, pelvisYaw: 0.05, pelvisRoll: 0.03, sway: 0.008},
    // brisk: elbows held ~90° (1.5–1.56 rad) the whole cycle; forward swing stops with the hand at lower-chest
    // height, the backswing carries the elbow behind the torso (upper arm −0.56…+0.30 rad from vertical)
    brisk: {speed: 1.75, period: 1.0, duty: 0.6, hipDrop: 0.065, armSwing: 0.43, armBias: -0.13, elbow: 1.5, elbowSwing: 0.06, lean: 0.09, lift: 0.08, pelvisYaw: 0.05, pelvisRoll: 0.03, sway: 0.008},
    // the red SLOW coach walks exactly as in the approved draft 3 (commit 2e9b760): its own gait values, hand pass
    // and no style pass (character motion: 'draft3')
    slow3: {speed: 0.85, period: 1.4, duty: 0.66, armSwing: 0.1, armBias: -0.03, elbow: 0.16, elbowSwing: 0.05, lean: 0.0, lift: 0.045, pelvisYaw: 0.04},
    avg3: {speed: 1.3, period: 1.15, duty: 0.62, armSwing: 0.28, elbow: 0.5, elbowSwing: 0.1, lean: 0.04, lift: 0.065},
    brisk3: {speed: 1.75, period: 1.0, duty: 0.6, armSwing: 0.46, armBias: 0.0, elbow: 1.1, elbowSwing: 0.18, lean: 0.09, lift: 0.08},
  },
  characters: {
    a: {label: 'SLOW', shirt: RED, color: RED, face: {lid: 0.68, open: 0.9, brow: -0.35, tilt: -0.25, smile: -0.32, mouth: 0, wide: 0.8, smirk: -0.12, lookX: -0.3, lookY: -0.4}, gait: 'slow3', x: -0.45, motion: 'draft3'},
    b: {label: 'BRISK', shirt: null, color: GREEN, face: {lid: 0.1, open: 1.05, brow: 0.15, tilt: 0.15, smile: 0.8, mouth: 0.08, smirk: 0.12, wide: 1.05}, gait: 'brisk', x: 0.45},
  },
  faceStyle: 'refined',
  heart: {beatHz: {a: 1.15, b: 2.0}, flow: {a: 0.35, b: 1.1}},
  beats: [
    // HOOK: question on screen and both already walking on frame 0
    {id: 'hook', role: 'hook', from: B[0], to: B[1], set: 'street', cam: CAM.heroFront({height: 0.7}), walkers: SAME},
    {id: 'setup', role: 'setup', from: B[1], to: B[2], set: 'street', cam: CAM.trackSide(), walkers: {a: {z0: 0.9}, b: {z0: 0}}},
    // medium side shot (no close-up hands): BRISK overtakes SLOW
    {id: 'talk', role: 'setup', from: B[2], to: B[3], set: 'street', cam: CAM.medium('b'), walkers: {a: {z0: 0.8}, b: {z0: 0}}},
    {id: 'intensity', role: 'data', from: B[3], to: B[4], set: 'lab', cam: CAM.labOrbit(), walkers: LAB},
    {id: 'xray', role: 'mechanism', from: B[4], to: B[5], set: 'lab', cam: CAM.labOrbit({az: 0.35, dist: 4.6, to: {az: 0.55, dist: 4.3}}), walkers: LAB, xray: {at: 0.1, dur: 0.6}},
    {id: 'xray-b', role: 'mechanism', from: B[5], to: B[6], set: 'lab', cam: CAM.close('b', {az: -0.5, dist: 2.05, height: 1.42, lookY: 1.3, to: {az: -0.38, dist: 1.9}}), walkers: {a: {z0: 0, inPlace: true, hidden: true}, b: {z0: 0, inPlace: true}}, xray: {at: 0, dur: 0}},
    {id: 'study-a', role: 'study', from: B[6], to: B[7], set: 'street', cam: CAM.lowWide(), walkers: {a: {z0: -0.8}, b: {z0: 0}}, dim: 0.35},
    {id: 'study-b', role: 'study', from: B[7], to: B[8], set: 'street', cam: CAM.trackSide({az: -0.6, to: {az: -0.8, dist: 6.4}}), walkers: {a: {z0: 0.8, x: -0.9}, b: {z0: 0, x: 0.9}}, dim: 0.35},
    {id: 'result-1', role: 'result', from: B[8], to: B[9], set: 'street', cam: CAM.rearHigh(), walkers: {a: {z0: 1.3, x: -0.7}, b: {z0: 0, x: 0.7}}, dim: 0.3},
    {id: 'result-2', role: 'result', from: B[9], to: B[10], set: 'street', cam: CAM.trackSide({follow: 'b', az: -0.55, to: {az: -0.75, dist: 6.4}}), walkers: {a: {z0: 2.8, x: -0.85}, b: {z0: 0, x: 0.85}}, dim: 0.3},
    {id: 'result-3', role: 'result', from: B[10], to: B[11], set: 'street', cam: CAM.heroFront({follow: 'b', az: 0.22, dist: 6.6, height: 0.6, lookY: 1.5, to: {dist: 5.9, height: 0.7}, lead: 0}), walkers: {a: {z0: 1.6}, b: {z0: 0}}, dim: 0.3},
    {id: 'average', role: 'nuance', from: B[11], to: B[12], set: 'park', cam: CAM.heroFront({az: 0.38, height: 0.8}), walkers: {a: {z0: 0, rampTo: 'avg3', rampAt: 0.4, rampDur: 1.0, faceTo: CALMER, faceAt: 0.5}, b: {z0: 0.6}}},
    {id: 'caveat', role: 'nuance', from: B[12], to: B[13], set: 'park', cam: CAM.trackSide({az: 0.5, to: {az: 0.65, dist: 6.6}}), walkers: {a: {z0: 0.6, gait: 'avg3', faceTo: CALMER, faceAt: 0}, b: {z0: 0}}},
    {id: 'rule', role: 'rule', from: B[13], to: B[14], set: 'park', cam: CAM.crane({height: 1.6, lookY: 1.2, lead: 0, to: {height: 2.6, dist: 8.2, az: 0.25}}), walkers: {a: {z0: 0, gait: 'brisk3', faceTo: SMILE, faceAt: 0}, b: {z0: 0}}, dim: 0.3},
    {id: 'cta', role: 'cta', from: B[14], to: B[15], set: 'park', cam: CAM.heroFront({az: 0.25, height: 0.75, to: {dist: 7.0}}), walkers: {a: {z0: 0, gait: 'brisk3', faceTo: SMILE, faceAt: 0}, b: {z0: 0}}, dim: 0.3},
    {id: 'cta-end', role: 'cta', from: B[15], to: B[16], set: 'park', cam: CAM.rearHigh({height: 2.0, lookY: 1.3, to: {az: Math.PI - 0.05, height: 2.6}}), walkers: {a: {z0: 0, gait: 'brisk3', faceTo: SMILE, faceAt: 0, x: 0.45}, b: {z0: 0, x: -0.45}}, dim: 0.35},
  ],
  overlays: [
    {kind: 'title', from: 0, to: B[1], text: 'SLOW vs BRISK', sub: 'Does speed matter?'},
    {kind: 'tags', from: B[1] + 0.05, to: B[2]},
    {kind: 'gauge', from: B[3] + 0.1, to: B[4] - 0.05, title: 'Exercise intensity', zones: ['LIGHT', 'MODERATE', 'VIGOROUS'], needles: {a: 0.17, b: 0.5}, source: 'Intensity bands: WHO 2020 guidelines · Compendium of Physical Activities'},
    {kind: 'lineChart', from: B[4] + 0.15, to: B[5], title: 'Heart rate', level: {a: 0.3, b: 0.72}, wiggle: {a: 0.03, b: 0.05}},
    {kind: 'pointer', from: B[5] + 0.2, to: B[6], side: 'b', text: 'BRISK · HEART', at: [0.035, 1.34, 0.08], dx: -170, dy: -260},
    // the study card opens on "Researchers"; each line appears on its spoken number
    {kind: 'study', from: VO[4] + 0.05, to: B[8] - 0.05, tag: 'Observational study', title: 'Stamatakis et al., 2018', lines: ['11 British surveys', '50,225 walkers', 'Br J Sports Med'], cues: ['11', '50,000', '']},
    // results open with the first number; each bar and its count-up start on its spoken number
    {kind: 'bars', from: VO[5] + 2.85, to: B[11], title: 'Brisk vs slow pace · risk of death', bars: [{label: 'Any cause', value: 24, text: '−24%', cue: '24%'}, {label: 'Cardiovascular', value: 21, text: '−21%', cue: '21%'}], note: 'Observational study, self-rated pace: an association, not proof of cause.', color: GREEN},
    {kind: 'chip', from: VO[6] + 0.3, to: B[12], text: 'Average pace · lower risk too', color: GREEN, y: 230},
    {kind: 'chip', from: VO[7] + 0.15, to: B[13], text: 'Observational · not proof', color: '#ffb547', y: 230},
    {kind: 'iconRow', from: B[13] + 0.05, to: B[14], title: 'THE TALK TEST', sub: 'You can talk, but you cannot comfortably sing.', items: [{icon: 'talk', label: 'Talk', ok: true, cue: 'talk,'}, {icon: 'sing', label: 'Sing', ok: false, cue: 'sing,'}]},
    {kind: 'tags', from: B[14] + 1.2, to: B[16]},
    {kind: 'cta', from: B[14] + 0.05, to: B[16], text: ['Team SLOW', 'or Team BRISK?', 'Comment below.']},
  ],
  vo: [
    {at: VO[0], text: 'Does your walking speed really matter?', keys: ['speed', 'matter?']},
    {at: VO[1], text: 'One strolls. One walks briskly: fast enough to talk, but not to sing.', keys: ['strolls.', 'briskly:', 'talk,', 'sing.']},
    {at: VO[2], text: 'A brisk pace moves walking from light to moderate intensity.', keys: ['light', 'moderate']},
    {at: VO[3], text: 'Your heart beats faster and pumps more blood to your working muscles.', keys: ['heart', 'blood', 'muscles.']},
    {at: VO[4], text: 'Researchers pooled 11 British surveys of over 50,000 walkers.', keys: ['11', '50,000']},
    {at: VO[5], text: 'Compared with slow walkers, a brisk pace was associated with a 24% lower risk of death from any cause, and a 21% lower risk of cardiovascular death.', keys: ['associated', '24%', '21%']},
    {at: VO[6], text: 'Even an average pace was associated with lower risk.', keys: ['average']},
    {at: VO[7], text: 'It is an observational link, not proof. The rule: talk, yes. Sing, no.', keys: ['observational', 'proof.', 'talk,', 'sing,']},
    {at: VO[8], text: 'Team SLOW or Team BRISK? Tell me in the comments.', keys: ['slow', 'brisk?'], captionWords: 5},
  ],
  claims: [
    {
      id: 'pace-mortality',
      statement: 'Compared with self-rated slow walkers, brisk/fast walkers had a 24% lower risk of all-cause death and a 21% lower risk of cardiovascular death.',
      numbers: ['24%', '21%', '−24%', '−21%'],
      source: {cite: 'Stamatakis E, Kelly P, Strain T, et al. Self-rated walking pace and all-cause, cardiovascular disease and cancer mortality: individual participant pooled analysis of 50 225 walkers from 11 population British cohorts. Br J Sports Med 2018;52(12):761-768.', pmid: '29858463', doi: '10.1136/bjsports-2017-098677'},
      pico:
        'P: 50,225 walkers from 11 population surveys in England and Scotland (1994–2008), linked to mortality records. E: self-rated brisk/fast walking pace. C: self-rated slow pace. O: all-cause death HR −24% (95% CI 13–33%), CVD death −21% (95% CI 1–38%), multivariable-adjusted, excluding events in the first 2 years (n=49,731).',
      verified: 'abstract',
      caveat: 'Observational, self-reported pace: association, not causation (said on screen and in the voice). Not a same-duration slow-vs-brisk experiment. CVD CI is wide (1–38%).',
    },
    {
      id: 'pace-average',
      statement: 'An average pace (vs slow) was also linked to lower risk.',
      numbers: [],
      source: {cite: 'Stamatakis et al., Br J Sports Med 2018', pmid: '29858463'},
      pico: 'Average vs slow pace: all-cause death −20% (95% CI 12–28%), CVD death −24% (95% CI 9–36%). No numbers shown in the video.',
      verified: 'abstract',
    },
    {
      id: 'study-size',
      statement: 'Researchers pooled 11 British surveys of over 50,000 walkers (50,225).',
      numbers: ['11', '50,000', '50,225', '2018'],
      source: {cite: 'Stamatakis et al., Br J Sports Med 2018', pmid: '29858463'},
      verified: 'abstract',
    },
    {
      id: 'intensity-bands',
      statement: 'Slow strolling is light-intensity activity; brisk walking is moderate-intensity activity.',
      numbers: ['2020'],
      source: {cite: 'Bull FC et al. WHO 2020 guidelines on physical activity and sedentary behaviour. Br J Sports Med 2020;54:1451-62 (moderate = 3–6 METs); Ainsworth BE et al. 2011 Compendium of Physical Activities. Med Sci Sports Exerc 2011;43:1575-81.', pmid: '33239350'},
      verified: 'guideline',
      caveat: 'Abstracts do not list the MET values; band definitions and walking MET codes need a check against the full documents before final publish. The gauge shows no numbers.',
    },
    {
      id: 'blood-flow',
      statement: 'During exercise the heart beats faster and pumps more blood to the working muscles.',
      numbers: [],
      source: {cite: 'Joyner MJ, Casey DP. Regulation of increased blood flow (hyperemia) to muscles during exercise. Physiol Rev 2015;95:549-601.', pmid: '25834232'},
      verified: 'abstract',
      caveat: 'Qualitative (heart-rate chart has no axis numbers).',
    },
    {
      id: 'talk-test',
      statement: 'Moderate intensity: you can talk but not sing (talk test).',
      numbers: [],
      source: {cite: 'Reed JL, Pipe AL. The talk test: a useful tool for prescribing and monitoring exercise intensity. Curr Opin Cardiol 2014;29:475-80. "Talk but not sing" wording: US CDC physical activity intensity guidance.', pmid: '25010379'},
      verified: 'guideline',
      caveat: 'Validated rule of thumb, not a precise threshold.',
    },
  ],
  // procedural documentary score (scripts/gcf/build-music.py), ducked 10 dB under the voice from the word timings
  music: {file: 'audio/gcf/slow-vs-brisk/music.wav', gain: 0.4, duckDb: -12},
  // footsteps −10 dB and ambience −4.4 dB relative to the heartbeats (scripts/gcf/build-foley.mjs)
  foley: {file: 'audio/gcf/slow-vs-brisk/foley.wav', gain: 1, mix: {ambience: 0.45, steps: 0.22, heart: 0.32}},
  // sound only where it reinforces the picture: 3 location changes, the x-ray switch, the two results,
  // the talk-test check and cross, a lift into the CTA (was 22 events, a whoosh on every cut)
  sfx: [
    // location changes: street → lab, lab → street, street → park
    ...[B[3], B[6], B[11]].map((at) => ({at: at - 0.2, k: 'whoosh', v: 0.14})),
    {at: B[4] + 0.1, k: 'xray', v: 0.2},
    {at: VO[5] + 3.17, k: 'thump', v: 0.2},
    {at: VO[5] + 6.49, k: 'thump', v: 0.2},
    {at: VO[7] + 3.11, k: 'blip', v: 0.26},
    {at: VO[7] + 4.56, k: 'thump', v: 0.22},
    {at: B[14] - 0.5, k: 'rise', v: 0.2},
  ],
};
export default SCRIPT;
