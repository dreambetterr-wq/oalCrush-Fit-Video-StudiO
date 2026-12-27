import React from 'react';
import {AbsoluteFill, Audio, Img, Sequence, staticFile, useCurrentFrame} from 'remotion';
import {Mannequin2D, type P2, type Pose2D} from '../../mannequin2d/Mannequin2D';
import {env, pr} from '../kit';
import {Defs, FONT, inOut, Label, LIME, Pull, Room, Texture} from '../macro-test/MacroTest';
import {buildVoTimeline, kf, type VoManifest} from '../voTimeline';
import {PACE, RAIL, runPose, stairsPose, stiffWalkPose, TREAD} from './poses';
import vo from './vo.json';

/**
 * "Lactic acid is not why you're sore." Loops: the last frame is the first.
 * Source: Schwane, Watrous, Johnson, Armstrong 1983,
 * doi:10.1080/00913847.1983.11708485. 45 min of treadmill running, level and
 * at -10%: lactate rose only on the level, soreness came only after downhill.
 * The gauges are illustrations and carry no numbers.
 */
const T = buildVoTimeline(vo as VoManifest, {start: 0.06, gap: 0.14, pauseAfter: {1: 0.1, 3: 0.06, 5: 0.14, 7: 0.16, 8: 0.2, 11: 0.05, 12: 0.02, 13: 0.5}});
const {S, word: W} = T;
export const SORENESS_SECONDS = Math.ceil((T.speechEnd + 0.4) * 30) / 30;
const END = SORENESS_SECONDS;

const RED = '#FF3B3B';
const clamp = (x: number) => Math.max(0, Math.min(1, x));

// ── the world: three rooms, joined by straight cuts ─────────────────────
const ZONE = 2208;
const DAY2 = 2 * ZONE;
const STAIR = {x: 500, y: 1405, scale: 1.12};
const MILL_Y = 1334; // belt height; the machine ends above the small print
const LIFT = -104; // the treadmill room sits higher in the frame
const FLAT = {x: ZONE + 240, y: MILL_Y, scale: 0.82};
const HILL = {x: ZONE + 738, y: MILL_Y, scale: 0.82};
const SLOPE = 9;

// ── cues ────────────────────────────────────────────────────────────────
const cut = {
  mills: Math.round((S(2) - 0.08) * 30) / 30,
  flat: S(4) - 0.35,
  hill: S(6) - 0.35,
  day2: Math.round((S(7) - 0.06) * 30) / 30,
  dive1: W(8, 'hurts') - 0.12,
  dive2: S(10) - 0.15,
  back: S(12) - 0.1,
};

// ── motion ──────────────────────────────────────────────────────────────
const RATE = 1.32; // strides per second
const runPhase = (t: number) => 0.93 + RATE * t;
const STEP = 0.86;
/** stairs clock: whole at t = 0 and at t = END, so the loop has no seam */
const stairS = (t: number) => (t < END / 2 ? t : t - END) * STEP;
/** each landing hurts a little: 1 at foot contact, fading */
const jolt = (s: number) => Math.exp(-((((s + 0.45) % 1) + 1) % 1) * 3.2);
const walkS = (t: number) => (t - cut.day2) * 0.92 + 0.3;
const walker = (t: number) => ({x: DAY2 + 405 + (walkS(t) - 0.3) * PACE * 1.1, y: 1402, scale: 1.1});

// ── camera ──────────────────────────────────────────────────────────────
/** where the camera enters the thigh, in thigh coordinates */
const QUAD = {x: 5, y: 90};
const quadAt = (f: {x: number; y: number; scale: number}, pose: Pose2D): P2 & {deg: number} => {
  const a = (pose.nearLeg.thigh * Math.PI) / 180;
  const q = QUAD;
  return {
    x: f.x + f.scale * (pose.hip.x + Math.sin(a) * q.y + Math.cos(a) * q.x),
    y: f.y + f.scale * (pose.hip.y + Math.cos(a) * q.y - Math.sin(a) * q.x),
    deg: pose.nearLeg.thigh,
  };
};
const L = Math.log;
const logZoom = (t: number) =>
  kf(t, [
    [0, 0],
    [cut.mills - 0.001, 0.07, (x) => x],
    [cut.mills, 0.09],
    [cut.mills + 0.5, 0],
    [cut.flat, 0.03, (x) => x],
    [cut.flat + 0.7, L(1.27)],
    [cut.hill, L(1.3), (x) => x],
    [cut.hill + 0.7, L(1.27)],
    [cut.day2 - 0.001, L(1.3), (x) => x],
    [cut.day2, 0],
    [cut.dive1, 0.1, (x) => x],
    [cut.dive1 + 1.15, L(86), inOut],
    [cut.dive2, L(108), (x) => x],
    [cut.dive2 + 0.9, L(620), inOut],
    [S(11), L(700), (x) => x],
    [S(11) + 0.6, L(660)],
    [cut.back, L(720), (x) => x],
    [cut.back + 1.45, 0.08, inOut],
    [END, 0, (x) => x],
  ]);
const camX = (t: number) =>
  t < cut.mills || t > (cut.dive2 + cut.back) / 2
    ? 540
    : t >= cut.day2
      ? DAY2 + 540
      : kf(t, [[cut.flat, ZONE + 540], [cut.flat + 0.7, FLAT.x + 172], [cut.hill, FLAT.x + 178], [cut.hill + 0.7, HILL.x + 184]]);
