import React from 'react';
import {AbsoluteFill, Audio, Img, Sequence, staticFile, useCurrentFrame} from 'remotion';
import {Mannequin2D, MannequinDefs, pushdownPose, solve, type P2, type Pose2D} from '../../mannequin2d/Mannequin2D';
import {env, pr} from '../kit';
import {buildVoTimeline, kf, type VoManifest} from '../voTimeline';
import vo from './vo.json';

/**
 * Quality test: one unbroken camera move, from the gym into a single muscle
 * fibre and back. Four nested scales (scene, muscle, fibre bundle, fibre)
 * share one zoom value, so nothing cuts.
 */
const T = buildVoTimeline(vo as VoManifest, {start: 0.1, gap: 0.16, pauseAfter: {1: 0.12, 2: 0.1}});
const {S, word: W} = T;
const back = T.speechEnd + 0.1; // the pull-back starts
export const MACRO_SECONDS = Math.ceil((back + 2.1) * 30) / 30;

export const LIME = '#8CF046';
export const FONT = '"Barlow Condensed", sans-serif';
export const FLOOR = 1500;
export const FIG = {x: 390, scale: 1.25};
const REP = 2.1;
const flexAt = (t: number) => kf(((t % REP) + REP) % REP, [[0, 90], [0.12, 90], [0.85, 4], [1.05, 4], [1.95, 90], [REP, 90]]);
const world = (p: P2): P2 => ({x: FIG.x + FIG.scale * p.x, y: FLOOR + FIG.scale * p.y});

// ── camera ──────────────────────────────────────────────────────────────
const dive1 = W(1, 'triceps') - 0.12;
const dive2 = S(3) - 0.2;
export const inOut = (x: number) => (x < 0.5 ? 8 * x ** 4 : 1 - (-2 * x + 2) ** 4 / 2);
const lin = (x: number) => x;
const END = MACRO_SECONDS;
/** natural log of the zoom: equal steps feel like equal speed */
const logZoom = (t: number) =>
  kf(t, [
    [0, 0.02],
    [dive1, 0.22],
    [dive1 + 1.15, Math.log(84), inOut],
    [dive2, Math.log(100), lin],
    [dive2 + 0.85, Math.log(640), inOut],
    [back, Math.log(760), lin],
    [back + 1.45, 0.05, inOut],
    [END, 0.02],
  ]);
// the point on the triceps that every scale is centred on
export const ARM = {x: -14, y: 84};
const HOME = {x: 540, y: 960};

export const Texture: React.FC<{src: string; scale: number; k: number; sx?: number; sy?: number; bright?: number; saturate?: number; /** texture x that the camera aims at */ aim?: number; children?: React.ReactNode}> = ({src, scale, k, sx = 1, sy = 1, bright = 1, saturate = 1, aim = 1000, children}) =>
  k <= 0.002 ? null : (
    <div style={{position: 'absolute', left: 540 - aim, top: 960 - 1600, width: 2000, height: 3200, opacity: k, transformOrigin: `${aim}px 1600px`, transform: `scale(${scale * sx}, ${scale * sy})`}}>
      <Img src={staticFile(`textures/${src}.webp`)} style={{position: 'absolute', inset: 0, width: 2000, height: 3200, filter: `brightness(${bright})${saturate === 1 ? '' : ` saturate(${saturate})`}`}} />
      {children}
    </div>
  );

/** A pulse of light running along a line, additively blended. */
export const Pull: React.FC<{x: number; t: number; speed: number; offset: number; k: number; w: number}> = ({x, t, speed, offset, k, w}) => {
  const y = 3600 - (((t * speed + offset) % 1) + 1) % 1 * 4000;
  return (
    <div style={{position: 'absolute', left: x - 40, top: 0, width: 80, height: 3200, opacity: k, mixBlendMode: 'screen', WebkitMaskImage: 'linear-gradient(transparent 12%, #000 32%, #000 68%, transparent 88%)'}}>
      <div style={{position: 'absolute', left: 40 - w / 2, top: 0, width: w, height: 3200, background: LIME, opacity: 0.5, boxShadow: `0 0 ${w * 5}px ${w}px rgba(140,240,70,0.45)`}} />
      <div style={{position: 'absolute', left: 40 - w, top: y - 420, width: w * 2, height: 840, borderRadius: w, background: 'linear-gradient(transparent, #E9FFD6, transparent)', boxShadow: `0 0 ${w * 6}px ${w}px rgba(140,240,70,0.35)`}} />
    </div>
  );
};

