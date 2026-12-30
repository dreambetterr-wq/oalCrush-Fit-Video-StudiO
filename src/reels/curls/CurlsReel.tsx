import React from 'react';
import {AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame} from 'remotion';
import {Gym} from '../chest/Chest';
import {FreeBenchDefs} from '../chest/FreeBench';
import {Lock, TubeDefs} from '../dropset/DropSet';
import {env, pr} from '../kit';
import {LIME} from '../macro-test/MacroTest';
import {Titles, w, type Title} from '../titles';
import {buildVoTimeline, type VoManifest} from '../voTimeline';
import {ArmCircle} from './ArmFront';
import {BarDefs, Bars, BarText, COL, Exercises, Labels, RING, Source, TXT, ZoneText} from './Columns';
import vo from './vo.json';

/**
 * "Incline or preacher curl?" Kassiano et al. 2025, Int J Sports Med
 * (10.1055/a-2517-0509): 63 young women, 33 incline and 30 preacher, twice a
 * week for 8 weeks, elbow flexor thickness by ultrasound at three sites.
 * Abstract: more growth near the shoulder with incline (+0.08 cm, 95% CI 0.02
 * to 0.13), more near the elbow with preacher (+0.10 cm, 0.04 to 0.15). The
 * percentages come from the brief.
 */
const T = buildVoTimeline(vo as VoManifest, {start: 0.06, gap: 0.1, pauseAfter: {1: 0.35, 2: 0.5, 3: 0.35, 4: 0.9, 5: 0.8, 6: 0.8, 7: 0.75}});
const {S, word: W} = T;
const END = Math.ceil((T.speechEnd + 0.9) * 30) / 30;
export const CURLS_FRAMES = Math.round(END * 30);
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const frame = (s: number) => Math.round(s * 30) / 30;
const cut = {
  lock: W(1, 'lock') - 0.05,
  study: frame(S(2) - 0.08),
  one: frame(S(3) - 0.05),
  two: W(3, 'group', 1) - 0.08,
  scan: frame(S(4) - 0.08),
  high: frame(S(5) - 0.08),
  low: frame(S(6) - 0.08),
  whole: S(7) - 0.1,
  send: frame(S(8) - 0.08),
};
/** 2 s up, 2 s down; the last scene runs into the pose of frame 0 */
const CYCLE = 4;
const repOf = (t: number) => { const c = t < cut.send ? t : t - END + 10 * CYCLE; return 0.5 - 0.5 * Math.cos((2 * Math.PI * c) / CYCLE); };

/** 1 = the named group, -1 = the other one, 0 = nobody is named */
const focus = (i: number, t: number) => {
  const move = (a: number) => pr(t, a, a + 0.28, 'power2.inOut');
  let v = lerp(0, i === 0 ? 1 : -1, move(cut.one));
  v = lerp(v, i === 1 ? 1 : -1, move(cut.two));
  return lerp(v, 0, move(cut.scan));
};
const ROUNDS = [
  {n: 5, from: cut.high, to: cut.low, values: [11.2, 8.3] as [number, number], win: 0, grow: [W(5, 'incline'), W(5, 'against')], at: [W(5, 'eleven'), W(5, 'eight')]},
  {n: 6, from: cut.low, to: cut.whole + 0.4, values: [6.4, 10.3] as [number, number], win: 1, grow: [W(6, 'against'), W(6, 'preacher')], at: [W(6, 'six'), W(6, 'ten')]},
];
const roundAt = (t: number) => ROUNDS.find((r) => t >= r.from && t < r.to);
/** light in the zone that grew more: arm 1 upper, arm 2 lower */
const glow = {
  upper: (t: number) => pr(t, W(5, 'incline'), W(5, 'incline') + 0.55, 'power2.inOut') * (1 - pr(t, cut.low, cut.low + 0.3, 'power2.inOut')),
  lower: (t: number) => pr(t, W(6, 'preacher'), W(6, 'preacher') + 0.55, 'power2.inOut'),
};