const camY = (t: number) => (t < cut.mills || t >= cut.day2 ? 960 : kf(t, [[cut.flat, 960], [cut.flat + 0.7, 1042]]));

// ── muscle on the thigh ─────────────────────────────────────────────────
const Quad: React.FC<{red: number; pulse: number}> = ({red, pulse}) =>
  red <= 0.01 ? null : (
    <g opacity={red}>
      <ellipse cx={4} cy={92} rx={44} ry={92} fill={RED} opacity={0.12 + 0.3 * pulse} filter="url(#glow)" />
      <image href={staticFile('textures/quad.webp')} x={-50} y={0} width={100} height={200} style={{filter: `brightness(${1.02 + 0.34 * pulse}) saturate(${1 + 0.2 * pulse})`}} />
    </g>
  );

const LEGS = '#CBD1D8';
const Figure: React.FC<{at: {x: number; y: number; scale: number}; pose: Pose2D; red: number; pulse: number}> = ({at, pose, red, pulse}) => (
  <g transform={`translate(${at.x} ${at.y}) scale(${at.scale})`}>
    <Mannequin2D pose={pose} activation={0} muscle={<g />} legs={LEGS} quads={red > 0.01 ? {near: <Quad red={red} pulse={pulse} />, far: null} : undefined} />
  </g>
);

// ── stairs ──────────────────────────────────────────────────────────────
const Stairs: React.FC<{t: number}> = ({t}) => {
  const s = stairS(t);
  const n0 = Math.floor(s);
  const pose = stairsPose(s);
  const k = STAIR.scale;
  const w = TREAD.w * k;
  const h = TREAD.h * k;
  // tread n has its landing point at x = (n - s) * w
  const treads = Array.from({length: 22}, (_, i) => n0 - 10 + i);
  const left = (n: number) => STAIR.x + (n - s) * w - 0.42 * w;
  const top = (n: number) => STAIR.y + (n - s) * h;
  const rail = (n: number, up: number) => `${left(n) + w * 0.5} ${top(n) - up}`;
  return (
    <>
      <Room rack={false} />
      {/* far handrail */}
      <g>
        {treads.map((n) => (
          <rect key={n} x={left(n) + w * 0.5 - 5} y={top(n) - RAIL * k} width={10} height={RAIL * k} fill="url(#post)" opacity={0.85} />
        ))}
        <path d={`M${rail(treads[0], RAIL * k)} L${rail(treads[21], RAIL * k)}`} stroke="#0A0D0B" strokeWidth={24} />
        <path d={`M${rail(treads[0], RAIL * k + 2)} L${rail(treads[21], RAIL * k + 2)}`} stroke="#58645D" strokeWidth={15} />
        <path d={`M${rail(treads[0], RAIL * k + 7)} L${rail(treads[21], RAIL * k + 7)}`} stroke="#B4C0B8" strokeWidth={3} opacity={0.75} />
      </g>
      {treads.map((n) => (
        <g key={n}>
          <rect x={left(n)} y={top(n)} width={w + 1.5} height={1500} fill="url(#riser)" />
          <rect x={left(n)} y={top(n)} width={w + 1.5} height={24} fill="url(#tread)" />
          <rect x={left(n)} y={top(n)} width={w + 1.5} height={2.5} fill="#A9B8AE" opacity={0.75} />
          <rect x={left(n) + w - 12} y={top(n) + 1} width={14} height={7} rx={2} fill={LIME} opacity={0.9} />
          <rect x={left(n) + w - 26} y={top(n) - 4} width={36} height={18} rx={9} fill={LIME} opacity={0.28} filter="url(#soft)" />
          <rect x={left(n) + w - 1} y={top(n) + 24} width={2} height={h} fill="#000" opacity={0.6} />
        </g>
      ))}
      <Figure at={STAIR} pose={pose} red={1} pulse={jolt(s)} />
    </>
  );
};