export const Dumbbells: React.FC = () => (
  <g filter="url(#soft)" opacity={0.9}>
    {[0, 1].map((r) => (
      <g key={r} transform={`translate(-60 ${905 + r * 190})`}>
        <rect x={0} y={62} width={760} height={12} fill="#20262300" stroke="none" />
        <rect x={0} y={60} width={760} height={13} rx={3} fill="#2A312D" />
        <rect x={0} y={60} width={760} height={3} fill="#4B564F" />
        {Array.from({length: 7}, (_, i) => (
          <g key={i} transform={`translate(${26 + i * 104} 0)`}>
            <circle cx={40} cy={30} r={33 - r * -4} fill="url(#bell)" />
            <circle cx={40} cy={30} r={15} fill="#0B0E0C" stroke="#3E4742" strokeWidth={2} />
          </g>
        ))}
      </g>
    ))}
  </g>
);

/** The gym: slatted wall, green light, blurred rack, rubber floor. */
export const Room: React.FC<{rack?: boolean}> = ({rack = true}) => (
    <>
      {/* wall, light and floor */}
      <rect x={-600} y={-400} width={2300} height={FLOOR + 400} fill="url(#wall)" />
      <g>
        {Array.from({length: 24}, (_, i) => (
          <g key={i}>
            <rect x={-560 + i * 92} y={-400} width={5} height={FLOOR + 400} fill="#020302" opacity={0.75} />
            <rect x={-555 + i * 92} y={-400} width={1.6} height={FLOOR + 400} fill="#6C7D72" opacity={0.16} />
          </g>
        ))}
      </g>
      <ellipse cx={470} cy={900} rx={760} ry={800} fill="url(#halo)" />
      {rack ? <Dumbbells /> : null}
      <rect x={-600} y={FLOOR - 8} width={2300} height={1000} fill="url(#floor)" />
      <rect x={-600} y={FLOOR - 9} width={2300} height={2} fill="#5D6E63" opacity={0.35} />
      <ellipse cx={560} cy={FLOOR + 60} rx={640} ry={105} fill="url(#pool)" />
    </>
);

const PLATES = 14;
const PH = 34;
export const STACK_X = 868;
const STACK_TOP = FLOOR - 40 - PLATES * PH;
/** centre of the pin hole in plate `row` (0 = top plate), stack at rest */
export const holeY = (row: number) => STACK_TOP + row * PH + PH / 2 - 1.5;

export const Pulley: React.FC<{x: number; y: number; r: number; turn: number}> = ({x, y, r, turn}) => (
  <g transform={`translate(${x} ${y})`}>
    <circle r={r + 5} fill="#050706" opacity={0.7} cy={5} />
    <circle r={r} fill="url(#wheel)" stroke="#59645D" strokeWidth={2} />
    <circle r={r - 7} fill="none" stroke="#0A0D0B" strokeWidth={5} />
    <g transform={`rotate(${turn})`}>
      {Array.from({length: 5}, (_, i) => (
        <path key={i} transform={`rotate(${i * 72})`} d={`M-6 -11 L-10 ${-(r - 14)} A${r - 12} ${r - 12} 0 0 1 10 ${-(r - 14)} L6 -11 Z`} fill="#0A0E0B" stroke="#4A554E" strokeWidth={1.2} />
      ))}
    </g>
    <circle r={10} fill="url(#steel)" stroke="#0A0D0B" strokeWidth={1.5} />
    <circle r={4} fill="#1A1F1C" />
  </g>
);

const Gym: React.FC<{t: number}> = ({t}) => (
  <>
    <Room />
    <Station t={t} flex={flexAt(t)} />
  </>
);

