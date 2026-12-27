import React from 'react';
import {AbsoluteFill, Audio, Img, Sequence, staticFile, useCurrentFrame} from 'remotion';
import {Mannequin2D, type P2, type Pose2D} from '../../mannequin2d/Mannequin2D';
import {env, pr} from '../kit';
import {Defs, FONT, inOut, Label, LIME, Pull, Room, Texture} from '../macro-test/MacroTest';
import {buildVoTimeline, kf, type VoManifest} from '../voTimeline';
import {runPose, RAIL, stairsPose, TREAD} from './poses';
import vo from './vo.json';

/**
 * "Lactic acid is not why you're sore." Loops: the last frame is the first.
 * Source: Schwane, Watrous, Johnson, Armstrong 1983,
 * doi:10.1080/00913847.1983.11708485. 45 min of treadmill running, level and
 * at -10%: lactate rose only on the level, soreness came only after downhill.
 * The gauges are illustrations and carry no numbers.
 */
const T = buildVoTimeline(vo as VoManifest, {start: 0.06, gap: 0.14, pauseAfter: {1: 0.1, 3: 0.06, 5: 0.14, 7: 0.16, 8: 0.2, 11: 0.05, 12: 0.12}});
const {S, word: W} = T;
export const SORENESS_SECONDS = Math.ceil((T.speechEnd + 0.4) * 30) / 30;
const END = SORENESS_SECONDS;

const RED = '#FF3B3B';
const clamp = (x: number) => Math.max(0, Math.min(1, x));

// ── the world: stairs on the left, treadmills one wall-pattern to the right
const ZONE = 2208;
const STAIR = {x: 500, y: 1405, scale: 1.12};
const FLAT = {x: ZONE + 285, y: 1424, scale: 0.94};
const HILL = {x: ZONE + 800, y: 1424, scale: 0.94};
const SLOPE = 9;

// ── cues ────────────────────────────────────────────────────────────────
const cut = {
  mills: S(2) - 0.3, // whip pan to the treadmills
  flat: S(4) - 0.35,
  hill: S(6) - 0.35,
  dive1: W(8, 'hurts') - 0.12,
  dive2: S(10) - 0.15,
  back: S(12) - 0.1,
};
const sore = {at: W(7, 'later') + 0.1};

// ── motion ──────────────────────────────────────────────────────────────
const RATE = 1.32; // strides per second
const slowAt = S(8) + 0.05;
const runPhase = (t: number) => {
  const fast = Math.min(t, slowAt) - slowAt;
  const d = Math.max(0, t - slowAt);
  return 0.93 + RATE * fast + 0.12 * d + (RATE - 0.12) * 0.22 * (1 - Math.exp(-d / 0.22));
};
const STEP = 0.86;
/** stairs clock: whole at t = 0 and at t = END, so the loop has no seam */
const stairS = (t: number) => (t < END / 2 ? t : t - END) * STEP;
/** each landing hurts a little: 1 at foot contact, fading */
const jolt = (s: number) => Math.exp(-(((s + 0.45) % 1) + 1) % 1 * 3.2);

// ── camera ──────────────────────────────────────────────────────────────
const quadAt = (f: {x: number; y: number; scale: number}, pose: Pose2D): P2 & {deg: number} => {
  const a = (pose.nearLeg.thigh * Math.PI) / 180;
  const q = {x: 12, y: 92};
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
    [cut.mills, 0.09, (x) => x],
    [cut.mills + 0.55, 0],
    [cut.flat, 0.04, (x) => x],
    [cut.flat + 0.7, L(1.27)],
    [cut.hill, L(1.31), (x) => x],
    [cut.hill + 0.7, L(1.27)],
    [cut.dive1, L(1.34), (x) => x],
    [cut.dive1 + 1.15, L(86), inOut],
    [cut.dive2, L(108), (x) => x],
    [cut.dive2 + 0.9, L(620), inOut],
    [S(11), L(700), (x) => x],
    [S(11) + 0.6, L(640)],
    [cut.back, L(700), (x) => x],
    [cut.back + 1.45, 0.08, inOut],
    [END, 0, (x) => x],
  ]);
