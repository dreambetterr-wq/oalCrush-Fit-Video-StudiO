import React from 'react';
import {AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame} from 'remotion';
import {MannequinDefs, solve, type P2} from '../../../mannequin2d/Mannequin2D';
import {env, pr} from '../../kit';
import {FreeBenchDefs} from '../../chest/FreeBench';
import {LIME} from '../../macro-test/MacroTest';
import {Titles, w, type Title} from '../../titles';
import {BarDefs, TXT} from '../Columns';
import {repAt, Whip} from '../science/View';
import {cut, END, LATIN, PCT, ROUND, roundOf, SAID, SIDE, Sound, T, Text, TITLES as SCIENCE_TITLES} from '../science/ScienceReel';
import {BIG_SPOTS, bigAt, Bust, Curl, FlatDefs, onBig, poseOf} from './Figures';

/**
 * The curls reel with the flat side-view mannequin of triceps-swap. Script,
 * numbers, titles and sound come from ../science; one gym and one camera
 * for the exercises, then the same mannequin large, head to waist, for the muscle.
 */
const {S, word: W} = T;
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const io = (t: number, a: number, b: number) => pr(t, a, b, 'power2.inOut');
const FLOOR = 1270;
const X = [308, 970]; // hips of the two athletes
const GREY = '#D3DDD6'; // the loser, everywhere
/** same script, but the winner is always the lime word */
const NEW_TITLES: [number, Title['rows']][] = [
  [cut.upper, [[w('HIGHER', S(6)), w('UP', W(6, 'arm'))], [w('INCLINE', W(6, 'incline'), LIME), w('LED', W(6, 'led'))]]],
  [cut.lower, [[w('NEAR', S(8)), w('THE', S(8)), w('ELBOW', W(8, 'elbow'))], [w('PREACHER', W(8, 'preacher'), LIME), w('LED', W(8, 'led'))]]],
  [cut.pattern, [[w('SAME', S(9)), w('MUSCLE,', W(9, 'muscle'))], [w('DIFFERENT', W(9, 'two')), w('SPOTS', W(9, 'growth'))]]],
];
const TITLES: Title[] = SCIENCE_TITLES.map((q) => { const n = NEW_TITLES.find(([at]) => at === q.from); return n ? {...q, rows: n[1]} : q; });

const Defs: React.FC = () => (
  <defs>
    <MannequinDefs smooth={0.6} />
    <FlatDefs />
    <FreeBenchDefs />
    <BarDefs />
    <filter id="blurL" x="-60%" y="-300%" width="220%" height="700%"><feGaussianBlur stdDeviation={12} /></filter>
    <filter id="blurS" x="-60%" y="-300%" width="220%" height="700%"><feGaussianBlur stdDeviation={3.5} /></filter>
    <radialGradient id="flGlow"><stop offset="0" stopColor="#1C5932" stopOpacity={0.95} /><stop offset="0.5" stopColor="#0E2D1A" stopOpacity={0.75} /><stop offset="1" stopColor="#040605" stopOpacity={0} /></radialGradient>
    <radialGradient id="flPool"><stop offset="0" stopColor="#2F4D39" stopOpacity={0.95} /><stop offset="0.6" stopColor="#13231A" stopOpacity={0.7} /><stop offset="1" stopColor="#040605" stopOpacity={0} /></radialGradient>
    {/* the large mannequin ends softly under the waist */}
    <linearGradient id="flWaist" gradientUnits="userSpaceOnUse" x1="0" y1="1385" x2="0" y2="1455"><stop offset="0" stopColor="#fff" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
    <mask id="flBust" maskUnits="userSpaceOnUse" x="-200" y="0" width="1500" height="1920"><rect x="-200" width="1500" height="1920" fill="url(#flWaist)" /></mask>
    <linearGradient id="flHead" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#040605" /><stop offset="0.78" stopColor="#040605" stopOpacity="0.93" /><stop offset="1" stopColor="#040605" stopOpacity="0" /></linearGradient>
    <linearGradient id="flFoot" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#040605" stopOpacity="0" /><stop offset="0.4" stopColor="#040605" stopOpacity="0.9" /><stop offset="1" stopColor="#040605" /></linearGradient>
  </defs>
);
const Shadow: React.FC<{ex: number}> = ({ex}) => {
  const [a, b] = ex ? [-60, 170] : [-195, 230];
  return <g><ellipse cx={X[ex] - (a + b) / 2} cy={FLOOR + 5} rx={(b - a) / 2 + 46} ry={16} filter="url(#blurL)" opacity={0.85} /><ellipse cx={X[ex] - (a + b) / 2} cy={FLOOR + 2} rx={(b - a) / 2 + 12} ry={6} filter="url(#blurS)" /></g>;
};
const Backdrop: React.FC = () => (
  <>
    <rect width={1080} height={1920} fill="#040605" />
    <ellipse cx={540} cy={930} rx={820} ry={760} fill="url(#flGlow)" />
  </>
);

