import React from 'react';
import {AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame} from 'remotion';
import {MannequinDefs} from '../../mannequin2d/Mannequin2D';
import {BarDefs} from '../curls/Columns';
import {Bust, FlatDefs} from '../curls/flat/Figures';
import {Text} from '../curls/science/ScienceReel';
import {Whip} from '../curls/science/View';
import {env, pr} from '../kit';
import {LIME} from '../macro-test/MacroTest';
import {Titles, w, type Title} from '../titles';
import {buildVoTimeline, type VoManifest} from '../voTimeline';
import {LegPress, PressDefs} from './LegPress';
import vo from './vo.json';

/**
 * "The slow way or the fast way?" Prestes et al. 2019, J Strength Cond Res
 * 33(7S): S113-S121: 18 trained lifters, 6 weeks, 3 x 6 with 2 min rest or
 * rest-pause. Strength: no difference between groups. Thickness: thigh 1% and
 * 11%, the only site with a difference. The 10 reps before the pause are an
 * example, the abstract gives no number.
 */
const T = buildVoTimeline(vo as VoManifest, {start: 0.03, gap: 0.04, pauseAfter: {3: 0.2, 4: 1.1, 5: 1.55, 6: 0.55, 7: 0.75, 8: 1.05, 9: 0.45, 10: 0.5}});
const {S, word: W} = T;
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const frame = (s: number) => Math.round(s * 30) / 30;
const io = (t: number, a: number, b: number) => pr(t, a, b, 'power2.inOut');
const cut = {fast: frame(S(2) - 0.05), same: frame(S(3) - 0.05), study: frame(S(4) - 0.06), sets: frame(S(5) - 0.06), pause: frame(S(6) - 0.06), strength: frame(S(7) - 0.06), thigh: frame(S(8) - 0.06), arms: frame(S(9) - 0.06), tip: frame(S(10) - 0.06), send: frame(S(11) - 0.06)};
const END = Math.ceil((T.speechEnd + 0.85) * 30) / 30;
export const REST_PAUSE_FRAMES = Math.round(END * 30);
const loopAt = frame(END - 0.4); // the opening picture is back before the end

// ── the two athletes ────────────────────────────────────────────────────
const X = [343, 829]; // hips
const MID = [296, 782]; // columns
const Z = 0.7;
const GREY = '#D3DDD6';
const NAMES = ['3 × 6', 'REST-PAUSE'];
const PERIOD = 1.5;
const PHASE = 0.1845;
const cyc = (t: number) => 0.5 - 0.5 * Math.cos(2 * Math.PI * (t / PERIOD + PHASE));
const repNo = (t: number) => 1 + Math.floor(t / PERIOD + PHASE + 0.5);
type Set = {a: number; b: number; from: number; to: number; reps: number; hard?: boolean};
/** time lapse: `reps` presses on screen while the counter runs from .. to */
const SETS: Set[][] = [
  [
    {a: cut.sets + 0.05, b: W(5, 'six') + 0.45, from: 0, to: 6, reps: 2},
    {a: W(5, 'minutes') + 0.2, b: W(5, 'minutes') + 1.05, from: 6, to: 12, reps: 1},
    {a: W(5, 'minutes') + 1.3, b: cut.pause - 0.12, from: 12, to: 18, reps: 1},
  ],
  [
    {a: cut.pause + 0.05, b: W(6, 'rested') - 0.02, from: 0, to: 10, reps: 1.999, hard: true},
    {a: W(6, 'went', 1) + 0.02, b: W(6, 'eighteen') + 0.6, from: 10, to: 18, reps: 2},
  ],
];
/** rests: ring from a to b; the second one of the sets is only a flash */
const RESTS = [
  [{a: SETS[0][0].b, b: SETS[0][1].a}, {a: SETS[0][1].b, b: SETS[0][2].a}],
  [{a: SETS[1][0].b, b: SETS[1][1].a}],
];
const state = (i: number, t: number) => {
  const list = SETS[i];
  const s = list.find((q) => t >= q.a && t < q.b);
  if (!s) {
    const done = [...list].reverse().find((q) => t >= q.b);
    return {push: 0.955 + 0.02 * Math.sin(t * 4), count: done ? done.to : 0, work: 0};
  }
  const x = (t - s.a) / (s.b - s.a);
  const q = s.hard ? 1 - (1 - x) ** 1.35 : x;
  const top = 0.955 + 0.02 * Math.sin((x < 0.5 ? s.a : s.b) * 4);
  // the last press to failure trembles
  const shake = s.hard ? 0.014 * Math.sin(t * 62) * clamp((x - 0.72) / 0.1) * clamp((1 - x) / 0.06) : 0;
  return {push: top * (0.5 + 0.5 * Math.cos(2 * Math.PI * Math.round(s.reps) * q)) + shake, count: Math.max(s.from + (s.from ? 0 : 1), Math.min(s.to, s.from + Math.floor(x * (s.to - s.from) * 1.06 + 0.3))), work: clamp((t - s.a) / 0.15) * clamp((s.b - t) / 0.1)};
};
const athlete = (i: number, t: number) => {
  if (t >= cut.sets && t < cut.strength) return state(i, t);
  if (t >= cut.strength) return {push: cyc(t - END), count: t >= loopAt - 0.1 ? repNo(t - END) : 1 + repNo(t - END) - repNo(cut.tip - END), work: 1};
  const count = t < cut.same ? repNo(t) : Math.min(18, Math.round(lerp(repNo(cut.same), 18, clamp((t - cut.same - 0.15) / (W(3, 'reps') + 0.1 - cut.same)))));
  return {push: cyc(t), count, work: 1};
};
/** 0 = lit, 1 = in the dark */
const dimOf = (i: number, t: number) => {
  const go = (keys: [number, number][]) => keys.reduce((v, [at, to]) => lerp(v, to, io(t, at - 0.04, at + 0.16)), keys[0][1]);
  const [a, b] = [0, 1].map((k) => go(k
    ? [[-9, 1], [cut.fast, 0], [cut.study, 1.18], [cut.sets, 1], [cut.pause, 0], [cut.send, 0], [loopAt, 1]]
    : [[-9, 0], [cut.fast, 1], [cut.same, 0], [cut.study, 1.18], [cut.sets, 0], [cut.pause, 1], [cut.strength, 0], [cut.tip, 1], [cut.send, 0]]));
  return i ? b : a;
};