const camX = (t: number) =>
  t > (cut.dive2 + cut.back) / 2
    ? 540
    : kf(t, [[0, 540], [cut.mills, 560], [cut.mills + 0.55, ZONE + 540, inOut], [cut.flat, ZONE + 540], [cut.flat + 0.7, FLAT.x + 118], [cut.hill, FLAT.x + 126], [cut.hill + 0.7, HILL.x + 112]]);
const camY = (t: number) => kf(t, [[cut.flat, 960], [cut.flat + 0.7, 1072], [cut.dive1, 1072], [cut.dive1 + 3, 1072], [cut.back, 960]]);

// ── muscle on the thigh ─────────────────────────────────────────────────
const Quad: React.FC<{red: number; pulse: number; far?: boolean}> = ({red, pulse, far}) => (
  <g>
    <ellipse cx={8} cy={92} rx={56} ry={108} fill={RED} opacity={red * (0.2 + 0.4 * pulse) * (far ? 0.6 : 1)} filter="url(#glow)" />
    <image
      href={staticFile('textures/muscle.webp')}
      x={-20}
      y={4}
      width={64}
      height={176}
      preserveAspectRatio="none"
      style={{filter: `saturate(${0.06 + 0.94 * red + 0.35 * red * pulse}) brightness(${(far ? 0.6 : 1) * (0.92 + red * (0.1 + 0.42 * pulse))})`}}
    />
  </g>
);

