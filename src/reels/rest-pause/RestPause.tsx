import React from 'react';
import {AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame} from 'remotion';
import {MannequinDefs} from '../../mannequin2d/Mannequin2D';
import {BarDefs} from '../curls/Columns';
import {FlatDefs} from '../curls/flat/Figures';
import {Text} from '../curls/science/ScienceReel';
import {env, pr} from '../kit';
import {FONT, LIME} from '../macro-test/MacroTest';
import {buildVoTimeline, type VoManifest} from '../voTimeline';
import {LegPress, PressDefs} from './LegPress';
import vo from './vo.json';

/**
 * "The slow way or the fast way?" Prestes et al. 2019, J Strength Cond Res
 * 33(7S): S113-S121: 18 trained lifters, 6 weeks, 3 x 6 with 2 min rest or
 * rest-pause. Strength: no difference between groups. Thickness: thigh 1% and
 * 11%, the only site with a difference. The 10 reps before the pause are an
 * example, the abstract gives no number. One picture from start to end: both
 * athletes work all the time, the result comes with the last two lines.
 */
const T = buildVoTimeline(vo as VoManifest, {start: 0.03, gap: 0.04, pauseAfter: {3: 0.15, 4: 0.2, 5: 1.45, 6: 0.6, 7: 0.4, 8: 0.4, 9: 0.35}});
const {S, word: W} = T;
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const frame = (s: number) => Math.round(s * 30) / 30;
const io = (t: number, a: number, b: number) => pr(t, a, b, 'power2.inOut');
const cut = {fast: frame(S(2) - 0.05), same: frame(S(3) - 0.05), study: frame(S(4) - 0.06), sets: frame(S(5) - 0.06), pause: frame(S(6) - 0.06), strength: frame(S(7) - 0.06), arms: frame(S(8) - 0.06), thigh: frame(S(9) - 0.06), last: frame(S(10) - 0.06)};
const END = Math.ceil((T.speechEnd + 1.05) * 30) / 30;
export const REST_PAUSE_FRAMES = Math.round(END * 30);

