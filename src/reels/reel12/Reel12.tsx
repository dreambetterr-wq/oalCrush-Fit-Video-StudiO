/**
 * Reel #12 — "The Stanford Sigh" (cyclic sighing), 1080×1920, 30 fps, 30 s, seamless loop.
 * Format: a breath curve scrolls right → left at constant speed, a dot rides it at the centre, the count
 * sits under the dot, our watercolor lungs grow on the inhales and shrink on the exhale. Everything is
 * driven by breath.ts (one timeline). Text ≥ 42 px (source line 28 px at 84 %), x < 950, y < 1536.
 */
import React from 'react';
import {AbsoluteFill, Audio, Img, staticFile, useCurrentFrame} from 'remotion';
import {countAt, FPS, level, phaseAt, REST, SECONDS, segments, type Kind} from './breath';

const W = 1080;
const CX = 540;
const C = {
  bg: '#F6F3EC',
  green: '#2E8B1F',
  lime: '#B5FF3A',
  ink: '#0A2417',
  inkDim: 'rgba(10,36,23,0.62)',
  future: 'rgba(10,36,23,0.22)',
  serif: '"Fraunces", Georgia, serif',
  sans: '"Poppins", "Inter", sans-serif',
};

// ── motion system (motion-design skill): decelerate in (8 f), accelerate out (6 f) ──
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const lin = (t: number, a: number, b: number) => clamp01((t - a) / Math.max(1e-4, b - a));
const bez = (x1: number, y1: number, x2: number, y2: number) => {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let s = x;
    for (let i = 0; i < 8; i++) {
      const e = ((ax * s + bx) * s + cx) * s - x;
      const d = (3 * ax * s + 2 * bx) * s + cx;
      if (Math.abs(e) < 1e-5 || Math.abs(d) < 1e-6) break;
      s -= e / d;
    }
    return ((ay * s + by) * s + cy) * s;
  };
};
const EMPH = bez(0.05, 0.7, 0.1, 1);
const ACC = bez(0.3, 0, 1, 1);
const IN_D = 8 / FPS;
const OUT_D = 6 / FPS;
const beat = (t: number, a: number, b: number) => (t < a || t >= b ? 0 : Math.min(EMPH(lin(t, a, a + IN_D)), 1 - ACC(lin(t, b - OUT_D, b))));

// ── curve geometry ──
const PX = 115; // px per second (constant scroll)
const Y0 = 770; // 0 % (empty lungs)
const H = 290; // 0 → 100 %
const yAt = (tau: number) => Y0 - H * level(tau);
const LABEL: Partial<Record<Kind, string>> = {in1: 'in', in2: '+ in', out: 'out'};

const Curve: React.FC<{t: number}> = ({t}) => {
  const pts: [number, number][] = [];
  for (let x = -12; x <= W + 12; x += 3) pts.push([x, yAt(t + (x - CX) / PX)]);
  const past = pts.filter(([x]) => x <= CX).concat([[CX, yAt(t)]]);
  const fut = [[CX, yAt(t)] as [number, number]].concat(pts.filter(([x]) => x > CX));
  const d = (p: [number, number][]) => p.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const fill = `${d(past)} L${CX} ${Y0 + 60} L${past[0][0]} ${Y0 + 60} Z`;
  const tA = t - CX / PX, tB = t + (W - CX) / PX;
  const labels = segments(tA - 1, tB + 1)
    .filter((s) => LABEL[s.kind])
    .map((s) => {
      // place the label on the steepest/most readable point: the segment's middle
      const tm = (s.start + s.end) / 2;
      const x = CX + (tm - t) * PX;
      const y = yAt(tm);
      const dy = (yAt(tm + 0.05) - yAt(tm - 0.05)) / (0.1 * PX);
      const ang = (Math.atan(dy) * 180) / Math.PI;
      const done = tm <= t;
      return {key: `${s.kind}${s.start.toFixed(2)}`, x, y, ang, done, text: LABEL[s.kind]!};
    });
  return (
    <svg width={W} height={1920} style={{position: 'absolute', inset: 0}}>
      <defs>
        <linearGradient id="edge" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.08" stopColor="#fff" stopOpacity="1" />
          <stop offset={820 / W} stopColor="#fff" stopOpacity="1" />
          <stop offset={940 / W} stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <mask id="edges">
          <rect x={0} y={0} width={W} height={1920} fill="url(#edge)" />
        </mask>
        <linearGradient id="under" x1="0" x2="0" y1={(Y0 - H) / 1920} y2={(Y0 + 60) / 1920} gradientUnits="objectBoundingBox">
          <stop offset="0" stopColor={C.lime} stopOpacity="0.32" />
          <stop offset="1" stopColor={C.lime} stopOpacity="0" />
        </linearGradient>
        <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="9" />
        </filter>
      </defs>
      <g mask="url(#edges)">
        <path d={fill} fill="url(#under)" />
        <path d={d(fut)} fill="none" stroke={C.future} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
        <path d={d(past)} fill="none" stroke={C.lime} strokeWidth={16} strokeOpacity={0.55} filter="url(#glow)" strokeLinecap="round" />
        <path d={d(past)} fill="none" stroke={C.green} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />
        {labels.map((l) => (
          <text
            key={l.key}
            x={0}
            y={0}
            transform={`translate(${l.x.toFixed(1)} ${l.y.toFixed(1)}) rotate(${l.ang.toFixed(1)}) translate(0 -30)`}
            textAnchor="middle"
            style={{font: `600 44px ${C.sans}`, fill: l.done ? C.green : C.inkDim}}
          >
            {l.text}
          </text>
        ))}
      </g>
    </svg>
  );
};

