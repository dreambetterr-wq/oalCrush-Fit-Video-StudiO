import React, {useEffect, useState} from 'react';
import {AbsoluteFill, continueRender, delayRender, staticFile, useCurrentFrame} from 'remotion';
import {MannequinDefsTall} from '../../mannequin2d/Mannequin2D';
import {lerp} from '../../mannequin2d/solid';
import {FlatDefs} from '../curls/flat/Figures';
import {env} from '../kit';
import {Defs, FLOOR, Room} from '../macro-test/MacroTest';
import {LegExtension, MachineDefs} from './Machine';

/**
 * Leg extension, upright or leaning back: two athletes on the same machine,
 * one clock. Clean picture, without any text. Bars: thickness change of the
 * outer and the middle thigh muscle, one scale from zero.
 */
const FPS = 30;
export const LEG_EXTENSION_FRAMES = 38 * FPS;
const AT = {one: 5, two: 6.5, both: 8, vl: 12, rf: 16, xray: 23, solo: 31, back: 34, end: 38};
const soft = (x: number) => { const k = Math.min(1, Math.max(0, x)); return k * k * k * (k * (6 * k - 15) + 10); };
const io = (t: number, a: number, b: number) => soft((t - a) / (b - a));

// ── the rep: 14 in the whole reel, bent at frame 0 ──────────────────────
const REP = AT.end / 14;
export const flexAt = (t: number) => {
  const x = (((t % REP) + REP) % REP) / REP;
  return 110 * (x < 0.4 ? 1 - soft((x - 0.02) / 0.36) : x < 0.47 ? 0 : soft((x - 0.47) / 0.51));
};

// ── one camera for each athlete: place of the hip and scale ─────────────
type Shot = {t: number; a: [number, number, number]; b: [number, number, number]; cut: [number, number, number]};
const WIDE: Omit<Shot, 't'> = {a: [465, 880, 0.82], b: [465, 1320, 0.82], cut: [0, 0, 0]};
const NEAR: Omit<Shot, 't'> = {a: [460, 890, 0.85], b: [460, 1320, 0.85], cut: [0, 0, 0]};
const MUSCLE: Omit<Shot, 't'> = {a: [305, 800, 1.3], b: [305, 1280, 1.3], cut: [1, 966, 1052]};
const XRAY: Omit<Shot, 't'> = {a: [330, 838, 2.02], b: [330, 1318, 2.02], cut: [1, 1018, 1046]};
const SOLO: Omit<Shot, 't'> = {a: [360, 560, 1], b: [360, 1080, 1.25], cut: [0, 0, 0]};
const SHOTS: Shot[] = [
  {t: 0, ...WIDE}, {t: 4.8, ...WIDE}, {t: 6.2, ...NEAR}, {t: 7.8, ...NEAR}, {t: 9.4, ...WIDE}, {t: 11.6, ...WIDE},
  {t: 12.9, ...MUSCLE}, {t: 22.7, ...MUSCLE}, {t: 24.1, ...XRAY}, {t: 30.6, ...XRAY}, {t: 31.7, ...SOLO}, {t: 33.7, ...SOLO}, {t: 35.1, ...WIDE}, {t: 38, ...WIDE},
];
const camAt = (t: number) => {
  const i = Math.max(1, SHOTS.findIndex((s) => t < s.t) < 0 ? SHOTS.length - 1 : SHOTS.findIndex((s) => t < s.t));
  const [p, q] = [SHOTS[i - 1], SHOTS[i]];
  const k = io(t, p.t, q.t);
  const mix = (a: [number, number, number], b: [number, number, number]) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), Math.exp(lerp(Math.log(a[2]), Math.log(b[2]), k))];
  const c = [0, 1, 2].map((n) => (n ? (p.cut[0] && q.cut[0] ? lerp(p.cut[n], q.cut[n], k) : p.cut[0] ? p.cut[n] : q.cut[n]) : lerp(p.cut[0], q.cut[0], k)));
  return {a: mix(p.a, q.a), b: mix(p.b, q.b), cut: c};
};

// ── bars ────────────────────────────────────────────────────────────────
const PX = 66; // per percent, from zero, all four bars
const Bar: React.FC<{y: number; v: number; lime?: boolean; on: number; k: number}> = ({y, v, lime, on, k}) => (
  <g opacity={on}>
    <rect x={80} y={y} width={12.9 * PX} height={44} rx={8} fill="#fff" opacity={0.07} />
    {k > 0.002 ? <rect x={80} y={y} width={v * PX * k} height={44} rx={Math.min(8, (v * PX * k) / 2)} fill={lime ? 'url(#lxLime)' : 'url(#lxGrey)'} /> : null}
  </g>
);
const DATA = [
  {from: AT.vl, to: AT.rf, v: [9.7, 10.8], lime: false},
  {from: AT.rf, to: AT.xray, v: [4.6, 12.4], lime: true},
];

const useTextures = () => {
  const [h] = useState(() => delayRender('muscle textures'));
  useEffect(() => { Promise.all(['rf', 'vl'].map((n) => { const im = new Image(); im.src = staticFile(`textures/${n}.webp`); return im.decode(); })).then(() => continueRender(h)); }, [h]);
};

