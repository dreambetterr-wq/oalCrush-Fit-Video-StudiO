import React, {useEffect, useState} from 'react';
import {AbsoluteFill, continueRender, delayRender, staticFile, useCurrentFrame} from 'remotion';
import {MannequinDefsTall} from '../../mannequin2d/Mannequin2D';
import {lerp} from '../../mannequin2d/solid';
import {FlatDefs} from '../curls/flat/Figures';
import {env} from '../kit';
import {Defs, FLOOR, Room} from '../macro-test/MacroTest';
import art from './art.json';
import {DIVE, Dive, MID, diveAt, shapeAt} from './Dive';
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
const PAIR: Omit<Shot, 't'> = {a: [330, 805, 1.35], b: [330, 1283, 1.35], cut: [1, 966, 1052]};
const XRAY: Omit<Shot, 't'> = {a: [330, 838, 2.02], b: [330, 1318, 2.02], cut: [1, 1018, 1046]};
const FAR: Omit<Shot, 't'> = {a: [-170, 890, 5], b: [-170, 1370, 5], cut: [1, 1018, 1046]}; // out of the muscle
const CENTRE = 1030; // height of the middle of the muscle in the dive
const SHOTS: Shot[] = [
  {t: 0, ...WIDE}, {t: 11.7, ...WIDE}, {t: 12.5, ...SOLO}, {t: 13.8, ...SOLO}, {t: 14.5, ...PAIR}, {t: 16, ...PAIR},
  {t: 16.7, ...SOLO}, {t: 20.6, ...SOLO}, {t: 21.3, ...PAIR}, {t: 22.7, ...PAIR}, {t: DIVE.out - 0.05, ...FAR}, {t: DIVE.out + 1, ...XRAY}, {t: 30.6, ...XRAY}, {t: 31.7, ...SOLO}, {t: 33.7, ...SOLO}, {t: 35.1, ...WIDE}, {t: 38, ...WIDE},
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
  useEffect(() => { Promise.all(['rf', 'vl', 'rf-glow', 'vl-glow', ...Object.keys(art.boxes)].map((n) => { const im = new Image(); im.src = staticFile(`textures/legext/${n}.webp`); return im.decode(); })).then(() => continueRender(h)); }, [h]);
};