const Dot: React.FC<{t: number}> = ({t}) => {
  const y = yAt(t);
  const lv = level(t);
  return (
    <svg width={W} height={1920} style={{position: 'absolute', inset: 0}}>
      <defs>
        <radialGradient id="dg">
          <stop offset="0" stopColor={C.lime} stopOpacity="0.85" />
          <stop offset="1" stopColor={C.lime} stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx={CX} cy={y} r={52 + 14 * lv} fill="url(#dg)" opacity={0.55 + 0.45 * lv} />
      <circle cx={CX} cy={y} r={23} fill={C.green} stroke="#ffffff" strokeWidth={7} />
    </svg>
  );
};

const Count: React.FC<{t: number}> = ({t}) => {
  const c = countAt(t);
  if (!c) return null;
  const k = lin(t, c.at, c.at + 0.25);
  // the last number of each exhale fades just before the next round (and before the loop point)
  const tail = c.phase.kind === 'out' && c.n === 6 ? 1 - ACC(lin(t, c.phase.end - 0.4, c.phase.end - 0.12)) : 1;
  const o = (0.55 + 0.45 * EMPH(clamp01(k * 3))) * tail; // visible on the very frame its second starts
  if (o <= 0.001) return null;
  return (
    <div style={{position: 'absolute', left: CX, top: yAt(t) + 82, transform: `translate(-50%, -50%) scale(${1.22 - 0.22 * EMPH(k)})`, opacity: o, font: `700 78px/1 ${C.sans}`, color: C.green, textShadow: '0 0 18px rgba(181,255,58,0.6)'}}>
      {c.n}
    </div>
  );
};

// the lungs scale from their top (the trachea stays put); at 1.08 they still end above the instruction text
const LUNGS_W = 480;
const LUNGS_CY = 1097;
const IMG = 1254; // lungs-transparent.png is 1254 × 1254; particle paths are in its pixels
const easeIO = (k: number) => 0.5 - 0.5 * Math.cos(Math.PI * clamp01(k));

/** lung state from the same phase timeline: scale 0.80 (empty) → 1.00 (inhale 1) → 1.08 (top-up) → 0.80 */
export const lungState = (t: number) => {
  const p = phaseAt(t);
  let s = 0.8, peak = 0;
  if (p.kind === 'in1') s = 0.8 + 0.2 * easeIO(p.r / 2);
  else if (p.kind === 'in2') (s = 1 + 0.08 * easeIO(p.r - 2)), (peak = easeIO(p.r - 2));
  else if (p.kind === 'out') {
    const k = easeIO((p.r - 3) / 6);
    s = 1.08 - 0.28 * k;
    peak = 1 - easeIO(Math.min(1, ((p.r - 3) / 6) * 3)); // the brightness peak settles early in the exhale
  }
  const full = (s - 0.8) / 0.28; // 0 empty … 1 full
  const back = clamp01((s - 0.8) / 0.2); // colour fully back at 1.00
  return {
    sx: s,
    sy: s - 0.02 * (1 - full), // empty: the diaphragm pushes up, a bit more squeeze vertically (0.78)
    saturate: 0.65 + 0.35 * back,
    bright: 0.9 + 0.1 * back + 0.08 * peak,
    grey: 0.18 * (1 - back),
    glow: full,
  };
};