// ── camera: look at a point of the gym, put it at a point of the screen ──
type Cam = {x: number; y: number; sx: number; sy: number; z: number};
const mix = (a: Cam, b: Cam, k: number): Cam => ({x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), sx: lerp(a.sx, b.sx, k), sy: lerp(a.sy, b.sy, k), z: a.z * (b.z / a.z) ** k});
const HOME: Cam = {x: 535, y: 980, sx: 540, sy: 975, z: 0.96};
const camAt = (t: number): Cam => {
  if (t >= cut.anatomy) return HOME;
  let c: Cam = {...HOME, z: 0.96 + 0.03 * io(t, 0, cut.incline)};
  const go = (b: Cam, at: number, d: number) => { c = mix(c, b, io(t, at, at + d)); };
  const drift = (at: number, len: number) => clamp((t - at) / len);
  go({x: X[0] + 0, y: 1010, sx: 540, sy: 1035, z: 1.66 + 0.08 * drift(cut.incline, 2.4)}, cut.incline - 0.2, 0.6);
  go({x: X[1] - 155, y: 1000, sx: 540, sy: 1075, z: 1.56 + 0.08 * drift(cut.preacher, 2.6)}, cut.preacher - 0.2, 0.65);
  go({...HOME, z: 0.96 + 0.02 * drift(cut.study, 4)}, cut.study - 0.2, 0.65);
  return c;
};

/** repetition of each athlete: long arms while the position is explained, still during the anatomy */
const repOf = (ex: number, t: number) => {
  if (t < cut.incline) return repAt(t);
  if (t >= cut.anatomy) return repAt(t - END);
  const word = ex ? W(3, 'arms') : W(2, 'arms');
  const go = word + 0.4;
  const before = ex ? repAt(t) * (1 - io(t, cut.preacher - 0.3, cut.preacher + 0.35)) : 0;
  const c = t < go ? before : repAt(t - go);
  return c * (1 - io(t, cut.anatomy - 0.7, cut.anatomy - 0.05));
};
const breathe = (t: number, ex: number) => 0.5 + 0.5 * Math.sin((2 * Math.PI * 12 * t) / END + ex);

/** thickness marks across the muscle, in the frame of the upper arm */
const Gauge: React.FC<{i: number; k: number}> = ({i, k}) => {
  if (k <= 0.02) return null;
  const b = bigAt(BIG_SPOTS[i]);
  const h = (b.half + 5) * k;
  const d = `M${b.x - h} ${b.y} H${b.x + h} M${b.x - h} ${b.y - 6} v12 M${b.x + h} ${b.y - 6} v12`;
  return <g fill="none" strokeLinecap="round"><path d={d} stroke="#050706" strokeWidth={5} opacity={0.85} /><path d={d} stroke="#fff" strokeWidth={2.2} /></g>;
};

