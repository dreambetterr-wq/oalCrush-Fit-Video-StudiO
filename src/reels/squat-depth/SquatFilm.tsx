import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {useGlowTextures} from '../../mannequin2d/GlowMuscle';
import {MannequinDefsTall, along} from '../../mannequin2d/Mannequin2D';
import {BarDefs} from '../curls/Columns';
import {FlatDefs} from '../curls/flat/Figures';
import {Logo, env, pr} from '../kit';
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
const CUE = {
  which: 2.4, // "which builds more muscle?"
  half: 4.5,
  deep: 7.5,
  study: 10.5,
  mri: 12.8,
  quads: 15,
  quadBars: 16.9,
  glutes: 22.5,
  gluteBars: 24.6,
  both: 25.6, // camera back to both
  adductors: 30,
  adductorBars: 31.9,
  result: 36.3,
  equal: 39.4,
  brand: 42,
  end: 45,
};
const GREEN = '#2FDB87', GREY = '#AEB8B3';
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const soft = (x: number) => { const k = Math.min(1, Math.max(0, x)); return k * k * k * (k * (6 * k - 15) + 10); };
const io = (t: number, a: number, b: number) => soft((t - a) / (b - a));

// ── the rep ─────────────────────────────────────────────────────────────
/** 3 s: controlled way down, short load at the bottom, stronger way up, breath at the top. Bottom at 0, 3, 6 ... */
const REP = 3;
const DEEP = [90, 140];
const rep = (t: number) => {
  const x = ((t % REP) + REP) % REP;
  if (x < 1.15) { const k = (x - 0.07) / 1.08; return {d: 1 - soft(k), hinge: 3 * Math.sin(Math.PI * Math.min(1, Math.max(0, k))) ** 2 * (k < 0 ? 0 : 1) * -1}; }
  if (x < 1.5) return {d: 0, hinge: 0};
  const k = (x - 1.5) / 1.5;
  return {d: soft(k), hinge: -4.5 * Math.sin(Math.PI * k) ** 2 * (1 - k)};
};
export const bodyAt = (i: number, t: number) => {
  const {d, hinge} = rep(t);
  const breath = 0.9 * Math.sin((2 * Math.PI * t) / REP) * (1 - d); // never frozen at the top
  return {knee: lerp(7.5, DEEP[i], d) + breath, hinge: hinge * (i ? 1 : 0.7)};
};

// ── camera ──────────────────────────────────────────────────────────────
// stage: figure units, floor y = 0, half squat left, deep squat right
const X = [-208, 208];
type Cam = {t: number; x: number; y: number; z: number; sy: number}; // stage point (x, y) is at (540, sy)
const CAM: Cam[] = [
  {t: 0, x: 104, y: -235, z: 1.72, sy: 1110},
  {t: 1.1, x: 42, y: -240, z: 1.27, sy: 1235},
  {t: 1.7, x: 42, y: -240, z: 1.28, sy: 1235},
  {t: 3.1, x: 46, y: -235, z: 1.42, sy: 1235},
  {t: 4.3, x: 30, y: -235, z: 1.33, sy: 1240},
  {t: 5.2, x: -96, y: -230, z: 1.4, sy: 1245},
  {t: 7.4, x: -90, y: -230, z: 1.43, sy: 1245},
  {t: 8.2, x: 132, y: -230, z: 1.43, sy: 1245},
  {t: 10.3, x: 138, y: -230, z: 1.46, sy: 1245},
  {t: 11.3, x: 42, y: -240, z: 1.28, sy: 1235},
  {t: 14.7, x: 42, y: -240, z: 1.34, sy: 1240},
  {t: 16.3, x: 212, y: -205, z: 1.98, sy: 725},
  {t: 22.2, x: 208, y: -200, z: 2.12, sy: 725},
  {t: 23.5, x: 252, y: -190, z: 2.2, sy: 725},
  {t: 25.5, x: 254, y: -190, z: 2.26, sy: 725},
  {t: 27, x: 42, y: -215, z: 1.3, sy: 800},
  {t: 30, x: 42, y: -215, z: 1.34, sy: 800},
  {t: 36.2, x: 42, y: -230, z: 1.24, sy: 832},
  {t: 37.4, x: 42, y: -230, z: 0.79, sy: 943},
  {t: 42, x: 42, y: -230, z: 0.82, sy: 940},
  {t: 45, x: 42, y: -230, z: 0.86, sy: 928},
];
const camAt = (t: number): Cam => {
  const i = Math.max(1, CAM.findIndex((c) => t < c.t) < 0 ? CAM.length - 1 : CAM.findIndex((c) => t < c.t));
  const [a, b] = [CAM[i - 1], CAM[i]];
  const k = io(t, a.t, b.t);
  const z = Math.exp(lerp(Math.log(a.z), Math.log(b.z), k));
  // the close shots follow the hips a little
  const close = Math.min(1, Math.max(0, (z - 1.6) / 0.3));
  const rise = squat(bodyAt(1, t).knee).hip.y - squat(DEEP[1]).hip.y;
  return {t, x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k) + 0.5 * close * rise, z, sy: lerp(a.sy, b.sy, k)};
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
      <text x={-120} y={-56} textAnchor="end" fontFamily={FONT} fontWeight={800} fontSize={74} fill={c} opacity={k} style={{filter: 'drop-shadow(0 2px 8px #000)'}}>{Math.round(knee)}°</text>
      <text x={-122} y={-26} textAnchor="end" fontFamily={FONT} fontWeight={600} fontSize={25} letterSpacing={1.5} fill="#DCE5E0" opacity={k}>KNEE BEND</text>
    </g>
  );
};