// ── pictures ────────────────────────────────────────────────────────────
const Defs: React.FC = () => (
  <defs>
    <MannequinDefs /><FlatDefs /><BarDefs /><PressDefs />
    <radialGradient id="rpGlow"><stop offset="0" stopColor="#1B552F" /><stop offset="0.45" stopColor="#0E3019" /><stop offset="1" stopColor="#040605" stopOpacity="0" /></radialGradient>
    <radialGradient id="rpPool"><stop offset="0" stopColor="#3B7A50" stopOpacity="0.55" /><stop offset="1" stopColor="#3B7A50" stopOpacity="0" /></radialGradient>
    <radialGradient id="rpShade"><stop offset="0" stopColor="#000" stopOpacity="0.75" /><stop offset="1" stopColor="#000" stopOpacity="0" /></radialGradient>
    <linearGradient id="rpWaist" gradientUnits="userSpaceOnUse" x1="0" y1="1310" x2="0" y2="1380"><stop offset="0" stopColor="#fff" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
    <mask id="rpBust" maskUnits="userSpaceOnUse" x="-200" y="0" width="1500" height="1920"><rect x="-200" width="1500" height="1920" fill="url(#rpWaist)" /></mask>
  </defs>
);
const Backdrop: React.FC = () => (
  <>
    <rect width={1080} height={1920} fill="#040605" />
    <ellipse cx={540} cy={930} rx={820} ry={760} fill="url(#rpGlow)" />
  </>
);
const Screen: React.FC<{children: React.ReactNode}> = ({children}) => (
  <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0}}><Defs /><Backdrop />{children}</svg>
);
const Pair: React.FC<{t: number; floor: number; zoom?: number}> = ({t, floor, zoom = 1}) => (
  <g transform={`translate(540 ${floor}) scale(${zoom}) translate(-540 ${-floor})`}>
    {[0, 1].map((i) => <ellipse key={i} cx={MID[i]} cy={floor + 6} rx={300} ry={52} fill="url(#rpPool)" opacity={clamp(1 - 0.8 * dimOf(i, t))} />)}
    {[0, 1].map((i) => {
      const q = athlete(i, t);
      return (
        <g key={i}>
          <ellipse cx={X[i] - 74} cy={floor + 3} rx={240} ry={17} fill="url(#rpShade)" />
          <g transform={`translate(${X[i]} ${floor}) scale(${-Z} ${Z})`}><LegPress push={q.push} work={q.work} dim={dimOf(i, t)} breath={0.5 + 0.5 * Math.sin((2 * Math.PI * (t - END)) / PERIOD)} /></g>
        </g>
      );
    })}
  </g>
);
const RING = {y: 702, r: 78};
/** rest clock round the counter: empties while the time runs */
const Ring: React.FC<{i: number; left: number; k: number}> = ({i, left, k}) => {
  const len = 2 * Math.PI * RING.r;
  return k <= 0.01 ? null : (
    <g transform={`translate(${MID[i]} ${RING.y}) rotate(-90) scale(${0.86 + 0.14 * k})`} opacity={k} fill="none" strokeWidth={13} strokeLinecap="round">
      <circle r={RING.r} stroke="#24402F" />
      {left > 0.01 ? <circle r={RING.r} stroke={LIME} strokeDasharray={`${len * left} ${len * 2}`} /> : null}
    </g>
  );
};