// the large mannequin: one size and one place in all zoom scenes
const BUST = {x: 436, y: 2268, s: 2.28};
const bust = (p: P2): [number, number] => [BUST.x - p.x * BUST.s, BUST.y + p.y * BUST.s];
const BARX = [670, 890];
const BASE = 1330;
const PX = 41; // px per percent, from zero
const EVEN = 330; // the two equal bars of the middle: no numbers, no scale
const Ring: React.FC<{x: number; y: number; r: number; k: number; children: React.ReactNode; id: string}> = ({x, y, r, k, children, id}) => (k <= 0 ? null : (
  <g transform={`translate(${x} ${y}) scale(${k})`}>
    <clipPath id={id}><circle r={r} /></clipPath>
    <circle r={r + 8} fill="#000" opacity={0.55} filter="url(#blurL)" />
    <circle r={r} fill="#0C2716" />
    <g clipPath={`url(#${id})`}>{children}</g>
    <circle r={r - 3} fill="none" stroke={LIME} strokeWidth={6} />
  </g>
));
const Inset: React.FC<{ex: number; x: number; r: number; k: number; rep: number}> = ({ex, x, r, k, rep}) => {
  const e = solve(poseOf(ex, 0)).near.elbow;
  const s = r / (ex ? 190 : 175);
  return <Ring id={`fi${ex}`} x={x} y={640} r={r} k={k}><g transform={`scale(${-s} ${s}) translate(${-e.x - (ex ? 20 : 35)} ${-e.y + (ex ? 25 : 20)})`}><Curl ex={ex} rep={rep} id={`in${ex}`} /></g></Ring>;
};

const Gym: React.FC<{t: number; clean: boolean}> = ({t, clean}) => {
  const c = camAt(t);
  const rep = [repOf(0, t), repOf(1, t)];
  // where the arm is: body line and arm line while each position is explained
  const mark = [
    env(t, W(2, 'arms') - 0.1, cut.preacher - 0.15, 0.35, 0.2),
    env(t, W(3, 'arms') - 0.1, cut.study - 0.15, 0.35, 0.2),
  ];
  const lines = (ex: number) => {
    const k = mark[ex];
    if (k <= 0.01) return null;
    const j = solve(poseOf(ex, rep[ex]));
    const hip = poseOf(ex, 0).hip;
    const at = (a: P2, b: P2, q: number) => ({x: lerp(a.x, b.x, q), y: lerp(a.y, b.y, q)});
    const h = at(hip, j.shoulder, k);
    const e = at(j.shoulder, j.near.elbow, k);
    const path = (from: P2, to: P2) => `M${from.x} ${from.y}L${to.x} ${to.y}`;
    const trail = Array.from({length: 25}, (_, i) => solve(poseOf(ex, (rep[ex] * i) / 24)).near.hand);
    return (
      <g fill="none" strokeLinecap="round" opacity={k}>
        {rep[ex] > 0.02 ? <path d={`M${trail.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('L')}`} stroke={LIME} strokeWidth={5} opacity={0.8} /> : null}
        <path d={path(hip, h)} stroke="#050706" strokeWidth={9} opacity={0.6} /><path d={path(hip, h)} stroke={LIME} strokeWidth={4.5} strokeDasharray="2 12" />
        <path d={path(j.shoulder, e)} stroke="#050706" strokeWidth={11} opacity={0.7} /><path d={path(j.shoulder, e)} stroke={LIME} strokeWidth={6} />
        <circle cx={j.shoulder.x} cy={j.shoulder.y} r={9} fill="#fff" stroke="#050706" strokeWidth={3} />
      </g>
    );
  };
  const wk = W(4, 'eight') - 0.05;
  const weekK = env(t, wk - 0.05, cut.anatomy - 0.3, 0.12, 0.2);
  const week = Math.max(1, Math.min(8, 1 + Math.floor((t - wk) / 0.07)));
  const hook = t < cut.incline ? 1 - io(t, cut.incline - 0.25, cut.incline) : t >= cut.send ? pr(t, cut.send, cut.send + 0.25) : 0;
  const group = env(t, cut.groups, cut.anatomy - 0.3, 0.25, 0.2);
  // the other athlete leaves while one is alone on screen
  const away = [env(t, cut.preacher + 0.02, cut.study + 0.25, 0.3, 0.3), Math.max(env(t, cut.incline - 0.05, cut.preacher + 0.02, 0.25, 0.22), 0)];
  return (
    <>
      <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0}}>
        <Defs />
        <Backdrop />
        <g transform={`translate(${c.sx} ${c.sy}) scale(${c.z}) translate(${-c.x} ${-c.y})`}>
          <ellipse cx={620} cy={FLOOR + 14} rx={760} ry={92} fill="url(#flPool)" />
          {[0, 1].map((ex) => (
            <g key={ex} opacity={1 - away[ex]}>
              <Shadow ex={ex} />
              <g transform={`translate(${X[ex]} ${FLOOR}) scale(-1 1)`}>
                <Curl ex={ex} rep={rep[ex]} id={`gy${ex}`} breath={breathe(t, ex)} />
                {lines(ex)}
              </g>
            </g>
          ))}
        </g>
        <rect width={1080} height={530} fill="url(#flHead)" opacity={env(t, cut.incline, cut.study, 0.3, 0.3) * 0.96} />
        <rect y={1360} width={1080} height={560} fill="url(#flFoot)" opacity={env(t, cut.incline, cut.study, 0.3, 0.3)} />
      </svg>
      {clean ? null : (
        <>
          {[0, 1].map((ex) => <Text key={ex} x={ex ? 815 : 270} y={1322} size={76} k={hook}>{ex ? 'PREACHER' : 'INCLINE'}</Text>)}
          {[0, 1].map((ex) => <Text key={ex} x={ex ? 800 : 280} y={560} size={68} color={SIDE[ex]} k={group}>{ex ? '30 PREACHER' : '33 INCLINE'}</Text>)}
          {weekK > 0 ? <Text x={540} y={1312} size={140} k={weekK}>WEEK <span style={{color: LIME}}>{week}</span></Text> : null}
        </>
      )}
    </>
  );
};

