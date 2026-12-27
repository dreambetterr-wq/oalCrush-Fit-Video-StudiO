import React from 'react';
import {AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {along, longHead, Mannequin2D, MannequinDefs, overheadPose, pushdownPose, solve, type MuscleColors, type P2, type Pose2D} from '../../mannequin2d/Mannequin2D';
import {env, Logo, pr} from '../kit';
import {buildVoTimeline, kf, type VoManifest} from '../voTimeline';
import timing from './timing.json';
import vo from './vo.json';

/**
 * "triceps-swap": pushdown vs overhead extension, about 25 s, loops.
 * Source: Maeo et al. 2023, doi:10.1080/17461391.2022.2100279. 21 adults,
 * one arm per exercise, 12 weeks, MRI: whole triceps +13.9% pushdown,
 * +19.9% overhead (43% more in relative terms).
 */
// timing.json is shared with scripts/build-suspense.py
const T = buildVoTimeline(vo as VoManifest, timing);
const {S, word: W} = T;
export const TRICEPS_SWAP_SECONDS = Math.ceil((T.speechEnd + timing.tail) * 30) / 30;

const WHITE = '#FFFFFF';
const LIME = '#8CF046';
const RED = '#FF3B3B';
const FONT = '"Barlow Condensed", sans-serif';
const RED_MUSCLE: MuscleColors = {main: RED, mainHi: '#FFB0B0', long: LIME, longHi: '#E2FFCB', side: '#77736B', sideHi: '#A8A498'};
const LIME_MUSCLE: MuscleColors = {...RED_MUSCLE, main: LIME, mainHi: '#E2FFCB'};

const FLOOR = 1468;
const SCALE = 0.82 * 1.35;
const REP = 2.1;
const FIG = {push: 335, over: 712};

// scene cuts
const s2 = S(2) - 0.06;
const s3 = S(3) - 0.06;
const s4 = S(4) - 0.06;
const s5 = S(5) - 0.06;
const hit = S(6);
const s6 = S(7) - 0.06;
const s7 = S(8) - 0.06;
const s8 = S(9) - 0.06; // closing question
const sLogo = T.speechEnd + 0.05;

/** Same rep as in reel #04. */
const flexAt = (t: number) => kf(((t % REP) + REP) % REP, [[0, 90], [0.12, 90], [0.85, 4], [1.05, 4], [1.95, 90], [REP, 90]]);

type Place = {x: number; floor: number; scale: number};
const toWorld = (f: Place, p: P2): P2 => ({x: f.x - f.scale * p.x, y: f.floor + f.scale * p.y});

// ── titles: one at a time, back to back, none longer than 2.5 s ─────────
type Title = {at: number; rows: string[]; size: number; color?: string};
const TITLES: Title[] = [
  {at: 0, rows: ['SWAP THIS', 'TRICEPS EXERCISE'], size: 132},
  {at: W(1, 'Your') - 0.15, rows: ['YOUR ARMS', 'MAY GROW MORE'], size: 132},
  {at: s2, rows: ['21 PEOPLE', 'ONE ARM EACH'], size: 132},
  {at: s2 + 2.4, rows: ['PUSHDOWN', 'VS OVERHEAD'], size: 132},
  {at: s2 + 4.8, rows: ['12 WEEKS', 'LATER'], size: 132},
  {at: s4, rows: ['PUSHDOWN', 'TRICEPS GROWTH'], size: 132},
  {at: s5, rows: ['OVERHEAD', 'TRICEPS GROWTH'], size: 132},
  {at: hit, rows: ['ABOUT 43%', 'MORE GROWTH'], size: 132},
  {at: s6, rows: ['WHY?'], size: 170},
  {at: W(7, 'Arms') - 0.05, rows: ['ARMS DOWN'], size: 170},
  {at: W(7, 'long') - 0.12, rows: ['LONG HEAD', 'IS SHORT'], size: 132},
  {at: W(7, 'Arms', 1) - 0.05, rows: ['ARMS UP'], size: 170},
  {at: W(7, "it's") - 0.05, rows: ['LONG HEAD', 'IS STRETCHED'], size: 132},
  {at: s7, rows: ['GO OVERHEAD'], size: 178, color: LIME},
  {at: s8, rows: ['WOULD YOU SWAP', 'YOUR PUSHDOWNS?'], size: 132},
  {at: sLogo, rows: [], size: 132}, // the logo takes over
];

TITLES.forEach(({at, rows}, i) => {
  const len = (TITLES[i + 1]?.at ?? TRICEPS_SWAP_SECONDS) - at;
  if (rows.length && (len <= 0 || len > 2.5)) throw new Error(`title "${rows.join(' ')}" lasts ${len.toFixed(2)} s`);
});

const Titles: React.FC<{t: number}> = ({t}) => {
  let i = TITLES.length - 1;
  while (i > 0 && t < TITLES[i].at) i--;
  const {at, rows, size, color} = TITLES[i];
  const k = i === 0 ? 1 : pr(t, at, at + 0.16); // the first title is whole on frame 0
  return (
    <div style={{position: 'absolute', left: 90, width: 900, top: 252, textAlign: 'center', fontFamily: FONT, fontWeight: 800, fontSize: size, lineHeight: 0.92, color: color ?? WHITE, opacity: 0.35 + 0.65 * k, transform: `scale(${1.06 - 0.06 * k})`, transformOrigin: '50% 40%', textShadow: '0 4px 24px rgba(0,0,0,0.9)', whiteSpace: 'nowrap'}}>
      {rows.map((r) => (
        <div key={r}>
          {r.split(/(43%)/).map((p, n) => (p === '43%' ? <span key={n} style={{color: LIME}}>{p}</span> : p))}
        </div>
      ))}
    </div>
  );
};

/** Thin-line cable tower, kept dark so that the figures lead. */
const Machine: React.FC<{x: number; pulley: P2; hand: P2; lift: number; floor: number; top: number; plates: number}> = ({x, pulley, hand, lift, floor, top, plates}) => (
  <g fill="none" stroke="#59625D" strokeWidth={2}>
    <path d={`M${x - 46} ${floor} V${top} H${x + 46} V${floor} M${x - 70} ${floor} H${x + 70}`} />
    <line x1={x} y1={top} x2={x} y2={floor - 330 - lift} />
    {Array.from({length: 11}, (_, i) => (
      <rect key={i} x={x - 34} y={floor - 330 + i * 30 - (i < plates ? lift : 0)} width={68} height={24} rx={2} fill={i < plates ? '#343B37' : '#171C19'} stroke={i < plates ? '#949E98' : '#4F5853'} />
    ))}
    <line x1={x + (pulley.x > x ? 46 : -46)} y1={pulley.y} x2={pulley.x} y2={pulley.y} />
    <line x1={pulley.x} y1={pulley.y} x2={hand.x} y2={hand.y} stroke="#8E9691" strokeWidth={3} />
    <circle cx={pulley.x} cy={pulley.y} r={17} fill="#090C0A" stroke="#5A625D" />
  </g>
);

const Handle: React.FC<{pose: Pose2D}> = ({pose}) => {
  const {near} = solve(pose);
  return (
    <g transform={`translate(${near.hand.x} ${near.hand.y}) rotate(${-near.foreDeg})`}>
      <rect x={-31} y={-9} width={62} height={15} rx={7} fill="#4A4F4C" stroke="#9BA29E" strokeWidth={2} />
    </g>
  );
};

/** Path of the hand through the rep, with a dot at the current position. */
const HandArc: React.FC<{f: Place; make: (flex: number) => Pose2D; flex: number; k: number}> = ({f, make, flex, k}) => {
  if (k <= 0.001) return null;
  const at = (a: number) => {
    return toWorld(f, solve(make(a)).near.hand);
  };
  const pts = Array.from({length: 31}, (_, i) => at(4 + (86 * i) / 30));
  const dot = at(flex);
  return (
    <g opacity={k}>
      <path d={`M${pts.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('L')}`} fill="none" stroke={LIME} strokeWidth={5} strokeLinecap="round" opacity={0.6} />
      <circle cx={dot.x} cy={dot.y} r={20} fill={LIME} opacity={0.25} />
      <circle cx={dot.x} cy={dot.y} r={11} fill={LIME} />
    </g>
  );
};

const Shadow: React.FC<{f: Place; feet: number[]}> = ({f, feet}) => (
  <g fill="#000">
    {feet.map((x) => (
      <g key={x}>
        <ellipse cx={f.x - f.scale * (x + 20)} cy={f.floor + 4} rx={92 * f.scale} ry={15 * f.scale} filter="url(#blurL)" opacity={0.75} />
        <ellipse cx={f.x - f.scale * (x + 22)} cy={f.floor + 1} rx={54 * f.scale} ry={5 * f.scale} filter="url(#blurS)" />
      </g>
    ))}
  </g>
);

const SMALL: React.CSSProperties = {position: 'absolute', left: 90, width: 900, textAlign: 'center', fontFamily: FONT, fontWeight: 600, lineHeight: 1.1, color: 'rgba(255,255,255,0.86)', textShadow: '0 1px 8px #000, 0 0 4px #000', whiteSpace: 'nowrap'};

const Tag: React.FC<{n: number; text: string; x: number; y: number; k: number; color: string}> = ({n, text, x, y, k, color}) =>
  k <= 0.001 ? null : (
    <div style={{position: 'absolute', left: x, top: y, transform: 'translate(-50%, -50%)', opacity: k, fontFamily: FONT, fontWeight: 800, fontSize: 46, lineHeight: 1, whiteSpace: 'nowrap', color: WHITE, textShadow: '0 2px 14px #000'}}>
      <span style={{color}}>{n}</span> {text}
    </div>
  );

const Label: React.FC<{text: string; x: number; y: number; k: number; right?: boolean}> = ({text, x, y, k, right}) =>
  k <= 0.001 ? null : (
    <div style={{position: 'absolute', left: x, top: y, transform: `translate(${right ? '-100%' : '0'}, -50%) scale(${0.9 + 0.1 * k})`, opacity: k, fontFamily: FONT, fontWeight: 800, fontSize: 64, lineHeight: 1, color: WHITE, textShadow: '0 2px 16px #000, 0 0 6px #000'}}>{text}</div>
  );

const Gauge: React.FC<{a: P2; b: P2; k: number}> = ({a, b, k}) => {
  if (k <= 0.001) return null;
  const d = Math.hypot(b.x - a.x, b.y - a.y);
  const nx = (-(b.y - a.y) / d) * 14;
  const ny = ((b.x - a.x) / d) * 14;
  const m = {x: (a.x + b.x) / 2, y: (a.y + b.y) / 2};
  const e = (p: P2) => ({x: m.x + (p.x - m.x) * k, y: m.y + (p.y - m.y) * k});
  const [p, q] = [e(a), e(b)];
  return <path d={`M${p.x} ${p.y}L${q.x} ${q.y}M${p.x - nx} ${p.y - ny}L${p.x + nx} ${p.y + ny}M${q.x - nx} ${q.y - ny}L${q.x + nx} ${q.y + ny}`} stroke={LIME} strokeWidth={6} strokeLinecap="round" fill="none" />;
};

/** 19.9 fills BAR_W; 13.9 is drawn at 13.9/19.9 = 70% of it. */
const BAR_W = 530;
const Bar: React.FC<{value: number; y: number; k: number; color: string}> = ({value, y, k, color}) =>
  k <= 0.001 ? null : (
    <div style={{position: 'absolute', left: 90, top: y, height: 92, display: 'flex', alignItems: 'center'}}>
      <div style={{width: BAR_W * (value / 19.9) * k, height: 74, borderRadius: 6, background: color}} />
      <div style={{marginLeft: 22, fontFamily: FONT, fontWeight: 800, fontSize: 112, lineHeight: 1, color, opacity: Math.min(1, k * 3), textShadow: '0 3px 18px #000'}}>+{value}%</div>
    </div>
  );

export const TricepsSwap: React.FC = () => {
  const t = useCurrentFrame() / useVideoConfig().fps;
  const after = t >= s7;
  const solo = after && t < s8; // hard cut to one large overhead figure
  const logo = pr(t, sLogo, sLogo + 1.0, 'none');
  const dim = pr(t, sLogo - 0.05, sLogo + 0.4);

  // ── motion ──
  const rep = flexAt(t + 0.3); // already moving on frame 0
  const hold = env(t, s6, s7, 0.5, 0.001);
  const flex = rep * (1 - hold) + 90 * hold;
  const poseA = pushdownPose(flex);
  const poseB = overheadPose(flex);
  const A: Place = {x: FIG.push, floor: FLOOR, scale: SCALE};
  const B: Place = solo ? {x: 610, floor: 1850, scale: SCALE * 1.45} : {x: FIG.over, floor: FLOOR, scale: SCALE};
  const handA = toWorld(A, solve(poseA).near.hand);
  const handB = toWorld(B, solve(poseB).near.hand);
  const pulA = {x: 112, y: 640};
  const pulB = solo ? {x: 985, y: 960} : {x: 962, y: 890};
  const lift = (f: Place, make: (a: number) => Pose2D, pul: P2, hand: P2) => {
    const rest = toWorld(f, solve(make(92)).near.hand);
    return Math.max(0, Math.hypot(hand.x - pul.x, hand.y - pul.y) - Math.hypot(rest.x - pul.x, rest.y - pul.y));
  };

  // ── camera ──
  const push = pr(t, s6 + 0.1, s6 + 1.1, 'power3.inOut') * (after ? 0 : 1);
  // the ending is one slow pull-back, from the question into the logo
  const back = t >= s8 ? -0.07 * pr(t, s8, sLogo + 1.4, 'sine.inOut') : 0;
  const punch = t >= hit && !solo ? 0.022 * Math.exp(-(t - hit) * 9) : 0; // short kick on the impact
  const z = 1 + back + punch + (0.34 + 0.05 * pr(t, s6 + 1.1, s7, 'none')) * push;
  const focus = {x: 540 + (505 - 540) * push, y: t >= s8 ? 500 : 860 + (800 - 860) * push};
  const sy = t >= s8 ? 500 : 860 + 100 * push;
  const project = (p: P2): P2 => ({x: 540 + (p.x - focus.x) * z, y: sy + (p.y - focus.y) * z});

  // ── state ──
  const xray = after ? 0 : pr(t, s6 + 0.45, s6 + 1.0);
  // scene 2: each figure lights up as it is named
  const duo = env(t, s2 - 0.05, s3, 0.25, 0.25);
  const onA = env(t, W(2, 'did') - 0.1, W(2, 'other') - 0.05, 0.2, 0.25);
  const onB = pr(t, W(2, 'other') - 0.05, W(2, 'other') + 0.2);
  const lit = (on: number) => 1 - duo * 0.68 * (1 - on);
  const cross = pr(t, W(1, 'Swap'), W(1, 'Swap') + 0.32, 'power2.inOut') * (1 - pr(t, s2 - 0.2, s2));
  const tags = solo ? 0 : (1 - push) * (1 - dim) * (t >= s8 ? pr(t, s8 + 0.1, s8 + 0.35) : 1);
  const arcs = after ? 1 - dim : 1 - pr(t, s6, s6 + 0.3);
  const weekK = env(t, s3, s4, 0.12, 0.12);
  const week = Math.round(kf(t, [[s3 + 0.1, 1], [s4 - 0.3, 12, (x) => x]]));
  const data = after ? 0 : env(t, s4, s6 + 0.15, 0.25, 0.2);
  // small print steps aside while the bright legs move through it, until the x-ray has darkened them
  const small = 1 - env(t, s6 - 0.03, s6 + 1.15, 0.15, 0.25);
  const barA = pr(t, W(4, 'plus') - 0.02, W(4, 'plus') + 0.45);
  const barB = pr(t, hit, hit + 0.35);

  const word = pr(t, sLogo + 0.25, sLogo + 0.6);
  const tagline = pr(t, sLogo + 0.5, sLogo + 0.85);

  const gauge = (f: Place, pose: Pose2D, off: number) => {
    const {origin, insertion} = longHead(pose);
    const deg = (Math.atan2(insertion.x - origin.x, insertion.y - origin.y) * 180) / Math.PI;
    const len = Math.hypot(insertion.x - origin.x, insertion.y - origin.y);
    return {a: project(toWorld(f, along(origin, deg, 0, off))), b: project(toWorld(f, along(origin, deg, len, off)))};
  };
  const gA = gauge(A, poseA, -46);
  const gB = gauge(B, poseB, -50);
  const kA = after ? 0 : pr(t, W(7, 'short'), W(7, 'short') + 0.14);
  const kB = after ? 0 : pr(t, W(7, 'stretched'), W(7, 'stretched') + 0.14);
  const cx = project({x: A.x - 30, y: 1010});

  return (
    <AbsoluteFill style={{background: '#040605', overflow: 'hidden'}}>
      <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0}}>
        <defs>
          <MannequinDefs />
          <filter id="blurL" x="-60%" y="-300%" width="220%" height="700%"><feGaussianBlur stdDeviation={12} /></filter>
          <filter id="blurS" x="-60%" y="-300%" width="220%" height="700%"><feGaussianBlur stdDeviation={3.5} /></filter>
          <radialGradient id="glow">
            <stop offset="0" stopColor="#17492A" stopOpacity={0.95} />
            <stop offset="0.5" stopColor="#0C2616" stopOpacity={0.7} />
            <stop offset="1" stopColor="#040605" stopOpacity={0} />
          </radialGradient>
          <radialGradient id="pool">
            <stop offset="0" stopColor="#27402F" stopOpacity={0.95} />
            <stop offset="0.6" stopColor="#101C15" stopOpacity={0.7} />
            <stop offset="1" stopColor="#040605" stopOpacity={0} />
          </radialGradient>
          {/* leaves the weight stacks at both edges in the light */}
          <linearGradient id="sideFade">
            <stop offset="0.066" stopColor="#000" />
            <stop offset="0.12" stopColor="#fff" />
            <stop offset="0.875" stopColor="#fff" />
            <stop offset="0.93" stopColor="#000" />
          </linearGradient>
          <mask id="sides"><rect width={1080} height={1920} fill="url(#sideFade)" /></mask>
          <linearGradient id="soloShade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#040605" stopOpacity={0} />
            <stop offset="0.34" stopColor="#040605" stopOpacity={0.94} />
            <stop offset="0.45" stopColor="#040605" />
          </linearGradient>
          <linearGradient id="dataShade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#040605" stopOpacity={0} />
            <stop offset="0.3" stopColor="#040605" stopOpacity={0.86} />
            <stop offset="1" stopColor="#040605" stopOpacity={0.94} />
          </linearGradient>
        </defs>
        <g transform={`translate(540 ${sy}) scale(${z}) translate(${-focus.x} ${-focus.y})`}>
          <ellipse cx={540} cy={930} rx={760} ry={720} fill="url(#glow)" />
          {solo ? null : <ellipse cx={540} cy={B.floor + 14} rx={640} ry={96} fill="url(#pool)" />}
          {solo ? null : <Machine x={34} top={600} pulley={pulA} hand={handA} lift={lift(A, pushdownPose, pulA, handA)} floor={FLOOR} plates={8} />}
          <Machine x={1046} top={solo ? 560 : 600} pulley={pulB} hand={handB} lift={lift(B, overheadPose, pulB, handB)} floor={FLOOR} plates={5} />
          {solo ? null : <Shadow f={A} feet={[2, 34]} />}
          {solo ? null : <Shadow f={B} feet={[-92, 92]} />}
          {solo ? null : (
            <g style={{filter: `brightness(${lit(onA)})`}}>
              <g transform={`translate(${A.x} ${A.floor}) scale(${-A.scale} ${A.scale})`}>
                <Mannequin2D pose={poseA} activation={1} longHeadK={xray} xray={xray} colors={RED_MUSCLE} held={<Handle pose={poseA} />} />
              </g>
            </g>
          )}
          <g style={{filter: `brightness(${solo ? 1 : lit(onB)})`}}>
            <g transform={`translate(${B.x} ${B.floor}) scale(${-B.scale} ${B.scale})`}>
              <Mannequin2D pose={poseB} activation={1} longHeadK={xray} xray={xray} colors={LIME_MUSCLE} held={<Handle pose={poseB} />} />
            </g>
          </g>
          {solo ? null : <HandArc f={A} make={pushdownPose} flex={flex} k={arcs * lit(onA)} />}
          <HandArc f={B} make={overheadPose} flex={flex} k={arcs * (solo ? 1 : lit(onB))} />
        </g>
        {cross > 0 ? (
          <g stroke={RED} strokeWidth={30} strokeLinecap="round" opacity={t < s2 - 0.2 ? 0.95 : cross}>
            <line x1={cx.x - 165} y1={cx.y - 215} x2={cx.x - 165 + 330 * Math.min(1, cross * 2)} y2={cx.y - 215 + 430 * Math.min(1, cross * 2)} />
            {cross > 0.5 ? <line x1={cx.x + 165} y1={cx.y - 215} x2={cx.x + 165 - 330 * (cross * 2 - 1)} y2={cx.y - 215 + 430 * (cross * 2 - 1)} /> : null}
          </g>
        ) : null}
        {data + weekK > 0 ? <rect y={1080} width={1080} height={470} mask="url(#sides)" fill="url(#dataShade)" opacity={Math.max(data, weekK * 0.85)} /> : null}
        {solo ? <rect y={1230} width={1080} height={690} mask="url(#sides)" fill="url(#soloShade)" /> : null}
        <Gauge {...gA} k={kA} />
        <Gauge {...gB} k={kB} />
      </svg>

      <Tag n={1} text="PUSHDOWN" x={project({x: 300, y: 0}).x} y={532} k={tags * lit(onA)} color={RED} />
      <Tag n={2} text="OVERHEAD" x={project({x: 886, y: 0}).x} y={530} k={tags * lit(onB)} color={LIME} />

      {data > 0 ? (
        <div style={{position: 'absolute', inset: 0, opacity: data}}>
          <Bar value={13.9} y={1212} k={barA} color={RED} />
          <Bar value={19.9} y={1322} k={barB} color={LIME} />
        </div>
      ) : null}
      {weekK > 0 ? (
        <div style={{position: 'absolute', left: 90, width: 850, top: 1290, textAlign: 'center', opacity: weekK, fontFamily: FONT, fontWeight: 800, fontSize: 170, lineHeight: 1, color: WHITE, textShadow: '0 4px 30px #000, 0 0 12px #000'}}>
          WEEK <span style={{color: LIME}}>{week}</span>
        </div>
      ) : null}

      <Label text="SHORTER" x={Math.max(gA.a.x, gA.b.x) + 24} y={(gA.a.y + gA.b.y) / 2 + 24} k={kA} />
      <Label text="LONGER" x={Math.min(gB.a.x, gB.b.x) - 24} y={(gB.a.y + gB.b.y) / 2 - 24} k={kB} right />

      {/* scientific qualification, on screen for as long as the results are discussed */}
      <div style={{...SMALL, top: 1434, fontSize: 36, opacity: small * env(t, W(4, 'plus'), s7, 0.2, 0.1)}}>Results from a 12-week study. Individual results vary.</div>
      {solo ? (
        <div style={{...SMALL, top: 1324, fontWeight: 800, fontSize: 60, lineHeight: 1.02, color: WHITE, opacity: pr(t, s7 + 0.1, s7 + 0.3)}}>
          TRAINING AT A <span style={{color: LIME}}>LONGER</span> LENGTH
          <br />
          MAY BUILD MORE MUSCLE
        </div>
      ) : null}

      <Titles t={t} />
      <div style={{...SMALL, top: 1484, fontSize: 30, opacity: small * (1 - dim)}}>
        Maeo et al., 2023 · 21 untrained adults · 12 weeks · MRI
      </div>
      {dim > 0 ? (
        <AbsoluteFill style={{background: 'radial-gradient(circle 640px at 540px 860px, rgba(24,82,44,0.90), rgba(9,30,17,0.93) 45%, rgba(4,6,5,0.95) 100%)', opacity: dim}} />
      ) : null}
      <Logo x={540} y={745} k={logo} scale={1.45} wordmark={false} />
      <div style={{position: 'absolute', left: 90, width: 900, top: 955, textAlign: 'center', fontFamily: FONT, fontWeight: 800, color: WHITE, whiteSpace: 'nowrap'}}>
        <div style={{fontSize: 150, lineHeight: 1, opacity: word, transform: `translateY(${18 * (1 - word)}px)`}}>
          GOALCRUSH <span style={{color: LIME}}>FIT</span>
        </div>
        <div style={{marginTop: 18, fontSize: 62, lineHeight: 1, opacity: tagline, transform: `translateY(${14 * (1 - tagline)}px)`}}>TRAIN SMARTER. BUILD BETTER.</div>
      </div>
      <Sound />
    </AbsoluteFill>
  );
};

const Sound: React.FC = () => {
  const {fps} = useVideoConfig();
  const hits: [string, number][] = [
    ['hit-swap', W(1, 'Swap')],
    ['hit-red', W(4, 'plus')],
    ['hit-lime', hit],
    ['hit-logo', sLogo],
  ];
  return (
    <>
      <Audio src={staticFile('audio/reel-triceps-swap/music.wav')} />
      {hits.map(([name, at]) => (
        <Sequence key={name} from={Math.round(at * fps)} layout="none">
          <Audio src={staticFile(`audio/reel-triceps-swap/${name}.wav`)} />
        </Sequence>
      ))}
      {T.lines.map((l) => (
        <Sequence key={l.id} from={Math.round(l.start * fps)} layout="none">
          <Audio src={staticFile(l.file)} />
        </Sequence>
      ))}
    </>
  );
};