/** scan line down the arm, in arm units */
const ScanLine: React.FC<{k: number}> = ({k}) => {
  if (k <= 0 || k >= 1) return null;
  const y = lerp(-22, 214, k);
  return (
    <g opacity={Math.min(1, 8 * k, 8 * (1 - k))}>
      <rect x={-130} y={y - 44} width={260} height={44} fill="url(#cuTrail)" />
      <path d={`M-130 ${y} H130`} stroke={LIME} strokeWidth={14} opacity={0.9} filter="url(#cuGlow)" />
      <path d={`M-130 ${y} H130`} stroke="#D9FFB8" strokeWidth={4.5} />
    </g>
  );
};
const Defs: React.FC = () => (
  <defs>
    <TubeDefs />
    <FreeBenchDefs />
    <BarDefs />
    <linearGradient id="cuTrail" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={LIME} stopOpacity="0" /><stop offset="1" stopColor={LIME} stopOpacity="0.7" /></linearGradient>
    <filter id="cuGlow" x="-10%" y="-900%" width="120%" height="1900%"><feGaussianBlur stdDeviation={4} /></filter>
  </defs>
);
const Columns: React.FC<{t: number; clean: boolean}> = ({t, clean}) => {
  const rep = repOf(t);
  const r = roundAt(t);
  const last = t >= cut.low && t < cut.low + 0.3 ? 1 - pr(t, cut.low, cut.low + 0.2, 'power2.in') : 0;
  // the exercises stay until a winner is named, and come back for the second question
  const out = (a: number) => pr(t, a - 0.32, a + 0.02, 'power2.inOut');
  const gone = t < cut.send ? out(W(5, 'incline')) * (1 - pr(t, cut.low, cut.low + 0.3, 'power2.inOut')) + out(W(6, 'preacher')) : 0;
  const scan = clamp((t - (S(4) + 0.3)) / 2.1);
  const f = [focus(0, t), focus(1, t)];
  const size = f.map((v) => 1 + 0.08 * Math.max(0, v));
  const bright = f.map((v) => 1 + 0.65 * Math.min(0, v));
  const grow = r ? r.grow.map((g, i) => pr(t, g, Math.max(g + 0.35, r.at[i] + 0.1), 'power2.out')) as [number, number] : null;
  const show = r ? r.at.map((a) => pr(t, a - 0.05, a + 0.18, 'back.out(1.8)')) as [number, number] : null;
  const lit = {upper: t < cut.send ? glow.upper(t) : 0, lower: t < cut.send ? glow.lower(t) : 0};
  return (
    <>
      <Gym floor={1520} dumbbells={false}>
        <Defs />
        <rect x={0} y={400} width={1080} height={760} fill="url(#cuBack)" />
        {gone < 1 ? COL.map((x, i) => (
          <g key={x} opacity={1 - gone} style={bright[i] < 0.999 ? {filter: `brightness(${bright[i]})`} : undefined} transform={`translate(${x} 1060) scale(${size[i] * (1 - 0.12 * gone)}) translate(${-x} -1060)`}>
            <Exercises rep={rep} only={i} />
          </g>
        )) : null}
        {last > 0 ? <Bars values={ROUNDS[0].values} win={0} grow={[last, last]} /> : null}
        {r && grow && gone > 0 ? <g opacity={clamp(gone * 2 - 1)}><Bars values={r.values} win={r.win} grow={grow} /></g> : null}
        {COL.map((x, i) => {
          const snap = t < cut.study ? pr(t, cut.lock + i * 0.16, cut.lock + 0.22 + i * 0.16, 'back.out(1.8)') : 0;
          const close = 0.34 * (1 - pr(t, cut.lock + 0.24 + i * 0.16, cut.lock + 0.42 + i * 0.16, 'power2.in'));
          const b = bright[i] * (1 - 0.5 * clamp(snap));
          return (
            <g key={x} transform={`translate(${x} ${RING.y}) scale(${size[i]})`}>
              <g style={b < 0.999 ? {filter: `brightness(${b})`} : undefined}>
                <ArmCircle id={`arm${i}`} x={0} y={0} r={RING.r} upper={i === 0 ? lit.upper : 0} lower={i === 1 ? lit.lower : 0}><ScanLine k={scan} /></ArmCircle>
              </g>
              {snap > 0 ? <g transform={`translate(0 -14) scale(${0.95 * snap})`} opacity={clamp(snap * 2)}><Lock t={0} x={0} y={0} open={close} seed={0} /></g> : null}
            </g>
          );
        })}
      </Gym>
      {clean ? null : (
        <>
          <Labels size={size} opacity={bright} />
          {/* hidden behind the locks */}
          {t >= cut.lock && t < cut.study ? null : <ZoneText upper={lit.upper} lower={lit.lower} size={size} opacity={bright} />}
          {r && show ? <BarText values={r.values} win={r.win} show={show} /> : null}
        </>
      )}
    </>
  );
};

