import React from 'react';
import {AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame} from 'remotion';
import {Lock, TubeDefs} from '../dropset/DropSet';
import {env, pr} from '../kit';
import {FONT, LIME} from '../macro-test/MacroTest';
import {Titles, w, type Title} from '../titles';
import {buildVoTimeline, type VoManifest} from '../voTimeline';
import {CIRCLE, Gym, INCLINE, repAt} from './Chest';
import {ChestCircle, CircleLines} from './ChestFront';
import {chestPoint, SmithPress} from './SmithPress';
import vo from './vo.json';

/** "Flat, incline or both?" The study and its numbers are described in Chest.tsx. */
const T = buildVoTimeline(vo as VoManifest, {start: 0.06, gap: 0.1, pauseAfter: {1: 0.15, 4: 0.15, 5: 0.35, 6: 0.3, 7: 0.15}});
const {S, word: W} = T;
export const CHEST_SECONDS = Math.ceil((T.speechEnd + 0.9) * 30) / 30;
const END = CHEST_SECONDS;
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const smooth = (x: number) => x * x * (3 - 2 * x);
const frame = (s: number) => Math.round(s * 30) / 30;
const cut = {
  lock: W(1, 'lock') - 0.05,
  study: frame(S(2) - 0.08),
  groups: frame(S(3) - 0.05),
  scan: frame(S(4) - 0.05),
  bars: S(5) - 0.05,
  twice: frame(S(6) - 0.05),
  middle: W(6, 'but') - 0.1,
  single: frame(S(7) - 0.08),
  send: frame(S(8) - 0.08),
};

// ── movement ────────────────────────────────────────────────────────────
/** all three press together: 2 s down, 2 s up, then a short stop at the top while the bench of group 2 is changed */
const REP = 4;
const CYCLE = REP + 1.2;
/** the last scene runs into the pose of frame 0 */
const clock = (t: number) => (t < cut.send ? t : t - END + 8 * CYCLE);
export const trioAt = (t: number) => {
  const c = clock(t);
  const n = Math.floor(c / CYCLE);
  const x = c - n * CYCLE;
  const tilt = smooth(clamp((x - REP - 0.05) / 1.1));
  return {rep: x < REP ? repAt(x, REP / 2) : 1, k: n % 2 ? 1 - tilt : tilt};
};

// ── three columns ───────────────────────────────────────────────────────
const COL = [205, 510, 815];
const FEET = 884;
const Z = 0.44;
const MIDDLE = 84; // units from the bar path to the middle of the picture
const RING = {y: 1040, r: 120};
const BASE = 1172;
const MM = 192 / 9.4; // px per mm, from zero
const NAMES = ['FLAT', 'HALF & HALF', 'INCLINE'];
const RESULT = [
  {mm: 3.8, from: W(5, 'flat'), at: W(5, 'four')},
  {mm: 4.5, from: W(5, 'half'), at: W(5, 'four', 1)},
  {mm: 9.4, from: W(5, 'incline'), at: W(5, 'nine')},
];
const GROUP = [cut.groups, W(3, 'group', 1) - 0.08, W(3, 'group', 2) - 0.08, cut.scan];
/** 1 = named group, -1 = one of the other two, 0 = nobody is named */
const focus = (i: number, t: number) => {
  const move = (a: number) => pr(t, a, a + 0.28, 'power2.inOut');
  const level = (g: number) => (g < 0 || g > 2 ? 0 : g === i ? 1 : -1);
  let v = 0;
  GROUP.forEach((a, g) => { v = lerp(v, level(g), move(a)); });
  return v;
};
const TXT: React.CSSProperties = {position: 'absolute', fontFamily: FONT, fontWeight: 800, color: '#fff', textAlign: 'center', whiteSpace: 'nowrap', lineHeight: 1, textShadow: '0 3px 16px rgba(0,0,0,0.9)'};