// ── treadmills ──────────────────────────────────────────────────────────
// Deck, hood and console sit in front of the runner's longest reach: knees
// stay behind x = 200 and hands behind x = 222, the console starts at 246.
const RISE = 26; // the downhill deck is lifted so that its low end clears the base
const Treadmill: React.FC<{at: {x: number; y: number; scale: number}; tilt: number; run: number; lit: number}> = ({at, tilt, run, lit}) => {
  const k = tilt / SLOPE;
  const sin = Math.sin((tilt * Math.PI) / 180);
  const arm = (x: number) => `M${x} 64 L${x} ${22 + x * sin - RISE * k}`;
  return (
    <g transform={`translate(${at.x} ${at.y}) scale(${at.scale})`}>
      <ellipse cx={35} cy={76} rx={290} ry={14} fill="#000" opacity={0.75} filter="url(#soft)" />
      <rect x={-196} y={60} width={480} height={13} rx={5} fill="url(#beam)" stroke="#080A09" />
      <path d={`${arm(-165)} ${arm(228)}`} stroke="#8A958F" strokeWidth={11} />
      <g transform={`translate(0 ${-RISE * k}) rotate(${tilt})`}>
        {/* upright, console and a short grip, all ahead of the runner */}
        <path d="M262 6 L284 -322 L304 -322 L292 6 Z" fill="url(#post)" stroke="#070908" />
        <path d="M248 -300 L298 -366 L314 -356 L268 -288 Z" fill="url(#beam)" stroke="#59645D" strokeWidth={1.5} />
        <path d="M255 -303 L296 -357" stroke={LIME} strokeWidth={5} strokeLinecap="round" opacity={0.35 + 0.65 * lit} />
        {/* deck, belt and motor hood */}
        <rect x={-212} y={-1} width={470} height={34} rx={17} fill="#050706" stroke="#59645D" strokeWidth={2} />
        <g clipPath="url(#belt)">
          {Array.from({length: 13}, (_, i) => (
            <rect key={i} x={-250 + i * 44 - (((run * 190) % 44) + 44) % 44} y={0} width={20} height={6} fill="#56625B" />
          ))}
        </g>
        <circle cx={-195} cy={16} r={11} fill="url(#wheel)" stroke="#6C7972" />
        <rect x={-178} y={9} width={400} height={15} rx={5} fill="url(#beam)" />
        <rect x={-178} y={10} width={400} height={2.5} fill={LIME} opacity={0.25 + 0.75 * lit} />
        <path d="M212 34 L216 2 C222 -18 244 -26 270 -26 L300 -22 C310 -20 314 -8 314 6 L312 34 Z" fill="url(#beam)" stroke="#59645D" strokeWidth={1.5} />
      </g>
    </g>
  );
};

const Mills: React.FC<{t: number}> = ({t}) => {
  const phase = runPhase(t);
  const tilt = SLOPE * pr(t, W(3, 'once', 1), W(3, 'once', 1) + 0.6, 'power2.inOut');
  const flatOn = env(t, W(3, 'flat') - 0.1, W(3, 'once', 1), 0.2, 0.3);
  const hillOn = env(t, W(3, 'downhill') - 0.1, cut.flat, 0.2, 0.3);
  const focusA = env(t, cut.flat, cut.hill, 0.35, 0.35);
  const focusB = pr(t, cut.hill, cut.hill + 0.35);
  const naming = env(t, W(3, 'flat') - 0.1, cut.flat, 0.2, 0.3);
  // one runner at a time: the other machine leaves the picture completely
  const seeA = 1 - pr(t, cut.hill + 0.05, cut.hill + 0.4);
  const seeB = t < cut.hill ? 1 - pr(t, cut.flat, cut.flat + 0.3) : pr(t, cut.hill, cut.hill + 0.35);
  const dimA = 1 - 0.62 * naming * (1 - flatOn);
  const dimB = 1 - 0.62 * naming * (1 - hillOn);
  const lift = {...HILL, y: HILL.y - (RISE * HILL.scale * tilt) / SLOPE};
  return (
    <>
      <g transform={`translate(${ZONE} ${LIFT})`}><Room /></g>
      {seeA > 0.01 ? (
        <g opacity={seeA} style={{filter: `brightness(${dimA})`}}>
          <Treadmill at={FLAT} tilt={0} run={phase} lit={Math.max(flatOn, focusA)} />
          <Figure at={FLAT} pose={runPose(phase + 0.27, 0)} red={0} pulse={0} />
        </g>
      ) : null}
      {seeB > 0.01 ? (
        <g opacity={seeB} style={{filter: `brightness(${dimB})`}}>
          <Treadmill at={HILL} tilt={tilt} run={phase} lit={Math.max(hillOn, focusB)} />
          <Figure at={lift} pose={runPose(phase, tilt)} red={0} pulse={0} />
        </g>
      ) : null}
    </>
  );
};

// ── the next day ────────────────────────────────────────────────────────
const NextDay: React.FC<{t: number}> = ({t}) => {
  const s = walkS(t);
  const at = walker(t);
  return (
    <>
      <g transform={`translate(${DAY2} -64)`}><Room /></g>
      <ellipse cx={at.x + 10} cy={at.y + 4} rx={150} ry={13} fill="#000" opacity={0.8} filter="url(#soft)" />
      <Figure at={at} pose={stiffWalkPose(s)} red={1} pulse={jolt(s)} />
    </>
  );
};

const MoreDefs: React.FC = () => (
  <defs>
    <linearGradient id="tread" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#77867C" /><stop offset="1" stopColor="#333D3700" /></linearGradient>
    <linearGradient id="riser" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#39453E" /><stop offset="0.09" stopColor="#1C2420" /><stop offset="0.3" stopColor="#0C100E" /><stop offset="1" stopColor="#050706" /></linearGradient>
    <clipPath id="belt"><rect x={-196} y={0} width={420} height={7} /></clipPath>
    <linearGradient id="acid" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#F7FBF4" /><stop offset="0.45" stopColor="#D9E4DA" /><stop offset="1" stopColor="#8FA095" /></linearGradient>
  </defs>
);