/** one large arm: both zones light up */
const BIG = {x: 510, y: 960, r: 410};
const Whole: React.FC<{t: number; clean: boolean}> = ({t, clean}) => {
  const pop = pr(t, cut.whole, cut.whole + 0.35, 'power3.out');
  const up = pr(t, W(7, 'do') - 0.05, W(7, 'do') + 0.35, 'power2.inOut');
  const low = pr(t, W(7, 'both') - 0.05, W(7, 'both') + 0.4, 'power2.inOut');
  return (
    <AbsoluteFill style={{opacity: clamp(pop * 1.5)}}>
      <Gym floor={1520} dumbbells={false}>
        <Defs />
        <ArmCircle id="big" x={BIG.x} y={BIG.y} r={BIG.r * (0.8 + 0.2 * pop)} ring={6} upper={up} lower={low} />
      </Gym>
      {clean ? null : (['UPPER', 'LOWER'] as const).map((n, j) => <div key={n} style={{...TXT, left: BIG.x + 165, top: 862 + j * 190, fontSize: 72, color: [up, low][j] > 0.5 ? LIME : '#E8EFEA'}}>{n}</div>)}
    </AbsoluteFill>
  );
};

// ── text ────────────────────────────────────────────────────────────────
const OPEN = [[w('INCLINE', -1, LIME), w('OR', -1, LIME)], [w('PREACHER?', -1, LIME)]];
const loopAt = frame(T.speechEnd + 0.35);
const TITLES: Title[] = [
  {from: -1, to: cut.study, size: 134, rows: OPEN},
  {from: cut.study, to: W(2, 'sixty') - 0.08, size: 134, rows: [[w('ONE', S(2)), w('STUDY', W(2, 'study'), LIME)]]},
  {from: W(2, 'sixty') - 0.08, to: W(2, 'same') - 0.08, size: 134, rows: [[w('63', W(2, 'sixty')), w('WOMEN', W(2, 'women'))], [w('2', W(2, 'two'), LIME), w('GROUPS', W(2, 'groups'), LIME)]]},
  {from: W(2, 'same') - 0.08, to: cut.one, size: 134, rows: [[w('SAME', W(2, 'same')), w('SETS', W(2, 'sets'))], [w('8', W(2, 'eight'), LIME), w('WEEKS', W(2, 'weeks'), LIME)]]},
  {from: cut.one, to: cut.two, size: 112, rows: [[w('INCLINE', S(3))], [w('ONLY', W(3, 'only'), LIME)]]},
  {from: cut.two, to: cut.scan, size: 112, rows: [[w('PREACHER', W(3, 'group', 1))], [w('ONLY', W(3, 'only', 1), LIME)]]},
  {from: cut.scan, to: cut.high, size: 134, rows: [[w('ARM', S(4)), w('SCAN', W(4, 'scanned'), LIME)]]},
  {from: cut.high, to: cut.low, size: 150, rows: [[w('HIGHER', S(5)), w('UP', W(5, 'up'), LIME)]]},
  {from: cut.low, to: cut.whole, size: 134, rows: [[w('NEAR', S(6)), w('THE', S(6))], [w('ELBOW', W(6, 'elbow') - 0.2, LIME)]]},
  {from: cut.whole, to: W(7, 'do') - 0.08, size: 134, rows: [[w('WHOLE', W(7, 'whole')), w('ARM?', W(7, 'arm'))]]},
  {from: W(7, 'do') - 0.08, to: cut.send, size: 150, rows: [[w('DO', W(7, 'do')), w('BOTH', W(7, 'both'), LIME)]]},
  {from: cut.send, to: loopAt, size: 134, rows: [[w('SEND', S(8)), w('THIS', W(8, 'this'))], [w('TO', W(8, 'to')), w('A', W(8, 'the')), w('FRIEND', W(8, 'friend'), LIME)]]},
  {from: loopAt, to: 99, size: 134, rows: OPEN},
];