const LABELS = ['HIGHER UP', 'MIDDLE', 'NEAR ELBOW'];
const LABEL_Y = [735, 945, 1155];
/** all zoom scenes: only the lit zone and the right side of the screen change */
const Zoom: React.FC<{t: number; clean: boolean}> = ({t, clean}) => {
  const results = t >= cut.upper;
  const r = roundOf(t);
  const R = ROUND[r];
  const even = r === 1;
  const lit = [0, 1, 2].map((i) => (results
    ? io(t, ROUND[i].at + 0.2, ROUND[i].at + 0.65) * (i < 2 ? 1 - io(t, ROUND[i + 1].at, ROUND[i + 1].at + 0.35) : 1)
    : io(t, SAID[i] - 0.05, SAID[i] + 0.3) * (i < 2 ? 1 - io(t, SAID[i + 1] - 0.05, SAID[i + 1] + 0.25) : 1 - io(t, cut.upper - 0.15, cut.upper + 0.15))));
  const names = 1 - io(t, cut.upper - 0.15, cut.upper + 0.1);
  const spot = SAID.map((a) => pr(t, a - 0.08, a + 0.22, 'back.out(1.4)') * names);
  const name = pr(t, W(5, 'biceps') - 0.08, W(5, 'biceps') + 0.2, 'power2.out') * (1 - io(t, cut.spots, cut.spots + 0.3));
  const thick = pr(t, W(5, 'thickness') - 0.05, W(5, 'thickness') + 0.35, 'power2.out') * (1 - io(t, SAID[0] - 0.3, SAID[0]));
  const panel = pr(t, cut.upper + 0.1, cut.upper + 0.5);
  const winner = R.win[0] ? 0 : 1;
  const shown = results ? pr(t, R.grow[winner] - 0.15, R.grow[winner] + 0.2, 'back.out(1.4)') : 0;
  const lift = repAt(t - R.grow[winner] + 0.1);
  const bend = 3 * Math.sin((t - cut.anatomy) * 1.7);
  const leader = (u: number, to: [number, number], k: number, key: string) => {
    if (k <= 0.02 || clean) return null;
    const a = bust(onBig(u, -1, bend));
    const d = `M${a[0] + 8} ${a[1]} L${lerp(a[0] + 8, to[0], k)} ${lerp(a[1], to[1], k)}`;
    return <g key={key} fill="none" strokeLinecap="round"><path d={d} stroke="#050706" strokeWidth={11} opacity={0.8} /><path d={d} stroke={LIME} strokeWidth={5} /></g>;
  };
  return (
    <>
      <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0}}>
        <Defs />
        <Backdrop />
        <g mask="url(#flBust)"><g transform={`translate(${BUST.x} ${BUST.y}) scale(${-BUST.s} ${BUST.s})`}>
          <Bust id="big" lit={lit} bend={bend} breath={breathe(t, 0)} over={<><Gauge i={1} k={thick} />{[0, 1, 2].map((i) => <Gauge key={i} i={i} k={spot[i]} />)}</>} />
        </g></g>
        {leader(0.45, [612, 900], name, 'n')}
        {leader(0.51, [612, 945], thick, 't')}
        {LABELS.map((l, i) => leader(BIG_SPOTS[i], [612, LABEL_Y[i]], clamp(spot[i]), l))}
        {results ? (
          <g opacity={panel}>
            {even ? [0, 1].map((ex) => <Inset key={ex} ex={ex} x={BARX[ex]} r={98} k={shown} rep={lift} />) : <Inset ex={winner} x={780} r={112} k={shown} rep={lift} />}
            {BARX.map((x, i) => {
              const up = pr(t, R.grow[i], Math.max(R.grow[i] + 0.35, R.num[i] + 0.1), 'power2.out');
              const old = r > 0 ? 1 - pr(t, R.at, R.at + 0.22, 'power2.in') : 0;
              const full = (n: number) => (n === 1 ? EVEN : PX * PCT[n][i]);
              const h = old > 0 ? full(r - 1) * old : full(r) * up;
              const win = old > 0 ? ROUND[r - 1].win[i] : R.win[i];
              return <g key={x}>{h > 0.5 ? <rect x={x - 76} y={BASE - h} width={152} height={h} fill={win ? 'url(#barLime)' : 'url(#barGrey)'} /> : null}<rect x={x - 98} y={BASE} width={196} height={5} rx={2.5} fill="#98A49E" /></g>;
            })}
          </g>
        ) : null}
      </svg>
      {clean ? null : (
        <>
          <Text x={626} y={850} size={92} align="left" k={name}>BICEPS</Text>
          <Text x={626} y={905} size={76} align="left" k={thick}>THICKNESS</Text>
          {LABELS.map((n, i) => (
            <React.Fragment key={n}>
              <Text x={626} y={LABEL_Y[i] - 46} size={80} align="left" color={lit[i] > 0.4 ? LIME : '#fff'} k={spot[i]}>{n}</Text>
              <Text x={628} y={LABEL_Y[i] + 36} size={46} align="left" weight={600} color="#BFD0C5" k={spot[i]}>{LATIN[i]}</Text>
            </React.Fragment>
          ))}
          {results ? BARX.map((x, i) => (
            <React.Fragment key={x}>
              {even ? null : <Text x={x} y={BASE - PCT[r][i] * PX - (R.win[i] ? 98 : 86)} size={R.win[i] ? 90 : 76} color={R.win[i] ? LIME : GREY} k={pr(t, R.num[i] - 0.05, R.num[i] + 0.18)}>+{PCT[r][i].toFixed(1)}%</Text>}
              <Text x={x} y={BASE + 22} size={56} color={R.win[i] ? LIME : GREY} k={panel}>{i ? 'PREACHER' : 'INCLINE'}</Text>
            </React.Fragment>
          )) : null}
        </>
      )}
    </>
  );
};