// ── overlays: gauge and clock ───────────────────────────────────────────
const Gauge: React.FC<{t: number; k: number; level: number}> = ({t, k, level}) => {
  if (k <= 0.01) return null;
  const H = 420;
  const y = 40 + H * (1 - level);
  const wave = Array.from({length: 19}, (_, i) => `${i * 4} ${(y + 4 * Math.sin(i * 0.6 + t * 9)).toFixed(1)}`).join('L');
  return (
    <svg width={230} height={620} viewBox="-75 -100 230 620" style={{position: 'absolute', left: 710 + (1 - k) * 60, top: 620, opacity: k, overflow: 'visible'}}>
      <rect x={-68} y={-94} width={214} height={612} rx={22} fill="#050807" opacity={0.78} stroke="#3B4740" strokeWidth={2} />
      <g fontFamily={FONT} fontWeight={800} fill="#fff" textAnchor="middle" fontSize={44}>
        <text x={39} y={-44}>LACTIC</text>
        <text x={39} y={-2}>ACID</text>
      </g>
      <clipPath id="tube"><rect x={3} y={23} width={72} height={H + 34} rx={36} /></clipPath>
      <rect x={3} y={23} width={72} height={H + 34} rx={36} fill="#0C110E" stroke="#7E8C84" strokeWidth={4} />
      <g clipPath="url(#tube)">
        <path d={`M0 600 L${wave} L78 600 Z`} fill="url(#acid)" />
        {Array.from({length: 9}, (_, i) => {
          const life = (t * (0.5 + 0.12 * (i % 4)) + i * 0.37) % 1;
          const by = 480 - life * (480 - y);
          return <circle key={i} cx={16 + ((i * 29) % 46) + 3 * Math.sin(t * 5 + i)} cy={by} r={3 + (i % 3) * 2} fill="none" stroke="#4E6156" strokeWidth={2} opacity={0.8} />;
        })}
        <rect x={13} y={30} width={9} height={H + 20} rx={5} fill="#fff" opacity={0.32} />
      </g>
      {[0, 1, 2, 3, 4].map((i) => <rect key={i} x={84} y={60 + i * 92} width={i % 4 ? 14 : 24} height={4} fill="#A9B5AE" />)}
      <g fontFamily={FONT} fontWeight={800} fontSize={30} fill="#D5DED8"><text x={86} y={48}>HIGH</text><text x={86} y={464}>LOW</text></g>
    </svg>
  );
};

/** DAY 1 > DAY 2: the second half lights up on "later". */
const Days: React.FC<{t: number}> = ({t}) => {
  const k = env(t, cut.day2 - 0.01, S(8) - 0.05, 0.01, 0.12);
  if (k <= 0.01) return null;
  const on = pr(t, W(7, 'later') - 0.05, W(7, 'later') + 0.2, 'back.out(2)');
  return (
    <div style={{position: 'absolute', left: 90, width: 900, top: 446, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 30, opacity: k, fontFamily: FONT, fontWeight: 800, fontSize: 84, lineHeight: 1, color: '#fff', textShadow: '0 3px 18px #000, 0 0 6px #000'}}>
      <span style={{opacity: 1 - 0.55 * clamp(on)}}>DAY 1</span>
      <svg width={34} height={56} viewBox="0 0 34 56" style={{opacity: clamp(on), transform: `translateX(${(1 - on) * -26}px)`}}><path d="M6 6 L28 28 L6 50" fill="none" stroke={LIME} strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" /></svg>
      <span style={{opacity: clamp(on), transform: `scale(${0.7 + 0.3 * on})`}}>DAY 2</span>
    </div>
  );
};

// ── inside one fibre ────────────────────────────────────────────────────
// Same list as TEARS in scripts/build-muscle-textures.py: the splits are part
// of a second fibre texture that is uncovered here, one split at a time.
// `heal` = the moment a cell touches it.
const word10 = (w10: string, d = 0) => W(10, w10) + d;
const crawl = {from: word10('fibers', -0.1), to: cut.back + 0.5};
const TEARS = [
  {x: 842, y: 1560, len: 330, at: word10('tiny', -0.08), heal: 0.35},
  {x: 1105, y: 1735, len: 250, at: word10('damage', -0.05), heal: 0},
  {x: 716, y: 1905, len: 210, at: word10('inside', -0.05), heal: 0.55},
  {x: 985, y: 1330, len: 170, at: word10('damage', 0.18), heal: 0.2},
  {x: 1012, y: 1985, len: 280, at: word10('inside', 0.12), heal: 0.3},
  {x: 1232, y: 1455, len: 130, at: word10('tiny', 0.1), heal: 0.1},
  {x: 628, y: 1500, len: 120, at: word10('your', 0.05), heal: 0.7},
  {x: 905, y: 1800, len: 95, at: word10('fibers', 0), heal: 0.5},
  {x: 566, y: 1735, len: 110, at: word10('fibers', 0.1), heal: 0.62},
  {x: 1062, y: 1560, len: 80, at: word10('fibers', 0.16), heal: 0.25},
];
const healAt = W(11, 'starts') - 0.1;