/** the music only plays in the version with voice */
const Sound: React.FC<{clean: boolean}> = ({clean}) => {
  const fx = (name: string, s: number, volume = 1) => (
    <Sequence key={`${name}${s}`} from={Math.max(0, Math.round(s * 30))} layout="none"><Audio src={staticFile(`audio/reel-dropset/${name}.wav`)} volume={volume} /></Sequence>
  );
  return (
    <>
      {clean ? null : <Audio src={staticFile('audio/reel-curls/bed.wav')} />}
      {fx('hit', 0, 0.5)}
      {fx('strain', 0.3, 0.22)}
      {[0, 1].map((i) => fx('lock', cut.lock + 0.2 + i * 0.16, 0.6))}
      {fx('swish', cut.study - 0.12, 0.45)}
      {fx('pops', W(2, 'two'), 0.45)}
      {fx('tick', W(2, 'same'), 0.5)}
      {Array.from({length: 8}, (_, i) => fx('tick', W(2, 'eight') - 0.05 + i * 0.08, 0.42))}
      {[cut.one, cut.two].map((s) => fx('tick', s, 0.6))}
      {fx('swish', cut.scan - 0.1, 0.5)}
      {fx('pull', S(4) + 0.35, 0.45)}
      {ROUNDS.flatMap((r) => {
        const l = 1 - r.win;
        return [fx('swish', r.from - 0.1, 0.45), fx('fill2', r.grow[r.win], 0.7), fx('hit', r.at[r.win], 0.6), fx('fill1', r.grow[l], 0.4), fx('tick', r.at[l], 0.6)];
      })}
      {fx('dive', cut.whole - 0.3, 0.6)}
      {fx('hit', W(7, 'both'), 0.5)}
      {fx('ding', W(7, 'both') + 0.05, 0.5)}
      {fx('swish', cut.send - 0.12, 0.55)}
      {fx('send', W(8, 'send'), 0.7)}
    </>
  );
};

/** clean: no text, numbers, voice or music */
export const CurlsReel: React.FC<{clean?: boolean}> = ({clean = false}) => {
  const f = useCurrentFrame();
  const t = f / 30;
  const whole = t >= cut.whole && t < cut.send;
  return (
    <AbsoluteFill style={{background: '#050706', overflow: 'hidden'}}>
      {/* rebuilt for every frame, see Soreness.tsx */}
      <AbsoluteFill key={f} style={{willChange: 'transform'}}>
        {!whole || t < cut.whole + 0.3 ? <Columns t={t} clean={clean} /> : null}
        {whole ? <Whole t={t} clean={clean} /> : null}
        {clean ? null : <Titles t={t} list={TITLES} />}
        {clean ? null : <Source opacity={env(t, cut.scan, cut.whole + 0.1, 0.2, 0.15)} />}
      </AbsoluteFill>
      <Sound clean={clean} />
      {clean ? null : T.lines.map((l) => <Sequence key={l.file} from={Math.round(l.start * 30)} layout="none"><Audio src={staticFile(l.file)} /></Sequence>)}
    </AbsoluteFill>
  );
};