/** scan line over the upper fibres, in chest units */
const ScanLine: React.FC<{k: number}> = ({k}) => {
  if (k <= 0 || k >= 1) return null;
  const x = lerp(-104, 104, k);
  return (
    <g opacity={Math.min(1, 8 * k, 8 * (1 - k))}>
      <rect x={x - 46} y={-236} width={46} height={56} fill="url(#scanTrail)" />
      <path d={`M${x} -240 V-176`} stroke={LIME} strokeWidth={16} opacity={0.9} filter="url(#scanGlow)" />
      <path d={`M${x} -240 V-176`} stroke="#D9FFB8" strokeWidth={5} strokeLinecap="round" />
    </g>
  );
};
const Trio: React.FC<{t: number; barbell?: boolean}> = ({t, barbell}) => {
  const {rep, k: both} = trioAt(t);
  const results = t >= cut.scan && t < cut.send;
  const scan = clamp((t - (S(4) + 0.15)) / 1.55);
  return (
    <Gym floor={1520} dumbbells={false}>
      <defs>
        <TubeDefs />
        <linearGradient id="scanTrail"><stop offset="0" stopColor={LIME} stopOpacity="0" /><stop offset="1" stopColor={LIME} stopOpacity="0.8" /></linearGradient>
        <filter id="scanGlow" x="-400%" y="-20%" width="900%" height="140%"><feGaussianBlur stdDeviation={4} /></filter>
        <linearGradient id="barGrey"><stop offset="0" stopColor="#FFFFFF" /><stop offset="0.45" stopColor="#D3DDD6" /><stop offset="1" stopColor="#93A399" /></linearGradient>
        <linearGradient id="barLime"><stop offset="0" stopColor="#E6FFD0" /><stop offset="0.45" stopColor={LIME} /><stop offset="1" stopColor="#4C9A1C" /></linearGradient>
      </defs>
      <ellipse cx={510} cy={730} rx={560} ry={300} fill="url(#behind)" />
      {COL.map((cx, i) => {
        const f = focus(i, t);
        const size = f > 0 ? 1 + 0.1 * f : 1 + 0.06 * f;
        const bright = f < 0 ? 1 + 0.65 * f : 1;
        const z = (barbell ? 0.4 : Z) * size;
        // the first column grows to the right, away from the edge of the frame
        const mid = cx + (i === 0 ? 12 * Math.max(0, f) : 0);
        const k = [0, both, 1][i];
        const r = RESULT[i];
        const gone = !results ? 0 : pr(t, r.from - 0.05, r.from + 0.3, 'power2.inOut');
        const grow = !results ? 0 : pr(t, r.from + 0.25, r.at + 0.1, 'power2.out');
        const h = r.mm * MM * grow;
        const snap = t < cut.study ? pr(t, cut.lock + i * 0.13, cut.lock + 0.22 + i * 0.13, 'back.out(1.8)') : 0;
        const close = 0.34 * (1 - pr(t, cut.lock + 0.24 + i * 0.13, cut.lock + 0.42 + i * 0.13, 'power2.in'));
        return (
          <g key={i} style={bright < 0.999 ? {filter: `brightness(${bright})`} : undefined}>
            <rect x={mid - 141 * size} y={FEET - 2} width={282 * size} height={9} rx={4.5} fill="#4C5751" />
            <rect x={mid - 138 * size} y={FEET - 1} width={276 * size} height={2} rx={1} fill="#C3CEC8" opacity={0.7} />
            <SmithPress k={k} rep={rep} x={mid - (barbell ? 50 : MIDDLE) * z} floor={FEET} z={z} glow={k} lite barbell={barbell} />
            {gone < 1 ? (
              <g transform={`translate(${mid} ${lerp(RING.y, BASE, gone)}) scale(${size * lerp(1, 0.42, gone)} ${size * (1 - gone)})`} opacity={1 - gone ** 3}>
                <g style={snap ? {filter: `brightness(${1 - 0.5 * clamp(snap)})`} : undefined}>
                  <ChestCircle id={`c${i}`} x={0} y={0} r={RING.r} ring={5} upper={k} lower={1 - 0.12 * k} squeeze={rep}><ScanLine k={scan} /></ChestCircle>
                </g>
                {snap > 0 ? <g transform={`translate(0 -14) scale(${0.86 * snap})`} opacity={clamp(snap * 2)}><Lock t={0} x={0} y={0} open={close} seed={0} /></g> : null}
              </g>
            ) : null}
            {gone > 0 ? (
              <g opacity={gone}>
                <rect x={cx - 105} y={BASE} width={210} height={4} rx={2} fill="#98A49E" />
                {h > 0.5 ? <rect x={cx - 62} y={BASE - h} width={124} height={h} fill={i === 2 ? 'url(#barLime)' : 'url(#barGrey)'} /> : null}
              </g>
            ) : null}
          </g>
        );
      })}
    </Gym>
  );
};
const TrioText: React.FC<{t: number}> = ({t}) => {
  const results = t >= cut.scan && t < cut.send;
  return (
  <>
    {COL.map((cx, i) => {
      const f = focus(i, t);
      const r = RESULT[i];
      const n = !results ? 0 : pr(t, r.at - 0.05, r.at + 0.18, 'back.out(1.8)');
      const mid = cx + (i === 0 ? 12 * Math.max(0, f) : 0);
      return (
        <React.Fragment key={i}>
          <div style={{...TXT, left: mid - 150, width: 300, top: 1199, fontSize: 52, opacity: f < 0 ? 1 + 0.65 * f : 1, transform: `scale(${f > 0 ? 1 + 0.1 * f : 1})`}}><span style={{color: LIME}}>{i + 1}</span> {NAMES[i]}</div>
          {n > 0 ? <div style={{...TXT, left: cx - 150, width: 300, top: BASE - r.mm * MM - 77, fontSize: 70, color: i === 2 ? LIME : '#fff', opacity: clamp(n * 2), transform: `scale(${n})`, transformOrigin: '50% 100%'}}>+{r.mm.toFixed(1)}<span style={{fontSize: 42}}> mm</span></div> : null}
        </React.Fragment>
      );
    })}
  </>
  );
};