type StationProps = {
  t: number;
  flex: number;
  /** plates above the pin */
  used?: number;
  /** false while the pin is out: drawn by the caller */
  pinIn?: boolean;
  /** another pose: the bar then hangs free at the top */
  pose?: Pose2D;
  held?: React.ReactNode;
  /** moves the athlete along the floor */
  dx?: number;
  glow?: number;
  /** athlete stands this much closer to the machine */
  reach?: number;
};
/** Cable machine with numbered plates and the athlete in front of it. */
export const Station: React.FC<StationProps> = ({t, flex, used = 8, pinIn = true, pose: free, held, dx = 0, glow = 0, reach = 0}) => {
  const USED = used;
  const pose = free ?? pushdownPose(flex);
  const {near} = solve(free ? pushdownPose(90) : pose);
  const at = (p: P2) => ({x: world(p).x + reach, y: world(p).y});
  const hand = at(near.hand);
  const p1 = {x: 662, y: 560};
  const p2 = {x: STACK_X, y: 560};
  const R = 40;
  const start = at(solve(pushdownPose(90)).near.hand);
  // tangent on the near side of the first wheel
  const entry = {x: p1.x - R, y: p1.y};
  const len = (h: P2) => Math.hypot(h.x - entry.x, h.y - entry.y);
  const lift = Math.max(0, len(hand) - len(start)) + 4;
  const turn = (lift / R) * 57.3;
  const pull = 0.35 + 0.65 * (1 - flex / 90);
  const path = `M${hand.x} ${hand.y} L${entry.x} ${entry.y} A${R} ${R} 0 0 1 ${p1.x} ${p1.y - R} L${p2.x} ${p2.y - R} A${R} ${R} 0 0 1 ${p2.x + R} ${p2.y} L${p2.x + R} ${STACK_TOP - 34 - lift}`;
  const muscle = (
    <g transform={`translate(${solve(pose).shoulder.x} ${solve(pose).shoulder.y}) rotate(${-pose.nearArm.upper})`}>
      {glow > 0 ? <ellipse cx={ARM.x} cy={ARM.y} rx={34} ry={66} fill="#FF3B3B" opacity={0.55 * glow} filter="url(#glow)" /> : null}
      <Muscle bright={0.85 + 0.4 * (1 - flex / 90)} bulge={1 + 0.1 * (1 - flex / 90)} />
    </g>
  );
  const grip = (
    <g transform={`translate(${near.hand.x} ${near.hand.y}) rotate(${free ? 0 : -near.foreDeg})`}>
      <rect x={-36} y={-9} width={72} height={16} rx={8} fill="url(#steel)" stroke="#151917" strokeWidth={1.5} />
      <rect x={-36} y={-9} width={20} height={16} rx={7} fill="#171C19" />
      <rect x={16} y={-9} width={20} height={16} rx={7} fill="#171C19" />
    </g>
  );
  const plate = (i: number) => {
    const y = STACK_TOP + i * PH - (i < USED ? lift : 0);
    const on = i < USED;
    return (
      <g key={i}>
        <rect x={STACK_X - 92} y={y} width={184} height={PH - 3} rx={3} fill="url(#plate)" stroke="#070908" strokeWidth={1} />
        <rect x={STACK_X - 91} y={y + 1} width={182} height={2.4} rx={1} fill="#8D9992" opacity={on ? 0.8 : 0.4} />
        <text x={STACK_X - 80} y={y + 22.5} fontFamily={FONT} fontWeight={800} fontSize={20} fill={on ? '#F2F6F3' : '#87928B'}>{(i + 1) * 10}</text>
        <text x={STACK_X - 52} y={y + 21.5} fontFamily={FONT} fontWeight={600} fontSize={12} fill="#7F8A83">LB</text>
        <path d={`M${STACK_X + 34} ${y + 9} h46 M${STACK_X + 34} ${y + 15} h46 M${STACK_X + 34} ${y + 21} h30`} stroke="#050706" strokeWidth={2.2} opacity={0.8} />
        <circle cx={STACK_X} cy={y + PH / 2 - 1.5} r={6.5} fill="#050706" stroke="#5C6861" strokeWidth={1.3} />
      </g>
    );
  };
  const pinY = holeY(USED - 1) - lift;
  return (
    <>
      {/* machine */}
      <ellipse cx={STACK_X} cy={FLOOR + 12} rx={190} ry={20} fill="#000" opacity={0.7} filter="url(#soft)" />
      <rect x={STACK_X + 96} y={470} width={42} height={FLOOR - 470} fill="url(#post)" />
      <rect x={STACK_X - 138} y={470} width={42} height={FLOOR - 470} fill="url(#post)" />
      {Array.from({length: 24}, (_, i) => (
        <g key={i} fill="#030403" stroke="#4A544E" strokeWidth={1}>
          <circle cx={STACK_X + 117} cy={520 + i * 40} r={5} />
          <circle cx={STACK_X - 117} cy={640 + i * 36} r={5} />
        </g>
      ))}
      <rect x={STACK_X - 96} y={600} width={192} height={FLOOR - 640} fill="#050706" />
      {[-62, 62].map((dx) => <rect key={dx} x={STACK_X + dx - 6} y={600} width={12} height={FLOOR - 640} fill="url(#rod)" />)}
      <path d={path} fill="none" stroke="#020302" strokeWidth={11} opacity={0.6} transform="translate(3 5)" />
      {Array.from({length: PLATES}, (_, i) => plate(PLATES - 1 - i))}
      {/* top plate, stem and bushings */}
      <g transform={`translate(0 ${-lift})`}>
        <rect x={STACK_X - 98} y={STACK_TOP - 30} width={196} height={28} rx={5} fill="url(#plate)" stroke="#070908" />
        <rect x={STACK_X - 97} y={STACK_TOP - 29} width={194} height={3} rx={1.5} fill="#B9C5BE" opacity={0.8} />
        {[-62, 62].map((dx) => <rect key={dx} x={STACK_X + dx - 13} y={STACK_TOP - 41} width={26} height={12} rx={3} fill="#1B211D" stroke="#66736B" />)}
        <rect x={STACK_X + R - 9} y={STACK_TOP - 56} width={18} height={28} rx={3} fill="url(#steel)" />
      </g>
      <g opacity={pinIn ? 1 : 0}>
        <rect x={STACK_X} y={pinY - 3.5} width={112} height={7} rx={3.5} fill="url(#steel)" opacity={0} />
        <circle cx={STACK_X} cy={pinY} r={12} fill={LIME} filter="url(#glow)" opacity={0.55} />
        <circle cx={STACK_X} cy={pinY} r={10.5} fill="url(#pin)" stroke="#23420E" strokeWidth={1.5} />
      </g>
      {/* head beam with the two wheels */}
      <path d={`M${p1.x - 34} 462 H${STACK_X + 138} V510 H${p1.x - 14} Z`} fill="url(#beam)" stroke="#080A09" />
      <path d={`M${p1.x - 32} 463.5 H${STACK_X + 137}`} stroke="#98A69E" strokeWidth={2.4} opacity={0.7} />
      <path d={`M${p1.x - 14} 505 H${p1.x + 16} L${p1.x + 10} 566 H${p1.x - 10} Z M${p2.x - 16} 505 H${p2.x + 16} L${p2.x + 10} 566 H${p2.x - 10} Z`} fill="#1D2420" stroke="#4C5850" strokeWidth={1.4} />
      <Pulley {...p1} r={R} turn={turn} />
      <Pulley {...p2} r={R} turn={turn} />
      <path d={path} fill="none" stroke="#A9B5AE" strokeWidth={5} />
      <path d={path} fill="none" stroke={LIME} strokeWidth={9} opacity={0.5 * pull} filter="url(#glow)" />
      <path d={path} fill="none" stroke={LIME} strokeWidth={3.6} opacity={pull} />
      <path d={path} fill="none" stroke="#F2FFE6" strokeWidth={4.4} strokeLinecap="round" pathLength={1} strokeDasharray="0.09 0.241" strokeDashoffset={-(1 - ((t * 0.9) % 0.331))} opacity={pull} />

      {/* athlete */}
      {free ? <g transform={`translate(${FIG.x + reach} ${FLOOR}) scale(${FIG.scale})`}>{grip}</g> : null}
      <g transform={`translate(${FIG.x + reach + dx} ${FLOOR}) scale(${FIG.scale})`}>
        {[2, 34].map((x) => <ellipse key={x} cx={x + 20} cy={4} rx={78} ry={10} fill="#000" opacity={0.75} filter="url(#soft)" />)}
        <Mannequin2D
          pose={pose}
          activation={0}
          muscle={muscle}
          held={free ? held : grip}
        />
      </g>
    </>
  );
};

