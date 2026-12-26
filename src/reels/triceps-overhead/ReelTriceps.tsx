import React from 'react';
import {AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {ease} from '../../engine/timeline';
import {along, longHead, Mannequin2D, MannequinDefs, overheadPose, pushdownPose, solve, type P2, type Pose2D} from '../../mannequin2d/Mannequin2D';
import {env, isData, Logo, MARK_LIME, pr, reel, type TimedWord} from '../kit';
import {buildVoTimeline, kf, type VoManifest} from '../voTimeline';
import vo from './vo.json';

/**
 * GOALCRUSH FIT — Reel #04 "OVERHEAD vs PUSHDOWN" with the 2D mannequin.
 *
 * Only source: Maeo S, et al. Triceps brachii hypertrophy is substantially
 * greater after elbow extension training performed in the overhead versus
 * neutral arm position. Eur J Sport Sci 2023. doi:10.1080/17461391.2022.2100279
 * 21 adults, one arm per condition, 5x10 at 70% 1RM, 2x/week, 12 weeks.
 * Whole triceps volume (MRI): +19.9% overhead vs +13.9% neutral (1.4x).
 * 43% = 19.9 / 13.9 - 1: a relative difference, not percentage points. The stretch
 * explanation is the authors' interpretation, hence "likely". "Often grow
 * more" at long lengths follows the 2026 review doi:10.1055/a-2733-7605.
 * The muscle-length gauges come from the rig's geometry: no numbers shown.
 */
const T = buildVoTimeline(vo as VoManifest, {start: 0.25, gap: 0.22, pauseAfter: {1: 0.15, 3: 0.5, 6: 0.2}});
const {S, word: W} = T;
/** The question holds on screen after the voice, then the signature takes over. */
const END = T.speechEnd + 1.0;
export const REEL_TRICEPS_SECONDS = Math.ceil((END + 2.8) * 10) / 10;

const science = W(4, 'Overhead') - 0.15; // both upper bodies, x-ray on
const closeUp = S(6) - 0.2; // push in on the stretched arm
const wideAgain = S(7) - 0.2;
const FLOOR = 1325;
const SCALE = 0.82;
const FIG = {push: 392, over: 690};
const REP = 2.1;
const STEEL = '#59616C';

/** Elbow flexion through a rep: press, squeeze, slower return, stretch. */
const flexAt = (t: number) => {
  const u = ((t % REP) + REP) % REP;
  return kf(u, [[0, 90], [0.12, 90], [0.85, 4], [1.05, 4], [1.95, 90], [REP, 90]]);
};

const toWorld = (x0: number, p: P2): P2 => ({x: x0 - SCALE * p.x, y: FLOOR + SCALE * p.y});

/** Line-drawn cable tower with a pin-loaded stack. `lift` is in world units. */
const Machine: React.FC<{x: number; pulley: P2; hand: P2; lift: number; plates: number}> = ({x, pulley, hand, lift, plates}) => {
  const top = 640;
  const total = 11;
  const h = 25;
  const base = FLOOR - 18;
  const dir = pulley.x > x ? 1 : -1;
  return (
    <g fill="none" stroke={STEEL} strokeWidth={2.5} strokeLinejoin="round">
      <rect x={x - 62} y={top} width={124} height={24} rx={5} fill="#14171B" />
      <rect x={x - 56} y={top + 24} width={13} height={base - top - 24} fill="#0E1013" />
      <rect x={x + 43} y={top + 24} width={13} height={base - top - 24} fill="#0E1013" />
      <rect x={x - 76} y={base} width={152} height={18} rx={4} fill="#14171B" />
      <line x1={x} y1={top + 24} x2={x} y2={base - total * h - lift} stroke="#AEB6C0" />
      {Array.from({length: total}, (_, i) => {
        const moving = i < plates;
        return <rect key={i} x={x - 38} y={base - (total - i) * h - (moving ? lift : 0)} width={76} height={h - 4} rx={3} fill={moving ? '#39414C' : '#15181C'} stroke={moving ? '#9AA3AE' : '#3B424B'} />;
      })}
      <path d={`M${x + dir * 50} ${pulley.y - 14} L${pulley.x} ${pulley.y - 7} L${pulley.x} ${pulley.y + 7} L${x + dir * 50} ${pulley.y + 14} Z`} fill="#14171B" />
      <line x1={pulley.x} y1={pulley.y} x2={hand.x} y2={hand.y} stroke="#DDE2E8" strokeWidth={3.5} />
      <circle cx={pulley.x} cy={pulley.y} r={17} fill="#14171B" stroke="#AEB6C0" />
      <circle cx={pulley.x} cy={pulley.y} r={4} fill="#AEB6C0" stroke="none" />
    </g>
  );
};

const Handle: React.FC<{pose: Pose2D}> = ({pose}) => {
  const {near} = solve(pose);
  return (
    <g transform={`translate(${near.hand.x} ${near.hand.y}) rotate(${-near.foreDeg})`}>
      <rect x={-31} y={-9} width={62} height={15} rx={7} fill="#4A525D" stroke="#AEB6C0" strokeWidth={2} />
    </g>
  );
};

// ── kinetic headline: the narration itself, 1-2 lines per page ──────────
/** Words per line, per page. null = a fixed headline from FIXED. */
const PAGES: (number[][] | null)[] = [
  null,
  [[2, 1], [2, 2], [3], [1, 2]],
  null,
  [[2, 1], [1, 1], [2, 1], [2], [2, 2]],
  [[2, 1], [2, 1]],
  [[2, 1], [2, 1], [1, 2]],
  [[4, 2, 2]],
];
/** Whole sentence on screen at once. Line 3 leaves the numbers to the bars. */
const FIXED: Record<number, string[][]> = {
  0: [['Overhead', 'training'], ['produced', '~43%', 'greater'], ['triceps', 'growth!']],
  2: [['Measured'], ['triceps', 'growth']],
};
type Page = {fixed?: boolean; rows: TimedWord[][]; start: number; end: number};
const pages: Page[] = T.lines.flatMap((l, li) => {
  const plan = PAGES[li];
  if (!plan) {
    const start = li === 0 ? -1 : l.start; // the hook is there from frame 0
    return [{fixed: true, rows: FIXED[li].map((row) => row.map((text) => ({text, start, end: l.end}))), start, end: 0}];
  }
  let i = 0;
  const own = plan.map((rows) => rows.map((n) => l.words.slice(i, (i += n))));
  if (i !== l.words.length) throw new Error(`headline pages of line ${li + 1} cover ${i}/${l.words.length} words`);
  return own.map((rows): Page => ({rows, start: rows[0][0].start, end: 0}));
});
pages.forEach((p, i) => (p.end = pages[i + 1]?.start ?? END));

const Headline: React.FC<{t: number}> = ({t}) => {
  const p = pages.find((q) => t >= q.start - 0.05 && t < q.end - 0.05);
  if (!p) return null;
  return (
    <div style={{position: 'absolute', left: 40, right: 40, top: p.rows.length > 2 ? 182 : 200, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6}}>
      {p.rows.map((row, r) => (
        <div key={r} style={{display: 'flex', gap: 26}}>
          {row.map((w, i) => {
            const k = pr(t, w.start - 0.05, w.start + 0.13);
            const data = isData(w.text);
            const punch = data && p.fixed ? 0.1 * env(t, W(1, '43') - 0.05, W(1, '43') + 0.6, 0.12, 0.45) : 0;
            return (
              <span
                key={i}
                style={{
                  fontFamily: reel.title,
                  fontWeight: 800,
                  fontSize: p.start < 0 ? 72 : p.rows.length > 2 ? 80 : 112,
                  lineHeight: 1.04,
                  letterSpacing: '-0.01em',
                  textTransform: 'uppercase',
                  color: data ? reel.lime : reel.white,
                  textDecoration: w.text === 'YOU' ? 'underline' : 'none',
                  textDecorationThickness: 8,
                  textUnderlineOffset: 12,
                  opacity: k,
                  transform: `translateY(${(1 - k) * 22}px) scale(${0.92 + 0.08 * k + punch})`,
                  textShadow: '0 4px 26px rgba(0,0,0,0.95)',
                }}
              >
                {w.text.replace(/[.,]$/, '')}
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
};

const Tag: React.FC<{text: string; x: number; y: number; k: number; on: number}> = ({text, x, y, k, on}) => {
  const box: React.CSSProperties = {padding: '9px 20px', borderRadius: 8, fontFamily: reel.title, fontWeight: 800, fontSize: 32, letterSpacing: '0.05em', whiteSpace: 'nowrap'};
  return (
    <div style={{position: 'absolute', left: x, top: y, transform: `translate(-50%, -50%) scale(${1 + 0.05 * on})`, opacity: k}}>
      <div style={{...box, border: '2px solid rgba(255,255,255,0.75)', background: 'rgba(5,5,5,0.8)', color: '#fff'}}>{text}</div>
      {/* solid while this exercise is being named; wiped, so the text never fades */}
      <div style={{...box, position: 'absolute', inset: 0, border: '2px solid #fff', background: '#fff', color: '#050505', clipPath: `inset(0 ${(1 - on) * 100}% 0 0)`}}>{text}</div>
    </div>
  );
};

/** Both bars share one scale, so their lengths compare honestly. */
const Growth: React.FC<{label: string; value: number; y: number; k: number}> = ({label, value, y, k}) => (
  <div style={{position: 'absolute', left: 90, top: y, width: 900, height: 56, opacity: Math.min(1, k * 4), display: 'flex', alignItems: 'center'}}>
    <div style={{width: 230, fontFamily: reel.title, fontWeight: 800, fontSize: 30, letterSpacing: '0.05em', color: '#fff'}}>{label}</div>
    <div style={{width: (value / 20) * 480 * k, height: 40, borderRadius: 6, background: reel.lime}} />
    <div style={{marginLeft: 20, fontFamily: reel.title, fontWeight: 800, fontSize: 58, color: reel.lime, letterSpacing: '-0.02em'}}>+{value}%</div>
  </div>
);

const SCIENCE_GREEN = '#2FD27A';

/** Dimension line with end ticks. */
const Gauge: React.FC<{a: P2; b: P2; k: number}> = ({a, b, k}) => {
  if (k <= 0.001) return null;
  const d = Math.hypot(b.x - a.x, b.y - a.y);
  const nx = (-(b.y - a.y) / d) * 13;
  const ny = ((b.x - a.x) / d) * 13;
  const m = {x: (a.x + b.x) / 2, y: (a.y + b.y) / 2};
  const e = (p: P2) => ({x: m.x + (p.x - m.x) * k, y: m.y + (p.y - m.y) * k});
  const [p, q] = [e(a), e(b)];
  return (
    <path d={`M${p.x} ${p.y} L${q.x} ${q.y} M${p.x - nx} ${p.y - ny} L${p.x + nx} ${p.y + ny} M${q.x - nx} ${q.y - ny} L${q.x + nx} ${q.y + ny}`} stroke={SCIENCE_GREEN} strokeWidth={5} strokeLinecap="round" fill="none" opacity={Math.min(1, k * 2)} />
  );
};
const GaugeLabel: React.FC<{text: React.ReactNode; x: number; y: number; k: number; align: 'left' | 'right'}> = ({text, x, y, k, align}) => (
  <div style={{position: 'absolute', left: x, top: y, transform: `translate(${align === 'right' ? '-100%' : '0'}, -50%)`, opacity: k, fontFamily: reel.title, fontWeight: 800, fontSize: 38, color: '#fff', letterSpacing: '0.02em', lineHeight: 1.05, textAlign: align, whiteSpace: 'nowrap', textShadow: '0 2px 14px #000, 0 0 5px #000'}}>{text}</div>
);

/** Dim studio behind the stage. It moves slower than the stage (parallax). */
const Studio: React.FC<{fx: number; fy: number; z: number; sy: number}> = ({fx, fy, z, sy}) => {
  const d = 0.45;
  const zz = 1 + (z - 1) * d;
  return (
    <g transform={`translate(540 ${960 + (sy - 960) * d}) scale(${zz}) translate(${-(540 + (fx - 540) * d)} ${-(960 + (fy - 960) * d)})`}>
      <rect x={-500} y={560} width={2080} height={790} fill="#0A0C0F" />
      <g stroke="#171B20" strokeWidth={3}>
        {Array.from({length: 13}, (_, i) => <line key={i} x1={-420 + i * 160} y1={560} x2={-420 + i * 160} y2={1350} />)}
        <line x1={-500} y1={800} x2={1580} y2={800} />
      </g>
      <rect x={-500} y={540} width={2080} height={420} fill="url(#wallFade)" />
      {[300, 780].map((x) => (
        <g key={x}>
          <rect x={x - 120} y={548} width={240} height={7} rx={3} fill="#AAB8CC" opacity={0.35} />
          <path d={`M${x - 120} 555 L${x + 120} 555 L${x + 290} 1340 L${x - 290} 1340 Z`} fill="url(#beam)" />
        </g>
      ))}
    </g>
  );
};

/** Closing signature: the mark draws in while the studio is still fading. */
const Signature: React.FC<{t: number}> = ({t}) => {
  const line = pr(t, END + 1.1, END + 1.6, 'power3.inOut');
  const follow = pr(t, END + 1.25, END + 1.65);
  const settle = 1 + 0.025 * pr(t, END + 0.3, REEL_TRICEPS_SECONDS, 'none');
  return (
    <AbsoluteFill style={{transform: `scale(${settle})`, opacity: pr(t, END + 0.3, END + 0.7, 'power2.inOut')}}>
      <Logo x={540} y={870} k={pr(t, END + 0.15, END + 1.25, 'none')} />
      <div style={{position: 'absolute', left: 540 - 130 * line, width: 260 * line, top: 1128, height: 4, borderRadius: 2, background: MARK_LIME}} />
      <div style={{...small, top: 1164, fontSize: 38, letterSpacing: '0.14em', color: '#fff', opacity: follow, transform: `translateY(${(1 - follow) * 14}px)`}}>FOLLOW FOR MORE</div>
    </AbsoluteFill>
  );
};

const small: React.CSSProperties = {position: 'absolute', left: 0, right: 0, textAlign: 'center', fontFamily: reel.body, fontWeight: 600};

export const ReelTriceps: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;

  // ── motion ──
  const rep = flexAt(t + 0.1);
  // both arms stop at the SAME elbow angle, so only the shoulder differs
  const hold = env(t, science + 0.1, wideAgain + 0.5, 0.9, 0.8);
  const fA = rep * (1 - hold) + 90 * hold;
  const breathe = 5 * Math.sin((t - closeUp) * 2.4) * env(t, closeUp + 0.4, wideAgain + 0.2, 0.6, 0.4);
  const fB = rep * (1 - hold) + (90 + breathe) * hold;
  const poseA = pushdownPose(fA);
  const poseB = overheadPose(fB);
  const handA = toWorld(FIG.push, solve(poseA).near.hand);
  const handB = toWorld(FIG.over, solve(poseB).near.hand);
  const pulA = {x: 236, y: 700};
  const pulB = {x: 872, y: 905};
  const dist = (a: P2, b: P2) => Math.hypot(a.x - b.x, a.y - b.y);
  const restA = dist(pulA, toWorld(FIG.push, solve(pushdownPose(97)).near.hand));
  const restB = dist(pulB, toWorld(FIG.over, solve(overheadPose(97)).near.hand));
  const liftA = Math.max(0, dist(pulA, handA) - restA);
  const liftB = Math.max(0, dist(pulB, handB) - restB);

  // ── camera: [focus x, focus y, zoom, screen y of the focus] ──
  const cam = (i: 0 | 1 | 2 | 3) => {
    const wide = [540, 960, 1, 960];
    const drift = [540, 960, 1.045, 960];
    const left = [350, 900, 1.62, 1010];
    const leftIn = [350, 890, 1.72, 1010];
    const both = [536, 850, 1.5, 985];
    const bothIn = [536, 846, 1.58, 985];
    const right = [672, 800, 2.0, 1030];
    const rightIn = [672, 792, 2.14, 1030];
    const inOut = ease('power3.inOut');
    return kf(t, [
      [0, wide[i]],
      [W(2, 'with') - 0.1, drift[i]],
      [W(2, 'with') + 0.5, left[i], inOut],
      [W(2, 'One') - 0.2, leftIn[i]],
      [W(2, 'One') + 0.45, wide[i], inOut],
      [science, drift[i]],
      [science + 0.8, both[i], inOut],
      [closeUp, bothIn[i]],
      [closeUp + 0.75, right[i], inOut],
      [wideAgain, rightIn[i]],
      [wideAgain + 0.65, wide[i], inOut],
      [END + 0.8, drift[i]],
    ]);
  };
  const [fx, fy, z, sy] = [cam(0), cam(1), cam(2), cam(3)];
  const project = (p: P2): P2 => ({x: 540 + (p.x - fx) * z, y: sy + (p.y - fy) * z});

  // ── overlays ──
  const wideK = 1 - Math.min(1, Math.max(0, (z - 1.06) / 0.25));
  const introK = 1; // first frame doubles as the cover
  const outK = 1 - pr(t, END, END + 0.55, 'power2.inOut');
  const weekK = env(t, W(2, 'One') + 0.25, S(3) + 0.1, 0.3, 0.25);
  const week = Math.round(kf(t, [[W(2, 'One') + 0.5, 1], [W(2, '12') - 0.05, 12, (x) => x]]));
  const barsK = env(t, S(3), science + 0.2, 0.3, 0.3);

  const relK = pr(t, W(3, '19') + 0.75, W(3, '19') + 1.15);
  const xray = env(t, science + 0.35, wideAgain + 0.35, 0.55, 0.5);
  const green = env(t, W(4, 'triceps') - 0.1, wideAgain + 0.35, 0.4, 0.5);
  const studyK = env(t, -1, END, 0.5, 0.3);
  const act = (f: number) => 0.72 + 0.28 * (1 - f / 97);

  // muscle-length gauge: attachment to attachment, set off to the triceps side
  const gauge = (pose: Pose2D, x0: number, off: number) => {
    const {origin, insertion} = longHead(pose);
    const deg = Math.atan2(insertion.x - origin.x, insertion.y - origin.y) * (180 / Math.PI);
    const len = Math.hypot(insertion.x - origin.x, insertion.y - origin.y);
    return {a: project(toWorld(x0, along(origin, deg, 0, off))), b: project(toWorld(x0, along(origin, deg, len, off)))};
  };
  const gA = gauge(poseA, FIG.push, -46);
  const gB = gauge(poseB, FIG.over, -50);
  const gaugeOut = env(t, 0, wideAgain, 0.1, 0.3);
  const kGA = pr(t, W(5, 'down') - 0.05, W(5, 'down') + 0.5) * env(t, 0, closeUp + 0.25, 0.1, 0.3);
  const kGB = pr(t, W(5, 'overhead') - 0.05, W(5, 'overhead') + 0.5) * gaugeOut;
  const nameK = env(t, W(4, 'triceps'), S(5) + 0.1, 0.35, 0.3);
  // shoulder angle: arc from the trunk line to the upper arm
  const arcK = pr(t, science + 0.9, science + 1.7, 'power2.inOut') * env(t, 0, S(5) + 0.05, 0.1, 0.3);
  const arc = (pose: Pose2D, x0: number) => {
    const c = solve(pose).shoulder;
    const from = -pose.lean;
    const to = from + (pose.nearArm.upper - from) * arcK;
    const n = 40;
    const at = (deg: number, len: number) => project(toWorld(x0, along(c, deg, len)));
    const d = Array.from({length: n + 1}, (_, i) => at(from + ((to - from) * i) / n, 88)).map((q, i) => `${i ? 'L' : 'M'}${q.x} ${q.y}`).join('');
    const [a, b, e] = [at(from, 0), at(from, 150), at(to, 112)];
    return {d: `${d} M${a.x} ${a.y} L${e.x} ${e.y}`, trunk: `M${a.x} ${a.y} L${b.x} ${b.y}`, c: a};
  };
  const [aA, aB] = [arc(poseA, FIG.push), arc(poseB, FIG.over)];

  const world = (
    <g id="triceps-world">
      <Machine x={150} pulley={pulA} hand={handA} lift={liftA} plates={8} />
      <Machine x={946} pulley={pulB} hand={handB} lift={liftB} plates={5} />
      <g transform={`translate(${FIG.push} ${FLOOR}) scale(${-SCALE} ${SCALE})`}>
<Mannequin2D pose={poseA} activation={act(fA)} longHeadK={green} xray={xray} held={<Handle pose={poseA} />} />
      </g>
      <g transform={`translate(${FIG.over} ${FLOOR}) scale(${-SCALE} ${SCALE})`}>
<Mannequin2D pose={poseB} activation={act(fB)} longHeadK={green} xray={xray} held={<Handle pose={poseB} />} />
      </g>
    </g>
  );

  return (
    <AbsoluteFill style={{background: reel.bg, overflow: 'hidden'}}>
      <AbsoluteFill style={{opacity: introK * outK}}>
        <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0}}>
          <defs>
            <MannequinDefs />
            <filter id="soft" x="-50%" y="-200%" width="200%" height="500%">
              <feGaussianBlur stdDeviation={9} />
            </filter>
            <linearGradient id="wallFade" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={reel.bg} />
              <stop offset="1" stopColor={reel.bg} stopOpacity={0} />
            </linearGradient>
            <linearGradient id="beam" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#C9D6EA" stopOpacity={0.13} />
              <stop offset="1" stopColor="#C9D6EA" stopOpacity={0} />
            </linearGradient>
            <radialGradient id="spot">
              <stop offset="0" stopColor="#2A303A" />
              <stop offset="0.55" stopColor="#13161B" />
              <stop offset="1" stopColor="#050505" stopOpacity={0} />
            </radialGradient>
            <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#fff" stopOpacity={0.2} />
              <stop offset="1" stopColor="#fff" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="topShade" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={reel.bg} stopOpacity={0.96} />
              <stop offset="0.68" stopColor={reel.bg} stopOpacity={0.72} />
              <stop offset="1" stopColor={reel.bg} stopOpacity={0} />
            </linearGradient>
            <mask id="reflect" maskUnits="userSpaceOnUse" x={-600} y={FLOOR} width={2300} height={300}>
              <rect x={-600} y={FLOOR} width={2300} height={300} fill="url(#fade)" />
            </mask>
          </defs>
          <Studio fx={fx} fy={fy} z={z} sy={sy} />
          <g transform={`translate(540 ${sy}) scale(${z}) translate(${-fx} ${-fy})`}>
            <ellipse cx={FIG.push - 20} cy={960} rx={430} ry={560} fill="url(#spot)" opacity={0.8} />
            <ellipse cx={FIG.over + 20} cy={960} rx={430} ry={560} fill="url(#spot)" opacity={0.8} />
            <rect x={-600} y={FLOOR} width={2300} height={700} fill={reel.bg} />
            <ellipse cx={540} cy={FLOOR + 4} rx={560} ry={20} fill="#1C2027" />
            {/* contact shadows */}
            <g fill="#000" filter="url(#soft)">
              <ellipse cx={150} cy={FLOOR + 3} rx={96} ry={9} />
              <ellipse cx={946} cy={FLOOR + 3} rx={96} ry={9} />
              <ellipse cx={FIG.push - 16} cy={FLOOR + 2} rx={66} ry={9} />
              <ellipse cx={FIG.over + 50} cy={FLOOR + 2} rx={58} ry={9} />
              <ellipse cx={FIG.over - 98} cy={FLOOR + 2} rx={52} ry={8} />
            </g>
            {world}
            <g mask="url(#reflect)">
              <use href="#triceps-world" transform={`translate(0 ${2 * FLOOR}) scale(1 -1)`} />
            </g>
          </g>
          <rect width={1080} height={640} fill="url(#topShade)" opacity={1 - wideK} />
          {arcK > 0
            ? [aA, aB].map((q, i) => (
                <g key={i} fill="none" stroke="#fff" strokeWidth={4.5} strokeLinecap="round" opacity={Math.min(1, arcK * 3)}>
                  <path d={q.trunk} strokeDasharray="4 11" />
                  <path d={q.d} />
                  <circle cx={q.c.x} cy={q.c.y} r={7} fill="#fff" stroke="none" />
                </g>
              ))
            : null}
          <Gauge {...gA} k={kGA} />
          <Gauge {...gB} k={kGB} />
        </svg>

        <Tag text="PUSHDOWN" x={project({x: 372, y: 0}).x} y={552} k={wideK} on={env(t, W(3, 'pushdown') - 0.05, W(3, 'overhead') - 0.1, 0.2, 0.2)} />
        <Tag text="OVERHEAD EXTENSION" x={project({x: 748, y: 0}).x} y={552} k={wideK} on={Math.max(env(t, 0.25, W(1, 'built'), 0.2, 0.3), env(t, W(3, 'overhead') - 0.05, science, 0.2, 0.2))} />

        {weekK > 0 ? (
          <div style={{...small, top: 1420, opacity: weekK, fontFamily: reel.title, fontWeight: 800, fontSize: 64, color: '#fff', letterSpacing: '0.04em'}}>
            WEEK <span style={{color: reel.lime, display: 'inline-block', width: 84, textAlign: 'left', fontVariantNumeric: 'tabular-nums'}}>{week}</span>
          </div>
        ) : null}

        {barsK > 0 ? (
          <div style={{position: 'absolute', inset: 0, opacity: barsK}}>
            <Growth label="PUSHDOWN" value={13.9} y={1350} k={pr(t, W(3, '13') - 0.05, W(3, '13') + 0.6)} />
            <Growth label="OVERHEAD" value={19.9} y={1412} k={pr(t, W(3, '19') - 0.05, W(3, '19') + 0.6)} />
            <div style={{...small, top: 1476, fontFamily: reel.title, fontWeight: 800, fontSize: 44, color: '#fff', opacity: relK, transform: `translateY(${(1 - relK) * 14}px)`}}>
              <span style={{color: reel.lime}}>~43%</span> GREATER MEASURED GROWTH
            </div>
          </div>
        ) : null}
        <div style={{...small, top: t > S(3) - 0.05 && t < science + 0.8 ? 1540 : 1516, fontSize: 26, lineHeight: 1.35, color: 'rgba(255,255,255,0.74)', opacity: studyK * wideK}}>
          {t < S(2) - 0.05 ? 'Triceps growth vs pushdowns · 12-week study · Maeo et al., 2023' : t < S(3) - 0.05 ? '21 adults, 12 weeks · Maeo et al., 2023' : t < science + 0.8 ? 'Study average, whole triceps (MRI) · Maeo et al., 2023 · Results vary' : 'Study averages (Maeo et al., 2023) · Individual results vary'}
        </div>
        <div style={{...small, top: 1500, fontSize: 28, color: 'rgba(255,255,255,0.8)', textShadow: '0 2px 12px #000, 0 0 4px #000', opacity: env(t, W(5, 'down'), wideAgain, 0.3, 0.3)}}>{t < closeUp ? 'Illustration · same elbow angle' : 'Illustration'}</div>

        <GaugeLabel text={<>SHOULDER<br />NEUTRAL</>} x={aA.c.x + 66} y={aA.c.y + 150} k={arcK} align="left" />
        <GaugeLabel text={<>SHOULDER<br />FLEXED</>} x={aB.c.x - 128} y={aB.c.y - 40} k={arcK} align="right" />
        <GaugeLabel text="SHORTER" x={gA.a.x + 26} y={(gA.a.y + gA.b.y) / 2 + 16} k={kGA} align="left" />
        <GaugeLabel text="LONGER" x={Math.min(gB.a.x, gB.b.x) - 26} y={(gB.a.y + gB.b.y) / 2 - 16} k={kGB} align="right" />
        <div style={{...small, top: 1380, opacity: nameK, fontFamily: reel.title, fontWeight: 800, fontSize: 60, color: '#fff', textShadow: '0 3px 18px #000, 0 0 6px #000'}}>
          TRICEPS <span style={{color: SCIENCE_GREEN}}>LONG HEAD</span>
        </div>

        <Headline t={t} />
        <div style={{...small, top: 118, fontSize: 24, letterSpacing: '0.26em', color: 'rgba(255,255,255,0.86)'}}>
          BODY EXPLAINED <span style={{color: reel.lime}}>#04</span>
        </div>
      </AbsoluteFill>

      <Signature t={t} />
      <ReelAudio />
    </AbsoluteFill>
  );
};

const ReelAudio: React.FC = () => {
  const {fps} = useVideoConfig();
  const f = (s: number) => Math.max(0, Math.round(s * fps));
  const sfx: [string, number, number][] = [
    ['hit', W(1, '43') - 0.02, 0.35],
    ['whoosh', W(2, 'with') - 0.05, 0.35],
    ['whoosh', W(2, 'One') - 0.15, 0.35],
    ['hit', W(2, '12'), 0.3],
    ['swish', W(3, '13') - 0.05, 0.35],
    ['hit', W(3, '19') - 0.02, 0.4],
    ['whoosh', science, 0.38],
    ['swish', W(5, 'down') - 0.05, 0.3],
    ['swish', W(5, 'overhead') - 0.05, 0.3],
    ['whoosh', closeUp, 0.35],
    ['whoosh', wideAgain, 0.35],
    ['tick', W(3, '19') + 0.8, 0.3],
    ['swish', science + 0.9, 0.3],
    ['riser', S(7) - 0.95, 0.22],
    ['hit', W(7, 'YOU') - 0.02, 0.32],
    ['sting', END + 0.2, 0.36],
  ];
  const music = (frame: number) => {
    const s = frame / fps;
    return kf(s, [[T.speechEnd, 0.126], [T.speechEnd + 0.4, 0.2], [REEL_TRICEPS_SECONDS - 1, 0.2], [REEL_TRICEPS_SECONDS, 0]]);
  };
  return (
    <>
      <Audio src={staticFile('audio/reel-1230/music.wav')} volume={music} />
      {T.lines.map((l) => (
        <Sequence key={l.id} from={f(l.start)} layout="none">
          <Audio src={staticFile(l.file)} />
        </Sequence>
      ))}
      {sfx.map(([name, at, vol], i) => (
        <Sequence key={i} from={f(at)} layout="none">
          <Audio src={staticFile(`audio/reel-1230/${name}.wav`)} volume={vol} />
        </Sequence>
      ))}
    </>
  );
};