/** the same mannequin twice, each with the zone its exercise favoured */
const Pattern: React.FC<{t: number; clean: boolean}> = ({t, clean}) => {
  const on = [io(t, W(9, 'muscle') - 0.1, W(9, 'muscle') + 0.35), io(t, W(9, 'two') - 0.1, W(9, 'two') + 0.35)];
  const s = 2.12;
  const X2 = [392, 896];
  return (
    <>
      <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0}}>
        <Defs />
        <Backdrop />
        <linearGradient id="flWaist2" gradientUnits="userSpaceOnUse" x1="0" y1="1310" x2="0" y2="1380"><stop offset="0" stopColor="#fff" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
        <mask id="flBust2" maskUnits="userSpaceOnUse" x="-200" y="0" width="1500" height="1920"><rect x="-200" width="1500" height="1920" fill="url(#flWaist2)" /></mask>
        <g mask="url(#flBust2)">
          {[0, 1].map((i) => <g key={i} transform={`translate(${X2[i]} 2140) scale(${-s} ${s})`}><Bust id={`pt${i}`} lit={i ? [0, 0, on[1]] : [on[0], 0, 0]} bend={2 * Math.sin((t - cut.pattern) * 2)} breath={breathe(t, i)} /></g>)}
        </g>
      </svg>
      {clean ? null : [0, 1].map((i) => <Text key={i} x={X2[i] - 84} y={1386} size={72}>{i ? 'PREACHER' : 'INCLINE'}</Text>)}
    </>
  );
};