/** The painted triceps, in upper-arm coordinates (y runs down the humerus). */
const Muscle: React.FC<{bright: number; bulge: number}> = ({bright, bulge}) => (
  <image href={staticFile('textures/muscle.webp')} x={ARM.x - 21 * bulge} y={ARM.y - 57} width={42 * bulge} height={114} preserveAspectRatio="none" style={{filter: `brightness(${bright})`}} />
);

export const Defs: React.FC<{smooth?: number}> = ({smooth}) => (
  <defs>
    <MannequinDefs smooth={smooth} />
    <filter id="soft" x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur stdDeviation={7} /></filter>
    <filter id="glow" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation={8} /></filter>
    <linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#050706" /><stop offset="0.6" stopColor="#0E1411" /><stop offset="1" stopColor="#0A0E0C" /></linearGradient>
    <radialGradient id="halo"><stop offset="0" stopColor="#2C6E42" stopOpacity={0.62} /><stop offset="0.5" stopColor="#12331F" stopOpacity={0.42} /><stop offset="1" stopColor="#040605" stopOpacity={0} /></radialGradient>
    <linearGradient id="floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#121815" /><stop offset="0.35" stopColor="#070A08" /><stop offset="1" stopColor="#030403" /></linearGradient>
    <radialGradient id="pool"><stop offset="0" stopColor="#3B5C48" stopOpacity={0.75} /><stop offset="1" stopColor="#0A0E0C" stopOpacity={0} /></radialGradient>
    <linearGradient id="plate" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#4A544E" /><stop offset="0.25" stopColor="#2B322E" /><stop offset="1" stopColor="#141916" /></linearGradient>
    <linearGradient id="post" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#5A675F" /><stop offset="0.12" stopColor="#2B332E" /><stop offset="0.8" stopColor="#151A17" /><stop offset="1" stopColor="#080B09" /></linearGradient>
    <linearGradient id="beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3E4943" /><stop offset="1" stopColor="#121714" /></linearGradient>
    <linearGradient id="rod" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#3A433E" /><stop offset="0.35" stopColor="#E3EBE6" /><stop offset="0.6" stopColor="#7D8983" /><stop offset="1" stopColor="#1C221F" /></linearGradient>
    <linearGradient id="steel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#DCE5DF" /><stop offset="0.45" stopColor="#8A958F" /><stop offset="1" stopColor="#38413C" /></linearGradient>
    <radialGradient id="wheel" cx="0.35" cy="0.3"><stop offset="0" stopColor="#59655E" /><stop offset="0.7" stopColor="#232A26" /><stop offset="1" stopColor="#121613" /></radialGradient>
    <radialGradient id="bell" cx="0.35" cy="0.28"><stop offset="0" stopColor="#4C5952" /><stop offset="0.6" stopColor="#1D2421" /><stop offset="1" stopColor="#0A0D0B" /></radialGradient>
    <radialGradient id="pin" cx="0.35" cy="0.3"><stop offset="0" stopColor="#E6FFD0" /><stop offset="0.45" stopColor={LIME} /><stop offset="1" stopColor="#4C9A1C" /></radialGradient>
  </defs>
);

