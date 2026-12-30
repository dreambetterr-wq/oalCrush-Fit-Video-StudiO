import React from 'react';
import {AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame} from 'remotion';
import {Gym} from '../../chest/Chest';
import {FreeBenchDefs} from '../../chest/FreeBench';
import {env, pr} from '../../kit';
import {LIME} from '../../macro-test/MacroTest';
import {Titles, w, type Title} from '../../titles';
import {buildVoTimeline, type VoManifest} from '../../voTimeline';
import {benchesAt} from '../Benches';
import {BarDefs, TXT} from '../Columns';
import {Arm, CYCLE, HALF, REP, repAt, Shot, SPOT, Whip, ZONES} from './View';
import vo from './vo.json';

/**
 * Science version of the curls reel. Kassiano et al. 2025, Int J Sports Med
 * (10.1055/a-2517-0509): 63 young women, 33 incline and 30 preacher, 8 weeks,
 * elbow flexor muscle thickness at a proximal, middle and distal site. The
 * percentages come from the brief. One exercise per group: the two together
 * were not tested.
 */
const PCT = [[11.2, 8.3], [8.6, 9.3], [6.4, 10.3]];
const REGION = ['UPPER', 'MIDDLE', 'LOWER'];
const LATIN = ['proximal', 'mid-arm', 'distal'];
const RED = '#FF3B3B';

const T = buildVoTimeline(vo as VoManifest, {start: 0.06, gap: 0.08, pauseAfter: {1: 0.12, 2: 0.45, 3: 0.4, 4: 0.15, 5: 0.12, 6: 0.3, 7: 0.4, 8: 0.85, 9: 0.45, 10: 0.35, 11: 0.2}});
const {S, word: W} = T;
const END = Math.ceil((T.speechEnd + 0.95) * 30) / 30;
export const SCIENCE_FRAMES = Math.round(END * 30);
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const frame = (s: number) => Math.round(s * 30) / 30;
const io = (t: number, a: number, b: number) => pr(t, a, b, 'power2.inOut');
const cut = {
  incline: frame(S(2) - 0.08),
  preacher: frame(S(3) - 0.1),
  anatomy: frame(S(4) - 0.1),
  study: frame(S(5) - 0.08),
  groups: W(5, 'one', 1) - 0.08,
  spots: frame(S(6) - 0.08),
  upper: S(7) - 0.12,
  middle: S(8) - 0.12,
  lower: S(9) - 0.12,
  pattern: frame(S(10) - 0.08),
  pick: frame(S(11) - 0.08),
  both: W(11, 'doing') - 0.06,
  send: frame(S(12) - 0.08),
};
const breathe = (t: number) => 0.5 + 0.5 * Math.sin(t * 2.1);