// ── the two athletes ────────────────────────────────────────────────────
const X = [370, 836]; // hips
const MID = [282, 798]; // columns
const Z = 0.79;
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
    {a: cut.sets + 0.05, b: W(5, 'six') + 0.35, from: 0, to: 6, reps: 2},
    {a: W(5, 'apart') + 0.1, b: W(5, 'apart') + 0.95, from: 6, to: 12, reps: 1},
    {a: W(5, 'apart') + 1.25, b: cut.pause - 0.12, from: 12, to: 18, reps: 1},
  ],
  [
    {a: cut.pause + 0.05, b: W(6, 'rest') - 0.02, from: 0, to: 10, reps: 1.999, hard: true},
    {a: W(6, 'go', 1) + 0.02, b: W(6, 'eighteen') + 0.6, from: 10, to: 18, reps: 2},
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
/** steady reps outside the method of the athlete, which has its own sets; the two melt into each other */
const athlete = (i: number, t: number) => {
  const [a, b] = i ? [cut.pause, cut.strength] : [cut.sets, cut.pause];
  const own = io(t, a - 0.05, a + 0.25) - io(t, b - 0.05, b + 0.3);
  const q = state(i, t);
  const from = t < cut.study ? 0 : t < a ? cut.study : t < cut.strength ? b : cut.strength; // where this count began
  const free = t >= cut.same && t < cut.study
    ? Math.min(18, Math.round(lerp(repNo(cut.same), 18, clamp((t - cut.same - 0.15) / (W(3, 'reps') + 0.1 - cut.same)))))
    : from ? 1 + repNo(t) - repNo(from) : repNo(t);
  return {push: lerp(cyc(t), q.push, own), count: t >= a && t < b ? q.count : free, work: lerp(1, q.work, own)};
};
/** 0 = lit, 1 = the inactive side, at half light */
const dimOf = (i: number, t: number) => {
  const keys: [number, number][] = i
    ? [[-9, 1], [cut.fast, 0], [cut.sets, 1], [cut.pause, 0], [cut.thigh + 0.5, 1], [cut.last, 0]]
    : [[-9, 0], [cut.fast, 1], [cut.same, 0], [cut.pause, 1], [cut.strength, 0], [cut.last, 1], [W(10, 'eleven') + 0.3, 0]];
  return keys.reduce((v, [at, to]) => lerp(v, to, io(t, at - 0.04, at + 0.16)), keys[0][1]);
};
const HALF = 0.757; // LegPress dim that gives 50% light
/** six weeks pass between the study line and the results */
const WEEKS = [0, 1, 2, 3, 4, 5].map((n) => (n ? lerp(W(4, 'weeks'), cut.strength - 0.25, n / 5) : -9));

// ── pictures ────────────────────────────────────────────────────────────
const Defs: React.FC = () => (
  <defs>
    <MannequinDefs /><FlatDefs /><BarDefs /><PressDefs />
    <radialGradient id="rpGlow"><stop offset="0" stopColor="#1B552F" /><stop offset="0.45" stopColor="#0E3019" /><stop offset="1" stopColor="#040605" stopOpacity="0" /></radialGradient>
    <radialGradient id="rpPool"><stop offset="0" stopColor="#3B7A50" stopOpacity="0.55" /><stop offset="1" stopColor="#3B7A50" stopOpacity="0" /></radialGradient>
    <radialGradient id="rpShade"><stop offset="0" stopColor="#000" stopOpacity="0.75" /><stop offset="1" stopColor="#000" stopOpacity="0" /></radialGradient>
  </defs>
);
const FLOOR = 1190;
const Backdrop: React.FC = () => (
  <>
    <rect width={1080} height={1920} fill="#040605" />
    <ellipse cx={540} cy={930} rx={820} ry={760} fill="url(#rpGlow)" />
  </>
);
const Screen: React.FC<{children: React.ReactNode}> = ({children}) => (
  <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0}}><Defs /><Backdrop />{children}</svg>
);
const Pair: React.FC<{t: number}> = ({t}) => (
  <g>
    {[0, 1].map((i) => <ellipse key={i} cx={MID[i]} cy={FLOOR + 6} rx={300} ry={40} fill="url(#rpPool)" opacity={1 - 0.5 * dimOf(i, t)} />)}
    {[0, 1].map((i) => {
      const q = athlete(i, t);
      return (
        <g key={i}>
          <ellipse cx={X[i] - 80} cy={FLOOR + 3} rx={250} ry={15} fill="url(#rpShade)" />
          <g transform={`translate(${X[i]} ${FLOOR}) scale(${-Z} ${Z})`}><LegPress push={q.push} work={q.work} dim={HALF * dimOf(i, t)} breath={0.5 + 0.5 * Math.sin((2 * Math.PI * t) / PERIOD)} /></g>
        </g>
      );
    })}
  </g>
);
const RING = {y: 694, r: 66};
/** rest clock round the counter: empties while the time runs */
const Ring: React.FC<{i: number; left: number; k: number}> = ({i, left, k}) => {
  const len = 2 * Math.PI * RING.r;
  return k <= 0.01 ? null : (
    <g transform={`translate(${MID[i]} ${RING.y}) rotate(-90) scale(${0.86 + 0.14 * k})`} opacity={k} fill="none" strokeWidth={11} strokeLinecap="round">
      <circle r={RING.r} stroke="#24402F" />
      {left > 0.01 ? <circle r={RING.r} stroke={LIME} strokeDasharray={`${len * left} ${len * 2}`} /> : null}
    </g>
  );
};