// ── one large circle, then the large incline press ──────────────────────
const BIG = {x: 510, y: 950, r: 410};
const Single: React.FC<{t: number}> = ({t}) => {
  const scene = pr(t, cut.single, cut.single + 0.3, 'power2.out');
  const go = pr(t, cut.single, cut.single + 0.5, 'power2.inOut');
  const pop = pr(t, cut.middle, cut.middle + 0.35, 'power3.out');
  const rep = repAt(Math.max(0, t - cut.single), 2);
  const p = {...INCLINE, rep};
  const at = {x: lerp(BIG.x, CIRCLE.x, go), y: lerp(BIG.y, CIRCLE.y, go), r: lerp(BIG.r * (0.8 + 0.2 * pop), CIRCLE.r, go)};
  const beat = 0.5 + 0.5 * Math.sin((t - cut.middle) * 4.2);
  const no = pr(t, W(6, 'middle') - 0.05, W(6, 'middle') + 0.3);
  return (
    <AbsoluteFill style={{opacity: clamp(pop * 1.5)}}>
      <Gym floor={INCLINE.floor}>
        {scene > 0 ? <g opacity={scene}><SmithPress {...p} glow={1} behind={go >= 1 ? <g opacity={pr(t, cut.single + 0.5, cut.single + 0.7)}><CircleLines {...CIRCLE} to={chestPoint(p)} /></g> : null} /></g> : null}
        <ChestCircle {...at} upper={lerp(0.25 * (1 - no), 1, go)} lower={lerp(1 + 0.2 * no * (0.4 + 0.6 * beat), 0.88, go)} squeeze={lerp(beat, rep, go)} />
      </Gym>
    </AbsoluteFill>
  );
};