/** both exercises and the whole muscle */
const Both: React.FC<{t: number}> = ({t}) => {
  const rep = repAt(t - cut.both + 0.15);
  const k = clamp((t - cut.both) / 3);
  const lit = [0, 1, 2].map((i) => io(t, W(10, 'both') + 0.1 + i * 0.22, W(10, 'both') + 0.5 + i * 0.22));
  const ring = pr(t, cut.both - 0.15, cut.both + 0.35, 'power3.out');
  const z = 0.92 + 0.03 * k;
  return (
    <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0}}>
      <Defs />
      <Backdrop />
      <g transform={`translate(540 1430) scale(${z}) translate(-534 ${-FLOOR})`}>
        <ellipse cx={600} cy={FLOOR + 14} rx={720} ry={80} fill="url(#flPool)" />
        {[0, 1].map((ex) => <g key={ex}><Shadow ex={ex} /><g transform={`translate(${X[ex]} ${FLOOR}) scale(-1 1)`}><Curl ex={ex} rep={rep} id={`bo${ex}`} breath={breathe(t, ex)} lit={lit} /></g></g>)}
      </g>
      <Ring id="boR" x={540} y={700} r={172} k={0.7 + 0.3 * ring}><g transform={`scale(${-(1.55 + 0.06 * k)} ${1.55 + 0.06 * k}) translate(-30 505)`}><Bust id="boA" lit={lit} /></g></Ring>
    </svg>
  );
};

const WHIPS: {at: number; dir: [number, number]}[] = [{at: cut.anatomy, dir: [1, 0]}, {at: cut.pattern, dir: [1, 0]}, {at: cut.both, dir: [0, 1]}, {at: cut.send, dir: [1, 0]}];

/** clean: no text, numbers, voice or music */
export const FlatReel: React.FC<{clean?: boolean}> = ({clean = false}) => {
  const f = useCurrentFrame();
  const t = f / 30;
  const scene = t < cut.anatomy || t >= cut.send ? <Gym t={t} clean={clean} /> : t < cut.pattern ? <Zoom t={t} clean={clean} /> : t < cut.both ? <Pattern t={t} clean={clean} /> : <Both t={t} />;
  return (
    <AbsoluteFill style={{background: '#040605', overflow: 'hidden'}}>
      <AbsoluteFill key={f} style={{willChange: 'transform'}}>
        <Whip t={t} cuts={WHIPS}>{scene}</Whip>
        {clean ? null : <Titles t={t} list={TITLES} />}
        {clean ? null : <div style={{...TXT, left: 0, width: 1080, top: 1478, fontSize: 36, fontWeight: 600, color: '#DCE6E0', opacity: env(t, cut.study, cut.send, 0.2, 0.15)}}>{t >= cut.both ? 'Practical tip: the study did not test both together' : t >= cut.anatomy && t < cut.pattern ? 'Kassiano et al., 2025 · elbow flexor thickness · spots illustrated' : 'Kassiano et al., 2025 · 63 young women · elbow flexors'}</div>}
      </AbsoluteFill>
      <Sound clean={clean} people={false} />
      {clean ? null : T.lines.map((l) => <Sequence key={l.file} from={Math.round(l.start * 30)} layout="none"><Audio src={staticFile(l.file)} /></Sequence>)}
    </AbsoluteFill>
  );
};