/** Uncovers a texture around each tear only; `open(i)` runs 0..1 from the middle outwards. */
const AtTears: React.FC<{src: string; open: (i: number) => number; alpha?: (i: number) => number; bright?: number}> = ({src, open, alpha = () => 1, bright = 1}) => {
  const holes = TEARS.map((q, i) => ({...q, k: open(i), a: alpha(i)})).filter((q) => q.k > 0.01);
  if (!holes.length) return null;
  const mask = holes.map((q) => `radial-gradient(ellipse ${(34 + 46 * q.k).toFixed(1)}px ${(q.len * 0.72 * q.k + 4).toFixed(1)}px at ${q.x}px ${q.y}px, rgba(0,0,0,${(clamp(q.k * 3) * q.a).toFixed(3)}) 55%, transparent 100%)`).join(',');
  return <Img src={staticFile(`textures/${src}.webp`)} style={{position: 'absolute', inset: 0, width: 2000, height: 3200, filter: `brightness(${bright})`, WebkitMaskImage: mask, maskImage: mask}} />;
};

// the cells leave the capillary on the right and creep to a tear
const CELLS = [
  {img: 1, from: {x: 1660, y: 1640}, to: {x: 1212, y: 1730}, size: 200, d: 0},
  {img: 3, from: {x: 1690, y: 1240}, to: {x: 1096, y: 1322}, size: 165, d: 0.15},
  {img: 2, from: {x: 1720, y: 1990}, to: {x: 918, y: 1995}, size: 170, d: 0.1},
  {img: 2, from: {x: 1760, y: 1480}, to: {x: 948, y: 1530}, size: 170, d: 0.3},
  {img: 1, from: {x: 1800, y: 1850}, to: {x: 800, y: 1880}, size: 145, d: 0.2},
];
const Cells: React.FC<{t: number}> = ({t}) => (
  <>
    {CELLS.map((c, i) => {
      const u = clamp((t - crawl.from - c.d) / (crawl.to - crawl.from - c.d));
      if (u <= 0) return null;
      const k = 1 - (1 - u) ** 1.7; // steady creep, settling at the tear
      const x = c.from.x + (c.to.x - c.from.x) * k;
      const y = c.from.y + (c.to.y - c.from.y) * k + 14 * Math.sin(k * 6 + i);
      const squash = 0.06 * Math.sin(t * 4.2 + i * 1.9);
      return (
        <div key={i} style={{position: 'absolute', left: x - c.size / 2, top: y - c.size / 2, width: c.size, height: c.size, transform: `rotate(${-50 * (1 - k) + 6 * Math.sin(t * 1.6 + i)}deg) scale(${1 + squash}, ${1 - squash})`, filter: 'drop-shadow(0 14px 12px rgba(0,0,0,0.6))'}}>
          <Img src={staticFile(`textures/cell${c.img}.webp`)} style={{width: '100%', height: '100%'}} />
        </div>
      );
    })}
  </>
);

const Fibre: React.FC<{t: number}> = ({t}) => {
  const lit = (i: number) => pr(t, healAt + TEARS[i].heal, healAt + TEARS[i].heal + 0.45, 'power2.out');
  const shut = (i: number) => pr(t, healAt + TEARS[i].heal + 0.45, healAt + TEARS[i].heal + 1.1, 'power2.inOut');
  return (
    <>
      <AtTears src="fibre-torn" bright={0.95} open={(i) => pr(t, TEARS[i].at, TEARS[i].at + 0.3, 'power2.out') * (1 - shut(i))} />
      <AtTears src="fibre-glow" bright={1 + 0.12 * Math.sin(t * 9)} open={lit} alpha={(i) => 1 - 0.8 * shut(i)} />
      <Cells t={t} />
    </>
  );
};