// ── growth bars: empty until the last two lines ─────────────────────────
const BAR = {x: [114, 612], w: 136, base: 1438, h: 212};
const PX = 17.5; // px per percent, both bars from zero
const PCT = [1, 11];
const FILL = [{a: W(9, 'plus') + 0.05, b: W(9, 'one') + 0.1, num: W(9, 'one')}, {a: W(10, 'plus') + 0.1, b: W(10, 'eleven') + 0.3, num: W(10, 'eleven')}];
const Bars: React.FC<{t: number}> = ({t}) => (
  <g>
    {[0, 1].map((i) => {
      const f = FILL[i];
      const h = PCT[i] * PX * pr(t, f.a, f.b, 'power2.out');
      const on = pr(t, f.a, f.a + 0.2);
      const live = 0.5 + 0.5 * Math.sin(t * 4 + i);
      return (
        <g key={i} transform={`translate(${BAR.x[i]} ${BAR.base})`}>
          <rect y={-BAR.h} width={BAR.w} height={BAR.h} rx={9} fill="#06140C" fillOpacity={0.75} stroke={i && on > 0 ? LIME : '#A9B8AF'} strokeOpacity={on > 0 ? 0.9 : 0.55 + 0.25 * live} strokeWidth={4} />
          {h > 0.3 ? <rect x={6} y={-6 - h} width={BAR.w - 12} height={h} fill={i ? 'url(#barLime)' : 'url(#barGrey)'} /> : null}
        </g>
      );
    })}
  </g>
);

/** the only picture of the reel */
const Gym: React.FC<{t: number; clean: boolean}> = ({t, clean}) => {
  const rests = RESTS.flatMap((list, i) => list.map((q, n) => ({...q, i, n, k: env(t, q.a, q.b + 0.12, 0.14, 0.12), left: 1 - clamp((t - q.a - 0.08) / (q.b - q.a - 0.08))})));
  const week = WEEKS.filter((a) => t >= a).length;
  const beat = 1 + 0.22 * (1 - pr(t, WEEKS[week - 1], WEEKS[week - 1] + 0.3));
  return (
    <>
      <Screen>
        <Pair t={t} />
        {rests.map((q) => <Ring key={`${q.i}${q.n}`} i={q.i} left={q.left} k={q.k} />)}
        <Bars t={t} />
      </Screen>
      {clean ? null : (
        <>
          {[0, 1].map((i) => (
            <React.Fragment key={i}>
              <div style={{opacity: 1 - 0.5 * dimOf(i, t)}}>
                <Text x={MID[i]} y={556} size={60}>{NAMES[i]}</Text>
                <Text x={MID[i]} y={644} size={98} color={LIME}>{athlete(i, t).count}</Text>
              </div>
              <Text x={BAR.x[i] + BAR.w / 2} y={BAR.base - 172} size={132} color="#C9D6CE" k={1 - pr(t, FILL[i].a, FILL[i].a + 0.12)}>?</Text>
              <Text x={BAR.x[i] + BAR.w + 22} y={BAR.base - 46} size={46} align="left" color="#A9B8AF" k={1 - pr(t, FILL[i].num - 0.12, FILL[i].num)}>GROWTH</Text>
              <div style={{position: 'absolute', inset: 0, transformOrigin: `${BAR.x[i] + BAR.w + 20}px ${BAR.base - 70}px`, transform: `scale(${1 + 0.07 * env(t, FILL[i].num, FILL[i].num + 0.3, 0.08, 0.22)})`}}>
                <Text x={BAR.x[i] + BAR.w + 22} y={BAR.base - (i ? 144 : 118)} size={i ? 130 : 104} align="left" color={i ? LIME : GREY} k={pr(t, FILL[i].num - 0.05, FILL[i].num + 0.1)}>+{PCT[i]}%</Text>
              </div>
            </React.Fragment>
          ))}
          {rests.map((q) => <Text key={`${q.i}${q.n}`} x={MID[q.i] + 84} y={673} size={44} align="left" k={q.k}>{q.i ? `${Math.ceil(20 * q.left)} s` : '2 min'}</Text>)}
          <Text x={540} y={566} size={38} weight={700} color="#BFD0C5">WEEK</Text>
          <div style={{position: 'absolute', inset: 0, transformOrigin: '540px 645px', transform: `scale(${beat})`}}><Text x={540} y={606} size={78}>{week}</Text></div>
        </>
      )}
    </>
  );
};

