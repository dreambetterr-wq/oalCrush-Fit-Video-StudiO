import React, {createContext, useContext} from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {useGlowTextures} from '../../mannequin2d/GlowMuscle';
import {MannequinDefsTall, along} from '../../mannequin2d/Mannequin2D';
import {BarDefs} from '../curls/Columns';
import {FlatDefs} from '../curls/flat/Figures';
import {env, pr} from '../kit';
import {Defs, FLOOR, FONT, Room} from '../macro-test/MacroTest';
import {PressDefs} from '../rest-pause/LegPress';
import {Titles, w, type Title} from '../titles';
import {FrontLegs} from './FrontLegs';
import {SquatSide, squat} from './Squat';

/**
 * Deep or half squat, the full reel. Kubo et al. 2019, Eur J Appl Physiol 119:
 * 1933-1942 (17 men, 10 weeks, MRI muscle volume). One stage, one clock: the
 * two athletes never stop, only the camera changes. Every cue is in CUE, so
 * the reel can be timed to a voice by changing that table alone.
 */
const FPS = 30;
export const SQUAT_FILM_FRAMES = 45 * FPS;
/** follows the Darija script: 0-4 hook, 4-11 experiment, 11-25 results, 25-35 limits, 35-45 conclusion and question */
const CUE = {
  which: 2.2, // "or does a half squat give the same results?"
  study: 4,
  half: 6,
  deep: 7.9,
  weeks: 10,
  mri: 11.3,
  quads: 13.6,
  quadBars: 15.2,
  glutes: 18,
  gluteBars: 19.1,
  both: 19.9, // camera back to both
  adductors: 21.4,
  adductorBars: 22.6,
  limit: 25,
  rule: 30.2, // "one experiment, not a rule for everybody"
  result: 35,
  ask: 39.4,
  end: 1349 / 30, // the last frame: same pose and camera as frame 0
};
const GREEN = '#2FDB87', GREY = '#AEB8B3';
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const soft = (x: number) => { const k = Math.min(1, Math.max(0, x)); return k * k * k * (k * (6 * k - 15) + 10); };
const io = (t: number, a: number, b: number) => soft((t - a) / (b - a));

// ── the rep ─────────────────────────────────────────────────────────────
/** about 3 s: controlled way down, short load at the bottom, stronger way up, breath at the top. Deepest at these times */
const REP = 3;
const LOW = [0, 3.4, 6.9, 9.6, ...Array.from({length: 13}, (_, i) => 9.6 + ((CUE.end - 9.6) / 12) * (i + 1))];
const phase = (t: number) => { const i = Math.max(1, LOW.findIndex((q) => t < q)); return ((t - LOW[i - 1]) / (LOW[i] - LOW[i - 1])) * REP; };
const DEEP = [90, 140];
const rep = (t: number) => {
  const x = phase(t);
  if (x < 1.15) { const k = (x - 0.07) / 1.08; return {d: 1 - soft(k), hinge: 3 * Math.sin(Math.PI * Math.min(1, Math.max(0, k))) ** 2 * (k < 0 ? 0 : 1) * -1}; }
  if (x < 1.5) return {d: 0, hinge: 0};
  const k = (x - 1.5) / 1.5;
  return {d: soft(k), hinge: -4.5 * Math.sin(Math.PI * k) ** 2 * (1 - k)};
};
export const bodyAt = (i: number, t: number) => {
  const {d, hinge} = rep(t);
  const breath = 0.9 * Math.sin((2 * Math.PI * phase(t)) / REP) * (1 - d); // never frozen at the top
  return {knee: lerp(7.5, DEEP[i], d) + breath, hinge: hinge * (i ? 1 : 0.7)};
};