// ── growth signal inside the fibre ──────────────────────────────────────
const SPARKS = Array.from({length: 46}, (_, i) => {
  const r = (n: number) => { const s = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return s - Math.floor(s); };
  return {y: 700 + r(1) * 1800, dx: (r(2) - 0.5) * 900, dy: (r(3) - 0.5) * 420, at: r(4) * 0.55, size: 9 + r(5) * 13};
});
const NUCLEI = [{x: 1352, y: 1130}, {x: 446, y: 1890}, {x: 452, y: 560}];

const Fibre: React.FC<{t: number}> = ({t}) => {
  const g0 = W(3, 'tells') - 0.1;
  return (
    <>
      <Pull x={905} t={t} speed={0.8} offset={0.2} k={1 - 0.3 * pr(t, g0, g0 + 0.6)} w={15} />
      {SPARKS.map((s, i) => {
        const k = pr(t, g0 + s.at, g0 + s.at + 0.8, 'power2.out');
        if (k <= 0) return null;
        const flick = 0.75 + 0.25 * Math.sin(t * 7 + i);
        return <div key={i} style={{position: 'absolute', left: 905 + s.dx * k - s.size, top: s.y + s.dy * k - s.size, width: s.size * 2, height: s.size * 2, borderRadius: '50%', background: 'radial-gradient(circle, #F6FFEE 0 22%, #A9F76C 45%, rgba(140,240,70,0) 72%)', boxShadow: `0 0 ${s.size * 3}px ${s.size * 0.8}px rgba(140,240,70,0.38)`, opacity: Math.min(1, k * 4) * flick}} />;
      })}
      {NUCLEI.map((n, i) => {
        const k = pr(t, W(3, 'grow') - 0.12 + i * 0.07, W(3, 'grow') + 0.35 + i * 0.07);
        return <div key={i} style={{position: 'absolute', left: n.x - 72, top: n.y - 170, width: 144, height: 340, borderRadius: '50%', opacity: k, mixBlendMode: 'screen', background: 'radial-gradient(ellipse, rgba(170,250,110,0.85), rgba(110,220,50,0.45) 55%, rgba(140,240,70,0) 72%)'}} />;
      })}
    </>
  );
};