// ── titles: every word on its spoken time ───────────────────────────────
/** key: turns lime in a thin box when it is said; at < 0 is there from the start */
type Word = {text: string; at: number; key?: number};
type Title = {from: number; size?: number; rows: Word[][]};
const say = (text: string, at: number): Word => ({text, at});
const key = (text: string, at: number, shown = at): Word => ({text, at: shown, key: at});
const TITLES: Title[] = [
  {from: 0, rows: [[say('GROWING', -1), say('LEGS', -1)], [say('THE', -1), key('SLOW', W(1, 'slow'), -1), say('WAY', -1)]]},
  {from: W(2, 'the'), rows: [[say('THE', W(2, 'the')), key('FAST', W(2, 'fast')), say('WAY?', W(2, 'way'))]]},
  {from: W(3, 'same'), rows: [[say('SAME', W(3, 'same')), say('WEIGHT', W(3, 'weight'))], [say('SAME', W(3, 'same', 1)), key('18', W(3, 'eighteen')), say('REPS', W(3, 'reps'))]]},
  {from: W(4, 'eighteen'), rows: [[key('18', W(4, 'eighteen')), say('LIFTERS', W(4, 'lifters'))], [say('6', W(4, 'six')), say('WEEKS', W(4, 'weeks'))]]},
  {from: W(5, 'three'), rows: [[say('3', W(5, 'three')), say('SETS', W(5, 'sets')), say('OF', W(5, 'of')), say('6', W(5, 'six'))], [say('2', W(5, 'two')), say('MIN', W(5, 'minutes')), say('REST', W(5, 'apart'))]]},
  {from: W(6, 'to'), size: 96, rows: [[say('TO', W(6, 'to')), key('FAILURE', W(6, 'failure'))], [key('20 SEC', W(6, 'twenty')), say('REST', W(6, 'rest'))], [say('UNTIL', W(6, 'until')), key('18', W(6, 'eighteen'))]]},
  {from: W(7, 'strength'), rows: [[say('STRENGTH', W(7, 'strength'))], [say('SIMILAR', W(7, 'similar'))]]},
  {from: W(8, 'arms'), size: 108, rows: [[say('ARMS', W(8, 'arms')), say('&', W(8, 'and')), say('CHEST', W(8, 'chest'))], [say('NO', W(8, 'no')), say('CLEAR', W(8, 'clear')), say('DIFFERENCE', W(8, 'difference'))]]},
  {from: W(9, 'thighs'), rows: [[say('THIGHS?', W(9, 'thighs'))], [say('3', W(9, 'three')), say('SETS', W(9, 'sets')), key('+1%', W(9, 'one'))]]},
  {from: W(10, 'rest'), rows: [[say('REST-PAUSE', W(10, 'rest'))], [key('+11%', W(10, 'eleven'))]]},
];
const Titles: React.FC<{t: number}> = ({t}) => {
  // the title stays until the first word of the next one: never empty
  const p = [...TITLES].reverse().find((q) => t >= q.from - 0.034) ?? TITLES[0];
  const size = p.size ?? 126;
  return (
    <div style={{position: 'absolute', left: 60, width: 960, top: p.rows.length > 2 ? 226 : 246, textAlign: 'center', fontFamily: FONT, fontWeight: 800, fontSize: size, lineHeight: 1, color: '#fff', whiteSpace: 'nowrap', textShadow: '0 4px 26px rgba(0,0,0,0.9), 0 0 9px rgba(0,0,0,0.7)'}}>
      {p.rows.map((row, r) => (
        <div key={r} style={{marginBottom: size * 0.1}}>
          {row.map((x, i) => {
            const k = x.at < 0 ? 1 : pr(t, x.at - 0.034, x.at + 0.09);
            const lit = x.key !== undefined && t >= x.key - 0.034 ? pr(t, x.key - 0.034, x.key + 0.06) : 0;
            const pop = x.key === undefined ? 0 : env(t, x.key - 0.034, x.key + 0.24, 0.08, 0.18);
            return (
              <span key={i} style={{position: 'relative', display: 'inline-block', marginRight: i < row.length - 1 ? '0.29em' : 0, visibility: k > 0 ? 'visible' : 'hidden', opacity: k, transform: `translateY(${(1 - k) * 16}px) scale(${1 + 0.12 * pop})`, color: lit > 0.3 ? LIME : '#fff'}}>
                {x.text}
                {lit > 0 ? <span style={{position: 'absolute', left: '-0.09em', right: '-0.09em', top: '0.0em', bottom: '-0.02em', border: `4px solid ${LIME}`, borderRadius: 12, opacity: lit}} /> : null}
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
};

const Sound: React.FC = () => {
  const fx = (name: string, s: number, volume = 1) => <Sequence key={`${name}${s}`} from={Math.max(0, Math.round(s * 30))} layout="none"><Audio src={staticFile(`audio/reel-dropset/${name}.wav`)} volume={volume} /></Sequence>;
  return (
    <>
      <Audio src={staticFile('audio/reel-rest-pause/bed.wav')} />
      {fx('hit', 0, 0.5)}
      {fx('tick', W(1, 'slow'), 0.6)}
      {fx('swish', cut.fast - 0.08, 0.45)}
      {fx('ding', W(2, 'fast'), 0.3)}
      {fx('hit', cut.same, 0.4)}
      {Array.from({length: 7}, (_, i) => fx('tick', cut.same + 0.25 + i * 0.25, 0.3))}
      {fx('hit', W(4, 'eighteen'), 0.4)}
      {WEEKS.slice(1).map((a) => fx('tick', a, 0.45))}
      {[cut.sets, cut.pause, cut.strength].map((a) => fx('swish', a - 0.08, 0.45))}
      {SETS.flat().map((q) => fx('strain', q.a, 0.2))}
      {SETS.flat().map((q) => fx('lock', q.b - 0.05, 0.35))}
      {fx('hit', W(6, 'failure'), 0.4)}
      {fx('timer', RESTS[1][0].a + 0.05, 0.4)}
      {[0.45, 0.8, 1.1].map((d) => fx('tick', RESTS[1][0].a + d, 0.35))}
      {fx('tick', W(7, 'similar'), 0.5)}
      {fx('tick', W(8, 'no'), 0.5)}
      {fx('dive', cut.thigh - 0.1, 0.4)}
      {fx('fill1', FILL[0].a, 0.45)}
      {fx('tick', FILL[0].num, 0.7)}
      {fx('fill2', FILL[1].a, 0.75)}
      {fx('hit', FILL[1].num, 0.75)}
      {fx('ding', FILL[1].num + 0.05, 0.45)}
    </>
  );
};

/** clean: no text, numbers or voice; music and effects stay, for another language */
export const RestPause: React.FC<{clean?: boolean}> = ({clean = false}) => {
  const f = useCurrentFrame();
  const t = f / 30;
  return (
    <AbsoluteFill style={{background: '#040605', overflow: 'hidden'}}>
      <AbsoluteFill key={f} style={{willChange: 'transform'}}>
        <Gym t={t} clean={clean} />
        {clean ? null : (
          <>
            <Titles t={t} />
            <Text x={540} y={1478} size={36} weight={600} color="#DCE6E0" k={pr(t, cut.study, cut.study + 0.2)}>Prestes et al., 2019 · 18 trained lifters · small study</Text>
          </>
        )}
      </AbsoluteFill>
      <Sound />
      {clean ? null : T.lines.map((l) => <Sequence key={l.file} from={Math.round(l.start * 30)} layout="none"><Audio src={staticFile(l.file)} /></Sequence>)}
    </AbsoluteFill>
  );
};