// ── camera ──────────────────────────────────────────────────────────────
// stage: figure units, floor y = 0, half squat left, deep squat right
const X = [-208, 208];
type Cam = {t: number; x: number; y: number; z: number; sy: number}; // stage point (x, y) is at (540, sy)
/** the last move, back to frame 0: it starts when the athletes go down and dips, so the heads stay clear of the text */
const PUSH = 43.75, DIP = 100;
const CAM: Cam[] = [
  {t: 0, x: 104, y: -235, z: 1.72, sy: 1110},
  {t: 1.1, x: 42, y: -240, z: 1.27, sy: 1235},
  {t: 1.7, x: 42, y: -240, z: 1.28, sy: 1235},
  {t: 3.2, x: 46, y: -235, z: 1.42, sy: 1235},
  {t: 4.4, x: 42, y: -240, z: 1.27, sy: 1250},
  {t: 5.7, x: 42, y: -240, z: 1.28, sy: 1252},
  {t: 6.5, x: -96, y: -230, z: 1.31, sy: 1256},
  {t: 7.8, x: -90, y: -230, z: 1.33, sy: 1256},
  {t: 8.6, x: 132, y: -230, z: 1.33, sy: 1256},
  {t: 9.9, x: 138, y: -230, z: 1.35, sy: 1256},
  {t: 10.8, x: 42, y: -240, z: 1.28, sy: 1235},
  {t: 13.4, x: 42, y: -240, z: 1.29, sy: 1242},
  {t: 14.8, x: 212, y: -205, z: 1.98, sy: 725},
  {t: 17.8, x: 208, y: -200, z: 2.12, sy: 725},
  {t: 18.7, x: 246, y: -276, z: 1.95, sy: 730},
  {t: 19.5, x: 246, y: -276, z: 1.9, sy: 800},
  {t: 19.9, x: 244, y: -276, z: 1.88, sy: 806},
  {t: 21, x: 42, y: -290, z: 1.12, sy: 775},
  {t: 24.9, x: 42, y: -230, z: 1.1, sy: 870},
  {t: 26.2, x: 42, y: -230, z: 0.77, sy: 949},
  {t: 30.2, x: 42, y: -230, z: 0.8, sy: 946},
  {t: 35, x: 42, y: -230, z: 0.77, sy: 949},
  {t: 39.2, x: 42, y: -230, z: 0.8, sy: 946},
  {t: 40.3, x: 42, y: -230, z: 1.13, sy: 1194},
  {t: PUSH, x: 42, y: -230, z: 1.14, sy: 1197},
  {t: CUE.end, x: 104, y: -235, z: 1.72, sy: 1110},
];
export const camAt = (t: number): Cam => {
  const i = Math.max(1, CAM.findIndex((c) => t < c.t) < 0 ? CAM.length - 1 : CAM.findIndex((c) => t < c.t));
  const [a, b] = [CAM[i - 1], CAM[i]];
  const k = io(t, a.t, b.t);
  const z = Math.exp(lerp(Math.log(a.z), Math.log(b.z), k));
  // the close shots follow the hips a little
  const close = Math.min(1, Math.max(0, (z - 1.6) / 0.3));
  const rise = squat(bodyAt(1, t).knee).hip.y - squat(DEEP[1]).hip.y;
  return {t, x: lerp(a.x, b.x, t > PUSH ? 1 - (1 - k) ** 1.7 : k), y: lerp(a.y, b.y, k) + 0.5 * close * rise, z, sy: lerp(a.sy, b.sy, k) + (t > PUSH ? DIP * Math.sin(Math.PI * k) : 0)};
};

// ── stage ───────────────────────────────────────────────────────────────
const Floor: React.FC<{x: number; k: number}> = ({x, k}) => (
  <g opacity={k}>
    <ellipse cx={x + 8} cy={5} rx={205} ry={22} fill="url(#sfPool)" />
    <ellipse cx={x + 14} cy={2} rx={96} ry={8} fill="url(#sfShade)" />
  </g>
);
const Gym: React.FC<{c: Cam}> = ({c}) => {
  // further away: it moves less than the athletes, on the same floor
  const z = c.z ** 0.72 * 1.02;
  const floor = c.sy - c.y * c.z;
  return <g transform={`translate(540 ${floor}) scale(${z}) translate(${-540 - c.x * 0.7} ${-FLOOR})`}><Room /><ellipse cx={540 + c.x * 0.7} cy={FLOOR - 330} rx={620} ry={520} fill="url(#sfGlow)" /><ellipse cx={540 + c.x * 0.7} cy={FLOOR + 120} rx={760} ry={190} fill="url(#sfPool)" opacity={0.5} /></g>;
};