/** hook, study, the two methods, tip, ending: one gym */
const Gym: React.FC<{t: number; clean: boolean}> = ({t, clean}) => {
  const zoom = 1 + 0.014 * (io(t, 0, cut.study) - io(t, cut.study, cut.sets)) + 0.012 * env(t, cut.sets, cut.strength, 2, 0.01);
  // labels leave for the study page; the counters are not needed at the very end
  const names = t < cut.sets ? 1 - io(t, cut.study - 0.05, cut.study + 0.12) : 1;
  const counts = t < cut.sets ? names : t >= cut.send ? io(t, loopAt - 0.02, loopAt + 0.12) : 1;
  const ask = pr(t, cut.fast + 0.05, cut.fast + 0.3, 'back.out(1.8)') * (1 - io(t, cut.same - 0.05, cut.same + 0.1));
  const rests = RESTS.flatMap((list, i) => list.map((q, n) => ({...q, i, n, k: env(t, q.a, q.b + 0.12, 0.14, 0.12), left: 1 - clamp((t - q.a - 0.08) / (q.b - q.a - 0.08))})));
  return (
    <>
      <Screen>
        <Pair t={t} floor={1262} zoom={zoom} />
        {rests.map((q) => <Ring key={`${q.i}${q.n}`} i={q.i} left={q.left} k={q.k} />)}
      </Screen>
      {clean ? null : (
        <>
          {[0, 1].map((i) => (
            <div key={i} style={{opacity: clamp(1 - 0.66 * dimOf(i, t))}}>
              <Text x={MID[i]} y={544} size={66} k={names}>{NAMES[i]}</Text>
              <Text x={MID[i]} y={642} size={116} color={LIME} k={counts}>{athlete(i, t).count}</Text>
            </div>
          ))}
          {rests.map((q) => <Text key={`${q.i}${q.n}`} x={MID[q.i] + 104} y={674} size={56} align="left" k={q.k}>{q.i ? `${Math.ceil(20 * q.left)} s` : '2 min'}</Text>)}
          <Text x={966} y={748} size={118} color={LIME} k={ask}>?</Text>
        </>
      )}
    </>
  );
};

const BASE = 1362;
const PX = 25; // px per percent, both bars from zero
const PCT = [1, 11];
const EVEN = 215; // strength: two equal bars, no scale
const Results: React.FC<{t: number; clean: boolean}> = ({t, clean}) => {
  const thigh = t >= cut.thigh;
  const old = 1 - pr(t, cut.thigh, cut.thigh + 0.22, 'power2.in');
  const grow = [W(8, 'one') - 0.1, W(8, 'eleven') - 0.25];
  const up = (i: number) => (thigh ? (t < cut.thigh + 0.22 ? EVEN * old : PCT[i] * PX * pr(t, grow[i], grow[i] + (i ? 0.6 : 0.3), 'power2.out')) : EVEN * pr(t, cut.strength + 0.12, W(7, 'similar') + 0.15, 'power2.out'));
  const win = thigh ? io(t, cut.thigh + 0.2, cut.thigh + 0.4) : 0;
  return (
    <>
      <Screen>
        <Pair t={t} floor={946} />
        {[0, 1].map((i) => {
          const h = up(i);
          return <g key={i}>{h > 0.5 ? <rect x={MID[i] - 95} y={BASE - h} width={190} height={h} fill={i && thigh && t >= cut.thigh + 0.22 ? 'url(#barLime)' : 'url(#barGrey)'} /> : null}<rect x={MID[i] - 125} y={BASE} width={250} height={5} rx={2.5} fill="#98A49E" /></g>;
        })}
      </Screen>
      {clean ? null : [0, 1].map((i) => (
        <React.Fragment key={i}>
          {thigh ? <Text x={MID[i]} y={BASE - PCT[i] * PX - 116} size={104} color={i ? LIME : GREY} k={pr(t, grow[i] + (i ? 0.25 : 0.1), grow[i] + (i ? 0.5 : 0.3))}>+{PCT[i]}%</Text> : null}
          <Text x={MID[i]} y={BASE + 24} size={66} color={i && win > 0.5 ? LIME : GREY}>{NAMES[i]}</Text>
        </React.Fragment>
      ))}
    </>
  );
};

