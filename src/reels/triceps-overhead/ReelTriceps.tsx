import React from 'react';
import {AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {ease} from '../../engine/timeline';
import {Mannequin2D, overheadPose, pushdownPose, solve, type P2, type Pose2D} from '../../mannequin2d/Mannequin2D';
import {env, isData, Leader, Logo, pr, reel, type TimedWord} from '../kit';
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
 * Absolute load was 34-39% lower in the overhead arm. The stretch
 * explanation is the authors' interpretation, hence "likely".
 */
const T = buildVoTimeline(vo as VoManifest, {start: 0.25, gap: 0.22, pauseAfter: {3: 0.25, 5: 0.35}});
const {S, word: W} = T;
const END = T.speechEnd + 0.35;
export const REEL_TRICEPS_SECONDS = Math.ceil((END + 3.1) * 10) / 10;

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
/** Words per line, per page, for every narration line. */
const PAGES: number[][][] = [
  [[1, 1], [2, 2], [1, 1]],
  [[2], [3], [2]],
  [[2, 1], [2], [2, 1], [1]],
  [[2, 1], [1, 1], [3], [3, 1]],
  [[3], [2, 1]],
  [[2], [1, 1], [2, 2]],
];
type Page = {rows: TimedWord[][]; start: number; end: number};
const pages: Page[] = T.lines.flatMap((l, li) => {
  let i = 0;
  const own = PAGES[li].map((rows) => rows.map((n) => l.words.slice(i, (i += n))));
  if (i !== l.words.length) throw new Error(`headline pages of line ${li + 1} cover ${i}/${l.words.length} words`);
  return own.map((rows) => ({rows, start: rows[0][0].start, end: 0}));
});
pages.forEach((p, i) => (p.end = pages[i + 1]?.start ?? END));

const Headline: React.FC<{t: number}> = ({t}) => {
  const p = pages.find((q) => t >= q.start - 0.05 && t < q.end - 0.05);
  if (!p) return null;
  return (
    <div style={{position: 'absolute', left: 40, right: 40, top: 200, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6}}>
      {p.rows.map((row, r) => (
        <div key={r} style={{display: 'flex', gap: 26}}>
          {row.map((w, i) => {
            const k = pr(t, w.start - 0.05, w.start + 0.13);
            const data = isData(w.text);
            return (
              <span
                key={i}
                style={{
                  fontFamily: reel.title,
                  fontWeight: 800,
                  fontSize: p.rows.length > 2 ? 92 : 112,
                  lineHeight: 1.04,
                  letterSpacing: '-0.01em',
                  textTransform: 'uppercase',
                  color: data ? reel.lime : reel.white,
                  opacity: k,
                  transform: `translateY(${(1 - k) * 22}px) scale(${0.92 + 0.08 * k})`,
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

const Tag: React.FC<{text: string; x: number; y: number; k: number}> = ({text, x, y, k}) => (
  <div style={{position: 'absolute', left: x, top: y, transform: 'translate(-50%, -50%)', opacity: k, padding: '9px 20px', border: '2px solid rgba(255,255,255,0.75)', borderRadius: 8, background: 'rgba(5,5,5,0.8)', color: '#fff', fontFamily: reel.title, fontWeight: 800, fontSize: 30, letterSpacing: '0.09em', whiteSpace: 'nowrap'}}>
    {text}
  </div>
);

/** Both bars share one scale, so their lengths compare honestly. */
const Growth: React.FC<{label: string; value: number; y: number; k: number}> = ({label, value, y, k}) => (
  <div style={{position: 'absolute', left: 90, top: y, width: 900, height: 56, opacity: Math.min(1, k * 4), display: 'flex', alignItems: 'center'}}>
    <div style={{width: 230, fontFamily: reel.title, fontWeight: 800, fontSize: 30, letterSpacing: '0.05em', color: '#fff'}}>{label}</div>
    <div style={{width: (value / 20) * 480 * k, height: 40, borderRadius: 6, background: reel.lime}} />
    <div style={{marginLeft: 20, fontFamily: reel.title, fontWeight: 800, fontSize: 58, color: reel.lime, letterSpacing: '-0.02em'}}>+{value}%</div>
  </div>
);

const small: React.CSSProperties = {position: 'absolute', left: 0, right: 0, textAlign: 'center', fontFamily: reel.body, fontWeight: 600};

export const ReelTriceps: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;

  // ── motion ──
  const closeUp = W(4, 'Arm') - 0.15;
  const wideAgain = S(5) - 0.2;
  const fA = flexAt(t + 0.1);
  // in the close-up the overhead arm sinks into the stretch and breathes there
  const hold = env(t, W(4, 'long') - 0.7, wideAgain + 0.4, 0.8, 0.7);
  const fB = flexAt(t + 0.1) * (1 - hold) + (92 + 5 * Math.sin((t - closeUp) * 2.4)) * hold;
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
    const right = [690, 790, 1.9, 1030];
    const rightIn = [690, 780, 2.05, 1030];
    return kf(t, [
      [0, wide[i]],
      [W(1, 'than') - 0.1, drift[i]],
      [W(1, 'than') + 0.45, left[i], ease('power3.inOut')],
      [W(2, 'One') - 0.2, leftIn[i]],
      [W(2, 'One') + 0.45, wide[i], ease('power3.inOut')],
      [closeUp, drift[i]],
      [closeUp + 0.75, right[i], ease('power3.inOut')],
      [wideAgain, rightIn[i]],
      [wideAgain + 0.6, wide[i], ease('power3.inOut')],
      [END, drift[i]],
    ]);
  };
  const [fx, fy, z, sy] = [cam(0), cam(1), cam(2), cam(3)];
  const project = (p: P2): P2 => ({x: 540 + (p.x - fx) * z, y: sy + (p.y - fy) * z});

  // ── overlays ──
  const wideK = 1 - Math.min(1, Math.max(0, (z - 1.06) / 0.25));
  const introK = pr(t, 0, 0.35);
  const outK = 1 - pr(t, END - 0.1, END + 0.35, 'power2.inOut');
  const weekK = env(t, W(2, 'One') + 0.25, S(3) + 0.1, 0.3, 0.25);
  const week = Math.round(kf(t, [[W(2, 'One') + 0.5, 1], [W(2, '12') - 0.05, 12, (x) => x]]));
  const barsK = env(t, S(3), closeUp + 0.2, 0.3, 0.3);
  const loadK = env(t, W(5, 'won'), S(6) + 0.1, 0.3, 0.3);
  const focus = env(t, W(4, 'long') - 0.2, wideAgain + 0.3, 0.4, 0.4);
  const studyK = env(t, S(2) + 0.2, closeUp, 0.4, 0.3);
  const act = (f: number) => 0.62 + 0.38 * (1 - f / 97);

  const sB = solve(poseB);
  // middle of the long head, on the triceps side of the upper arm
  const mid = project(toWorld(FIG.over, {x: (sB.shoulder.x + sB.near.elbow.x) / 2 + 28, y: (sB.shoulder.y + sB.near.elbow.y) / 2 + 6}));

  const world = (
    <g id="triceps-world">
      <Machine x={150} pulley={pulA} hand={handA} lift={liftA} plates={8} />
      <Machine x={946} pulley={pulB} hand={handB} lift={liftB} plates={5} />
      <g transform={`translate(${FIG.push} ${FLOOR}) scale(${-SCALE} ${SCALE})`}>
        <Mannequin2D pose={poseA} stretch={(fA / 97) * 0.45} activation={act(fA)} held={<Handle pose={poseA} />} />
      </g>
      <g transform={`translate(${FIG.over} ${FLOOR}) scale(${-SCALE} ${SCALE})`}>
        <Mannequin2D pose={poseB} stretch={0.35 + 0.65 * Math.min(1, fB / 92)} activation={Math.max(act(fB), hold)} longHead={focus} held={<Handle pose={poseB} />} />
      </g>
    </g>
  );

  return (
    <AbsoluteFill style={{background: reel.bg, overflow: 'hidden'}}>
      <AbsoluteFill style={{opacity: introK * outK}}>
        <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0}}>
          <defs>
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
          <g transform={`translate(540 ${sy}) scale(${z}) translate(${-fx} ${-fy})`}>
            <ellipse cx={FIG.push - 20} cy={960} rx={430} ry={560} fill="url(#spot)" opacity={0.8} />
            <ellipse cx={FIG.over + 20} cy={960} rx={430} ry={560} fill="url(#spot)" opacity={0.8} />
            <rect x={-600} y={FLOOR} width={2300} height={700} fill={reel.bg} />
            <ellipse cx={540} cy={FLOOR + 4} rx={560} ry={20} fill="#1C2027" />
            {world}
            <g mask="url(#reflect)">
              <use href="#triceps-world" transform={`translate(0 ${2 * FLOOR}) scale(1 -1)`} />
            </g>
          </g>
          <rect width={1080} height={640} fill="url(#topShade)" opacity={1 - wideK} />
        </svg>

        <Tag text="PUSHDOWN" x={project({x: 392, y: 0}).x} y={548} k={wideK} />
        <Tag text="OVERHEAD" x={project({x: 760, y: 0}).x} y={548} k={wideK} />

        {weekK > 0 ? (
          <div style={{...small, top: 1420, opacity: weekK, fontFamily: reel.title, fontWeight: 800, fontSize: 64, color: '#fff', letterSpacing: '0.04em'}}>
            WEEK <span style={{color: reel.lime, display: 'inline-block', width: 84, textAlign: 'left', fontVariantNumeric: 'tabular-nums'}}>{week}</span>
          </div>
        ) : null}

        {barsK > 0 ? (
          <div style={{position: 'absolute', inset: 0, opacity: barsK}}>
            <Growth label="PUSHDOWN" value={14} y={1376} k={pr(t, W(3, '14') - 0.05, W(3, '14') + 0.6)} />
            <Growth label="OVERHEAD" value={20} y={1444} k={pr(t, W(3, '20') - 0.05, W(3, '20') + 0.6)} />
          </div>
        ) : null}
        <div style={{...small, top: 1520, fontSize: 23, color: reel.dim, opacity: studyK * wideK}}>
          {barsK > 0.5 ? 'Whole triceps volume, MRI · Maeo et al., 2023' : '21 adults, 12 weeks · Maeo et al., 2023'}
        </div>

        <Leader from={mid} to={{x: 300, y: 1120}} side="left" tailLen={20} k={env(t, W(4, 'long'), wideAgain, 0.6, 0.25)} label={<>LONG<br />HEAD</>} size={60} />

        {loadK > 0 ? (
          <div style={{...small, top: 1396, opacity: loadK, fontFamily: reel.title, fontWeight: 800, fontSize: 54, color: '#fff'}}>
            OVERHEAD LOAD: <span style={{color: reel.lime}}>34–39%</span> LIGHTER
          </div>
        ) : null}

        <Headline t={t} />
        <div style={{...small, top: 118, fontSize: 24, letterSpacing: '0.26em', color: 'rgba(255,255,255,0.86)'}}>
          BODY EXPLAINED <span style={{color: reel.lime}}>#04</span>
        </div>
      </AbsoluteFill>

      <Logo x={540} y={880} k={pr(t, END + 0.2, END + 1.5, 'none')} scale={1} />
      <div style={{...small, top: 1180, fontSize: 40, letterSpacing: '0.14em', color: '#fff', opacity: pr(t, END + 1.2, END + 1.6)}}>FOLLOW FOR MORE</div>
      <ReelAudio />
    </AbsoluteFill>
  );
};

const ReelAudio: React.FC = () => {
  const {fps} = useVideoConfig();
  const f = (s: number) => Math.max(0, Math.round(s * fps));
  const sfx: [string, number, number][] = [
    ['hit', W(1, '40') - 0.02, 0.35],
    ['whoosh', W(1, 'than') - 0.05, 0.35],
    ['whoosh', W(2, 'One') - 0.15, 0.35],
    ['hit', W(2, '12'), 0.3],
    ['swish', W(3, '14') - 0.05, 0.35],
    ['hit', W(3, '20') - 0.02, 0.4],
    ['whoosh', W(4, 'Arm') - 0.1, 0.4],
    ['swish', W(4, 'long'), 0.3],
    ['whoosh', S(5) - 0.2, 0.35],
    ['swish', S(6) - 0.05, 0.3],
    ['sting', END + 0.25, 0.36],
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