/** live knee angle, and the level of the knee against the hip at the bottom */
const Measure: React.FC<{i: number; t: number; k: number}> = ({i, t, k}) => {
  if (k <= 0.01) return null;
  const {knee, hinge} = bodyAt(i, t);
  const s = squat(knee, hinge);
  const kneeP = along(s.hip, s.thigh, 186);
  const c = i ? GREEN : '#E4EAE7';
  const P = (deg: number, r: number) => along(kneeP, deg, r);
  // bend: from the line of the thigh, carried on past the knee, to the shin
  const sweep = Array.from({length: 25}, (_, n) => P(lerp(s.thigh, s.shin, n / 24), 48));
  const low = io(rep(t).d, 0.86, 0.99) * k;
  return (
    <g>
      <g transform="scale(-1 1)">
        <path d={`M${kneeP.x} ${kneeP.y}L${sweep.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('L')}Z`} fill={c} opacity={0.3 * k} />
        <path d={`M${sweep.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('L')}`} fill="none" stroke={c} strokeWidth={5} opacity={k} strokeLinecap="round" />
        <path d={`M${kneeP.x} ${kneeP.y}L${P(s.thigh, 70).x} ${P(s.thigh, 70).y}`} stroke={c} strokeWidth={3} strokeDasharray="8 7" opacity={k} />
        <g opacity={low}>
          <path d={`M${kneeP.x + 34} ${kneeP.y}H${s.hip.x - 92}`} stroke={c} strokeWidth={3} strokeDasharray="10 8" />
          <path d={`M${s.hip.x - 74} ${kneeP.y}V${s.hip.y}`} stroke={c} strokeWidth={4} />
          <circle cx={s.hip.x} cy={s.hip.y} r={9} fill="#0A0E0C" stroke={c} strokeWidth={4} />
          <path d={`M${s.hip.x - 12} ${s.hip.y}H${s.hip.x - 92}`} stroke={c} strokeWidth={3} />
        </g>
      </g>
      <SvgTxt x={-120} y={-56} textAnchor="end" fontFamily={FONT} fontWeight={800} fontSize={74} fill={c} opacity={k} style={{filter: 'drop-shadow(0 2px 8px #000)'}}>{Math.round(knee)}°</SvgTxt>
      <SvgTxt x={-122} y={-26} textAnchor="end" fontFamily={FONT} fontWeight={600} fontSize={25} letterSpacing={1.5} fill="#DCE5E0" opacity={k}>KNEE BEND</SvgTxt>
    </g>
  );
};