// ── text ────────────────────────────────────────────────────────────────
const OPEN = [[w('FLAT,', -1), w('INCLINE', -1, LIME)], [w('OR', -1), w('BOTH?', -1)]];
const loopAt = frame(T.speechEnd + 0.4);
const TITLES: Title[] = [
  {from: -1, to: cut.study, size: 134, rows: OPEN},
  {from: cut.study, to: W(2, 'same') - 0.08, size: 134, rows: [[w('1', W(2, 'one')), w('STUDY', W(2, 'study'))], [w('3', W(2, 'three'), LIME), w('GROUPS', W(2, 'groups'), LIME)]]},
  {from: W(2, 'same') - 0.08, to: cut.groups, size: 134, rows: [[w('SAME', W(2, 'same')), w('SETS', W(2, 'sets'))], [w('8', W(2, 'eight'), LIME), w('WEEKS', W(2, 'weeks'), LIME)]]},
  {from: cut.groups, to: GROUP[1], size: 134, rows: [[w('FLAT', S(3))], [w('ONLY', W(3, 'only'), LIME)]]},
  {from: GROUP[1], to: GROUP[2], size: 134, rows: [[w('HALF', W(3, 'group', 1)), w('FLAT', W(3, 'flat', 1))], [w('HALF', W(3, 'half', 1), LIME), w('INCLINE', W(3, 'incline'), LIME)]]},
  {from: GROUP[2], to: cut.scan, size: 134, rows: [[w('INCLINE', W(3, 'group', 2))], [w('ONLY', W(3, 'only', 1), LIME)]]},
  {from: cut.scan, to: cut.bars, size: 134, rows: [[w('UPPER', S(4)), w('CHEST', S(4))], [w('SCAN', W(4, 'scanned'), LIME)]]},
  {from: cut.bars, to: cut.twice, size: 134, rows: [[w('UPPER', -1), w('CHEST', -1)], [w('THICKNESS', S(5), LIME)]]},
  {from: cut.twice, to: cut.middle, size: 134, rows: [[w('ABOUT', S(6), LIME), w('2X', W(6, 'double'), LIME)], [w('UPPER', W(6, 'double')), w('CHEST', W(6, 'double'))]]},
  {from: cut.middle, to: W(6, 'no') - 0.08, size: 134, rows: [[w('MIDDLE', W(6, 'middle')), w('&', W(6, 'and')), w('LOWER', W(6, 'lower'))], [w('CHEST?', W(6, 'chest'))]]},
  {from: W(6, 'no') - 0.08, to: cut.single, size: 134, rows: [[w('NO', W(6, 'no')), w('CLEAR', W(6, 'clear'))], [w('DIFFERENCE', W(6, 'difference'), '#FF3B3B')]]},
  {from: cut.single, to: W(7, 'give') - 0.08, size: 116, rows: [[w('UPPER', S(7)), w('CHEST', S(7))], [w('BEHIND?', W(7, 'behind'))]]},
  {from: W(7, 'give') - 0.08, to: cut.send, size: 116, rows: [[w('MORE', W(7, 'give')), w('INCLINE', W(7, 'incline'), LIME)], [w('SETS', W(7, 'more'))]]},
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
      {clean ? null : <Audio src={staticFile('audio/reel-chest/bed.wav')} />}
      {fx('hit', 0, 0.5)}
      {[2, 2 + CYCLE].map((s) => fx('strain', s, 0.22))}
      {[0, 1, 2].map((i) => fx('lock', cut.lock + 0.2 + i * 0.13, 0.6))}
      {fx('swish', cut.study - 0.12, 0.45)}
      {fx('pops', W(2, 'three'), 0.45)}
      {fx('tick', W(2, 'same'), 0.5)}
      {Array.from({length: 8}, (_, i) => fx('tick', W(2, 'eight') - 0.05 + i * 0.08, 0.42))}
      {GROUP.slice(0, 3).map((s) => fx('tick', s, 0.6))}
      {fx('pin-in', 2 * CYCLE + REP + 1.1, 0.4)}
      {fx('swish', cut.scan - 0.1, 0.5)}
      {fx('pull', S(4) + 0.3, 0.45)}
      {RESULT.map((r) => fx('swish', r.from - 0.1, 0.35))}
      {RESULT.map((r, i) => fx(i === 2 ? 'fill2' : 'fill1', r.from + 0.3, [0.4, 0.45, 0.75][i]))}
      {RESULT.slice(0, 2).map((r) => fx('tick', r.at, 0.6))}
      {fx('hit', RESULT[2].at, 0.65)}
      {fx('hit', W(6, 'double'), 0.5)}
      {fx('ding', W(6, 'double') + 0.05, 0.5)}
      {fx('dive', cut.middle - 0.35, 0.6)}
      {fx('hit', W(6, 'no'), 0.45)}
      {fx('swish', cut.single - 0.1, 0.6)}
      {fx('strain', cut.single + 2, 0.4)}
      {fx('ding', W(7, 'incline'), 0.4)}
      {fx('swish', cut.send - 0.12, 0.55)}
      {fx('send', W(8, 'send'), 0.7)}
    </>
  );
};

