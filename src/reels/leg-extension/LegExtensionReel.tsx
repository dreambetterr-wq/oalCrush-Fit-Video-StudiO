import React, {useEffect, useState} from 'react';
import {AbsoluteFill, continueRender, delayRender, staticFile, useCurrentFrame} from 'remotion';
import {MannequinDefsTall} from '../../mannequin2d/Mannequin2D';
import {lerp} from '../../mannequin2d/solid';
import {FlatDefs} from '../curls/flat/Figures';
import {env} from '../kit';
import {Defs, FLOOR, Room} from '../macro-test/MacroTest';
import art from './art.json';
import {TOP_CENTRES, TOP_IMAGES, TopDefs, TopView} from './TopView';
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
const WIDE: Omit<Shot, 't'> = {a: [472, 972, 1.045], b: [472, 1281, 1.045], cut: [0, 0, 0]};
const SOLO: Omit<Shot, 't'> = {a: [447, 1114, 1.42], b: [447, 1114, 1.42], cut: [0, 0, 0]};
const XRAY: Omit<Shot, 't'> = {a: [330, 838, 2.02], b: [330, 1318, 2.02], cut: [1, 1018, 1046]};
const SHOTS: Shot[] = [
  {t: 0, ...WIDE}, {t: 15, ...WIDE}, {t: 15.1, ...XRAY}, {t: 30.6, ...XRAY}, {t: 31.7, ...SOLO}, {t: 33.7, ...SOLO}, {t: 35.1, ...WIDE}, {t: 38, ...WIDE},
];
const camAt = (t: number) => {
  const i = Math.max(1, SHOTS.findIndex((s) => t < s.t) < 0 ? SHOTS.length - 1 : SHOTS.findIndex((s) => t < s.t));
  const [p, q] = [SHOTS[i - 1], SHOTS[i]];
  const k = io(t, p.t, q.t);
  const mix = (a: [number, number, number], b: [number, number, number]) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), Math.exp(lerp(Math.log(a[2]), Math.log(b[2]), k))];
  const c = [0, 1, 2].map((n) => (n ? (p.cut[0] && q.cut[0] ? lerp(p.cut[n], q.cut[n], k) : p.cut[0] ? p.cut[n] : q.cut[n]) : lerp(p.cut[0], q.cut[0], k)));
  return {a: mix(p.a, q.a), b: mix(p.b, q.b), cut: c};
};

// ── the view from above, 12-23 s: push in, 0.3 s crossfade, the zoom goes on ──
const UP = AT.vl - 0.05, DOWN = AT.xray - 0.05, FADE = 0.3;
const out3 = (t: number, a: number, b: number) => 1 - (1 - Math.min(1, Math.max(0, (t - a) / (b - a)))) ** 3;
const in3 = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a))) ** 3;
/** the whole picture zoomed about one point, both rows together */
const pushed = ([x, y, s]: number[], z: number, fx: number, fy: number) => [fx + (x - fx) * z, fy + (y - fy) * z, s * z];

// ── bars ────────────────────────────────────────────────────────────────
const PX = 30.2; // per percent, from zero, all four bars; each bar stands under its own leg
const Bar: React.FC<{x: number; v: number; lime?: boolean; on: number; k: number}> = ({x, v, lime, on, k}) => (
  <g opacity={on} transform={`translate(${x - 195} 1456)`}>
    <rect width={12.9 * PX} height={40} rx={8} fill="#fff" opacity={0.08} />
    {k > 0.002 ? <rect width={v * PX * k} height={40} rx={Math.min(8, (v * PX * k) / 2)} fill={lime ? 'url(#lxLime)' : 'url(#lxGrey)'} /> : null}
  </g>
);
const DATA = [
  {from: AT.vl, to: AT.rf, v: [9.7, 10.8], lime: false},
  {from: AT.rf, to: AT.xray, v: [4.6, 12.4], lime: true},
];

const useTextures = () => {
  const [h] = useState(() => delayRender('muscle textures'));
  useEffect(() => { Promise.all(['rf', 'vl', 'rf-glow', 'vl-glow', ...TOP_IMAGES, ...Object.keys(art.boxes)].map((n) => { const im = new Image(); im.src = staticFile(`textures/legext/${n}.webp`); return im.decode(); })).then(() => continueRender(h)); }, [h]);
};