const Side: React.FC<{t: number}> = ({t}) => {
  const c = camAt(t);
  const quads = env(t, CUE.quads + 0.6, CUE.glutes + 0.25, 0.6, 0.4);
  const glutes = env(t, CUE.glutes + 0.3, CUE.adductors + 0.6, 0.6, 0.1);
  const pulse = 0.3 + 0.3 * (0.5 - 0.5 * Math.cos((2 * Math.PI * t) / 1.5));
  const dim = [
    Math.max(0.62 * env(t, CUE.deep, CUE.weeks + 0.3, 0.5, 0.5), 0.8 * env(t, CUE.quads + 0.2, CUE.both + 0.7, 0.8, 0.8)),
    0.62 * env(t, CUE.half, CUE.deep + 0.2, 0.5, 0.5),
  ];
  const ang = [env(t, CUE.half + 0.3, CUE.deep + 0.1), env(t, CUE.deep + 0.3, CUE.weeks + 0.1)];
  const scan = env(t, CUE.mri, CUE.quads + 0.2, 0.4, 0.5);
  const sy = -215 + 130 * Math.cos(((t - CUE.mri) * 2 * Math.PI) / 3.2);
  return (
    <>
      <Gym c={c} />
      <g transform={`translate(540 ${c.sy}) scale(${c.z}) translate(${-c.x} ${-c.y})`}>
        {[0, 1].map((i) => <Floor key={i} x={X[i]} k={1 - 0.6 * dim[i]} />)}
        {[0, 1].map((i) => {
          const b = bodyAt(i, t);
          const on = i ? quads : 0;
          const g = i ? glutes : glutes * io(t, CUE.both - 0.2, CUE.both + 0.8);
          return (
            <g key={i} transform={`translate(${X[i]} 0)`}>
              <g style={{filter: `brightness(${(0.999 - 0.72 * dim[i]).toFixed(3)})`}}>
                <g transform="scale(-1 1)"><SquatSide {...b} muscle={on > 0.01 ? 'quads' : g > 0.01 ? 'glutes' : undefined} on={on > 0.01 ? on : g} pulse={pulse} /></g>
              </g>
              <SvgTxt x={-20} y={50} textAnchor="middle" fontFamily={FONT} fontWeight={800} fontSize={48} letterSpacing={1.5} fill={i ? GREEN : '#E6ECE9'} opacity={env(t, CUE.ask + 0.9, 43.8)}>{i ? 'DEEP' : 'HALF'}</SvgTxt>
              <Measure i={i} t={t} k={ang[i]} />
            </g>
          );
        })}
        {scan > 0.01 ? (
          <g opacity={scan}>
            <rect x={-400} y={sy - 42} width={880} height={84} fill="url(#sfBeam)" />
            <rect x={-400} y={sy - 1.5} width={880} height={3} fill="url(#sfLine)" />
          </g>
        ) : null}
      </g>
    </>
  );
};

/** adductors: one athlete from the front, standing; only the knees give a little */
const FrontStage: React.FC<{t: number}> = ({t}) => {
  const z = lerp(1.33, 1.36, io(t, CUE.adductors, CUE.limit + 0.4));
  const c: Cam = {t, x: 0, y: 0, z, sy: 1092};
  const knee = 9.5 - 5 * Math.cos((2 * Math.PI * (t - CUE.adductors)) / 3.2); // 4.5 to 14.5 degrees
  const pulse = 0.45 + 0.25 * (0.5 - 0.5 * Math.cos((2 * Math.PI * t) / 1.6));
  return (
    <>
      <Gym c={c} />
      <g mask="url(#sfWaist)">
        <g transform={`translate(540 ${c.sy}) scale(${z})`}><ellipse cx={0} cy={8} rx={250} ry={24} fill="url(#sfPool)" />{[-1, 1].map((m) => <ellipse key={m} cx={102 * m} cy={3} rx={72} ry={8} fill="url(#sfShade)" />)}<FrontLegs knee={knee} pulse={pulse} /></g>
      </g>
    </>
  );
};

const Words = createContext(true);
/** every word and number goes through these two, so the clean cut can leave them out */
const Txt: React.FC<{style: React.CSSProperties; children: React.ReactNode}> = ({style, children}) => (useContext(Words) ? <div style={{...T, ...style}}>{children}</div> : null);
const SvgTxt: React.FC<React.SVGProps<SVGTextElement>> = (p) => (useContext(Words) ? <text {...p} /> : null);