/** Spoken words build up line by line; the key word of each line is lime. */
const KEYS = ['triceps.', 'tension.', 'grow.'];
const Captions: React.FC<{t: number}> = ({t}) => {
  const line = T.lines.find((l, i) => t >= l.start - 0.08 && t < (T.lines[i + 1]?.start ?? back + 0.25) - 0.08);
  if (!line) return null;
  const words = line.words;
  const half = Math.ceil(words.length / 2);
  return (
    <div style={{position: 'absolute', left: 90, width: 900, top: 256, textAlign: 'center', fontFamily: FONT, fontWeight: 800, fontSize: 112, lineHeight: 0.98, color: '#fff', textTransform: 'uppercase', textShadow: '0 4px 26px rgba(0,0,0,0.85), 0 0 8px rgba(0,0,0,0.6)', whiteSpace: 'nowrap'}}>
      {[words.slice(0, half), words.slice(half)].map((row, r) => (
        <div key={r}>
          {row.map((w, i) => {
            const k = pr(t, w.start - 0.06, w.start + 0.1);
            return <span key={i} style={{display: 'inline-block', marginRight: i < row.length - 1 ? '0.22em' : 0, opacity: k, transform: `translateY(${(1 - k) * 22}px)`, color: KEYS.includes(w.text) ? LIME : '#fff'}}>{w.text}</span>;
          })}
        </div>
      ))}
    </div>
  );
};

export const Label: React.FC<{text: string; k: number; x: number; y: number; to: P2}> = ({text, k, x, y, to}) =>
  k <= 0.01 ? null : (
    <div style={{position: 'absolute', inset: 0, opacity: Math.min(1, k * 2)}}>
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        <path d={`M${x} ${y} L${x + (to.x - x) * k} ${y + (to.y - y) * k}`} stroke="#fff" strokeWidth={3} />
        <circle cx={to.x} cy={to.y} r={8 * k} fill={LIME} />
      </svg>
      <div style={{position: 'absolute', left: x, top: y + 8, transform: 'translateX(-30%)', fontFamily: FONT, fontWeight: 800, fontSize: 50, letterSpacing: '0.04em', color: '#fff', whiteSpace: 'nowrap', textShadow: '0 2px 14px #000, 0 0 5px #000'}}>{text}</div>
    </div>
  );