const Defs: React.FC = () => (
  <defs>
    <FreeBenchDefs />
    <BarDefs />
    <filter id="scGlow" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation={7} /></filter>
    <radialGradient id="scHalo"><stop offset="0" stopColor="#2F7A4B" stopOpacity="0.5" /><stop offset="1" stopColor="#2F7A4B" stopOpacity="0" /></radialGradient>
    <radialGradient id="scBack"><stop offset="0" stopColor="#1C4A2E" /><stop offset="1" stopColor="#07110B" /></radialGradient>
    <clipPath id="scLeft"><path d="M0 0 H600 L480 1920 H0 Z" /></clipPath>
    <clipPath id="scRight"><path d="M600 0 H1080 V1920 H480 Z" /></clipPath>
  </defs>
);
const Set: React.FC<{children: React.ReactNode; floor?: number; weights?: boolean}> = ({children, floor = 1520, weights = false}) => (
  <Gym floor={floor} dumbbells={weights}><Defs />{children}</Gym>
);
const pt = (p: [number, number]) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
/** a drawn line with a dark edge; k = how much of it is there */
const Line: React.FC<{a: [number, number]; b: [number, number]; k?: number; color?: string; dash?: boolean; wide?: number}> = ({a, b, k = 1, color = LIME, dash, wide = 7}) => {
  if (k <= 0) return null;
  const e: [number, number] = [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
  return (
    <g fill="none" strokeLinecap="round" strokeDasharray={dash ? '4 20' : undefined}>
      <path d={`M${pt(a)} L${pt(e)}`} stroke="#050706" strokeWidth={wide + 7} opacity={0.75} />
      <path d={`M${pt(a)} L${pt(e)}`} stroke={color} strokeWidth={wide} />
    </g>
  );
};
const Dot: React.FC<{at: [number, number]; k?: number; r?: number}> = ({at, k = 1, r = 13}) => (k <= 0 ? null : <g transform={`translate(${pt(at)}) scale(${k})`}><circle r={r + 5} fill="#050706" /><circle r={r} fill="#fff" /><circle r={r * 0.55} fill={LIME} /></g>);
/** text placed by its left edge, right edge or middle */
const Text: React.FC<{x: number; y: number; size: number; k?: number; color?: string; align?: 'left' | 'center' | 'right'; weight?: number; children: React.ReactNode}> = ({x, y, size, k = 1, color = '#fff', align = 'center', weight = 800, children}) => (
  k <= 0.01 ? null : <div style={{...TXT, left: align === 'left' ? x : align === 'center' ? x - 400 : x - 800, width: 800, textAlign: align, top: y, fontSize: size, fontWeight: weight, color, opacity: clamp(k * 1.6), transform: `translateY(${(1 - k) * 18}px)`}}>{children}</div>
);

// ── 1 and 12: split screen, one working arm on each side ────────────────
/** near: 0 whole body in each half, 1 close to the working arm; starts and ends on the same picture */
const Split: React.FC<{t: number; c: number; near: number; tease?: number}> = ({t, c, near, tease = 0}) => {
  const rep = repAt(c);
  const side = (ex: number) => {
    const yaw = lerp(ex ? 33 : 30, ex ? 26 : 34, 0.5 + 0.5 * Math.sin((2 * Math.PI * c) / CYCLE / 2 + Math.PI / 2));
    const s = benchesAt(yaw).spots(ex, 0.35);
    const close: [number, number] = ex ? [s.elbow.x - 10, s.elbow.y + 12] : [s.elbow.x - 14, s.elbow.y - 8];
    const wide: [number, number] = ex ? [-107, -240] : [20, -230];
    const n = near;
    return (
      <Shot ex={ex} rep={rep} yaw={yaw} glow={rep} breath={breathe(t)} look={[lerp(wide[0], close[0], n), lerp(wide[1], close[1], n)]} at={[lerp(ex ? 802 : 270, ex ? 800 : 268, n), 990]} z={lerp(0.86, ex ? 2.35 : 2.5, n) * (1 + 0.05 * tease)} />
    );
  };
  return (
    <Set>
      <g clipPath="url(#scLeft)">{side(0)}</g>
      <g clipPath="url(#scRight)"><rect x={440} y={0} width={640} height={1920} fill="#0B2416" opacity={0.55} />{side(1)}</g>
      <path d="M600 0 L480 1920" stroke="#050706" strokeWidth={22} />
      <path d="M600 0 L480 1920" stroke={LIME} strokeWidth={8} />
      <rect x={0} y={1290} width={1080} height={630} fill="url(#scFoot)" />
      <linearGradient id="scFoot" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#030504" stopOpacity="0" /><stop offset="0.28" stopColor="#030504" stopOpacity="0.88" /><stop offset="1" stopColor="#030504" stopOpacity="0.96" /></linearGradient>
      <linearGradient id="scHead" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#030504" stopOpacity="1" /><stop offset="0.8" stopColor="#030504" stopOpacity="0.92" /><stop offset="1" stopColor="#030504" stopOpacity="0" /></linearGradient>
      <rect x={0} y={0} width={1080} height={650} fill="url(#scHead)" />
    </Set>
  );
};
const SplitText: React.FC = () => (
  <>
    <Text x={262} y={1420} size={72}>INCLINE</Text>
    <Text x={778} y={1420} size={72}>PREACHER</Text>
  </>
);

// ── 2 and 3: where the arm is ───────────────────────────────────────────
const Position: React.FC<{t: number; ex: number; from: number; to: number}> = ({t, ex, from, to}) => {
  const k = clamp((t - from) / (to - from));
  // the arm is long while its place is explained, then one rep
  const word = ex ? W(3, 'rest') : W(2, 'hang');
  const start = word + 0.4;
  const c = t < start ? REP.up + REP.top + REP.down * clamp((t - from + 0.35) / (word - from + 0.2)) : t - start;
  const rep = t < start && t >= word - 0.02 ? 0 : repAt(c);
  const yaw = ex ? lerp(42, 27, k) : lerp(20, 34, k);
  const s = benchesAt(yaw).spots(ex, 0);
  const dive = ex ? pr(t, to - 0.28, to + 0.05, 'power2.in') : 0;
  const z = (ex ? 1.42 : 1.5) * (1 + 0.05 * k) * (1 + 1.6 * dive);
  const look: [number, number] = ex ? [lerp(-107, s.biceps.x, dive), lerp(-262, s.biceps.y, dive)] : [18, -235];
  const mark = pr(t, word - 0.1, word + 0.3, 'power2.out') * (1 - dive);
  const off = clamp(mark) * (1 - pr(t, to - 0.3, to - 0.05));
  return (
    <>
      <Set weights>
        <Shot ex={ex} rep={rep} yaw={yaw} tilt={lerp(17, 13, k)} glow={rep} breath={breathe(t)} look={look} at={[ex ? 540 : 520, 1010]} z={z}>
          {(p) => {
            // body line from hip to shoulder, arm line from shoulder to elbow (preacher) or hand (incline)
            const [hip, sh] = [p({x: s.hip.x + 40, y: s.hip.y - 10}), p(s.shoulder)];
            const end = p(ex ? s.elbow : {x: s.hand.x, y: s.hand.y - 26});
            const h = p(benchesAt(yaw).spots(ex, rep).hand);
            const trail = Array.from({length: 25}, (_, i) => p(benchesAt(yaw).spots(ex, (rep * i) / 24).hand));
            return (
              <>
                {rep > 0.02 && t >= start - 0.05 ? <><path d={`M${trail.map(pt).join('L')}`} fill="none" stroke={LIME} strokeWidth={9} strokeLinecap="round" opacity={0.85 * (1 - dive)} /><circle cx={h[0]} cy={h[1]} r={9} fill="#fff" opacity={1 - dive} /></> : null}
                <g opacity={off}>
                  <Line a={hip} b={sh} k={mark} color="#fff" dash />
                  <Line a={sh} b={end} k={mark} wide={9} />
                  <Dot at={sh} k={mark} />
                </g>
              </>
            );
          }}
        </Shot>
      </Set>
    </>
  );
};

// ── 4, 6, 7 to 9: one large arm, the camera travels along it ────────────
const armCam = (t: number) => {
  const go = (a: number, d = 0.6) => io(t, a, a + d);
  let c = [6, 100, 500, 985, lerp(3.1, 4.1, pr(t, cut.anatomy, cut.anatomy + 0.9, 'power3.out')) + 0.16 * clamp((t - cut.anatomy) / 4)];
  const to = (n: number[], k: number) => { c = c.map((v, i) => lerp(v, n[i], k)); };
  if (t >= cut.study) c = [6, 112, 400, 1000, lerp(4.2, 4.9, pr(t, cut.spots, cut.spots + 0.8, 'power3.out'))];
  to([6, 74, 282, 985, 5.3], go(cut.upper));
  to([6, 114, 282, 985, 5.3], go(cut.middle, 0.5));
  to([6, 156, 282, 985, 5.3], go(cut.lower));
  return {look: [c[0], c[1]] as [number, number], at: [c[2], c[3]] as [number, number], s: c[4]};
};
const ROUND = [
  {n: 7, at: cut.upper, grow: [W(7, 'incline'), W(7, 'against')], num: [W(7, 'eleven'), W(7, 'eight')], win: [1, 0]},
  {n: 8, at: cut.middle, grow: [W(8, 'middle') + 0.25, W(8, 'middle') + 0.35], num: [W(8, 'almost'), W(8, 'almost') + 0.12], win: [0, 0]},
  {n: 9, at: cut.lower, grow: [W(9, 'against'), W(9, 'preacher')], num: [W(9, 'six'), W(9, 'ten')], win: [0, 1]},
];
const roundOf = (t: number) => (t >= cut.lower ? 2 : t >= cut.middle ? 1 : 0);
const BARX = [650, 850];
const BASE = 1330;
const PX = 41; // px per percent, from zero
const BigArm: React.FC<{t: number; clean: boolean}> = ({t, clean}) => {
  const cam = armCam(t);
  const p = (x: number, y: number): [number, number] => [cam.at[0] + (x - cam.look[0]) * cam.s, cam.at[1] + (y - cam.look[1]) * cam.s];
  const results = t >= cut.upper;
  const anatomy = t < cut.study;
  const r = roundOf(t);
  const R = ROUND[r];
  const lit = [0, 1, 2].map((i) => (results ? io(t, ROUND[i].at + 0.3, ROUND[i].at + 0.75) * (i < 2 ? 1 - io(t, ROUND[i + 1].at, ROUND[i + 1].at + 0.3) : 1) : 0));
  // anatomy: a light runs from the shoulder to just below the elbow
  const run = pr(t, W(4, 'shoulder') - 0.05, W(4, 'below') + 0.1, 'power1.inOut');
  const name = pr(t, W(4, 'biceps') - 0.08, W(4, 'biceps') + 0.2, 'power2.out');
  const A: [number, number] = [2, 40];
  const B: [number, number] = [13, 206];
  const along = (u: number): [number, number] => [lerp(A[0], B[0], u) + 5 * Math.sin(Math.PI * u), lerp(A[1], B[1], u)];
  const scan = t < cut.spots ? 0 : clamp((t - cut.spots - 0.1) / 1.1);
  const spot = [0, 1, 2].map((i) => (t < cut.spots ? 0 : pr(t, W(6, 'three') - 0.05 + i * 0.16, W(6, 'three') + 0.2 + i * 0.16, 'back.out(1.6)')));
  const thick = t < cut.spots ? 0 : pr(t, W(6, 'thickness') - 0.05, W(6, 'thickness') + 0.35, 'power2.out');
  const panel = results ? pr(t, cut.upper + 0.1, cut.upper + 0.5) : 0;
  const winner = R.win[0] ? 0 : 1;
  const shown = results ? pr(t, R.grow[winner] - 0.15, R.grow[winner] + 0.2, 'back.out(1.4)') : 0;
  const lift = repAt(t - R.grow[winner] + 0.1);
  /** thickness marks: two ticks and a double arrow across the muscle */
  const Gauge: React.FC<{i: number; k: number; hot?: boolean}> = ({i, k, hot}) => {
    const y = SPOT[i];
    const [l, q] = [p(HALF[i][0] - 5, y), p(HALF[i][1] + 5, y)];
    const mid = (l[0] + q[0]) / 2;
    const half = ((q[0] - l[0]) / 2) * k;
    const col = hot === false ? '#fff' : LIME;
    const d = `M${mid - half} ${l[1]} H${mid + half} M${mid - half} ${l[1] - 26} v52 M${mid + half} ${l[1] - 26} v52`;
    return k <= 0.02 ? null : <g fill="none" strokeLinecap="round"><path d={d} stroke="#050706" strokeWidth={15} opacity={0.8} /><path d={d} stroke={col} strokeWidth={7} /></g>;
  };
  const inset = (x: number, ex: number, size: number, k: number) => {
    const s = benchesAt(30).spots(ex, 0.4);
    return (
      <g key={ex} transform={`translate(${x} 642) scale(${k})`}>
        <clipPath id={`in${ex}`}><circle r={size} /></clipPath>
        <circle r={size} fill="url(#scBack)" />
        <g clipPath={`url(#in${ex})`}><Shot ex={ex} rep={lift} yaw={30} glow={lift} look={[s.elbow.x - (ex ? 20 : 25), s.elbow.y - 25]} at={[0, 0]} z={size / 175} /></g>
        <circle r={size - 3} fill="none" stroke={LIME} strokeWidth={6} />
      </g>
    );
  };
  return (
    <>
      <Set>
        <ellipse cx={cam.at[0] + 40} cy={990} rx={620} ry={640} fill="url(#scHalo)" />
        <Arm id="big" {...cam} lit={lit} dim={results ? 0.75 : 0} skin={results ? 0.72 : anatomy ? 0.92 : 0.8}>
          {anatomy ? (
            // tendon to just below the elbow, then the light that runs along
            <path d="M11 188 C12 195 13 200 13.5 207" stroke="#E9DCD2" strokeWidth={5} strokeLinecap="round" fill="none" opacity={0.9 * run} />
          ) : null}
          {scan > 0 && scan < 1 && !results ? (
            <g opacity={Math.min(1, 8 * scan, 8 * (1 - scan))}>
              <path d={`M-130 ${lerp(0, 215, scan)} H130`} stroke={LIME} strokeWidth={5} opacity={0.8} filter="url(#scGlow)" />
              <path d={`M-130 ${lerp(0, 215, scan)} H130`} stroke="#D9FFB8" strokeWidth={1.3} />
            </g>
          ) : null}
        </Arm>
        {anatomy ? (
          <>
            {run > 0 ? <path d={`M${Array.from({length: 40}, (_, i) => pt(p(...along((run * i) / 39)))).join('L')}`} fill="none" stroke={LIME} strokeWidth={11} strokeLinecap="round" /> : null}
            <Dot at={p(...A)} k={pr(t, W(4, 'shoulder') - 0.1, W(4, 'shoulder') + 0.15, 'back.out(1.6)')} r={17} />
            <Dot at={p(...B)} k={pr(t, W(4, 'below') - 0.05, W(4, 'below') + 0.2, 'back.out(1.6)')} r={17} />
            {name > 0 ? <g opacity={1 - run * 0.0}><Line a={p(30, 112)} b={[p(30, 112)[0] + 150, p(30, 112)[1] - 60]} k={name} color="#fff" wide={5} /></g> : null}
          </>
        ) : null}
        {!anatomy && !results ? <><Gauge i={1} k={thick * (1 - spot[0])} />{[0, 1, 2].map((i) => <Gauge key={i} i={i} k={spot[i]} />)}</> : null}
        {results ? [0, 1, 2].map((i) => <Gauge key={i} i={i} k={lit[i] > 0.02 ? lit[i] : i === r ? 1 : 0} hot={false} />) : null}
        {results ? (
          <g opacity={panel}>
            {R.win[0] || R.win[1] ? inset(750, winner, 112, shown) : [0, 1].map((ex) => inset(BARX[ex], ex, 92, shown))}
            {BARX.map((x, i) => {
              const up = pr(t, R.grow[i], Math.max(R.grow[i] + 0.35, R.num[i] + 0.1), 'power2.out');
              const old = r > 0 ? 1 - pr(t, R.at, R.at + 0.22, 'power2.in') : 0;
              const h = PX * (old > 0 ? PCT[r - 1][i] * old : PCT[r][i] * up);
              const hot = old > 0 ? ROUND[r - 1].win[i] : R.win[i];
              return (
                <g key={x}>
                  {h > 0.5 ? <rect x={x - 66} y={BASE - h} width={132} height={h} fill={hot ? 'url(#barLime)' : 'url(#barGrey)'} /> : null}
                  <rect x={x - 88} y={BASE} width={176} height={5} rx={2.5} fill="#98A49E" />
                </g>
              );
            })}
          </g>
        ) : null}
      </Set>
      {clean ? null : (
        <>
          {anatomy ? (
            <>
              <Text x={p(30, 112)[0] + 165} y={p(30, 112)[1] - 100} size={76} align="left" k={name}>BICEPS</Text>
              <Text x={p(58, 40)[0] + 26} y={p(0, 34)[1]} size={50} align="left" color={LIME} k={pr(t, W(4, 'shoulder') - 0.1, W(4, 'shoulder') + 0.15)}>SHOULDER</Text>
              <Text x={p(48, 0)[0] + 16} y={p(0, 200)[1]} size={48} align="left" color={LIME} k={pr(t, W(4, 'below') - 0.05, W(4, 'below') + 0.2)}>BELOW ELBOW</Text>
            </>
          ) : null}
          {!anatomy && !results ? REGION.map((n, i) => (
            <React.Fragment key={n}>
              <Text x={690} y={p(0, SPOT[i])[1] - 58} size={76} align="left" k={spot[i]}>{n}</Text>
              <Text x={692} y={p(0, SPOT[i])[1] + 20} size={42} align="left" weight={600} color="#BFD0C5" k={spot[i]}>{LATIN[i]}</Text>
            </React.Fragment>
          )) : null}
          {results ? BARX.map((x, i) => (
            <React.Fragment key={x}>
              <Text x={x} y={BASE - PCT[r][i] * PX - 78} size={70} color={R.win[i] ? LIME : '#fff'} k={pr(t, R.num[i] - 0.05, R.num[i] + 0.18)}>+{PCT[r][i].toFixed(1)}%</Text>
              <Text x={x} y={BASE + 22} size={46} k={panel}>{['INCLINE', 'PREACHER'][i]}</Text>
            </React.Fragment>
          )) : null}
        </>
      )}
    </>
  );
};

// ── 5: 63 people, one exercise per group ────────────────────────────────
const Person: React.FC<{x: number; y: number; k: number}> = ({x, y, k}) => (
  <g transform={`translate(${x} ${y}) scale(${k})`} opacity={clamp(k * 1.5)}>
    <g fill="#E1E5EA">
      <circle cy={-31} r={10.5} />
      <path d="M-9 -18 H9 Q15 -18 16 -11 L17.5 9 Q17.5 12 15 12 Q12.5 12 12 9 L10.6 -5 L10 8 H-10 L-10.6 -5 L-12 9 Q-12.500 12 -15 12 Q-17.5 12 -17.500 9 L-16 -11 Q-15 -18 -9 -18 Z" />
      <path d="M-10 18 H-1 L-1.8 40 Q-5 43 -8.2 40 Z M10 18 H1 L1.8 40 Q5 43 8.2 40 Z" />
    </g>
    <path d="M-10.3 5 H10.3 L11 21 H1 L0 15 L-1 21 H-11 Z" fill="#4A545F" />
  </g>
);
const Study: React.FC<{t: number; clean: boolean}> = ({t, clean}) => {
  const go = io(t, cut.groups, cut.groups + 0.6);
  const zoom = 1 + 0.03 * clamp((t - cut.study) / 5);
  const weeks = W(5, 'eight') - 0.05;
  const rep = repAt(t - cut.groups + 0.1);
  const count = pr(t, cut.groups + 0.45, cut.groups + 0.7, 'power2.out');
  const show = pr(t, cut.groups + 0.25, cut.groups + 0.6, 'power2.out');
  return (
    <>
      <Set weights>
        <g transform={`translate(540 1000) scale(${zoom}) translate(-540 -1000)`}>
          {Array.from({length: 63}, (_, i) => {
            // 9 by 7 together, then 33 on the left and 30 on the right in rows of 6
            const [ax, ay] = [204 + (i % 9) * 84, 640 + Math.floor(i / 9) * 94];
            const g = i < 33 ? 0 : 1;
            const j = g ? i - 33 : i;
            const [bx, by] = [(g ? 620 : 130) + (j % 6) * 66, 600 + Math.floor(j / 6) * 82];
            const pop = pr(t, S(5) + 0.1 + i * 0.012, S(5) + 0.35 + i * 0.012, 'back.out(1.6)');
            return <Person key={i} x={lerp(ax, bx, go)} y={lerp(ay, by, go)} k={pop * lerp(1.04, 0.88, go)} />;
          })}
          {show > 0 ? [0, 1].map((ex) => <g key={ex} opacity={show}><Shot ex={ex} rep={rep} yaw={30} glow={rep} breath={breathe(t)} look={ex ? [-107, 45] : [15, 45]} at={[ex ? 785 : 295, 1424 + 40 * (1 - show)]} z={0.45} /></g>) : null}
        </g>
        {Array.from({length: 8}, (_, i) => {
          const k = pr(t, weeks + i * 0.07, weeks + 0.16 + i * 0.07, 'back.out(1.6)') * (1 - clamp(go * 4));
          return k > 0 ? <rect key={i} x={540 - 4 * 94 + i * 94 + 7} y={1330} width={80} height={80} rx={12} fill={LIME} transform={`translate(${540 - 4 * 94 + i * 94 + 47} 1370) scale(${k}) translate(${-(540 - 4 * 94 + i * 94 + 47)} -1370)`} /> : null;
        })}
      </Set>
      {clean ? null : [0, 1].map((ex) => <Text key={ex} x={ex ? 785 : 295} y={1092} size={62} k={count}><span style={{color: LIME}}>{ex ? 30 : 33}</span> {ex ? 'PREACHER' : 'INCLINE'}</Text>)}
      {clean ? null : Array.from({length: 8}, (_, i) => <Text key={i} x={540 - 4 * 94 + i * 94 + 47} y={1343} size={54} color="#0A120C" k={pr(t, weeks + 0.05 + i * 0.07, weeks + 0.18 + i * 0.07) * (1 - clamp(go * 4))}><span style={{textShadow: 'none'}}>{i + 1}</span></Text>)}
    </>
  );
};

// ── 10: all six numbers on two arms ─────────────────────────────────────
const Pattern: React.FC<{t: number; clean: boolean}> = ({t, clean}) => {
  const zoom = lerp(1.12, 1, pr(t, cut.pattern, cut.pattern + 0.6, 'power3.out'));
  const s = 3.05;
  const at = (i: number): [number, number] => [i ? 655 : 163, 985];
  const on = (i: number, j: number) => { const a = (i ? W(10, 'different') : W(10, 'two')) + j * 0.12; return io(t, a - 0.1, a + 0.3); };
  const best = [[1, 0, 0], [0, 0, 1]];
  return (
    <>
      <Set>
        <g transform={`translate(540 990) scale(${zoom}) translate(-540 -990)`}>
          {[0, 1].map((i) => (
            <g key={i}>
              <clipPath id={`pan${i}`}><rect x={i ? 552 : 60} y={560} width={468} height={800} rx={28} /></clipPath>
              <rect x={i ? 552 : 60} y={560} width={468} height={800} rx={28} fill="url(#scBack)" />
              <g clipPath={`url(#pan${i})`}>
                <Arm id={`pat${i}`} look={[6, 98]} at={at(i)} s={s} skin={0.85} dim={0.5} lit={[0, 1, 2].map((j) => on(i, j))} power={[0, 1, 2].map((j) => lerp(0.42, 1, (PCT[j][i] - 6.4) / 4.8))} />
              </g>
              <rect x={i ? 552 : 60} y={560} width={468} height={800} rx={28} fill="none" stroke={LIME} strokeWidth={5} />
            </g>
          ))}
        </g>
      </Set>
      {clean ? null : [0, 1].map((i) => (
        <React.Fragment key={i}>
          <Text x={i ? 786 : 294} y={1384} size={62}><span style={{color: LIME}}>{i + 1}</span> {['INCLINE', 'PREACHER'][i]}</Text>
          {[0, 1, 2].map((j) => <Text key={j} x={at(i)[0] + 142} y={at(i)[1] + (SPOT[j] - 98) * s - 32} size={58} align="left" color={best[i][j] ? LIME : '#fff'} k={on(i, j)}>+{PCT[j][i].toFixed(1)}%</Text>)}
        </React.Fragment>
      ))}
    </>
  );
};

// ── 11: what to do with it ──────────────────────────────────────────────
const Pick: React.FC<{t: number; clean: boolean}> = ({t, clean}) => {
  const rep = repAt(t - cut.pick + 0.2);
  const k = clamp((t - cut.pick) / 4.5);
  const come = (i: number) => pr(t, cut.pick + 0.1 + i * 0.35, cut.pick + 0.5 + i * 0.35, 'power3.out');
  const off = 1 - 0.55 * io(t, cut.both, cut.both + 0.3);
  const Y = [560, 1010];
  return (
    <>
      <Set>
        {[0, 1].map((ex) => {
          const s = benchesAt(lerp(28, 36, k)).spots(ex, 0.4);
          const m = come(ex);
          return (
            <g key={ex} transform={`translate(${(1 - m) * (ex ? 300 : -300)} 0)`} opacity={m} style={off < 0.999 ? {filter: `brightness(${off})`} : undefined}>
              <linearGradient id="pkTop" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#050B07" stopOpacity="0.95" /><stop offset="0.55" stopColor="#050B07" stopOpacity="0.8" /><stop offset="1" stopColor="#050B07" stopOpacity="0" /></linearGradient>
              <clipPath id={`pr${ex}`}><circle cx={765} cy={Y[ex] + 257} r={151} /></clipPath>
              <clipPath id={`pk${ex}`}><rect x={60} y={Y[ex]} width={880} height={430} rx={28} /></clipPath>
              <rect x={60} y={Y[ex]} width={880} height={430} rx={28} fill="url(#scBack)" />
              <g clipPath={`url(#pk${ex})`}>
                <Shot ex={ex} rep={rep} yaw={lerp(28, 36, k)} glow={rep} breath={breathe(t)} look={[s.elbow.x - (ex ? 30 : 60), s.elbow.y - 50]} at={[290, Y[ex] + 270]} z={1.0 * (1 + 0.06 * k)} />
                <rect x={60} y={Y[ex]} width={880} height={150} fill="url(#pkTop)" />
                <circle cx={765} cy={Y[ex] + 257} r={154} fill="url(#scBack)" />
                <g clipPath={`url(#pr${ex})`}><Arm id={`pk${ex}a`} look={[14, 104]} at={[765, Y[ex] + 257]} s={1.45} skin={0.9} dim={0.6} lit={ex ? [0, 0, io(t, cut.pick + 0.7, cut.pick + 1.2)] : [io(t, cut.pick + 0.4, cut.pick + 0.9), 0, 0]} /></g>
                <circle cx={765} cy={Y[ex] + 257} r={151} fill="none" stroke={LIME} strokeWidth={6} />
              </g>
              <rect x={60} y={Y[ex]} width={880} height={430} rx={28} fill="none" stroke={LIME} strokeWidth={5} />
              {/* arrow from the exercise to the region it favoured */}
              <path d={`M510 ${Y[ex] + 257} h62 m-26 -24 l28 24 l-28 24`} stroke={LIME} strokeWidth={10} fill="none" strokeLinecap="round" strokeLinejoin="round" opacity={come(ex)} />
            </g>
          );
        })}
      </Set>
      {clean ? null : [0, 1].map((ex) => <Text key={ex} x={92} y={Y[ex] + 26} size={58} align="left" k={come(ex) * (off < 0.9 ? 0.62 : 1)}>{ex ? 'PREACHER' : 'INCLINE'}</Text>)}
      {clean ? null : [0, 1].map((ex) => <Text key={ex} x={912} y={Y[ex] + 26} size={50} align="right" color={LIME} k={come(ex) * (off < 0.9 ? 0.62 : 1)}>{ex ? 'NEAR ELBOW' : 'UPPER ARM'}</Text>)}
    </>
  );
};

// ── text ────────────────────────────────────────────────────────────────
const OPEN = [[w('INCLINE', -1, LIME), w('OR', -1, LIME)], [w('PREACHER?', -1, LIME)]];
const loopAt = frame(T.speechEnd + 0.3);
const TITLES: Title[] = [
  {from: -1, to: W(1, 'they') - 0.06, size: 134, rows: OPEN},
  {from: W(1, 'they') - 0.06, to: cut.incline, size: 134, rows: [[w('NOT', W(1, "don't")), w('THE', W(1, "don't")), w('SAME', W(1, 'grow'))], [w('GROWTH', W(1, 'grow') + 0.1, LIME)]]},
  {from: cut.incline, to: cut.preacher, size: 134, rows: [[w('INCLINE', S(2))], [w('ARMS', W(2, 'arms'), LIME), w('BEHIND', W(2, 'behind'), LIME)]]},
  {from: cut.preacher, to: cut.anatomy, size: 134, rows: [[w('PREACHER', S(3))], [w('ARMS', W(3, 'arms'), LIME), w('IN', W(3, 'in'), LIME), w('FRONT', W(3, 'front'), LIME)]]},
  {from: cut.anatomy, to: cut.study, size: 134, rows: [[w('YOUR', S(4)), w('BICEPS', W(4, 'biceps'), LIME)]]},
  {from: cut.study, to: cut.groups, size: 134, rows: [[w('63', S(5)), w('WOMEN', S(5) + 0.1)], [w('8', W(5, 'eight'), LIME), w('WEEKS', W(5, 'weeks'), LIME)]]},
  {from: cut.groups, to: cut.spots, size: 134, rows: [[w('1', W(5, 'one', 1)), w('EXERCISE', W(5, 'exercise'))], [w('PER', W(5, 'per'), LIME), w('GROUP', W(5, 'group'), LIME)]]},
  {from: cut.spots, to: W(6, 'not') - 0.06, size: 134, rows: [[w('MUSCLE', S(6))], [w('THICKNESS', W(6, 'thickness'), LIME)]]},
  {from: W(6, 'not') - 0.06, to: W(6, 'at') - 0.04, size: 134, rows: [[w('NOT', W(6, 'not'), RED)], [w('ACTIVATION', W(6, 'activation'))]]},
  {from: W(6, 'at') - 0.04, to: cut.upper, size: 134, rows: [[w('3', W(6, 'three'), LIME), w('SPOTS', W(6, 'three'), LIME)]]},
  {from: cut.upper, to: cut.middle, size: 124, rows: [[w('UPPER', S(7)), w('ARM', W(7, 'arm'))], [w('INCLINE', W(7, 'incline'), LIME), w('MORE', W(7, 'more'), LIME)]]},
  {from: cut.middle, to: cut.lower, size: 124, rows: [[w('MIDDLE', S(8))], [w('ALMOST', W(8, 'almost'), LIME), w('THE', W(8, 'the'), LIME), w('SAME', W(8, 'same'), LIME)]]},
  {from: cut.lower, to: cut.pattern, size: 124, rows: [[w('NEAR', S(9)), w('THE', S(9)), w('ELBOW', W(9, 'elbow'))], [w('PREACHER', W(9, 'preacher'), LIME), w('MORE', W(9, 'more'), LIME)]]},
  {from: cut.pattern, to: cut.pick, size: 134, rows: [[w('SAME', S(10)), w('MUSCLE', W(10, 'muscle'))], [w('2', W(10, 'two'), LIME), w('PATTERNS', W(10, 'different'), LIME)]]},
  {from: cut.pick, to: cut.both, size: 134, rows: [[w('PICK', W(11, 'pick'))], [w('YOUR', W(11, 'area') - 0.1, LIME), w('AREA', W(11, 'area'), LIME)]]},
  {from: cut.both, to: cut.send, size: 134, rows: [[w('DOING', W(11, 'doing')), w('BOTH?', W(11, 'both'))], [w('NOT', W(11, 'not'), RED), w('TESTED', W(11, 'tested'), RED)]]},
  {from: cut.send, to: loopAt, size: 134, rows: [[w('SEND', S(12)), w('THIS', W(12, 'this'))], [w('TO', W(12, 'to')), w('A', W(12, 'the')), w('FRIEND', W(12, 'friend'), LIME)]]},
  {from: loopAt, to: 99, size: 134, rows: OPEN},
];
const WHIPS: {at: number; dir: [number, number]}[] = [{at: cut.incline, dir: [1, 0]}, {at: cut.preacher, dir: [1, 0]}, {at: cut.study, dir: [0, 1]}, {at: cut.spots, dir: [0, 1]}, {at: cut.pick, dir: [1, 0]}, {at: cut.send, dir: [0, 1]}];

/** the music only plays in the version with voice */
const Sound: React.FC<{clean: boolean}> = ({clean}) => {
  const fx = (name: string, s: number, volume = 1) => (
    <Sequence key={`${name}${s}`} from={Math.max(0, Math.round(s * 30))} layout="none"><Audio src={staticFile(`audio/reel-dropset/${name}.wav`)} volume={volume} /></Sequence>
  );
  return (
    <>
      {clean ? null : <Audio src={staticFile('audio/reel-curls-science/bed.wav')} />}
      {fx('hit', 0, 0.5)}
      {fx('strain', 0.1, 0.22)}
      {fx('hit', W(1, 'same'), 0.4)}
      {WHIPS.map((x) => fx('swish', x.at - 0.13, 0.5))}
      {fx('tick', W(2, 'hang'), 0.55)}
      {fx('tick', W(3, 'rest'), 0.55)}
      {fx('dive', cut.anatomy - 0.3, 0.6)}
      {fx('tick', W(4, 'biceps'), 0.5)}
      {fx('pull', W(4, 'shoulder'), 0.45)}
      {fx('pops', S(5) + 0.15, 0.45)}
      {Array.from({length: 8}, (_, i) => fx('tick', W(5, 'eight') - 0.05 + i * 0.07, 0.38))}
      {fx('pull', cut.spots + 0.1, 0.4)}
      {fx('hit', W(6, 'activation'), 0.45)}
      {[0, 1, 2].map((i) => fx('tick', W(6, 'three') + i * 0.16, 0.55))}
      {fx('dive', cut.upper - 0.1, 0.45)}
      {ROUND.flatMap((r, n) => {
        const i = r.win[0] ? 0 : 1;
        return [fx(n === 1 ? 'fill1' : 'fill2', r.grow[i], n === 1 ? 0.5 : 0.7), fx(n === 1 ? 'tick' : 'hit', r.num[i], 0.6), ...(n === 1 ? [] : [fx('fill1', r.grow[1 - i], 0.4), fx('tick', r.num[1 - i], 0.6)])];
      })}
      {[cut.middle, cut.lower, cut.pattern].map((s) => fx('swish', s - 0.08, 0.4))}
      {fx('ding', W(10, 'patterns'), 0.45)}
      {fx('tick', cut.pick + 0.5, 0.5)}
      {fx('tick', cut.pick + 0.85, 0.5)}
      {fx('hit', W(11, 'not'), 0.5)}
      {fx('send', W(12, 'send'), 0.7)}
    </>
  );
};

/** clean: no text, numbers, voice or music */
export const ScienceReel: React.FC<{clean?: boolean}> = ({clean = false}) => {
  const f = useCurrentFrame();
  const t = f / 30;
  const scene = () => {
    if (t < cut.incline) return <><Split t={t} c={t} near={1} tease={pr(t, 0, cut.incline, 'power1.inOut')} />{clean ? null : <SplitText />}</>;
    if (t < cut.preacher) return <Position t={t} ex={0} from={cut.incline} to={cut.preacher} />;
    if (t < cut.anatomy) return <Position t={t} ex={1} from={cut.preacher} to={cut.anatomy} />;
    if (t < cut.study) return <BigArm t={t} clean={clean} />;
    if (t < cut.spots) return <Study t={t} clean={clean} />;
    if (t < cut.pattern) return <BigArm t={t} clean={clean} />;
    if (t < cut.pick) return <Pattern t={t} clean={clean} />;
    if (t < cut.send) return <Pick t={t} clean={clean} />;
    return <><Split t={t} c={t - END} near={io(t, cut.send + 0.9, END - 0.35)} />{clean ? null : <SplitText />}</>;
  };
  const results = t >= cut.spots && t < cut.pick;
  return (
    <AbsoluteFill style={{background: '#050706', overflow: 'hidden'}}>
      {/* rebuilt for every frame, see Soreness.tsx */}
      <AbsoluteFill key={f} style={{willChange: 'transform'}}>
        <Whip t={t} cuts={WHIPS}>{scene()}</Whip>
        {clean ? null : <Titles t={t} list={TITLES} />}
        {clean ? null : <div style={{...TXT, left: 0, width: 1080, top: 1478, fontSize: 36, fontWeight: 600, color: '#DCE6E0', opacity: Math.max(env(t, cut.study, cut.send, 0.2, 0.15), 0)}}>{results && t < cut.pattern ? 'Kassiano et al., 2025 · elbow flexor thickness · spots illustrated' : 'Kassiano et al., 2025 · 63 young women · elbow flexors'}</div>}
      </AbsoluteFill>
      <Sound clean={clean} />
      {clean ? null : T.lines.map((l) => <Sequence key={l.file} from={Math.round(l.start * 30)} layout="none"><Audio src={staticFile(l.file)} /></Sequence>)}
    </AbsoluteFill>
  );
};