// ── charts ──────────────────────────────────────────────────────────────
const PCT = 90; // px per percent, from zero, the same for the three muscles
const T: React.CSSProperties = {position: 'absolute', fontFamily: FONT, color: '#fff', whiteSpace: 'nowrap', lineHeight: 1};
const Row: React.FC<{t: number; from: number; at: number; y: number; name: string; value: number; deep?: boolean}> = ({t, from, at, y, name, value, deep}) => {
  const k = pr(t, at, at + 0.95, 'power3.out');
  const show = pr(t, from + 0.25, from + 0.65);
  const c = deep ? GREEN : GREY;
  return (
    <div style={{position: 'absolute', left: 0, top: y, opacity: show}}>
      <Txt style={{left: 80, top: 0, fontWeight: 800, fontSize: 40, letterSpacing: '0.03em', color: c}}>{name}</Txt>
      <div style={{position: 'absolute', left: 80, top: 48, width: 7 * PCT, height: 58, borderRadius: 8, background: 'rgba(255,255,255,0.07)'}} />
      <div style={{position: 'absolute', left: 80, top: 48, width: value * PCT * k, height: 58, borderRadius: 8, background: deep ? 'linear-gradient(90deg,#0E7A48,#2FDB87)' : 'linear-gradient(90deg,#66706B,#B9C3BE)', boxShadow: deep ? '0 0 34px rgba(47,219,135,0.45)' : 'none'}} />
      <Txt style={{left: 80 + 7 * PCT + 26, top: 18, fontWeight: 800, fontSize: 104, opacity: pr(t, at - 0.05, at + 0.15), color: deep ? GREEN : '#E6ECE9', fontVariantNumeric: 'tabular-nums'}}>+{(value * k).toFixed(1)}%</Txt>
    </div>
  );
};
const LOOKS = [
  {name: 'QUADRICEPS', part: 'FRONT OF THE THIGH', from: CUE.quads + 0.4, to: CUE.glutes, at: CUE.quadBars, deep: 4.9, half: 4.6},
  {name: 'GLUTEUS MAXIMUS', part: 'BACK OF THE HIP', from: CUE.glutes + 0.1, to: CUE.adductors - 0.1, at: CUE.gluteBars, deep: 6.7, half: 2.2},
  {name: 'ADDUCTORS', part: 'INNER THIGH', from: CUE.adductors - 0.02, to: CUE.limit - 0.1, at: CUE.adductorBars, deep: 6.2, half: 2.7},
];
const Look: React.FC<{t: number; q: (typeof LOOKS)[number]}> = ({t, q}) => {
  const k = env(t, q.from, q.to + 0.1, 0.35, 0.25);
  if (k <= 0.001) return null;
  const up = (1 - pr(t, q.from, q.from + 0.5)) * 40;
  return (
    <div style={{position: 'absolute', inset: 0, opacity: k}}>
      <Txt style={{left: 80, top: 244 + up, fontWeight: 600, fontSize: 44, letterSpacing: '0.1em', color: GREEN}}>{q.part}</Txt>
      <Txt style={{left: 76, top: 290 + up, fontWeight: 800, fontSize: q.name.length > 12 ? 128 : 142, letterSpacing: '-0.005em', textShadow: '0 4px 26px #000'}}>{q.name}</Txt>
      <Row t={t} from={q.from} at={q.at} y={1146} name="DEEP SQUAT" value={q.deep} deep />
      <Row t={t} from={q.from} at={q.at + 0.55} y={1276} name="HALF SQUAT" value={q.half} />
      <Txt style={{left: 80, top: 1420, display: 'flex', alignItems: 'center', gap: 16, fontWeight: 600, fontSize: 36, color: '#DCE5E0', opacity: pr(t, q.from + 0.4, q.from + 0.8)}}>
        <span style={{border: `3px solid ${GREEN}`, borderRadius: 8, padding: '5px 12px 6px', fontWeight: 800, color: GREEN}}>MRI</span>MUSCLE VOLUME CHANGE, 10 WEEKS
      </Txt>
    </div>
  );
};
const Summary: React.FC<{t: number}> = ({t}) => {
  const k = env(t, CUE.result + 0.3, CUE.ask + 0.15, 0.4, 0.3);
  if (k <= 0.001) return null;
  const S = 62;
  return (
    <div style={{position: 'absolute', inset: 0, opacity: k}}>
      {[LOOKS[1], LOOKS[2], LOOKS[0]].map((q, n) => {
        const at = CUE.result + 0.6 + 0.3 * n;
        const g = pr(t, at, at + 0.8);
        return (
          <div key={q.name} style={{position: 'absolute', left: 0, top: 1136 + n * 118, opacity: pr(t, at - 0.2, at + 0.1)}}>
            <Txt style={{left: 80, top: 25, fontWeight: 800, fontSize: 50}}>{n === 0 ? 'GLUTES' : q.name}</Txt>
            {[q.deep, q.half].map((v, i) => (
              <React.Fragment key={i}>
                <div style={{position: 'absolute', left: 345, top: 8 + i * 46, width: v * S * g, height: 34, borderRadius: 6, background: i ? 'linear-gradient(90deg,#66706B,#B9C3BE)' : 'linear-gradient(90deg,#0E7A48,#2FDB87)'}} />
                <Txt style={{left: 345 + v * S * g + 16, top: 1 + i * 46, fontWeight: 800, fontSize: 48, color: i ? '#E6ECE9' : GREEN}}>+{v.toFixed(1)}%</Txt>
              </React.Fragment>
            ))}
          </div>
        );
      })}
    </div>
  );
};