const Figure: React.FC<{at: {x: number; y: number; scale: number}; pose: Pose2D; red: number; pulse: number; dim?: number; held?: React.ReactNode}> = ({at, pose, red, pulse, dim = 1}) => (
  <g transform={`translate(${at.x} ${at.y}) scale(${at.scale})`} style={{filter: `brightness(${dim})`}}>
    <Mannequin2D pose={pose} activation={0} muscle={<g />} quads={{near: <Quad red={red} pulse={pulse} />, far: <Quad red={red} pulse={pulse} far />}} />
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
const Treadmill: React.FC<{at: {x: number; y: number; scale: number}; tilt: number; run: number; lit: number}> = ({at, tilt, run, lit}) => (
  <g transform={`translate(${at.x} ${at.y}) scale(${at.scale})`}>
    <ellipse cx={0} cy={74} rx={250} ry={16} fill="#000" opacity={0.75} filter="url(#soft)" />
    {/* base and lift arms */}
    <rect x={-205} y={58} width={420} height={14} rx={5} fill="url(#beam)" stroke="#080A09" />
    <path d={`M-160 62 L-160 ${24 - 160 * Math.sin((tilt * Math.PI) / 180)} M150 62 L150 ${24 + 150 * Math.sin((tilt * Math.PI) / 180)}`} stroke="#8A958F" strokeWidth={11} />
    <g transform={`rotate(${tilt})`}>
      {/* upright and console */}
      <path d="M170 10 L196 -330 L214 -330 L196 14 Z" fill="url(#post)" stroke="#070908" />
      <path d="M150 -322 L222 -352 L230 -334 L160 -302 Z" fill="url(#beam)" stroke="#59645D" strokeWidth={1.5} />
      <path d="M160 -319 L212 -341" stroke={LIME} strokeWidth={5} strokeLinecap="round" opacity={0.35 + 0.65 * lit} />
      <path d="M190 -262 L112 -244" stroke="#59645D" strokeWidth={9} strokeLinecap="round" />
      {/* deck and belt */}
      <rect x={-206} y={-1} width={412} height={34} rx={17} fill="#050706" stroke="#59645D" strokeWidth={2} />
      <g clipPath="url(#belt)">
        {Array.from({length: 12}, (_, i) => (
          <rect key={i} x={-250 + i * 44 - (((run * 190) % 44) + 44) % 44} y={0} width={20} height={6} fill="#56625B" />
        ))}
      </g>
      <circle cx={-189} cy={16} r={11} fill="url(#wheel)" stroke="#6C7972" />
      <circle cx={189} cy={16} r={11} fill="url(#wheel)" stroke="#6C7972" />
      <rect x={-172} y={9} width={344} height={15} rx={5} fill="url(#beam)" />
      <rect x={-172} y={10} width={344} height={2.5} fill={LIME} opacity={0.25 + 0.75 * lit} />
    </g>
  </g>
);

const Mills: React.FC<{t: number}> = ({t}) => {
  const phase = runPhase(t);
  const tilt = SLOPE * pr(t, W(3, 'once', 1), W(3, 'once', 1) + 0.6, 'power2.inOut');
  const flatOn = env(t, W(3, 'flat') - 0.1, W(3, 'once', 1), 0.2, 0.3);
  const hillOn = env(t, W(3, 'downhill') - 0.1, cut.flat, 0.2, 0.3);
  const focusA = env(t, cut.flat, cut.hill, 0.4, 0.4);
  const focusB = pr(t, cut.hill, cut.hill + 0.4);
  const naming = env(t, W(3, 'flat') - 0.1, cut.flat, 0.2, 0.3);
  const dimA = 1 - 0.62 * Math.max(focusB, naming * (1 - flatOn));
  const dimB = 1 - 0.62 * Math.max(focusA, naming * (1 - hillOn));
  const red = pr(t, sore.at, sore.at + 1.0, 'power2.inOut');
  const beat = 0.5 + 0.5 * Math.cos(4 * Math.PI * (phase - 0.08));
  return (
    <g transform={`translate(${ZONE} 0)`}>
      <Room />
      <g transform={`translate(${-ZONE} 0)`}>
        <g style={{filter: `brightness(${dimA})`}}><Treadmill at={FLAT} tilt={0} run={phase} lit={Math.max(flatOn, focusA)} /></g>
        <Figure at={FLAT} pose={runPose(phase + 0.27, 0)} red={0} pulse={0} dim={dimA} />
        <g style={{filter: `brightness(${dimB})`}}><Treadmill at={HILL} tilt={tilt} run={phase} lit={Math.max(hillOn, focusB)} /></g>
        <Figure at={HILL} pose={runPose(phase, tilt)} red={red} pulse={0.35 + 0.65 * beat} dim={dimB} />
      </g>
    </g>
  );
};

const MoreDefs: React.FC = () => (
  <defs>
    <linearGradient id="tread" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#77867C" /><stop offset="1" stopColor="#333D3700" /></linearGradient>
    <linearGradient id="riser" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#39453E" /><stop offset="0.09" stopColor="#1C2420" /><stop offset="0.3" stopColor="#0C100E" /><stop offset="1" stopColor="#050706" /></linearGradient>
    <clipPath id="belt"><rect x={-190} y={0} width={380} height={7} /></clipPath>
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

const Clock: React.FC<{t: number; k: number; from: number}> = ({t, k, from}) => {
  if (k <= 0.01) return null;
  const turn = 760 * pr(t, from, from + 1.7, 'power2.inOut');
  return (
    <svg width={150} height={150} viewBox="-75 -75 150 150" style={{position: 'absolute', left: 746, top: 1262, opacity: k, transform: `scale(${0.7 + 0.3 * k})`, overflow: 'visible'}}>
      <circle r={66} fill="#050807" opacity={0.85} stroke="#fff" strokeWidth={6} />
      {Array.from({length: 12}, (_, i) => <rect key={i} x={-2} y={-57} width={4} height={i % 3 ? 7 : 13} fill="#A9B5AE" transform={`rotate(${i * 30})`} />)}
      <line y2={-30} stroke="#fff" strokeWidth={8} strokeLinecap="round" transform={`rotate(${turn / 6 + 40})`} />
      <line y2={-46} stroke={RED} strokeWidth={6} strokeLinecap="round" transform={`rotate(${turn * 2})`} />
      <circle r={6} fill="#fff" />
    </svg>
  );
};

// ── inside one fibre ────────────────────────────────────────────────────
type Break = {x: number; y: number; at: number; w: number; len: number};
const crack0 = W(10, 'tiny') - 0.05;
const BREAKS: Break[] = [
  {x: 820, y: 1560, at: crack0, w: 25, len: 150},
  {x: 846, y: 1610, at: crack0 + 0.1, w: 25, len: 190},
  {x: 1066, y: 1730, at: W(10, 'damage'), w: 25, len: 170},
  {x: 1092, y: 1700, at: W(10, 'damage') + 0.1, w: 25, len: 130},
  {x: 1118, y: 1742, at: W(10, 'damage') + 0.2, w: 25, len: 120},
  {x: 700, y: 1870, at: W(10, 'inside') + 0.05, w: 25, len: 150},
  {x: 726, y: 1905, at: W(10, 'inside') + 0.17, w: 25, len: 120},
  {x: 960, y: 1320, at: W(10, 'fibers') - 0.05, w: 25, len: 140},
];
const arrive = S(11) + 0.15;
const healAt = W(11, 'starts');

const BreakArt: React.FC<{b: Break; i: number; t: number}> = ({b, i, t}) => {
  const open = pr(t, b.at, b.at + 0.28, 'back.out(2)');
  if (open <= 0) return null;
  const heal = pr(t, healAt + 0.35 + i * 0.09, healAt + 1.15 + i * 0.09, 'power2.inOut');
  const bridge = pr(t, healAt + i * 0.07, healAt + 0.55 + i * 0.07, 'power2.inOut');
  const half = (b.len / 2) * open * (1 - heal);
  const w = b.w / 2 + 2;
  const snap = env(t, b.at, b.at + 0.22, 0.03, 0.19);
  // frayed ends: strands that recoil into the gap and keep trembling a little
  const fray = (dir: number) =>
    [-12, -7, -2, 3, 8, 12].map((dx, j) => {
      const l = (24 + ((i * 17 + j * 29) % 34)) * open * (1 - heal);
      const bend = Math.sin(t * 6 + j * 1.7 + i) * 3 + (j - 2.5) * 4.6;
      const d = `M${dx} ${dir * (half + 12)} C${dx} ${dir * (half - l * 0.3)} ${dx + bend * 0.2} ${dir * (half - l * 0.6)} ${dx + bend} ${dir * (half - l)}`;
      return (
        <g key={j} fill="none" strokeLinecap="round">
          <path d={d} stroke="#5E1015" strokeWidth={8} />
          <path d={d} stroke={j % 2 ? '#FFC9B8' : '#EE8B77'} strokeWidth={4.6} />
        </g>
      );
    });
  return (
    <g transform={`translate(${b.x} ${b.y})`}>
      <ellipse rx={w * 2.6} ry={half + 46} fill="#FF2A2A" opacity={0.2 * open * (1 - heal)} filter="url(#gapSoft)" />
      <ellipse rx={w + 4} ry={half + 8} fill="#3A080C" opacity={0.96 * (1 - heal)} filter="url(#gapEdge)" />
      {fray(1)}
      {fray(-1)}
      {snap > 0 ? <circle r={30 + 70 * (1 - snap)} fill="none" stroke="#FFF3EA" strokeWidth={5 * snap} opacity={snap} /> : null}
      {bridge > 0 ? (
        <g stroke={LIME} strokeLinecap="round">
          <line x1={0} x2={0} y1={-b.len / 2 - 26} y2={-b.len / 2 - 26 + (b.len + 52) * bridge} strokeWidth={26} opacity={0.3} />
          {[-8, 0, 8].map((dx) => <line key={dx} x1={dx} x2={dx} y1={-b.len / 2 - 20} y2={-b.len / 2 - 20 + (b.len + 40) * bridge} strokeWidth={4.5} stroke={dx ? LIME : '#F1FFE4'} />)}
        </g>
      ) : null}
    </g>
  );
};

const CELLS = [
  {img: 1, from: {x: 1690, y: 1330}, to: {x: 1205, y: 1660}, size: 250, d: 0},
  {img: 2, from: {x: 1700, y: 1860}, to: {x: 905, y: 1770}, size: 215, d: 0.14},
  {img: 3, from: {x: 1660, y: 1060}, to: {x: 950, y: 1500}, size: 225, d: 0.24},
  {img: 1, from: {x: 1700, y: 2140}, to: {x: 610, y: 1990}, size: 190, d: 0.3},
  {img: 2, from: {x: 1640, y: 880}, to: {x: 1130, y: 1330}, size: 175, d: 0.42},
];
const Cells: React.FC<{t: number}> = ({t}) => (
  <>
    {CELLS.map((c, i) => {
      const k = pr(t, arrive - 0.1 + c.d, arrive + 1.15 + c.d, 'power2.out');
      if (t < arrive - 0.1 + c.d) return null;
      const x = c.from.x + (c.to.x - c.from.x) * k;
      const y = c.from.y + (c.to.y - c.from.y) * k + 26 * Math.sin(k * 7 + i);
      const squash = 0.07 * Math.sin(t * 7 + i * 1.9);
      return (
        <div key={i} style={{position: 'absolute', left: x - c.size / 2, top: y - c.size / 2, width: c.size, height: c.size, opacity: clamp(k * 8), transform: `rotate(${(1 - k) * -170 + 10 * Math.sin(t * 2 + i)}deg) scale(${1 + squash}, ${1 - squash})`, filter: 'drop-shadow(0 18px 14px rgba(0,0,0,0.6))'}}>
          <Img src={staticFile(`textures/cell${c.img}.webp`)} style={{width: '100%', height: '100%'}} />
        </div>
      );
    })}
  </>
);

const Fibre: React.FC<{t: number}> = ({t}) => {
  const glow = pr(t, healAt, healAt + 0.7);
  const y = 3300 - 3400 * clamp((t - healAt) / 1.7);
  return (
    <>
      <Pull x={590} t={t} speed={0.9} offset={0.1} k={1 - glow * 0.4} w={8} />
      <Pull x={1215} t={t} speed={0.8} offset={0.55} k={1 - glow * 0.4} w={8} />
      {/* repair: lime strands light up along the whole fibre, then a wave runs through */}
      {glow > 0 ? [430, 520, 655, 745, 890, 1010, 1160, 1290, 1390].map((x, i) => <Pull key={x} x={x} t={t} speed={0.7 + (i % 4) * 0.13} offset={(i * 0.31) % 1} k={0.85 * pr(t, healAt + (i % 5) * 0.08, healAt + 0.5 + (i % 5) * 0.08)} w={6} />) : null}
      {glow > 0 ? (
        <>
          <div style={{position: 'absolute', left: 345, top: y - 500, width: 1130, height: 1000, mixBlendMode: 'screen', opacity: 0.75, background: 'radial-gradient(ellipse 560px 480px at 50% 50%, rgba(140,240,70,0.75), rgba(90,190,40,0.32) 50%, rgba(140,240,70,0) 100%)'}} />
          <div style={{position: 'absolute', left: 345, top: 300, width: 1130, height: 2600, mixBlendMode: 'screen', opacity: 0.32 * glow, background: 'radial-gradient(ellipse 540px 1200px at 50% 50%, rgba(140,240,70,0.75), rgba(140,240,70,0) 100%)'}} />
        </>
      ) : null}
      <svg width={2000} height={3200} style={{position: 'absolute', inset: 0}}>
        <defs>
          <filter id="gapSoft" x="-100%" y="-40%" width="300%" height="180%"><feGaussianBlur stdDeviation={16} /></filter>
          <filter id="gapEdge" x="-60%" y="-20%" width="220%" height="140%"><feGaussianBlur stdDeviation={3} /></filter>
        </defs>
        {BREAKS.map((b, i) => <BreakArt key={i} b={b} i={i} t={t} />)}
      </svg>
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
  {from: S(6) - 0.05, to: S(7) - 0.05, rows: [[w('DOWNHILL:', W(6, 'Downhill'))], [w('IT', W(6, "didn't")), w('STAYS', W(6, "didn't") + 0.1), w('LOW', W(6, 'raise'), LIME)]]},
  {from: S(7), to: S(8) - 0.08, size: 172, rows: [[w('SORE', W(7, 'later'), RED), w('LATER', W(7, 'later') + 0.22)]]},
  {from: S(8), to: S(9) - 0.08, size: 140, rows: [[w('SO', W(8, 'so')), w('WHAT', W(8, 'what')), w('HURTS?', W(8, 'hurts'), RED)]]},
  {from: S(9), to: W(10, 'tiny') - 0.06, size: 112, rows: [[w('DOWNHILL,', W(9, 'Downhill')), w('MUSCLES', W(9, 'muscles'))], [w('WORK', W(9, 'work')), w('WHILE', W(9, 'while'))], [w('THEY', W(9, 'they')), w('LENGTHEN', W(9, 'lengthen'), LIME)]]},
  {from: W(10, 'tiny') - 0.06, to: S(11) - 0.06, rows: [[w('TINY', W(10, 'tiny')), w('DAMAGE', W(10, 'damage'), RED)], [w('INSIDE', W(10, 'inside')), w('FIBERS', W(10, 'fibers'))]]},
  {from: S(11), to: S(12) - 0.06, rows: [[w('YOUR', W(11, 'your')), w('BODY', W(11, 'body'))], [w('STARTS', W(11, 'starts')), w('REPAIR', W(11, 'repair'), LIME)]]},
  {from: S(12), to: S(13) - 0.08, rows: [[w('SORENESS', W(12, 'soreness'), RED)], [w('SHOWS UP', W(12, 'shows')), w('LATER', W(12, 'later'))]]},
  {from: S(13), to: END + 1, size: 112, rows: [[w('WHAT', W(13, 'what')), w('EXERCISE', W(13, 'exercise'))], [w('MADE YOU THE', W(13, 'made'))], [w('MOST', W(13, 'most')), w('SORE?', W(13, 'sore'), RED)]]},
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
            return <span key={i} style={{display: 'inline-block', marginRight: i < row.length - 1 ? '0.22em' : 0, opacity: k, transform: `translateY(${(1 - k) * 22}px)`, color: x.color ?? '#fff'}}>{x.text}</span>;
          })}
        </div>
      ))}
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

  const target = returning ? quadAt(STAIR, stairsPose(stairS(t))) : quadAt(HILL, runPose(runPhase(t), SLOPE));
  const figScale = returning ? STAIR.scale : HILL.scale;
  const wide = {x: camX(t), y: camY(t)};
  // aim: free framing when wide, locked on the thigh once inside
  const z0 = returning ? 1.08 : 1.34;
  const lock = z > z0 && (returning || t > cut.dive1) ? 1 - (z0 / z) ** 1.5 : 0;
  const c = {x: wide.x + (target.x - wide.x) * lock, y: wide.y + (target.y - wide.y) * lock};

  const muscleK = fade(2.0, 4.2);
  const bundleK = fade(13, 30);
  const fibreK = fade(115, 240);
  // the muscle is loaded and lengthens, in waves
  const s9 = S(9);
  const stretch = (0.5 - 0.5 * Math.cos((2 * Math.PI * (t - s9 + 0.15)) / 1.25)) * env(t, s9 - 0.1, S(11) + 0.2, 0.3, 0.4);
  const mw = 64 * figScale * z;
  const mh = 176 * figScale * z;
  const showStairs = returning || t < cut.mills + 0.6;
  const showMills = !returning && t > cut.mills - 0.05;

  const gaugeA = env(t, cut.flat + 0.35, cut.hill + 0.05, 0.3, 0.25);
  const gaugeB = env(t, cut.hill + 0.4, cut.dive1 + 0.1, 0.3, 0.25);
  const levelA = 0.12 + 0.74 * pr(t, W(4, 'raised'), W(4, 'acid') + 0.3, 'power2.inOut') + 0.012 * Math.sin(t * 6);
  const levelB = 0.12 + 0.035 * Math.sin(t * 3.1) * env(t, S(6), S(8), 0.3, 0.3);
  const minutes = Math.round(45 * pr(t, W(3, 'ran'), W(3, 'minutes') + 0.35, 'power1.inOut'));
  const tagOut = 1 - pr(t, cut.flat, cut.flat + 0.25);
  const lengthen = env(t, W(9, 'muscles'), cut.dive2 + 0.1, 0.25, 0.15);
  // the red fibre steps back so that the repair light reads as lime, not orange
  const heal = env(t, healAt - 0.05, cut.back + 0.75, 0.6, 0.5);
  const gap = 150 + 130 * stretch;

  return (
    <AbsoluteFill style={{background: '#050706', overflow: 'hidden'}}>
      {z < 13 ? (
        <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, filter: `brightness(${1 - 0.55 * fade(2.6, 7)}) blur(${(7 * fade(2.6, 9)).toFixed(2)}px)`, opacity: 1 - fade(7, 13)}}>
          <Defs />
          <MoreDefs />
          <g transform={`translate(540 960) scale(${z}) translate(${-c.x} ${-c.y})`}>
            {showMills ? <Mills t={t} /> : null}
            {showStairs ? <Stairs t={t} /> : null}
          </g>
        </svg>
      ) : null}
      {muscleK > 0 && z < 75 ? (
        <Img src={staticFile('textures/muscle.webp')} style={{position: 'absolute', left: 540 + (target.x - c.x) * z - mw / 2, top: 960 + (target.y - c.y) * z - mh / 2, width: mw, height: mh, opacity: muscleK * (1 - fade(48, 75)), transform: `rotate(${-target.deg * (1 - fade(8, 40))}deg)`, filter: 'brightness(1.12) saturate(1.15)'}} />
      ) : null}
      {z < 520 ? (
        <Texture src="bundle" aim={1131} scale={z / 80} k={bundleK * (1 - fade(330, 520))} sy={1 + 0.3 * stretch} sx={1 - 0.05 * stretch} bright={0.95 + 0.18 * stretch}>
          {[250, 575, 815, 1131, 1400, 1640].map((x, i) => (
            <Pull key={x} x={x} t={t} speed={0.75 + (i % 3) * 0.12} offset={(i * 0.37) % 1} k={lengthen * (0.55 + 0.45 * stretch)} w={6} />
          ))}
        </Texture>
      ) : null}
      <Texture src="fibre" scale={z / 740} k={fibreK} sy={1 + 0.16 * stretch} bright={0.95 - 0.42 * heal} saturate={1 - 0.45 * heal}>
        <Fibre t={t} />
      </Texture>

      <AbsoluteFill style={{background: `linear-gradient(rgba(3,5,4,0.8) 8%, rgba(3,5,4,0.42) 22%, rgba(3,5,4,0) 34%, rgba(3,5,4,0) 68%, rgba(3,5,4,${0.25 + 0.5 * fade(6, 20)}) 78%, rgba(3,5,4,0.7) 100%)`}} />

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
      <Label text="BROKEN LINES" x={690} y={1290} to={{x: 632, y: 1120}} k={env(t, W(10, 'damage') + 0.1, S(11) - 0.05, 0.25, 0.12)} />
      <Label text="IMMUNE CELLS" x={700} y={1300} to={{x: 735, y: 1100}} k={env(t, arrive + 0.75, cut.back + 0.05, 0.25, 0.12)} />

      <Gauge t={t} k={gaugeA} level={levelA} />
      <Gauge t={t} k={gaugeB} level={levelB} />
      <Clock t={t} k={env(t, W(7, 'later') - 0.1, cut.dive1 + 0.05, 0.25, 0.2)} from={W(7, 'later')} />
      <Tag n={1} text="FLAT" x={285} y={560} k={pr(t, W(3, 'flat') - 0.08, W(3, 'flat') + 0.12) * tagOut} />
      <Tag n={2} text="DOWNHILL" x={790} y={560} k={pr(t, W(3, 'downhill') - 0.08, W(3, 'downhill') + 0.12) * tagOut} />
      {t > W(3, 'ran') && t < S(4) ? (
        <div style={{...SMALL, top: 372, fontWeight: 800, fontSize: 122, lineHeight: 0.96, opacity: env(t, W(3, 'ran'), S(4) - 0.1, 0.15, 0.1)}}><span style={{color: LIME}}>{minutes}</span> MINUTES</div>
      ) : null}

      <Titles t={t} />
      <div style={{...SMALL, top: 1432, fontSize: 32, opacity: Math.max(fade(8, 30), gaugeA, gaugeB)}}>Illustration, not to scale</div>
      <div style={{...SMALL, top: 1476, fontSize: 34}}>Schwane et al., 1983 · small study</div>
      {samples === 1 ? <Voice /> : null}
    </AbsoluteFill>
  );
};

const Voice: React.FC = () => (
  <>
    {T.lines.map((l) => (
      <Sequence key={l.id} from={Math.round(l.start * 30)} layout="none"><Audio src={staticFile(l.file)} /></Sequence>
    ))}
  </>
);