export const LegExtensionReel: React.FC = () => {
  useTextures();
  const t = useCurrentFrame() / FPS;
  const cam = camAt(t);
  const flex = flexAt(t);
  const breath = 1.2 * Math.sin((2 * Math.PI * t) / REP);
  const pulse = 0.35 + 0.3 * (0.5 - 0.5 * Math.cos((2 * Math.PI * t) / 1.5));
  const one = env(t, AT.one - 0.1, AT.two + 0.15, 0.4, 0.4), two = env(t, AT.two - 0.15, AT.both + 0.2, 0.4, 0.5);
  const show = {
    vl: env(t, AT.vl + 0.5, AT.rf + 0.3, 0.5, 0.5),
    rf: env(t, AT.rf, AT.xray + 0.5, 0.5, 0.4),
    xray: env(t, AT.xray + 0.2, AT.solo + 0.4, 0.8, 0.6),
    line: io(t, AT.xray + 1.9, AT.xray + 2.8),
    pulse,
  };
  const soloK = io(t, AT.solo - 0.3, AT.solo + 0.35) - io(t, AT.back - 0.1, AT.back + 0.7);
  const [c, y0, y1] = cam.cut;
  const foot = env(t, AT.vl + 0.5, AT.xray + 0.9, 0.5, 0.7);
  const stage = (i: number) => {
    const [x, y, s] = i ? cam.b : cam.a;
    return (
      <g transform={`translate(${x} ${y}) scale(${s}) translate(0 232)`}>
        <ellipse cx={60} cy={-190} rx={430} ry={270} fill="url(#lxHalo)" opacity={0.75 + 0.5 * (i ? two : one) - 0.4 * (i ? one : two)} />
        <ellipse cx={40} cy={8} rx={430} ry={26} fill="url(#lxPool)" />
        <ellipse cx={-50} cy={3} rx={240} ry={9} fill="url(#lxShade)" />
        <LegExtension i={i} flex={flex} breath={breath} dim={i ? one : two} {...show} />
      </g>
    );
  };
  const roomZ = (cam.b[2] / 0.82) ** 0.5;
  return (
    <AbsoluteFill style={{backgroundColor: '#030504'}}>
      <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0}}>
        <defs>
          <MannequinDefsTall /><FlatDefs /><MachineDefs />
          <radialGradient id="lxHalo"><stop offset="0" stopColor="#1F8A58" stopOpacity="0.5" /><stop offset="0.55" stopColor="#125437" stopOpacity="0.26" /><stop offset="1" stopColor="#0B2E1E" stopOpacity="0" /></radialGradient>
          <radialGradient id="lxPool"><stop offset="0" stopColor="#2F8A5E" stopOpacity="0.62" /><stop offset="1" stopColor="#2F8A5E" stopOpacity="0" /></radialGradient>
          <radialGradient id="lxShade"><stop offset="0" stopColor="#000" stopOpacity="0.85" /><stop offset="1" stopColor="#000" stopOpacity="0" /></radialGradient>
          <linearGradient id="lxGrey"><stop offset="0" stopColor="#66706B" /><stop offset="1" stopColor="#B9C3BE" /></linearGradient>
          <linearGradient id="lxLime"><stop offset="0" stopColor="#6FB51E" /><stop offset="1" stopColor="#B5FF3A" /></linearGradient>
          <linearGradient id="lxDark" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#030A06" /><stop offset="0.84" stopColor="#030A06" /><stop offset="1" stopColor="#030A06" stopOpacity="0" /></linearGradient>
          <linearGradient id="lxLow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#030A06" stopOpacity="0" /><stop offset="0.3" stopColor="#030A06" stopOpacity="0.9" /><stop offset="1" stopColor="#030A06" /></linearGradient>
          {[[0, y0 - 46, y0], [1, y1 + 46, y1]].map(([n, a, b]) => (
            <React.Fragment key={n}>
              <linearGradient id={`lxCutG${n}`} gradientUnits="userSpaceOnUse" x1="0" y1={a} x2="0" y2={b}><stop offset="0" stopColor="#fff" /><stop offset="1" stopColor="#fff" stopOpacity={1 - c} /></linearGradient>
              {n ? <linearGradient id="lxFoot" gradientUnits="userSpaceOnUse" x1="0" y1="1390" x2="0" y2="1444"><stop offset="0" stopColor="#000" stopOpacity={0} /><stop offset="1" stopColor="#000" stopOpacity={foot} /></linearGradient> : null}
              <mask id={`lxCut${n}`} maskUnits="userSpaceOnUse" x="0" y="0" width="1080" height="1920"><rect width={1080} height={1920} fill={`url(#lxCutG${n})`} />{n ? <rect y={1390} width={1080} height={530} fill="url(#lxFoot)" /> : null}</mask>
            </React.Fragment>
          ))}
        </defs>
        <Defs />
        <g transform={`translate(540 ${cam.b[1] + 232 * cam.b[2]}) scale(${roomZ}) translate(-540 ${-FLOOR})`} opacity={1 - 0.45 * c}><Room rack={false} /></g>
        <g mask="url(#lxCut0)" opacity={1 - soloK}>{stage(0)}</g>
        <g mask="url(#lxCut1)">{stage(1)}</g>
        <rect width={1080} height={585} fill="url(#lxDark)" />
        <rect y={1420} width={1080} height={500} fill="url(#lxLow)" opacity={c} />
        {DATA.map((d) => {
          const on = env(t, d.from + 0.5, d.to + 0.25, 0.4, 0.3);
          const k = io(t, d.to - 2, d.to - 1);
          return on > 0.01 ? <g key={d.from}><Bar y={986} v={d.v[0]} on={on} k={k} /><Bar y={1464} v={d.v[1]} lime={d.lime} on={on} k={k} /></g> : null;
        })}
      </svg>
    </AbsoluteFill>
  );
};