/** chest muscle on the trunk, side view, trunk frame: y up, front +x */
const Pec: React.FC<{k: number}> = ({k}) => {
  const d = 'M55 152 C44 137 20 134 2 146 C-6 172 6 206 30 214 C46 208 59 180 55 152 Z';
  return (
    <g opacity={k}>
      <path d={d} fill="#FF3B3B" stroke="#0A0C0F" strokeWidth={2.4} paintOrder="stroke" strokeLinejoin="round" />
      <path d="M53 160 C42 150 26 148 10 156 M53 172 C42 164 28 162 12 168 M50 185 C42 178 30 176 16 180 M44 198 C38 192 30 190 20 192" fill="none" stroke="#FFB0B0" strokeWidth={1.2} strokeLinecap="round" opacity={0.8} />
    </g>
  );
};
const Upper: React.FC<{t: number; clean: boolean}> = ({t, clean}) => (
  <>
    <Screen>
      <g mask="url(#rpBust)">{[0, 1].map((i) => <g key={i} transform={`translate(${[392, 896][i]} 2140) scale(-2.12 2.12)`}><Bust id={`up${i}`} lit={[0, 0, 0]} bend={5 * Math.sin((t - cut.arms) * 2.6)} breath={0.5 + 0.5 * Math.sin((t - cut.arms) * 2.6)} chest={<Pec k={1} />} /></g>)}</g>
    </Screen>
    {clean ? null : [0, 1].map((i) => <Text key={i} x={[308, 812][i]} y={1386} size={66} color={GREY}>{NAMES[i]}</Text>)}
  </>
);

const OPEN = [[w('YOUR', -1, LIME), w('LEGS', -1, LIME)], [w('THE', -1, LIME), w('SLOW', -1, LIME), w('WAY', -1, LIME)]];
const TITLES: Title[] = [
  {from: 0, to: cut.fast, size: 134, rows: OPEN},
  {from: cut.fast, to: cut.same, size: 134, rows: [[w('THE', -1, LIME), w('FAST', -1, LIME), w('WAY?', -1, LIME)]]},
  {from: cut.same, to: cut.study, size: 134, rows: [[w('SAME', -1), w('WEIGHT', -1)], [w('SAME', W(3, 'same', 1), LIME), w('18', W(3, 'eighteen'), LIME), w('REPS', W(3, 'reps'), LIME)]]},
  {from: cut.study, to: cut.sets, size: 134, rows: [[w('18', -1), w('LIFTERS', -1)], [w('6', W(4, 'six'), LIME), w('WEEKS', W(4, 'weeks'), LIME)]]},
  {from: cut.sets, to: cut.pause, size: 134, rows: [[w('3', -1), w('SETS', -1), w('OF', -1), w('6', -1)], [w('REST', W(5, 'resting'), LIME), w('2', W(5, 'two'), LIME), w('MIN', W(5, 'minutes'), LIME)]]},
  {from: cut.pause, to: cut.strength, size: 134, rows: [[w('FAILURE', -1)], [w('REST', W(6, 'rested'), LIME), w('20', W(6, 'twenty'), LIME), w('SEC', W(6, 'seconds'), LIME)]]},
  {from: cut.strength, to: cut.thigh, size: 134, rows: [[w('STRENGTH', -1)], [w('SIMILAR', W(7, 'similar'), LIME)]]},
  {from: cut.thigh, to: cut.arms, size: 134, rows: [[w('THIGH', -1), w('GROWTH', -1, LIME)]]},
  {from: cut.arms, to: cut.tip, size: 118, rows: [[w('ARMS', -1), w('&', -1), w('CHEST', -1)], [w('NO', W(9, 'no'), LIME), w('CLEAR', W(9, 'clear'), LIME), w('DIFFERENCE', W(9, 'difference'), LIME)]]},
  {from: cut.tip, to: cut.send, size: 134, rows: [[w('SHORT', -1), w('ON', -1), w('TIME?', -1)], [w('TRY', W(10, 'try'), LIME), w('IT', W(10, 'it'), LIME)]]},
  {from: cut.send, to: loopAt, size: 134, rows: [[w('SEND', -1), w('THIS', -1)], [w('TO', W(11, 'to')), w('A', W(11, 'the')), w('FRIEND', W(11, 'friend'), LIME)]]},
  {from: loopAt, to: END + 1, size: 134, rows: OPEN},
];
const WHIPS: {at: number; dir: [number, number]}[] = [{at: cut.sets, dir: [1, 0]}, {at: cut.strength, dir: [0, 1]}, {at: cut.arms, dir: [1, 0]}, {at: cut.tip, dir: [1, 0]}];