// ── titles ──────────────────────────────────────────────────────────────
type Word = {text: string; at: number; color?: string};
type Title = {from: number; to: number; size?: number; rows: Word[][]};
const w = (text: string, at: number, color?: string): Word => ({text, at, color});
const TITLES: Title[] = [
  {from: -1, to: S(2) - 0.05, size: 118, rows: [[w('LACTIC ACID IS', -1), w('NOT', -1, LIME)], [w("WHY YOU'RE", -1), w('SORE', -1, RED)]]},
  {from: S(2), to: S(3) - 0.05, rows: [[w('SCIENTISTS', S(2)), w('TESTED', W(2, 'tested'))], [w('IT IN', W(2, 'it')), w('1983', W(2, '1983'), LIME)]]},
  {from: S(3), to: S(4) - 0.12, rows: [[w('SAME', W(3, 'same')), w('PEOPLE', W(3, 'people'))]]},
  {from: S(4) - 0.05, to: S(5) - 0.05, rows: [[w('FLAT:', W(4, 'flat')), w('LACTIC', W(4, 'lactic'))], [w('ACID', W(4, 'acid')), w('GOES UP', W(4, 'acid') + 0.12, LIME)]]},
  {from: S(5), to: S(6) - 0.12, rows: [[w('NO', W(5, 'no')), w('REAL', W(5, 'real'))], [w('SORENESS', W(5, 'soreness'))]]},
  {from: S(6) - 0.05, to: cut.day2, rows: [[w('DOWNHILL:', W(6, 'Downhill'))], [w('IT', W(6, "didn't")), w('STAYS', W(6, "didn't") + 0.1), w('LOW', W(6, 'raise'), LIME)]]},
  {from: cut.day2, to: S(8) - 0.08, size: 172, rows: [[w('SORE', W(7, 'later'), RED), w('LATER', W(7, 'later') + 0.22)]]},
  {from: S(8), to: S(9) - 0.08, size: 140, rows: [[w('SO', W(8, 'so')), w('WHAT', W(8, 'what')), w('HURTS?', W(8, 'hurts'), RED)]]},
  {from: S(9), to: W(10, 'tiny') - 0.06, size: 112, rows: [[w('DOWNHILL,', W(9, 'Downhill')), w('MUSCLES', W(9, 'muscles'))], [w('WORK', W(9, 'work')), w('WHILE', W(9, 'while'))], [w('THEY', W(9, 'they')), w('LENGTHEN', W(9, 'lengthen'), LIME)]]},
  {from: W(10, 'tiny') - 0.06, to: S(11) - 0.06, rows: [[w('TINY', W(10, 'tiny')), w('DAMAGE', W(10, 'damage'), RED)], [w('INSIDE', W(10, 'inside')), w('FIBERS', W(10, 'fibers'))]]},
  {from: S(11), to: S(12) - 0.06, rows: [[w('YOUR', W(11, 'your')), w('BODY', W(11, 'body'))], [w('STARTS', W(11, 'starts')), w('REPAIR', W(11, 'repair'), LIME)]]},
  {from: S(12), to: W(13, 'DOMS') - 0.08, rows: [[w('SORENESS', W(12, 'soreness'), RED)], [w('SHOWS UP', W(12, 'shows')), w('LATER', W(12, 'later'))]]},
  {from: S(14) - 0.04, to: END + 1, size: 112, rows: [[w('WHAT', W(14, 'what')), w('EXERCISE', W(14, 'exercise'))], [w('MADE YOU THE', W(14, 'made'))], [w('MOST', W(14, 'most')), w('SORE?', W(14, 'sore'), RED)]]},
];
const Titles: React.FC<{t: number}> = ({t}) => {
  const p = TITLES.find((x) => t >= x.from && t < x.to);
  if (!p) return null;
  return (
    <div style={{position: 'absolute', left: 90, width: 900, top: 254, textAlign: 'center', fontFamily: FONT, fontWeight: 800, fontSize: p.size ?? 122, lineHeight: 0.96, color: '#fff', whiteSpace: 'nowrap', textShadow: '0 4px 26px rgba(0,0,0,0.9), 0 0 9px rgba(0,0,0,0.7)'}}>
      {p.rows.map((row, r) => (
        <div key={r}>
          {row.map((x, i) => {
            const k = x.at < 0 ? 1 : pr(t, x.at - 0.06, x.at + 0.1);
            return <span key={i} style={{display: 'inline-block', marginRight: i < row.length - 1 ? '0.22em' : 0, visibility: k > 0 ? 'visible' : 'hidden', opacity: k, transform: `translateY(${(1 - k) * 22}px)`, color: x.color ?? '#fff'}}>{x.text}</span>;
          })}
        </div>
      ))}
    </div>
  );
};

const Doms: React.FC<{t: number}> = ({t}) => {
  const at = W(13, 'DOMS') - 0.06;
  if (t < at || t >= S(14) - 0.06) return null;
  const k = pr(t, at, at + 0.22, 'back.out(2)');
  const sub = pr(t, at + 0.16, at + 0.36);
  return (
    <div style={{position: 'absolute', left: 90, width: 900, top: 238, textAlign: 'center', fontFamily: FONT, whiteSpace: 'nowrap', textShadow: '0 4px 26px rgba(0,0,0,0.9), 0 0 9px rgba(0,0,0,0.7)'}}>
      <div style={{fontWeight: 800, fontSize: 262, lineHeight: 0.92, color: LIME, opacity: clamp(k * 1.5), transform: `scale(${0.8 + 0.2 * k})`}}>DOMS</div>
      <div style={{fontWeight: 800, fontSize: 66, lineHeight: 1.1, color: '#fff', opacity: sub, transform: `translateY(${(1 - sub) * 16}px)`}}>Delayed Onset Muscle Soreness</div>
    </div>
  );
};

const Tag: React.FC<{n: number; text: string; x: number; y: number; k: number}> = ({n, text, x, y, k}) =>
  k <= 0.01 ? null : (
    <div style={{position: 'absolute', left: x, top: y, transform: `translate(-50%, 0) translateY(${(1 - k) * 18}px)`, opacity: k, fontFamily: FONT, fontWeight: 800, fontSize: 66, lineHeight: 1, color: '#fff', whiteSpace: 'nowrap', textShadow: '0 2px 16px #000, 0 0 5px #000'}}>
      <span style={{color: LIME}}>{n}</span> {text}
    </div>
  );

const SMALL: React.CSSProperties = {position: 'absolute', left: 90, width: 900, textAlign: 'center', fontFamily: FONT, fontWeight: 600, lineHeight: 1.1, color: '#fff', whiteSpace: 'nowrap', textShadow: '0 0 3px #000, 0 0 7px #000, 0 2px 12px #000'};