/** how small the study is: every man, every week */
const MAN = 'M0 -39 a8.5 8.5 0 1 0 0.01 0 Z M-12 -18 H12 C17 -18 18 -14 18 -10 V12 H12 V-6 H10.5 V39 H2 V14 H-2 V39 H-10.5 V-6 H-12 V12 H-18 V-10 C-18 -14 -17 -18 -12 -18 Z';
const Limits: React.FC<{t: number}> = ({t}) => {
  const k = env(t, CUE.limit + 0.3, CUE.result + 0.15, 0.4, 0.3);
  if (k <= 0.001) return null;
  return (
    <div style={{position: 'absolute', inset: 0, opacity: k}}>
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        {Array.from({length: 17}, (_, i) => { const q = pr(t, CUE.limit + 0.6 + 0.09 * i, CUE.limit + 0.9 + 0.09 * i); return <path key={i} d={MAN} transform={`translate(${104 + i * 51.4} ${1200 + 14 * (1 - q)}) scale(1.16)`} fill={i < 8 ? GREEN : GREY} opacity={q} />; })}
        {Array.from({length: 10}, (_, i) => { const q = pr(t, CUE.limit + 2.9 + 0.13 * i, CUE.limit + 3.2 + 0.13 * i); return <g key={i}><rect x={80 + i * 88.4} y={1366} width={78} height={40} rx={8} fill="#fff" opacity={0.08} /><rect x={80 + i * 88.4} y={1366} width={78 * q} height={40} rx={8} fill="#E6ECE9" opacity={0.92} /></g>; })}
      </svg>
      <Txt style={{left: 80, top: 1270, fontWeight: 800, fontSize: 42, letterSpacing: '0.03em', color: GREEN, opacity: pr(t, CUE.limit + 1.2, CUE.limit + 1.5)}}>8 DEEP SQUAT</Txt>
      <Txt style={{left: 492, top: 1270, fontWeight: 800, fontSize: 42, letterSpacing: '0.03em', color: GREY, opacity: pr(t, CUE.limit + 2, CUE.limit + 2.3)}}>9 HALF SQUAT</Txt>
      <Txt style={{left: 80, top: 1420, fontWeight: 800, fontSize: 42, letterSpacing: '0.03em', opacity: pr(t, CUE.limit + 3, CUE.limit + 3.3)}}>10 WEEKS, 2 DAYS A WEEK</Txt>
    </div>
  );
};