const Side: React.FC<{t: number}> = ({t}) => {
  const c = camAt(t);
  const quads = env(t, CUE.quads + 0.9, CUE.glutes + 0.25, 0.6, 0.4);
  const glutes = env(t, CUE.glutes + 0.3, CUE.adductors + 0.6, 0.6, 0.1);
  const pulse = 0.3 + 0.3 * (0.5 - 0.5 * Math.cos((2 * Math.PI * t) / 1.5));
  const dim = [
    Math.max(0.62 * env(t, CUE.deep, CUE.study + 0.3, 0.5, 0.5), 0.8 * env(t, CUE.quads + 0.2, CUE.both + 0.7, 0.8, 0.8)),
    0.62 * env(t, CUE.half, CUE.deep + 0.2, 0.5, 0.5),
  ];
  const ang = [env(t, CUE.half + 0.3, CUE.deep + 0.1), env(t, CUE.deep + 0.3, CUE.study + 0.1)];
  const scan = env(t, CUE.study + 1, CUE.quads, 0.4, 0.5);
  const sy = -215 + 130 * Math.cos(((t - CUE.study - 1) * 2 * Math.PI) / 3.2);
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
  const z = lerp(1.33, 1.36, io(t, CUE.adductors, CUE.result + 0.4));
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

// ── charts ──────────────────────────────────────────────────────────────
const PCT = 90; // px per percent, from zero, the same for the three muscles
const T: React.CSSProperties = {position: 'absolute', fontFamily: FONT, color: '#fff', whiteSpace: 'nowrap', lineHeight: 1};
const Row: React.FC<{t: number; from: number; at: number; y: number; name: string; value: number; deep?: boolean}> = ({t, from, at, y, name, value, deep}) => {
  const k = pr(t, at, at + 0.95, 'power3.out');
  const show = pr(t, from + 0.25, from + 0.65);
  const c = deep ? GREEN : GREY;
  return (
    <div style={{position: 'absolute', left: 0, top: y, opacity: show}}>
      <div style={{...T, left: 80, top: 0, fontWeight: 800, fontSize: 40, letterSpacing: '0.03em', color: c}}>{name}</div>
      <div style={{position: 'absolute', left: 80, top: 48, width: 7 * PCT, height: 58, borderRadius: 8, background: 'rgba(255,255,255,0.07)'}} />
      <div style={{position: 'absolute', left: 80, top: 48, width: value * PCT * k, height: 58, borderRadius: 8, background: deep ? 'linear-gradient(90deg,#0E7A48,#2FDB87)' : 'linear-gradient(90deg,#66706B,#B9C3BE)', boxShadow: deep ? '0 0 34px rgba(47,219,135,0.45)' : 'none'}} />
      <div style={{...T, left: 80 + 7 * PCT + 26, top: 18, fontWeight: 800, fontSize: 104, opacity: pr(t, at - 0.05, at + 0.15), color: deep ? GREEN : '#E6ECE9', fontVariantNumeric: 'tabular-nums'}}>+{(value * k).toFixed(1)}%</div>
    </div>
  );
};
const LOOKS = [
  {name: 'QUADRICEPS', part: 'FRONT OF THE THIGH', from: CUE.quads + 0.2, to: CUE.glutes, at: CUE.quadBars, deep: 4.9, half: 4.6},
  {name: 'GLUTEUS MAXIMUS', part: 'BACK OF THE HIP', from: CUE.glutes + 0.1, to: CUE.adductors - 0.1, at: CUE.gluteBars, deep: 6.7, half: 2.2},
  {name: 'ADDUCTORS', part: 'INNER THIGH', from: CUE.adductors - 0.02, to: CUE.result, at: CUE.adductorBars, deep: 6.2, half: 2.7},
];
const Look: React.FC<{t: number; q: (typeof LOOKS)[number]}> = ({t, q}) => {
  const k = env(t, q.from, q.to + 0.1, 0.35, 0.25);
  if (k <= 0.001) return null;
  const up = (1 - pr(t, q.from, q.from + 0.5)) * 40;
  return (
    <div style={{position: 'absolute', inset: 0, opacity: k}}>
      <div style={{...T, left: 80, top: 244 + up, fontWeight: 600, fontSize: 44, letterSpacing: '0.1em', color: GREEN}}>{q.part}</div>
      <div style={{...T, left: 76, top: 290 + up, fontWeight: 800, fontSize: q.name.length > 12 ? 128 : 142, letterSpacing: '-0.005em', textShadow: '0 4px 26px #000'}}>{q.name}</div>
      <Row t={t} from={q.from} at={q.at} y={1146} name="DEEP SQUAT" value={q.deep} deep />
      <Row t={t} from={q.from} at={q.at + 0.55} y={1276} name="HALF SQUAT" value={q.half} />
      <div style={{...T, left: 80, top: 1420, display: 'flex', alignItems: 'center', gap: 16, fontWeight: 600, fontSize: 36, color: '#DCE5E0', opacity: pr(t, q.from + 0.4, q.from + 0.8)}}>
        <span style={{border: `3px solid ${GREEN}`, borderRadius: 8, padding: '5px 12px 6px', fontWeight: 800, color: GREEN}}>MRI</span>MUSCLE VOLUME CHANGE, 10 WEEKS
      </div>
    </div>
  );
};
const Summary: React.FC<{t: number}> = ({t}) => {
  const k = env(t, CUE.result + 0.3, CUE.brand + 0.2, 0.4, 0.35);
  if (k <= 0.001) return null;
  const S = 62;
  return (
    <div style={{position: 'absolute', inset: 0, opacity: k}}>
      {[LOOKS[1], LOOKS[2], LOOKS[0]].map((q, n) => {
        const at = CUE.result + 0.6 + 0.3 * n;
        const g = pr(t, at, at + 0.8);
        const back = n === 2 ? 0.55 * (1 - io(t, CUE.equal - 0.1, CUE.equal + 0.3)) : 0.55 * io(t, CUE.equal - 0.1, CUE.equal + 0.3);
        return (
          <div key={q.name} style={{position: 'absolute', left: 0, top: 1136 + n * 118, opacity: pr(t, at - 0.2, at + 0.1) * (1 - back)}}>
            <div style={{...T, left: 80, top: 25, fontWeight: 800, fontSize: 50}}>{n === 0 ? 'GLUTES' : q.name}</div>
            {[q.deep, q.half].map((v, i) => (
              <React.Fragment key={i}>
                <div style={{position: 'absolute', left: 345, top: 8 + i * 46, width: v * S * g, height: 34, borderRadius: 6, background: i ? 'linear-gradient(90deg,#66706B,#B9C3BE)' : 'linear-gradient(90deg,#0E7A48,#2FDB87)'}} />
                <div style={{...T, left: 345 + v * S * g + 16, top: 1 + i * 46, fontWeight: 800, fontSize: 48, color: i ? '#E6ECE9' : GREEN}}>+{v.toFixed(1)}%</div>
              </React.Fragment>
            ))}
          </div>
        );
      })}
    </div>
  );
};

const TITLES: Title[] = [
  {from: 0, to: CUE.which, size: 150, rows: [[w('DEEP SQUAT', -1, GREEN)], [w('OR', -1), w('HALF', -1), w('SQUAT?', -1)]]},
  {from: CUE.which, to: CUE.half, size: 150, rows: [[w('WHICH', CUE.which), w('BUILDS', CUE.which + 0.2)], [w('MORE', CUE.which + 0.5), w('MUSCLE?', CUE.which + 0.7, GREEN)]]},
  {from: CUE.half, to: CUE.deep, size: 150, rows: [[w('HALF', CUE.half), w('SQUAT', CUE.half + 0.15)], [w('THIGHS STAY ABOVE PARALLEL', CUE.half + 0.7, '#DCE5E0', 64)]]},
  {from: CUE.deep, to: CUE.study, size: 150, rows: [[w('DEEP', CUE.deep, GREEN), w('SQUAT', CUE.deep + 0.15, GREEN)], [w('HIPS GO BELOW THE KNEES', CUE.deep + 0.7, '#DCE5E0', 64)]]},
  {from: CUE.study, to: CUE.mri, size: 150, rows: [[w('17', CUE.study, GREEN), w('MEN', CUE.study + 0.15)], [w('10', CUE.study + 0.7, GREEN), w('WEEKS', CUE.study + 0.85)], [w('FULL SQUAT GROUP VS HALF SQUAT GROUP', CUE.study + 1.2, '#DCE5E0', 46)]]},
  {from: CUE.mri, to: CUE.quads + 0.2, size: 130, rows: [[w('MUSCLE', CUE.mri), w('VOLUME', CUE.mri + 0.2)], [w('MEASURED', CUE.mri + 0.5), w('BY', CUE.mri + 0.65), w('MRI', CUE.mri + 0.8, GREEN)]]},
  {from: CUE.result + 0.1, to: CUE.equal, size: 132, rows: [[w('DEEPER', CUE.result + 0.15, GREEN), w('SQUAT:', CUE.result + 0.3)], [w('MORE', CUE.result + 0.7, undefined, 86), w('GLUTES', CUE.result + 0.85, undefined, 86), w('+', CUE.result + 1, undefined, 86), w('ADDUCTORS', CUE.result + 1.1, undefined, 86)]]},
  {from: CUE.equal, to: CUE.brand, size: 132, rows: [[w('QUADRICEPS:', CUE.equal)], [w('ALMOST', CUE.equal + 0.4, undefined, 110), w('THE', CUE.equal + 0.55, undefined, 110), w('SAME', CUE.equal + 0.7, undefined, 110)]]},
  {from: CUE.brand, to: 99, size: 108, rows: [[w('TRAIN', CUE.brand + 0.1), w('SMARTER.', CUE.brand + 0.25)], [w('UNDERSTAND', CUE.brand + 0.7, GREEN), w('BETTER.', CUE.brand + 0.9, GREEN)]]},
];

/** crossfade between the side stage and the front stage */
const FADE = 0.3;
export const SquatFilm: React.FC = () => {
  useGlowTextures();
  const t = useCurrentFrame() / FPS;
  const cross = (c: number) => Math.min(1, Math.max(0, (t - c) / FADE + 0.5));
  const front = cross(CUE.adductors) - cross(CUE.result); // 0 side, 1 front
  const chart = Math.max(env(t, CUE.quads + 0.2, 99, 0.9, 0.5));
  return (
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
        <rect width={1080} height={lerp(470, 550, chart) - 75 * front - 70 * io(t, CUE.result, CUE.result + 0.8)} fill="url(#sfTop)" />
        <rect y={1080} width={1080} height={840} fill="url(#sfLow)" opacity={chart} />
      </svg>
      <Titles t={t} list={TITLES} />
      {LOOKS.map((q) => <Look key={q.name} t={t} q={q} />)}
      <Summary t={t} />
      {t > CUE.brand ? <Logo x={540} y={1335} k={pr(t, CUE.brand + 0.3, CUE.brand + 1.6, 'none')} scale={0.72} /> : null}
      <div style={{...T, left: 0, width: 1080, textAlign: 'center', top: 1504, fontWeight: 600, fontSize: 30, color: 'rgba(220,229,224,0.72)', opacity: env(t, CUE.quads + 0.6, CUE.brand + 0.2, 0.4, 0.3)}}>Kubo et al., 2019 · Eur J Appl Physiol</div>
    </AbsoluteFill>
  );
};