export const Soreness: React.FC<{samples: number}> = ({samples}) => {
  const f = useCurrentFrame();
  const t = samples === 1 ? f / 30 : (Math.floor(f / samples) + ((f % samples) / samples) * 0.6) / 30;
  const lz = logZoom(t);
  const z = Math.exp(lz);
  const fade = (a: number, b: number) => clamp((lz - L(a)) / L(b / a));
  const returning = t > (cut.dive2 + cut.back) / 2;

  const target = returning ? quadAt(STAIR, stairsPose(stairS(t))) : quadAt(walker(t), stiffWalkPose(walkS(t)));
  const figScale = returning ? STAIR.scale : 1.1;
  const wide = {x: camX(t), y: camY(t)};
  // aim: free framing when wide, locked on the thigh once inside
  const z0 = returning ? 1.08 : 1.105;
  const lock = z > z0 && (returning || t > cut.dive1) ? 1 - (z0 / z) ** 1.5 : 0;
  const c = {x: wide.x + (target.x - wide.x) * lock, y: wide.y + (target.y - wide.y) * lock};

  const muscleK = fade(2.0, 4.2);
  const bundleK = fade(13, 30);
  const fibreK = fade(115, 240);
  // the muscle is loaded and lengthens, in waves
  const s9 = S(9);
  const stretch = (0.5 - 0.5 * Math.cos((2 * Math.PI * (t - s9 + 0.15)) / 1.25)) * env(t, s9 - 0.1, S(11) + 0.2, 0.3, 0.4);
  const unit = figScale * z; // one figure unit on screen
  const pulse = jolt(returning ? stairS(t) : walkS(t));

  const gaugeA = env(t, cut.flat + 0.35, cut.hill + 0.05, 0.3, 0.25);
  const gaugeB = env(t, cut.hill + 0.4, cut.day2 - 0.001, 0.3, 0.01);
  const levelA = 0.12 + 0.74 * pr(t, W(4, 'raised'), W(4, 'acid') + 0.3, 'power2.inOut') + 0.012 * Math.sin(t * 6);
  const levelB = 0.12 + 0.035 * Math.sin(t * 3.1) * env(t, S(6), S(8), 0.3, 0.3);
  const minutes = Math.round(45 * pr(t, W(3, 'ran'), W(3, 'minutes') + 0.35, 'power1.inOut'));
  const tagOut = 1 - pr(t, cut.flat, cut.flat + 0.25);
  const lengthen = env(t, W(9, 'muscles'), cut.dive2 + 0.1, 0.25, 0.15);
  const gap = 150 + 130 * stretch;

  return (
    <AbsoluteFill style={{background: '#050706', overflow: 'hidden'}}>
      {z < 13 ? (
        <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, filter: `brightness(${1 - 0.55 * fade(2.6, 7)}) blur(${(7 * fade(2.6, 9)).toFixed(2)}px)`, opacity: 1 - fade(7, 13)}}>
          <Defs />
          <MoreDefs />
          <g transform={`translate(540 960) scale(${z}) translate(${-c.x} ${-c.y})`}>
            {returning || t < cut.mills ? <Stairs t={t} /> : t < cut.day2 ? <Mills t={t} /> : <NextDay t={t} />}
          </g>
        </svg>
      ) : null}
      {muscleK > 0 && z < 75 ? (
        // the same thigh window as on the figure, handed over at full resolution
        <Img src={staticFile('textures/quad.webp')} style={{position: 'absolute', left: 540 + (target.x - c.x) * z - (50 + QUAD.x) * unit, top: 960 + (target.y - c.y) * z - QUAD.y * unit, width: 100 * unit, height: 200 * unit, opacity: muscleK * (1 - fade(48, 75)), transformOrigin: `${(50 + QUAD.x) * unit}px ${QUAD.y * unit}px`, transform: `rotate(${-target.deg * (1 - fade(8, 40))}deg)`, filter: `brightness(${1.02 + 0.34 * pulse}) saturate(${1 + 0.2 * pulse})`}} />
      ) : null}
      {z < 520 ? (
        <Texture src="bundle" aim={1131} scale={z / 80} k={bundleK * (1 - fade(330, 520))} sy={1 + 0.3 * stretch} sx={1 - 0.05 * stretch} bright={0.95 + 0.18 * stretch}>
          {[250, 575, 815, 1131, 1400, 1640].map((x, i) => (
            <Pull key={x} x={x} t={t} speed={0.75 + (i % 3) * 0.12} offset={(i * 0.37) % 1} k={lengthen * (0.55 + 0.45 * stretch)} w={6} />
          ))}
        </Texture>
      ) : null}
      <Texture src="fibre" scale={z / 740} k={fibreK} sy={1 + 0.16 * stretch} bright={0.95}>
        <Fibre t={t} />
      </Texture>

      <AbsoluteFill style={{background: `linear-gradient(rgba(3,5,4,0.8) 8%, rgba(3,5,4,0.42) 22%, rgba(3,5,4,0) 34%, rgba(3,5,4,0) 68%, rgba(3,5,4,${0.25 + 0.5 * fade(6, 20)}) 78%, rgba(3,5,4,0.7) 100%)`}} />

      {/* keyed by frame: the text layer is rebuilt for every frame, otherwise
          Chromium can leave pieces of a removed title on screen */}
      <AbsoluteFill key={f} style={{willChange: 'transform'}}>
      {/* lengthening: two markers pushed apart by the fibres */}
      {lengthen > 0 && bundleK > 0.5 ? (
        <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, opacity: lengthen, filter: 'drop-shadow(0 0 7px #000)'}}>
          {[-1, 1].map((d) => (
            <g key={d} transform={`translate(850 ${930 + d * gap}) scale(1 ${d})`} fill="none" stroke="#fff" strokeWidth={9} strokeLinecap="round" strokeLinejoin="round">
              <path d={`M0 ${-gap + 26} V8 M-24 -18 L0 10 L24 -18`} />
              <path d="M-44 32 H44" stroke={LIME} />
            </g>
          ))}
        </svg>
      ) : null}
      <Label text="FIBERS LENGTHEN" x={250} y={1300} to={{x: 400, y: 1120}} k={env(t, W(9, 'muscles') + 0.15, cut.dive2 + 0.1, 0.25, 0.12)} />
      <Label text="TINY TEARS" x={705} y={1290} to={{x: 640, y: 1130}} k={env(t, W(10, 'damage') + 0.1, S(11) - 0.2, 0.25, 0.12)} />
      <Label text="IMMUNE CELLS" x={790} y={1300} to={{x: 765, y: 1090}} k={env(t, W(11, 'starts'), cut.back + 0.05, 0.25, 0.12)} />

      <Gauge t={t} k={gaugeA} level={levelA} />
      <Gauge t={t} k={gaugeB} level={levelB} />
      <Days t={t} />
      <Doms t={t} />
      <Tag n={1} text="FLAT" x={240} y={590} k={pr(t, W(3, 'flat') - 0.08, W(3, 'flat') + 0.12) * tagOut} />
      <Tag n={2} text="DOWNHILL" x={760} y={590} k={pr(t, W(3, 'downhill') - 0.08, W(3, 'downhill') + 0.12) * tagOut} />
      {t > W(3, 'ran') && t < S(4) ? (
        <div style={{...SMALL, top: 372, fontWeight: 800, fontSize: 122, lineHeight: 0.96, opacity: env(t, W(3, 'ran'), S(4) - 0.1, 0.15, 0.1)}}><span style={{color: LIME}}>{minutes}</span> MINUTES</div>
      ) : null}

      <Titles t={t} />
      {t < cut.day2 ? <div style={{...SMALL, top: t < cut.mills ? 1462 : 1436, fontSize: 34}}>Schwane et al., 1983 · small study</div> : null}
      <div style={{...SMALL, top: t < cut.day2 ? 1477 : 1440, fontSize: 32, opacity: Math.max(fade(8, 30), gaugeA, gaugeB)}}>Illustration, not to scale</div>
      </AbsoluteFill>
      {samples === 1 ? <Voice /> : null}
    </AbsoluteFill>
  );
};