export const LegExtensionReel: React.FC = () => {
  useTextures();
  const t = useCurrentFrame() / FPS;
  const cam = camAt(t);
  const flex = flexAt(t);
  // the dive: the camera stays on the middle of the muscle of mannequin 2
  const diving = t > AT.xray - 0.2 && t < DIVE.out;
  const dv = diveAt(t);
  if (diving) {
    const m = shapeAt(1, flex);
    const mid = [0, 1].map((n) => (1 - MID) ** 2 * m.o[n] + 2 * MID * (1 - MID) * m.c[n] + MID ** 2 * m.e[n]);
    const k = io(t, AT.xray - 0.2, DIVE.from);
    const s = t < DIVE.from ? Math.exp(lerp(Math.log(PAIR.b[2]), Math.log(dv.scale), k)) : dv.scale;
    const [x1, y1] = [540 - mid[0] * s, CENTRE + mid[1] * s];
    cam.b = [lerp(PAIR.b[0], x1, k), lerp(PAIR.b[1], y1, k), s];
    cam.cut[0] = 1 - k;
  }
  const solid = io(t, DIVE.from, DIVE.from + 0.2);
  const inside = io(dv.turn, 20, 50);
  const diveOn = diving ? solid : 1 - io(t, DIVE.out, DIVE.out + 0.28);
  const breath = 1.2 * Math.sin((2 * Math.PI * t) / REP);
  const pulse = 0.35 + 0.3 * (0.5 - 0.5 * Math.cos((2 * Math.PI * t) / 1.5));
  const one = env(t, AT.one - 0.1, AT.two + 0.1, 0.4, 0.4), two = env(t, AT.two - 0.05, AT.both + 0.2, 0.4, 0.5);
  const show = {
    vl: env(t, AT.vl + 0.2, AT.rf + 0.4, 0.4, 0.4),
    rf: env(t, AT.rf + 0.1, AT.xray + 0.6, 0.5, 0.4),
    xray: env(t, AT.xray + 0.1, AT.solo + 0.4, 0.8, 0.6),
    line: io(t, DIVE.out + 1, DIVE.out + 1.9),
    pulse,
  };
  // muscle scenes: first 1 alone, then 2 alone from the same camera, both only with the bars
  const on0 = 1 - env(t, 13.25, 14.35, 0.3, 0.4) - env(t, 18.6, 21.15, 0.3, 0.4) - env(t, 30.7, 34.9, 0.6, 0.8) - env(t, AT.xray - 0.15, DIVE.out + 0.02, 0.4, 0.02);
  const on1 = 1 - env(t, 11.7, 13.3, 0.4, 0.3) - env(t, 15.95, 18.65, 0.4, 0.3);
  const [c, y0, y1] = cam.cut;
  const foot = env(t, 14, 16.3, 0.4, 0.4) + env(t, 20.9, 23.3, 0.4, 0.4);
  const stage = (i: number) => {
    const [x, y, s] = i ? cam.b : cam.a;
    const base = !i && Math.abs(cam.b[1] - cam.a[1]) > 200; // the lower row stands in front of its base
    return (
      <g transform={`translate(${x} ${y}) scale(${s})`}>
        <ellipse cx={20} cy={0} rx={430} ry={270} fill="url(#lxHalo)" opacity={0.75 + 0.5 * (i ? two : one) - 0.4 * (i ? one : two)} />
        {base ? null : <><ellipse cx={-20} cy={238} rx={470} ry={28} fill="url(#lxPool)" /><ellipse cx={-110} cy={234} rx={330} ry={10} fill="url(#lxShade)" /></>}
        <LegExtension i={i} flex={flex} breath={breath} dim={i ? one : two} noBase={base} solid={diving && solid > 0.98 ? 1 - io(dv.turn, 2, 34) : undefined} {...show} />
      </g>
    );
  };
  const roomZ = (cam.b[2] / 1.045) ** 0.5;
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
        <g transform={`translate(540 ${cam.b[1] + 232 * cam.b[2]}) scale(${roomZ}) translate(-540 ${-FLOOR})`} opacity={(1 - 0.45 * c) * (diving ? 1 - 0.6 * inside : 1)}><Room rack={false} /></g>
        <g mask="url(#lxCut0)" opacity={on0}>{on0 > 0.004 ? stage(0) : null}</g>
        <g mask="url(#lxCut1)" opacity={on1 * (diving ? 1 - inside : 1)}>{on1 > 0.004 && !(diving && inside > 0.995) ? (
          diving ? <g style={{filter: dv.turn > 1 ? `blur(${(dv.turn * 0.08).toFixed(2)}px)` : undefined}}><g transform={`translate(540 0) scale(${Math.max(0.02, Math.cos((dv.turn * Math.PI) / 180)).toFixed(4)} 1) translate(-540 0)`}>{stage(1)}</g></g> : stage(1)
        ) : null}</g>
      </svg>
      {t > DIVE.from && diveOn > 0.002 ? <Dive t={t} flex={flex} centre={CENTRE} opacity={diveOn} /> : null}
      <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0}}>
        <rect width={1080} height={585} fill="url(#lxDark)" />
        <rect y={558} width={1080} height={90} fill="url(#lxSoft)" opacity={Math.max(c, diving ? io(t, AT.xray + 0.2, DIVE.from) : 0)} />
        <rect y={1420} width={1080} height={500} fill="url(#lxLow)" opacity={Math.max(c, diving ? io(t, AT.xray + 0.2, DIVE.from) : 0)} />
        {DATA.map((d) => {
          const on = env(t, d.to - 1.95, d.to + 0.1, 0.4, 0.3);
          const k = io(t, d.to - 1.7, d.to - 0.7);
          return on > 0.01 ? <g key={d.from}><Bar y={986} v={d.v[0]} on={on} k={k} /><Bar y={1464} v={d.v[1]} lime={d.lime} on={on} k={k} /></g> : null;
        })}
      </svg>
    </AbsoluteFill>
  );
};