export const MacroTest: React.FC<{samples: number}> = ({samples}) => {
  const f = useCurrentFrame();
  // shutter open for 60% of the frame
  const t = samples === 1 ? f / 30 : (Math.floor(f / samples) + ((f % samples) / samples) * 0.6) / 30;
  const lz = logZoom(t);
  const z = Math.exp(lz);
  const fade = (a: number, b: number) => Math.max(0, Math.min(1, (lz - Math.log(a)) / Math.log(b / a)));

  // zoom straight at the target: it only drifts to the centre as we approach
  const j = solve(pushdownPose(0));
  const u = (6 * Math.PI) / 180;
  const target = world({x: j.shoulder.x + Math.sin(u) * ARM.y + Math.cos(u) * ARM.x, y: j.shoulder.y + Math.cos(u) * ARM.y - Math.sin(u) * ARM.x});
  const c = {x: target.x + (HOME.x - target.x) / z ** 1.5, y: target.y + (HOME.y - target.y) / z ** 1.5};

  const flex = flexAt(t);
  const work = 1 - flex / 90;
  const muscleK = fade(1.7, 4);
  const bundleK = fade(13, 30);
  const fibreK = fade(115, 240);
  const tense = env(t, W(2, 'fibers'), back + 0.4, 0.4, 0.4);
  const grow = pr(t, W(3, 'grow') - 0.1, W(3, 'grow') + 0.5, 'power2.out') * (1 - pr(t, back + 0.1, back + 0.7));
  const mw = 42 * FIG.scale * z * (1 + 0.1 * work);
  const mh = 114 * FIG.scale * z;

  return (
    <AbsoluteFill style={{background: '#050706', overflow: 'hidden'}}>
      {bundleK < 1 ? (
        <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, filter: `brightness(${1 - 0.55 * fade(2, 7)}) blur(${(7 * fade(2.2, 9)).toFixed(2)}px)`, opacity: 1 - fade(7, 13)}}>
          <Defs />
          {z < 13 ? (
            <g transform={`translate(540 960) scale(${z}) translate(${-c.x} ${-c.y})`}>
              <Gym t={t} />
            </g>
          ) : null}
        </svg>
      ) : null}
      {muscleK > 0 && z < 75 ? (
        <Img src={staticFile('textures/muscle.webp')} style={{position: 'absolute', left: 540 + (target.x - c.x) * z - mw / 2, top: 960 + (target.y - c.y) * z - mh / 2, width: mw, height: mh, opacity: muscleK * (1 - fade(48, 75)), transform: 'rotate(-6deg)', filter: `brightness(${0.85 + 0.4 * work})`}} />
      ) : null}
      {z < 520 ? (
        <Texture src="bundle" aim={1131} scale={z / 80} k={bundleK * (1 - fade(330, 520))} sy={1 + 0.05 * tense} bright={0.95 + 0.12 * tense}>
          {[238, 560, 815, 1010, 1330, 1610].map((x, i) => (
            <Pull key={x} x={x} t={t} speed={0.75 + (i % 3) * 0.12} offset={(i * 0.37) % 1} k={tense * (0.6 + 0.4 * ((i * 7) % 3) / 2)} w={7} />
          ))}
        </Texture>
      ) : null}
      <Texture src="fibre" scale={z / 780} k={fibreK} sx={1 + 0.09 * grow} bright={0.95 + 0.12 * grow}>
        <Fibre t={t} />
      </Texture>

      <AbsoluteFill style={{background: 'linear-gradient(rgba(3,5,4,0.82) 8%, rgba(3,5,4,0.45) 22%, rgba(3,5,4,0) 34%, rgba(3,5,4,0) 70%, rgba(3,5,4,0.6) 100%)'}} />
      <Label text="MUSCLE FIBERS" x={250} y={1330} to={{x: 390, y: 1130}} k={env(t, dive1 + 1.15, dive2 + 0.12, 0.25, 0.12)} />
      <Label text="ONE FIBER" x={230} y={1330} to={{x: 400, y: 1130}} k={env(t, dive2 + 0.85, back - 0.05, 0.25, 0.12)} />
      <Captions t={t} />
      <div style={{position: 'absolute', left: 90, width: 900, top: 1484, textAlign: 'center', fontFamily: FONT, fontWeight: 600, fontSize: 30, color: 'rgba(255,255,255,0.75)', textShadow: '0 1px 8px #000', opacity: fade(20, 60)}}>Magnified illustration, not to scale</div>
      {samples === 1 ? <Sound /> : null}
    </AbsoluteFill>
  );
};

const Sound: React.FC = () => {
  const at = (s: number) => Math.max(0, Math.round(s * 30));
  const fx = (name: string, s: number, volume: number) => (
    <Sequence from={at(s)} layout="none"><Audio src={staticFile(`audio/reel-macro-test/${name}.wav`)} volume={volume} /></Sequence>
  );
  return (
    <>
      <Audio src={staticFile('audio/reel-macro-test/bed.wav')} />
      {fx('dive', dive1 + 0.05, 0.8)}
      {fx('dive', dive2 - 0.1, 0.7)}
      {fx('pull', back + 0.05, 0.8)}
      {T.lines.map((l) => (
        <Sequence key={l.id} from={at(l.start)} layout="none"><Audio src={staticFile(l.file)} /></Sequence>
      ))}
    </>
  );
};