const Sound: React.FC = () => {
  const fx = (name: string, s: number, volume = 1) => <Sequence key={`${name}${s}`} from={Math.max(0, Math.round(s * 30))} layout="none"><Audio src={staticFile(`audio/reel-dropset/${name}.wav`)} volume={volume} /></Sequence>;
  return (
    <>
      <Audio src={staticFile('audio/reel-rest-pause/bed.wav')} />
      {fx('hit', 0, 0.5)}
      {fx('swish', cut.fast - 0.08, 0.45)}
      {fx('ding', cut.fast + 0.1, 0.3)}
      {fx('hit', cut.same, 0.4)}
      {Array.from({length: 7}, (_, i) => fx('tick', cut.same + 0.25 + i * 0.25, 0.3))}
      {fx('dive', cut.study - 0.2, 0.4)}
      {WHIPS.map((q) => fx('swish', q.at - 0.13, 0.5))}
      {SETS.flat().map((q) => fx('strain', q.a, 0.2))}
      {SETS.flat().map((q) => fx('lock', q.b - 0.05, 0.35))}
      {fx('timer', RESTS[1][0].a + 0.05, 0.4)}
      {[0.45, 0.8, 1.15].map((d) => fx('tick', RESTS[1][0].a + d, 0.35))}
      {fx('swish', cut.pause - 0.08, 0.4)}
      {fx('fill1', cut.strength + 0.12, 0.5)}
      {fx('fill1', W(8, 'one') - 0.1, 0.4)}
      {fx('tick', W(8, 'one') + 0.1, 0.6)}
      {fx('fill2', W(8, 'eleven') - 0.25, 0.7)}
      {fx('hit', W(8, 'eleven') + 0.12, 0.6)}
      {fx('tick', W(9, 'no'), 0.5)}
      {fx('ding', W(10, 'try'), 0.4)}
      {fx('send', W(11, 'send'), 0.7)}
      {fx('swish', loopAt - 0.1, 0.35)}
    </>
  );
};

/** clean: no text, numbers or voice; music and effects stay, for another language */
export const RestPause: React.FC<{clean?: boolean}> = ({clean = false}) => {
  const f = useCurrentFrame();
  const t = f / 30;
  const scene = t >= cut.strength && t < cut.arms ? <Results t={t} clean={clean} /> : t >= cut.arms && t < cut.tip ? <Upper t={t} clean={clean} /> : <Gym t={t} clean={clean} />;
  return (
    <AbsoluteFill style={{background: '#040605', overflow: 'hidden'}}>
      <AbsoluteFill key={f} style={{willChange: 'transform'}}>
        <Whip t={t} cuts={WHIPS}>{scene}</Whip>
        {clean ? null : (
          <>
            <Titles t={t} list={TITLES} />
            <Text x={540} y={1478} size={36} weight={600} color="#DCE6E0" k={env(t, cut.study, cut.tip, 0.2, 0.1)}>Prestes et al., 2019 · 18 trained lifters · small study</Text>
            <Text x={540} y={1478} size={36} weight={600} color="#DCE6E0" k={env(t, cut.tip, cut.send, 0.2, 0.1)}>Practical tip, not tested in the study</Text>
          </>
        )}
      </AbsoluteFill>
      <Sound />
      {clean ? null : T.lines.map((l) => <Sequence key={l.file} from={Math.round(l.start * 30)} layout="none"><Audio src={staticFile(l.file)} /></Sequence>)}
    </AbsoluteFill>
  );
};
