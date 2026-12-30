import React from 'react';
import {AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame} from 'remotion';
import {MannequinDefs, solve, type P2} from '../../../mannequin2d/Mannequin2D';
import {env, pr} from '../../kit';
import {FreeBenchDefs} from '../../chest/FreeBench';
import {LIME} from '../../macro-test/MacroTest';
import {Titles} from '../../titles';
import {BarDefs, TXT} from '../Columns';
import {repAt, Whip} from '../science/View';
import {cut, END, LATIN, PCT, REGION, ROUND, roundOf, SAID, SIDE, Sound, T, Text, TITLES} from '../science/ScienceReel';
import {bicepsAt, Biceps, Curl, FlatDefs, poseOf, SPOTS} from './Figures';

/**
 * The curls reel with the flat side-view mannequin of triceps-swap. Script,
 * numbers, titles and sound come from ../science; one gym, one camera that
 * travels between the two athletes and into the arm.
 */
const {word: W} = T;
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const io = (t: number, a: number, b: number) => pr(t, a, b, 'power2.inOut');
const FLOOR = 1270;
const X = [308, 970]; // hips of the two athletes
/** figure units to the gym: both look left */
const world = (ex: number, p: P2): P2 => ({x: X[ex] - p.x, y: FLOOR + p.y});
/** point in the frame of the upper arm to figure units */
const onArm = (ex: number, rep: number, x: number, y: number): P2 => {
  const pose = poseOf(ex, rep);
  const {shoulder} = solve(pose);
  const a = (pose.nearArm.upper * Math.PI) / 180;
  return {x: shoulder.x + Math.sin(a) * y + Math.cos(a) * x, y: shoulder.y + Math.cos(a) * y - Math.sin(a) * x};
};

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
const armPoint = (u: number) => { const b = bicepsAt(u); return world(0, onArm(0, 0, b.x, b.y)); };
const armCam = (u: number, sx: number, sy: number, z: number): Cam => ({...armPoint(u), sx, sy, z});
const camAt = (t: number): Cam => {
  if (t >= cut.pattern) return HOME;
  let c: Cam = {...HOME, z: 0.96 + 0.03 * io(t, 0, cut.incline)};
  const go = (b: Cam, at: number, d: number) => { c = mix(c, b, io(t, at, at + d)); };
  const drift = (at: number, len: number) => clamp((t - at) / len);
  go({x: X[0] + 0, y: 1010, sx: 540, sy: 1035, z: 1.66 + 0.08 * drift(cut.incline, 2.4)}, cut.incline - 0.2, 0.6);
  go({x: X[1] - 155, y: 1000, sx: 540, sy: 1075, z: 1.56 + 0.08 * drift(cut.preacher, 2.6)}, cut.preacher - 0.2, 0.65);
  go({...HOME, z: 0.96 + 0.02 * drift(cut.study, 4)}, cut.study - 0.2, 0.65);
  go(armCam(0.5, 520, 985, 5.2 + 0.25 * drift(cut.anatomy, 2.4)), cut.anatomy - 0.35, 0.9);
  go(armCam(0.45, 400, 985, 5.9), cut.spots, 0.8);
  go(armCam(0.62, 400, 985, 6.1), W(5, 'upper'), W(5, 'elbow') + 0.3 - W(5, 'upper'));
  go(armCam(0.24, 262, 960, 6.6), cut.upper, 0.6);
  go(armCam(0.5, 262, 985, 6.6), cut.middle, 0.5);
  go(armCam(0.76, 262, 1010, 6.6), cut.lower, 0.6);
  return c;
};

/** repetition of each athlete: long arms while the position is explained, still during the anatomy */
const repOf = (ex: number, t: number) => {
  if (t < cut.incline) return repAt(t);
  if (t >= cut.pattern) return repAt(t - END);
  const word = ex ? W(3, 'arms') : W(2, 'arms');
  const go = word + 0.4;
  const before = ex ? repAt(t) * (1 - io(t, cut.preacher - 0.3, cut.preacher + 0.35)) : 0;
  const c = t < go ? before : repAt(t - go);
  return c * (1 - io(t, cut.anatomy - 0.7, cut.anatomy - 0.05));
};
const breathe = (t: number, ex: number) => 0.5 + 0.5 * Math.sin((2 * Math.PI * 12 * t) / END + ex);