const TITLES: Title[] = [
  {from: 0, to: CUE.which, size: 150, rows: [[w('DEEP SQUAT', -1, GREEN)], [w('OR', -1), w('HALF', -1), w('SQUAT?', -1)]]},
  {from: CUE.which, to: CUE.study, size: 150, rows: [[w('WHICH', CUE.which), w('BUILDS', CUE.which + 0.15)], [w('MORE', CUE.which + 0.35), w('MUSCLE?', CUE.which + 0.5, GREEN)]]},
  {from: CUE.study, to: CUE.half, size: 150, rows: [[w('2019', CUE.study), w('STUDY', CUE.study + 0.15)], [w('17', CUE.study + 0.6, GREEN, 124), w('UNTRAINED', CUE.study + 0.75, undefined, 124), w('MEN', CUE.study + 0.95, undefined, 124)]]},
  {from: CUE.half, to: CUE.deep, size: 150, rows: [[w('HALF', CUE.half), w('SQUAT', CUE.half + 0.15)], [w('THIGHS STAY ABOVE PARALLEL', CUE.half + 0.4, '#DCE5E0', 64)]]},
  {from: CUE.deep, to: CUE.weeks, size: 150, rows: [[w('DEEP', CUE.deep, GREEN), w('SQUAT', CUE.deep + 0.15, GREEN)], [w('HIPS GO BELOW THE KNEES', CUE.deep + 0.4, '#DCE5E0', 64)]]},
  {from: CUE.weeks, to: CUE.mri, size: 150, rows: [[w('10', CUE.weeks, GREEN), w('WEEKS', CUE.weeks + 0.1)], [w('2', CUE.weeks + 0.3, GREEN, 110), w('DAYS A WEEK', CUE.weeks + 0.4, undefined, 110)]]},
  {from: CUE.mri, to: CUE.quads + 0.2, size: 130, rows: [[w('MUSCLE', CUE.mri), w('VOLUME', CUE.mri + 0.2)], [w('MEASURED', CUE.mri + 0.5), w('BY', CUE.mri + 0.65), w('MRI', CUE.mri + 0.8, GREEN)]]},
  {from: CUE.limit + 0.15, to: CUE.rule, size: 132, rows: [[w('ONLY', CUE.limit + 0.2), w('17', CUE.limit + 0.4, GREEN), w('MEN', CUE.limit + 0.5)], [w('ONLY', CUE.limit + 2.7, undefined, 110), w('10', CUE.limit + 2.85, GREEN, 110), w('WEEKS', CUE.limit + 3, undefined, 110)]]},
  {from: CUE.rule, to: CUE.result, size: 132, rows: [[w('ONE', CUE.rule), w('EXPERIMENT', CUE.rule + 0.2)], [w('NOT A RULE', CUE.rule + 1, GREEN, 86), w('FOR EVERYONE', CUE.rule + 1.3, undefined, 86)]]},
  {from: CUE.result, to: CUE.ask, size: 132, rows: [[w('SQUAT', CUE.result + 0.1), w('DEPTH', CUE.result + 0.25, GREEN)], [w('CAN CHANGE', CUE.result + 0.7, undefined, 78), w('MUSCLE GROWTH', CUE.result + 1, undefined, 78)]]},
  {from: CUE.ask, to: 99, size: 150, rows: [[w('DEEP', CUE.ask, GREEN), w('OR', CUE.ask + 0.2), w('HALF?', CUE.ask + 0.35)], [w('TELL US', CUE.ask + 0.9, undefined, 92), w('IN THE COMMENTS', CUE.ask + 1.1, undefined, 92)]]},
];