const range = (a: number, b: number) => Array.from({length: Math.max(0, b - a + 1)}, (_, i) => a + i);
const FX: [string, number, number][] = [
  // footsteps, on the frames where a foot lands
  ...range(0, 1).map((k): [string, number, number] => [`step${(k % 3) + 1}`, (k + 0.4) / STEP, 0.55]),
  ...range(-7, -1).map((k): [string, number, number] => [`step${(((k % 3) + 3) % 3) + 1}`, END + (k + 0.4) / STEP, 0.4]).filter(([, at]) => at > cut.back + 1.2),
  ...range(0, 2).map((k): [string, number, number] => [`step${(k % 3) + 1}`, cut.day2 + (k + 0.1) / 0.92, 0.55]),
  ...range(0, 60)
    .map((k): [string, number, number] => {
      const at = (k / 2 - 0.93) / RATE;
      const flat = at > cut.flat + 0.35 && at < cut.hill + 0.2;
      return [`belt${(k % 2) + 1}`, flat ? at + (0.5 - 0.27) / RATE : at, 0.34];
    })
    .filter(([, at]) => at > cut.mills + 0.05 && at < cut.day2 - 0.05),
  ['cut', cut.mills - 0.08, 0.6],
  ['tick', W(2, '1983'), 0.6],
  ['tick', W(3, 'flat'), 0.6],
  ['tick', W(3, 'downhill'), 0.6],
  ['cut', cut.flat, 0.3],
  ['rise', W(4, 'raised'), 0.42],
  ['cut', cut.hill, 0.3],
  ['tick', W(6, 'raise'), 0.5],
  ['cut', cut.day2 - 0.08, 0.6],
  ['hit', W(7, 'later'), 0.45],
  ['../reel-macro-test/dive', cut.dive1 + 0.05, 0.8],
  ['../reel-macro-test/dive', cut.dive2 - 0.1, 0.7],
  ...TEARS.map((q, i): [string, number, number] => [`tear${(i % 3) + 1}`, q.at, 0.25 + 0.35 * (q.len / 330)]),
  ['repair', healAt, 0.65],
  ['../reel-macro-test/pull', cut.back + 0.05, 0.8],
  ['hit', W(13, 'DOMS') - 0.04, 0.8],
];

const Voice: React.FC = () => (
  <>
    <Audio src={staticFile('audio/reel-soreness/bed.wav')} />
    {FX.map(([name, at, volume], i) => (
      <Sequence key={i} from={Math.max(0, Math.round(at * 30))} layout="none"><Audio src={staticFile(name.startsWith('../') ? `audio/${name.slice(3)}.wav` : `audio/reel-soreness/${name}.wav`)} volume={volume} /></Sequence>
    ))}
    {T.lines.map((l) => (
      <Sequence key={l.id} from={Math.round(l.start * 30)} layout="none"><Audio src={staticFile(l.file)} /></Sequence>
    ))}
  </>
);