/** thickness marks across the muscle, in the frame of the upper arm */
const Gauge: React.FC<{i: number; k: number; color?: string}> = ({i, k, color = LIME}) => {
  if (k <= 0.02) return null;
  const b = bicepsAt(SPOTS[i]);
  const h = (b.half + 5) * k;
  const d = `M${b.x - h} ${b.y} H${b.x + h} M${b.x - h} ${b.y - 4.5} v9 M${b.x + h} ${b.y - 4.5} v9`;
  return <g fill="none" strokeLinecap="round"><path d={d} stroke="#050706" strokeWidth={2.6} opacity={0.85} /><path d={d} stroke={color} strokeWidth={1.25} /></g>;
};

const BARX = [630, 838];
const BASE = 1330;
const PX = 41;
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
/** arm of the incline athlete, for the small views; origin = middle of the biceps */
const ArmView: React.FC<{id: string; lit: number[]; power?: number[]; s: number}> = ({id, lit, power, s}) => {
  const p = onArm(0, 0, 14, 84);
  return <g transform={`scale(${-s} ${s}) translate(${-p.x} ${-p.y})`}><Curl ex={0} rep={0} id={`${id}b`} dim={0.8} over={<Biceps id={id} lit={lit} power={power} tendons line={1} />} /></g>;
};