export const LegExtensionReel: React.FC = () => {
  useTextures();
  const t = useCurrentFrame() / FPS;
  const cam = camAt(t);
  const flex = flexAt(t);
  const top = io(t, UP, UP + FADE) - io(t, DOWN, DOWN + FADE);
  const above = t > UP && t < DOWN + FADE;
  const z = t < AT.rf ? Math.exp(Math.log(2.3) * in3(t, 10.9, UP + FADE)) : Math.exp(Math.log(0.66) * (1 - out3(t, DOWN, 24.3)));
  const [fx, fy] = t < AT.rf ? [540, 1126] : [520, 1080];
  cam.a = pushed(cam.a, z, fx, fy); cam.b = pushed(cam.b, z, fx, fy);
  if (cam.cut[0]) { cam.cut[1] = fy + (cam.cut[1] - fy) * z; cam.cut[2] = fy + (cam.cut[2] - fy) * z; }
  const topZoom = (0.70 + 0.27 * out3(t, UP, 13.1)) * (1 + 0.03 * io(t, 12.6, 22.4)) * Math.exp(Math.log(1.55) * in3(t, 22.1, DOWN + FADE));
  const tip = 1 - 0.16 * (1 - out3(t, UP, 12.9)) - 0.12 * in3(t, 22.1, DOWN + FADE);
  const breath = 1.2 * Math.sin((2 * Math.PI * t) / REP);
  const pulse = 0.35 + 0.3 * (0.5 - 0.5 * Math.cos((2 * Math.PI * t) / 1.5));
  const one = env(t, AT.one - 0.1, AT.two + 0.1, 0.4, 0.4), two = env(t, AT.two - 0.05, AT.both + 0.2, 0.4, 0.5);
  const show = {
    vl: env(t, AT.vl - 0.7, AT.vl + 0.5, 0.5, 0.1),
    rf: 0,
    xray: env(t, AT.xray - 0.9, AT.solo + 0.4, 0.5, 0.6),
    line: io(t, AT.xray + 1.4, AT.xray + 2.4),
    pulse,
  };
  const on0 = 1 - env(t, 30.7, 34.9, 0.6, 0.8), on1 = 1;
  const [c, y0, y1] = cam.cut;
  const foot = 0;
  const stage = (i: number) => {
    const [x, y, s] = i ? cam.b : cam.a;
    const base = !i && Math.abs(cam.b[1] - cam.a[1]) > 200; // the lower row stands in front of its base
    return (
      <g transform={`translate(${x} ${y}) scale(${s})`}>
        <ellipse cx={20} cy={0} rx={430} ry={270} fill="url(#lxHalo)" opacity={0.75 + 0.5 * (i ? two : one) - 0.4 * (i ? one : two)} />
        {base ? null : <><ellipse cx={-20} cy={238} rx={470} ry={28} fill="url(#lxPool)" /><ellipse cx={-110} cy={234} rx={330} ry={10} fill="url(#lxShade)" /></>}
        <LegExtension i={i} flex={flex} breath={breath} dim={i ? one : two} noBase={base} {...show} />
      </g>
    );
  };
  const roomZ = (cam.b[2] / 1.045) ** 0.5;
  return (
    <AbsoluteFill style={{backgroundColor: '#030504'}}>
      <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0}}>
        <defs>
          <MannequinDefsTall /><FlatDefs /><MachineDefs /><TopDefs />
          <radialGradient id="lxHalo"><stop offset="0" stopColor="#1F8A58" stopOpacity="0.5" /><stop offset="0.55" stopColor="#125437" stopOpacity="0.26" /><stop offset="1" stopColor="#0B2E1E" stopOpacity="0" /></radialGradient>
          <radialGradient id="lxAbove"><stop offset="0" stopColor="#10492F" /><stop offset="0.5" stopColor="#0A2C1D" stopOpacity="0.85" /><stop offset="1" stopColor="#030A06" stopOpacity="0" /></radialGradient>
          <radialGradient id="lxPool"><stop offset="0" stopColor="#2F8A5E" stopOpacity="0.62" /><stop offset="1" stopColor="#2F8A5E" stopOpacity="0" /></radialGradient>
          <radialGradient id="lxShade"><stop offset="0" stopColor="#000" stopOpacity="0.85" /><stop offset="1" stopColor="#000" stopOpacity="0" /></radialGradient>
          <linearGradient id="lxGrey"><stop offset="0" stopColor="#66706B" /><stop offset="1" stopColor="#B9C3BE" /></linearGradient>
          <linearGradient id="lxLime"><stop offset="0" stopColor="#6FB51E" /><stop offset="1" stopColor="#B5FF3A" /></linearGradient>
          <linearGradient id="lxDark" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#030A06" /><stop offset="0.957" stopColor="#030A06" /><stop offset="1" stopColor="#030A06" stopOpacity="0" /></linearGradient>
          <linearGradient id="lxSoft" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#030A06" /><stop offset="1" stopColor="#030A06" stopOpacity="0" /></linearGradient>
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
        <g mask="url(#lxCut0)" opacity={on0}>{on0 > 0.004 ? stage(0) : null}</g>
        <g mask="url(#lxCut1)" opacity={on1}>{stage(1)}</g>
        {above ? (
          <g opacity={top}>
            <rect width={1080} height={1920} fill="#030A06" />
            <ellipse cx={495} cy={1000} rx={820} ry={760} fill="url(#lxAbove)" />
            <TopView zoom={topZoom} tip={tip} vl={1 - io(t, 15.9, 16.5)} rf={io(t, 16, 16.6)} work={1 - flex / 110} pulse={pulse} />
          </g>
        ) : null}
      </svg>
      <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0}}>
        <rect width={1080} height={585} fill="url(#lxDark)" />
        <rect y={558} width={1080} height={90} fill="url(#lxSoft)" opacity={Math.max(c, top, in3(t, 10.9, UP) * (t < AT.rf ? 1 : 0))} />
        <rect y={1420} width={1080} height={500} fill="url(#lxLow)" opacity={Math.max(c, top, in3(t, 10.9, UP) * (t < AT.rf ? 1 : 0))} />
        {DATA.map((d) => {
          const end = d.to - 0.25;
          const on = env(t, d.to - 1.95, end, 0.35, 0.3);
          return on > 0.01 ? <g key={d.from}><Bar x={TOP_CENTRES[0]} v={d.v[0]} on={on} k={io(t, d.to - 1.7, d.to - 0.9)} /><Bar x={TOP_CENTRES[1]} v={d.v[1]} lime={d.lime} on={on} k={io(t, d.to - 1.5, d.to - 0.7)} /></g> : null;
        })}
      </svg>
    </AbsoluteFill>
  );
};