/** clean: no text, numbers, voice or music */
export const ChestReel: React.FC<{clean?: boolean}> = ({clean = false}) => {
  const f = useCurrentFrame();
  const t = f / 30;
  const single = t >= cut.middle && t < cut.send;
  const trio = !single || t < cut.middle + 0.3;
  return (
    <AbsoluteFill style={{background: '#050706', overflow: 'hidden'}}>
      {/* rebuilt for every frame, see Soreness.tsx */}
      <AbsoluteFill key={f} style={{willChange: 'transform'}}>
        {trio ? <Trio t={t} /> : null}
        {trio && !clean ? <TrioText t={t} /> : null}
        {single ? <Single t={t} /> : null}
        {clean ? null : <Titles t={t} list={TITLES} />}
        {clean ? null : <div style={{...TXT, left: 0, width: 1020, top: 1464, fontSize: 36, fontWeight: 600, color: '#DCE6E0', opacity: env(t, cut.scan, cut.single + 0.1, 0.2, 0.15)}}>Chaves et al., 2020 · 30 men scanned</div>}
      </AbsoluteFill>
      <Sound clean={clean} />
      {clean ? null : T.lines.map((l) => <Sequence key={l.file} from={Math.round(l.start * 30)} layout="none"><Audio src={staticFile(l.file)} /></Sequence>)}
    </AbsoluteFill>
  );
};

/** silent test of the barbell bench: three groups with one bench change, one incline rep, one flat rep */
export const BENCH_TEST = [156, 90, 90];
export const BenchTest: React.FC = () => {
  const f = useCurrentFrame();
  const part = f < 156 ? 0 : f < 246 ? 1 : 2;
  const k = part === 1 ? 1 : 0;
  const rep = repAt((f - 156 - (part === 2 ? 90 : 0)) / 30, 1.5);
  return (
    <AbsoluteFill style={{background: '#050706', overflow: 'hidden'}}>
      <AbsoluteFill key={f} style={{willChange: 'transform'}}>
        {part ? (
          <Gym floor={1520}>
            <SmithPress {...INCLINE} x={470} z={1.36} k={k} rep={rep} glow={k} barbell />
            <ChestCircle x={842} y={742} r={178} upper={k} lower={1 - 0.12 * k} squeeze={rep} />
          </Gym>
        ) : <><Trio t={f / 30} barbell /><TrioText t={0} /></>}
        <Titles t={1} list={part ? [{from: -1, to: 99, size: 150, rows: [[w(k ? 'INCLINE' : 'FLAT', -1), w('ONLY', -1, LIME)]]}] : TITLES} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