const Gym: React.FC<{t: number; clean: boolean}> = ({t, clean}) => {
  const c = camAt(t);
  const scr = (p: P2): [number, number] => [c.sx + (p.x - c.x) * c.z, c.sy + (p.y - c.y) * c.z];
  const close = io(t, cut.anatomy - 0.15, cut.anatomy + 0.45) * (t < cut.pattern ? 1 : 0);
  const results = t >= cut.upper && t < cut.pattern;
  const names = t >= cut.spots && t < cut.upper;
  const r = roundOf(t);
  const R = ROUND[r];
  const lit = [0, 1, 2].map((i) => (t >= cut.pattern ? 0 : results
    ? io(t, ROUND[i].at + 0.25, ROUND[i].at + 0.7) * (i < 2 ? 1 - io(t, ROUND[i + 1].at, ROUND[i + 1].at + 0.3) : 1)
    : io(t, SAID[i] - 0.05, SAID[i] + 0.3) * (i < 2 ? 1 - io(t, SAID[i + 1] - 0.05, SAID[i + 1] + 0.25) : 1 - io(t, cut.upper - 0.1, cut.upper + 0.2))));
  const spot = SAID.map((a) => (results ? 0 : pr(t, a - 0.08, a + 0.18, 'back.out(1.6)')));
  const thick = results ? 0 : pr(t, W(5, 'thickness') - 0.05, W(5, 'thickness') + 0.35, 'power2.out') * (1 - io(t, SAID[0] - 0.3, SAID[0]));
  const name = pr(t, W(5, 'biceps') - 0.08, W(5, 'biceps') + 0.2, 'power2.out') * (1 - io(t, cut.spots, cut.spots + 0.3));
  const scan = clamp((t - cut.spots - 0.05) / 1.15);
  const muscle = (u: number, side = 0): [number, number] => { const b = bicepsAt(u); return scr(world(0, onArm(0, 0, b.x + side * b.half, b.y))); };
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
  // each group lights up in turn
  const winner = R.win[0] ? 0 : 1;
  const shown = results ? pr(t, R.grow[winner] - 0.15, R.grow[winner] + 0.2, 'back.out(1.4)') : 0;
  const lift = repAt(t - R.grow[winner] + 0.1);
  const panel = results ? pr(t, cut.upper + 0.1, cut.upper + 0.5) : 0;
  const wide = 1 - close;
  // the other athlete leaves while one is alone on screen
  const away = [env(t, cut.preacher + 0.02, cut.study + 0.25, 0.3, 0.3), Math.max(env(t, cut.incline - 0.05, cut.preacher + 0.02, 0.25, 0.22), close)];
  return (
    <>
      <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0}}>
        <Defs />
        <Backdrop />
        <g transform={`translate(${c.sx} ${c.sy}) scale(${c.z}) translate(${-c.x} ${-c.y})`}>
          <ellipse cx={620} cy={FLOOR + 14} rx={760} ry={92} fill="url(#flPool)" />
          {[0, 1].map((ex) => (ex && close >= 0.999 ? null : (
            <g key={ex} opacity={1 - away[ex]}>
              <Shadow ex={ex} />
              <g transform={`translate(${X[ex]} ${FLOOR}) scale(-1 1)`}>
                <Curl ex={ex} rep={rep[ex]} id={`gy${ex}`} breath={breathe(t, ex) * wide + 0.5 * close} dim={0.78 * close}
                  over={ex === 0 && close > 0.01 ? (
                    <g opacity={clamp(close * 1.4)}>
                      <Biceps id="big" lit={lit} dim={Math.max(results ? 1 : 0, ...lit)} tendons round line={0.8} />
                      <Gauge i={1} k={thick} />
                      {[0, 1, 2].map((i) => <Gauge key={i} i={i} k={results ? (lit[i] > 0.02 ? lit[i] : 0) : spot[i]} color={results ? '#fff' : LIME} />)}
                      {scan > 0 && scan < 1 ? <path d={`M-70 ${lerp(-5, 165, scan)} H90`} stroke="#D9FFB8" strokeWidth={1} opacity={Math.min(1, 8 * scan, 8 * (1 - scan))} /> : null}
                    </g>
                  ) : undefined}
                />
                {lines(ex)}
              </g>
            </g>
          )))}
        </g>
        <rect width={1080} height={lerp(530, 600, close)} fill="url(#flHead)" opacity={Math.max(close, env(t, cut.incline, cut.study, 0.3, 0.3)) * 0.96} />
        <rect y={1360} width={1080} height={560} fill="url(#flFoot)" opacity={Math.max(close, env(t, cut.incline, cut.study, 0.3, 0.3))} />
        {name > 0 ? (() => { const a = muscle(0.42, -1); return <path d={`M${a[0]} ${a[1]} L${lerp(a[0], 742, name)} ${lerp(a[1], a[1] - 60, name)}`} stroke="#fff" strokeWidth={5} strokeLinecap="round" opacity={name} />; })() : null}
        {results ? (
          <g opacity={panel}>
            {R.win[0] || R.win[1] ? <Inset ex={winner} x={734} r={112} k={shown} rep={lift} /> : [0, 1].map((ex) => <Inset key={ex} ex={ex} x={BARX[ex]} r={94} k={shown} rep={lift} />)}
            {BARX.map((x, i) => {
              const up = pr(t, R.grow[i], Math.max(R.grow[i] + 0.35, R.num[i] + 0.1), 'power2.out');
              const old = r > 0 ? 1 - pr(t, R.at, R.at + 0.22, 'power2.in') : 0;
              const h = PX * (old > 0 ? PCT[r - 1][i] * old : PCT[r][i] * up);
              return <g key={x}>{h > 0.5 ? <rect x={x - 68} y={BASE - h} width={136} height={h} fill={i ? 'url(#barGrey)' : 'url(#barLime)'} /> : null}<rect x={x - 90} y={BASE} width={180} height={5} rx={2.5} fill="#98A49E" /></g>;
            })}
          </g>
        ) : null}
      </svg>
      {clean ? null : (
        <>
          {[0, 1].map((ex) => <Text key={ex} x={ex ? 815 : 270} y={1322} size={76} color={SIDE[ex]} k={hook}>{ex ? 'PREACHER' : 'INCLINE'}</Text>)}
          {[0, 1].map((ex) => <Text key={ex} x={ex ? 800 : 280} y={560} size={68} color={SIDE[ex]} k={group}>{ex ? '30 PREACHER' : '33 INCLINE'}</Text>)}
          {weekK > 0 ? <Text x={540} y={1312} size={140} k={weekK}>WEEK <span style={{color: LIME}}>{week}</span></Text> : null}
          <Text x={752} y={muscle(0.42, -1)[1] - 108} size={80} align="left" k={name}>BICEPS</Text>
          <Text x={690} y={muscle(0.5)[1] - 38} size={60} align="left" k={thick}>THICKNESS</Text>
          {names ? REGION.map((n, i) => {
            const y = muscle(SPOTS[i])[1];
            return <React.Fragment key={n}><Text x={690} y={y - 62} size={82} align="left" color={lit[i] > 0.4 ? LIME : '#fff'} k={spot[i]}>{n}</Text><Text x={692} y={y + 22} size={46} align="left" weight={600} color="#BFD0C5" k={spot[i]}>{LATIN[i]}</Text></React.Fragment>;
          }) : null}
          {results ? BARX.map((x, i) => (
            <React.Fragment key={x}>
              <Text x={x} y={BASE - PCT[r][i] * PX - (R.win[i] ? 94 : 82)} size={R.win[i] ? 86 : 72} color={SIDE[i]} k={pr(t, R.num[i] - 0.05, R.num[i] + 0.18)}>+{PCT[r][i].toFixed(1)}%</Text>
              <Text x={x} y={BASE + 22} size={50} color={SIDE[i]} k={panel}>{i ? 'PREACHER' : 'INCLINE'}</Text>
            </React.Fragment>
          )) : null}
        </>
      )}
    </>
  );
};