// particle paths (image px): down the trachea, split at the carina, out along the bronchi into each lung
const TOP: [number, number] = [626, -40];
const CARINA: [number, number] = [626, 470];
const TIPS: [number, number][] = [
  [330, 420], [270, 640], [380, 820], [250, 900], [440, 610], [330, 1040], [470, 960],
  [920, 420], [980, 640], [860, 820], [1000, 900], [800, 610], [920, 1040], [780, 960],
];
const rnd = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const pathFor = (i: number): [number, number][] => {
  const tip = TIPS[i % TIPS.length];
  const left = tip[0] < 626;
  const jx = (rnd(i + 3) - 0.5) * 40;
  const root: [number, number] = [left ? 560 : 692, 545];
  return [[TOP[0] + jx, TOP[1] - 60], [CARINA[0] + jx * 0.6, CARINA[1]], root, [tip[0] + (rnd(i + 7) - 0.5) * 60, tip[1] + (rnd(i + 9) - 0.5) * 60]];
};
const along = (pts: [number, number][], k: number): [number, number] => {
  const seg = pts.slice(1).map((q, i) => Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]));
  let d = clamp01(k) * seg.reduce((a, b) => a + b, 0);
  for (let i = 0; i < seg.length; i++) {
    if (d <= seg[i] || i === seg.length - 1) {
      const f = seg[i] ? Math.min(1, d / seg[i]) : 0;
      return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f];
    }
    d -= seg[i];
  }
  return pts[pts.length - 1];
};
type Spark = {x: number; y: number; r: number; o: number; out: boolean};
/** deterministic particles for any t: inhale air flows in (bright), exhale air flows out (soft, grey) */
const sparks = (t: number): Spark[] => {
  const res: Spark[] = [];
  const base = t - (((t % SECONDS) + SECONDS) % SECONDS);
  for (const b of [base - SECONDS, base]) {
    for (let r = 0; r < 3; r++) {
      const s = b + REST + r * 9;
      const emit = (t0: number, i: number, dur: number, out: boolean) => {
        const k = (t - t0) / dur;
        if (k < 0 || k > 1) return;
        const pts = pathFor(i);
        const [x, y] = along(out ? [...pts].reverse().concat([[pts[0][0], pts[0][1] - 160]]) : pts, easeIO(k));
        const o = Math.min(1, k / 0.15) * (1 - clamp01((k - 0.7) / 0.3));
        res.push({x, y, r: out ? 9 + 6 * rnd(i) : 10 + 9 * rnd(i), o: o * (out ? 0.8 : 0.95), out});
      };
      // inhale 1: steady stream (2 s), inhale 2: a short extra burst (1 s)
      for (let i = 0; i < 26; i++) emit(s + (i / 26) * 1.9, r * 100 + i, 1.25, false);
      for (let i = 0; i < 18; i++) emit(s + 2 + (i / 18) * 0.8, r * 100 + 40 + i, 1.0, false);
      // exhale: air leaves up the trachea, thinning out over the first 4.5 s
      for (let i = 0; i < 22; i++) emit(s + 3 + Math.pow(i / 22, 1.4) * 4.3, r * 100 + 70 + i, 1.5, true);
    }
  }
  return res;
};

const Lungs: React.FC<{t: number}> = ({t}) => {
  const st = lungState(t);
  const sp = sparks(t);
  return (
    <>
      {/* the green glow behind the lungs: gone when empty, strongest at the top */}
      <div style={{position: 'absolute', left: CX, top: LUNGS_CY, width: 780, height: 780, transform: `translate(-50%, -50%) scale(${0.7 + 0.35 * st.glow})`, borderRadius: '50%', opacity: st.glow, background: 'radial-gradient(circle, rgba(181,255,58,0.34) 0%, rgba(46,139,31,0.15) 42%, rgba(246,243,236,0) 68%)'}} />
      <div style={{position: 'absolute', left: CX - LUNGS_W / 2, top: LUNGS_CY - LUNGS_W / 2, width: LUNGS_W, height: LUNGS_W, transform: `scale(${st.sx}, ${st.sy})`, transformOrigin: '50% 12%'}}>
        <Img src={staticFile('reel-12/lungs.png')} style={{position: 'absolute', inset: 0, width: LUNGS_W, height: LUNGS_W, filter: `saturate(${st.saturate.toFixed(3)}) brightness(${st.bright.toFixed(3)}) grayscale(${st.grey.toFixed(3)})`}} />
        <svg viewBox={`0 0 ${IMG} ${IMG}`} width={LUNGS_W} height={LUNGS_W} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
          <defs>
            <radialGradient id="air-in">
              <stop offset="0" stopColor="#ffffff" stopOpacity="1" />
              <stop offset="0.45" stopColor={C.lime} stopOpacity="0.75" />
              <stop offset="1" stopColor={C.lime} stopOpacity="0" />
            </radialGradient>
            <radialGradient id="air-out">
              <stop offset="0" stopColor="#ffffff" stopOpacity="0.9" />
              <stop offset="0.45" stopColor="#a9b1a6" stopOpacity="0.7" />
              <stop offset="1" stopColor="#8f998c" stopOpacity="0" />
            </radialGradient>
          </defs>
          {sp.map((p, i) => (
            <circle key={i} cx={p.x} cy={p.y} r={p.r * 2.2} fill={`url(#${p.out ? 'air-out' : 'air-in'})`} opacity={p.o} />
          ))}
        </svg>
      </div>
    </>
  );
};