/** crossfade between the side stage and the front stage */
const FADE = 0.3;
/** words false: the same picture without any text, number or logo */
export const SquatFilm: React.FC<{words?: boolean}> = ({words = true}) => {
  useGlowTextures();
  const t = useCurrentFrame() / FPS;
  const cross = (c: number) => Math.min(1, Math.max(0, (t - c) / FADE + 0.5));
  const front = cross(CUE.adductors) - cross(CUE.limit); // 0 side, 1 front
  const chart = Math.max(env(t, CUE.quads + 0.1, CUE.ask + 0.4, 0.45, 0.8));
  return (
    <Words.Provider value={words}>
    <AbsoluteFill style={{backgroundColor: '#030504'}}>
      <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0}}>
        <defs>
          <MannequinDefsTall /><FlatDefs /><BarDefs /><PressDefs />
          <filter id="glow" x="-80%" y="-40%" width="260%" height="180%"><feGaussianBlur stdDeviation={8} /></filter>
          <linearGradient id="sfWaistG" gradientUnits="userSpaceOnUse" x1="0" y1="428" x2="0" y2="512"><stop offset="0" stopColor="#000" /><stop offset="1" stopColor="#fff" /></linearGradient>
          <mask id="sfWaist" maskUnits="userSpaceOnUse" x="0" y="0" width="1080" height="1920"><rect width={1080} height={1920} fill="url(#sfWaistG)" /></mask>
          <radialGradient id="sfPool"><stop offset="0" stopColor="#2F8A5E" stopOpacity="0.6" /><stop offset="1" stopColor="#2F8A5E" stopOpacity="0" /></radialGradient>
          <radialGradient id="sfShade"><stop offset="0" stopColor="#000" stopOpacity="0.8" /><stop offset="1" stopColor="#000" stopOpacity="0" /></radialGradient>
          <radialGradient id="sfGlow"><stop offset="0" stopColor="#1C9A60" stopOpacity="0.42" /><stop offset="0.5" stopColor="#0F5536" stopOpacity="0.26" /><stop offset="1" stopColor="#0F5536" stopOpacity="0" /></radialGradient>
          <linearGradient id="sfBeam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7DF0B4" stopOpacity="0" /><stop offset="0.5" stopColor="#7DF0B4" stopOpacity="0.34" /><stop offset="1" stopColor="#7DF0B4" stopOpacity="0" /></linearGradient>
          <linearGradient id="sfLine"><stop offset="0" stopColor="#D5FFE8" stopOpacity="0" /><stop offset="0.15" stopColor="#D5FFE8" /><stop offset="0.85" stopColor="#D5FFE8" /><stop offset="1" stopColor="#D5FFE8" stopOpacity="0" /></linearGradient>
          <linearGradient id="sfTop" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#030A06" /><stop offset={lerp(0.6, 0.8, chart)} stopColor="#030A06" stopOpacity={lerp(0.9, 1, chart)} /><stop offset="1" stopColor="#030A06" stopOpacity="0" /></linearGradient>
          <linearGradient id="sfLow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#04110A" stopOpacity="0" /><stop offset="0.12" stopColor="#04110A" stopOpacity="0.95" /><stop offset="0.5" stopColor="#04110A" /><stop offset="1" stopColor="#082417" /></linearGradient>
        </defs>
        <Defs />
        {front < 1 ? <Side t={t} /> : null}
        {front > 0 ? <g opacity={front}><FrontStage t={t} /></g> : null}
        <rect width={1080} height={lerp(470, 550, chart) - 75 * front - 70 * io(t, CUE.limit, CUE.limit + 0.8) * (1 - io(t, CUE.ask, CUE.ask + 0.8))} fill="url(#sfTop)" />
        <rect y={1080} width={1080} height={840} fill="url(#sfLow)" opacity={chart} />
      </svg>
      {words ? <Titles t={t} list={TITLES} /> : null}
      {LOOKS.map((q) => <Look key={q.name} t={t} q={q} />)}
      <Limits t={t} />
      <Summary t={t} />
      <Txt style={{left: 0, width: 1080, textAlign: 'center', top: 1504, fontWeight: 600, fontSize: 30, color: 'rgba(220,229,224,0.72)', opacity: env(t, CUE.quads + 0.6, CUE.ask + 0.2, 0.4, 0.3)}}>Kubo et al., 2019 · Eur J Appl Physiol</Txt>
    </AbsoluteFill>
    </Words.Provider>
  );
};