/** all six numbers next to the same muscle */
const Pattern: React.FC<{t: number; clean: boolean}> = ({t, clean}) => {
  const z = lerp(1.12, 1, pr(t, cut.pattern, cut.pattern + 0.7, 'power3.out'));
  const on = (i: number, j: number) => { const a = (i ? W(9, 'growth') : W(9, 'muscle')) + j * 0.12; return io(t, a - 0.1, a + 0.3); };
  const s = 3.7;
  const best = [[1, 0, 0], [0, 0, 1]];
  return (
    <>
      <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0}}>
        <Defs />
        <Backdrop />
        <g transform={`translate(540 960) scale(${z}) translate(-540 -960)`}>
          {[0, 1].map((i) => (
            <g key={i}>
              <clipPath id={`fp${i}`}><rect x={i ? 550 : 60} y={560} width={470} height={800} rx={28} /></clipPath>
              <rect x={i ? 550 : 60} y={560} width={470} height={800} rx={28} fill="#0C2716" />
              <g clipPath={`url(#fp${i})`}><g transform={`translate(${i ? 670 : 180} 960)`}><ArmView id={`pt${i}`} s={s} lit={[0, 1, 2].map((j) => on(i, j))} power={[0, 1, 2].map((j) => lerp(0.42, 1, (PCT[j][i] - 6.4) / 4.8))} /></g></g>
              <rect x={i ? 550 : 60} y={560} width={470} height={800} rx={28} fill="none" stroke={SIDE[i]} strokeWidth={5} />
            </g>
          ))}
        </g>
      </svg>
      {clean ? null : [0, 1].map((i) => (
        <React.Fragment key={i}>
          <Text x={i ? 785 : 295} y={1384} size={64} color={SIDE[i]}>{i ? 'PREACHER' : 'INCLINE'}</Text>
          {[0, 1, 2].map((j) => <Text key={j} x={i ? 784 : 298} y={960 + (bicepsAt(SPOTS[j]).y - 84) * s * 1.12 - (best[i][j] ? 42 : 34)} size={best[i][j] ? 76 : 64} align="left" color={SIDE[i]} k={on(i, j)}>+{PCT[j][i].toFixed(1)}%</Text>)}
        </React.Fragment>
      ))}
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
      <Ring id="boR" x={540} y={700} r={172} k={0.7 + 0.3 * ring}><ArmView id="boA" s={1.9 + 0.08 * k} lit={lit} /></Ring>
    </svg>
  );
};

const WHIPS: {at: number; dir: [number, number]}[] = [{at: cut.pattern, dir: [1, 0]}, {at: cut.both, dir: [0, 1]}, {at: cut.send, dir: [1, 0]}];

/** clean: no text, numbers, voice or music */
export const FlatReel: React.FC<{clean?: boolean}> = ({clean = false}) => {
  const f = useCurrentFrame();
  const t = f / 30;
  const scene = t < cut.pattern || t >= cut.send ? <Gym t={t} clean={clean} /> : t < cut.both ? <Pattern t={t} clean={clean} /> : <Both t={t} />;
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