const TEXT: Record<Kind, [string, string]> = {
  rest: ['Stressed?', 'Breathe with the dot 👇'],
  in1: ['breathe in', 'through your nose'],
  in2: ['breathe in again', 'fill your lungs'],
  out: ['breathe out slowly', 'through your mouth'],
};
const Instruction: React.FC<{t: number}> = ({t}) => {
  // each text leads its phase by IN_D, so it is fully on screen the moment the phase starts (and the hook
  // comes back by itself in the last IN_D of the loop)
  const p = phaseAt(t + IN_D);
  const k = beat(t, p.start - IN_D, p.end - IN_D);
  const block = (kind: Kind, kk: number) =>
    kk <= 0.001 ? null : (
      <div key={kind} style={{position: 'absolute', left: CX - 410, width: 820, top: 1404, textAlign: 'center', opacity: kk, transform: `translateY(${(1 - kk) * 16}px)`}}>
        <div style={{font: `700 ${kind === 'rest' ? 64 : 62}px/1.1 ${C.sans}`, color: kind === 'rest' ? C.ink : C.green}}>{TEXT[kind][0]}</div>
        <div style={{marginTop: 10, font: `${kind === 'rest' ? 700 : 500} ${kind === 'rest' ? 54 : 44}px/1.1 ${C.sans}`, color: kind === 'rest' ? C.ink : C.inkDim}}>
          {kind === 'rest' ? (
            <>
              Breathe with the dot <span style={{fontFamily: '"Noto Color Emoji"'}}>👇</span>
            </>
          ) : (
            TEXT[kind][1]
          )}
        </div>
      </div>
    );
  return (
    <>
      {block(p.kind, k)}
    </>
  );
};

const Title: React.FC = () => (
  <div style={{position: 'absolute', left: CX - 410, width: 820, top: 150, textAlign: 'center', color: C.ink}}>
    <div style={{font: `600 88px/1.05 ${C.serif}`, letterSpacing: -1, whiteSpace: 'nowrap'}}>The Stanford Sigh</div>
    <div style={{marginTop: 22, font: `500 46px/1.1 ${C.sans}`, color: C.inkDim}}>2 breaths in · 1 long breath out</div>
  </div>
);

export const Reel12: React.FC<{cover?: boolean; sound?: boolean}> = ({cover = false, sound = true}) => {
  const frame = useCurrentFrame();
  const t = cover ? REST + 3 : frame / FPS; // cover: the top of the breath (lungs biggest)
  return (
    <AbsoluteFill style={{background: `radial-gradient(ellipse at 50% 45%, #FBF9F3 0%, ${C.bg} 55%, #EFEADF 100%)`, overflow: 'hidden'}}>
      <Title />
      <Lungs t={t} />
      <Curve t={t} />
      <Dot t={t} />
      {cover ? null : <Count t={t} />}
      {cover ? null : <Instruction t={t} />}
      <div style={{position: 'absolute', left: 60, width: 890, top: 1596, textAlign: 'center', font: `500 28px/1.2 ${C.sans}`, color: C.inkDim}}>
        Cyclic sighing · Balban et al., Cell Reports Medicine 2023
      </div>
      {sound && !cover ? <Audio src={staticFile('audio/reel-12/breath.wav')} /> : null}
    </AbsoluteFill>
  );
};
export const REEL12_SECONDS = SECONDS;
