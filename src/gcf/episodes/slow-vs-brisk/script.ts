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

/** beat boundaries (s) */
const B = [0, 2.0, 4.1, 6.6, 10.3, 12.3, 14.4, 18.4, 22.4, 27.1, 29.45, 32.4, 35.4, 40.0];
const SAME = {a: {z0: 0}, b: {z0: 0}};

export const SCRIPT: EpisodeSpec = {
  id: 'slow-vs-brisk',
  title: 'SLOW vs BRISK WALK',
  fps: 30,
  seconds: 40,
  width: 1080,
  height: 1920,
  takeaway: 'Walk fast enough that you can talk but not sing: in a large study, brisk walkers had a lower risk of death than slow walkers.',
  voice: {name: 'en-US-AndrewNeural', rate: '+6%'},
  gaits: {
    slow: {speed: 0.85, period: 1.4, duty: 0.66, armSwing: 0.1, armBias: -0.03, elbow: 0.16, elbowSwing: 0.05, lean: 0.0, lift: 0.045, pelvisYaw: 0.04},
    avg: {speed: 1.3, period: 1.15, duty: 0.62, armSwing: 0.28, elbow: 0.5, elbowSwing: 0.1, lean: 0.04, lift: 0.065},
    brisk: {speed: 1.75, period: 1.0, duty: 0.6, armSwing: 0.46, armBias: 0.0, elbow: 1.1, elbowSwing: 0.18, lean: 0.09, lift: 0.08},
  },
  characters: {
    a: {label: 'SLOW', shirt: RED, color: RED, face: {lid: 0.62, open: 0.9, brow: -0.2, tilt: -0.15, smile: -0.12, mouth: 0, wide: 0.85, lookX: -0.25, lookY: -0.1}, gait: 'slow', x: -0.45},
    b: {label: 'BRISK', shirt: null, color: GREEN, face: {lid: 0.15, brow: -0.1, tilt: 0.35, smile: 0.4, smirk: 0.15, wide: 0.9}, gait: 'brisk', x: 0.45},
  },
  heart: {beatHz: {a: 1.15, b: 2.0}, flow: {a: 0.35, b: 1.1}},
  beats: [
    {id: 'hook', role: 'hook', from: B[0], to: B[1], set: 'street', cam: CAM.heroFront({height: 0.7}), walkers: SAME},
    {id: 'setup', role: 'setup', from: B[1], to: B[2], set: 'street', cam: CAM.trackSide(), walkers: {a: {z0: 0.9}, b: {z0: 0}}},
    {id: 'talk', role: 'setup', from: B[2], to: B[3], set: 'street', cam: CAM.close('b'), walkers: {a: {z0: -1.5}, b: {z0: 0}}},
    {id: 'intensity', role: 'data', from: B[3], to: B[4], set: 'lab', cam: CAM.labOrbit(), walkers: {a: {z0: 0, inPlace: true}, b: {z0: 0, inPlace: true}}},
    {id: 'xray', role: 'mechanism', from: B[4], to: B[5], set: 'lab', cam: CAM.labOrbit({az: 0.35, dist: 4.4, to: {az: 0.6, dist: 4.1}}), walkers: {a: {z0: 0, inPlace: true}, b: {z0: 0, inPlace: true}}, xray: {at: 0.15, dur: 0.7}},
    {id: 'xray-b', role: 'mechanism', from: B[5], to: B[6], set: 'lab', cam: CAM.close('b', {az: -0.5, height: 1.42, lookY: 1.32, to: {az: -0.35, dist: 1.6}}), walkers: {a: {z0: 0, inPlace: true, hidden: true}, b: {z0: 0, inPlace: true}}, xray: {at: 0, dur: 0}},
    {id: 'study', role: 'study', from: B[6], to: B[7], set: 'street', cam: CAM.lowWide(), walkers: {a: {z0: -1.0}, b: {z0: 0}}, dim: 0.42},
    {id: 'result-1', role: 'result', from: B[7], to: B[8], set: 'street', cam: CAM.rearHigh(), walkers: {a: {z0: 1.6}, b: {z0: 0}}, dim: 0.45},
    {id: 'result-2', role: 'result', from: B[8], to: B[9], set: 'street', cam: CAM.trackSide({follow: 'b', az: -0.55, to: {az: -0.75, dist: 6.4}}), walkers: {a: {z0: 1.8}, b: {z0: 0}}, dim: 0.45},
    {id: 'average', role: 'nuance', from: B[9], to: B[10], set: 'park', cam: CAM.heroFront({az: -0.3, height: 0.8}), walkers: {a: {z0: 0, rampTo: 'avg', rampAt: 0.4, rampDur: 1.0, faceTo: {lid: 0.3, open: 1, brow: -0.1, tilt: 0.1, smile: 0.1, lookX: 0, lookY: 0}, faceAt: 0.5}, b: {z0: 0.6}}},
    {id: 'caveat', role: 'nuance', from: B[10], to: B[11], set: 'park', cam: CAM.trackSide({az: 0.5, to: {az: 0.65, dist: 6.6}}), walkers: {a: {z0: 0.7, gait: 'avg'}, b: {z0: 0}}},
    {id: 'rule', role: 'rule', from: B[11], to: B[12], set: 'park', cam: CAM.crane({height: 2.0, to: {height: 3.6, dist: 8.0, az: 0.25}}), walkers: {a: {z0: 0, gait: 'brisk', faceTo: {lid: 0.12, brow: -0.15, tilt: 0.45, smile: 0.35, wide: 0.95, lookX: 0, lookY: 0}, faceAt: 0}, b: {z0: 0}}, dim: 0.3},
    {id: 'cta', role: 'cta', from: B[12], to: B[13], set: 'park', cam: CAM.heroFront({az: 0.25, height: 0.75, to: {dist: 7.4}}), walkers: {a: {z0: 0, gait: 'brisk', faceTo: {lid: 0.12, brow: -0.15, tilt: 0.45, smile: 0.35, wide: 0.95, lookX: 0, lookY: 0}, faceAt: 0}, b: {z0: 0}}, dim: 0.35},
  ],
  overlays: [
    {kind: 'title', from: 0.05, to: B[1], text: 'SLOW vs BRISK', sub: 'Does speed matter?'},
    {kind: 'tags', from: B[1] + 0.1, to: B[2]},
    {kind: 'gauge', from: B[3] + 0.15, to: B[4] - 0.05, title: 'Exercise intensity', zones: ['LIGHT', 'MODERATE', 'VIGOROUS'], needles: {a: 0.17, b: 0.5}, source: 'Intensity bands: WHO 2020 guidelines · Compendium of Physical Activities'},
    {kind: 'lineChart', from: B[4] + 0.2, to: B[5], title: 'Heart rate', level: {a: 0.3, b: 0.72}, wiggle: {a: 0.03, b: 0.05}},
    {kind: 'pointer', from: B[5] + 0.25, to: B[6], side: 'b', text: 'BRISK · HEART', at: [0.035, 1.34, 0.08], dx: -170, dy: -260},
    {kind: 'study', from: B[6] + 0.1, to: B[7], tag: 'Study', title: 'Stamatakis et al., 2018', lines: ['50,225 walkers', '11 British surveys', 'Br J Sports Med']},
    {kind: 'bars', from: B[7] + 0.3, to: B[9], title: 'Brisk vs slow walkers', bars: [{label: 'Death, any cause', value: 24, text: '−24%', cue: '24%'}, {label: 'Cardiovascular death', value: 21, text: '−21%', cue: '21%'}], note: 'Self-rated pace · association, not proof', color: GREEN},
    {kind: 'chip', from: B[9] + 0.5, to: B[10], text: 'Average pace · lower risk too', color: GREEN, y: 230},
    {kind: 'chip', from: B[10] + 0.2, to: B[11], text: 'Association, not proof', color: '#ffb547', y: 230},
    {kind: 'iconRow', from: B[11] + 0.1, to: B[12], items: [{icon: 'talk', label: 'Talk', ok: true, cue: 'talk,'}, {icon: 'sing', label: 'Sing', ok: false, cue: 'sing,'}]},
    {kind: 'tags', from: B[12], to: B[13]},
    {kind: 'cta', from: B[12] + 0.2, to: B[13], text: ['Team SLOW or Team BRISK?', 'Comment below.']},
  ],
  vo: [
    {at: 0.1, text: 'Does your walking speed really matter?', keys: ['speed', 'matter?']},
    {at: 2.0, text: 'One strolls. One walks briskly: fast enough to talk, but not to sing.', keys: ['strolls.', 'briskly:', 'talk,', 'sing.']},
    {at: 6.7, text: 'A brisk pace moves walking from light to moderate intensity.', keys: ['light', 'moderate']},
    {at: 10.0, text: 'Your heart beats faster and pumps more blood to your working muscles.', keys: ['heart', 'blood', 'muscles.']},
    {at: 14.5, text: 'Researchers pooled 11 British surveys of over 50,000 walkers.', keys: ['11', '50,000']},
    {at: 18.4, text: 'Compared with slow walkers, brisk walkers had a 24% lower risk of death from any cause, and a 21% lower risk of cardiovascular death.', keys: ['24%', '21%']},
    {at: 27.2, text: 'Even an average pace was linked to lower risk.', keys: ['average']},
    {at: 29.5, text: 'It is an association, not proof. But the rule is simple: talk, yes. Sing, no.', keys: ['association,', 'talk,', 'sing,']},
    {at: 35.55, text: 'Team SLOW or Team BRISK? Tell me in the comments.', keys: ['slow', 'brisk?']},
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
  music: {file: 'audio/gcf-vs/vs-walk/music.wav', gain: 0.13},
  foley: {file: 'audio/gcf/slow-vs-brisk/foley.wav', gain: 1},
  sfx: [
    ...B.slice(1, -1).map((at) => ({at: at - 0.2, k: 'whoosh', v: 0.22})),
    {at: B[4] + 0.15, k: 'xray', v: 0.35},
    {at: B[6] + 0.2, k: 'blip', v: 0.35},
    {at: B[11] + 0.3, k: 'blip', v: 0.3},
    {at: B[12] - 0.6, k: 'rise', v: 0.3},
    {at: B[12] + 0.3, k: 'blip', v: 0.35},
  ],
};
export default SCRIPT;
