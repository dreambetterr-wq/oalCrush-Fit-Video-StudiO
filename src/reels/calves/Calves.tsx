import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {CalfDefs, CalfLeg, heelPath} from '../../mannequin2d/CalfLeg';
import {Lock, TubeDefs} from '../dropset/DropSet';
import {pr} from '../kit';
import {Defs, FLOOR, FONT, LIME, Room} from '../macro-test/MacroTest';
import {Titles, w, type Title} from '../titles';
import {kf} from '../voTimeline';

/**
 * "Calves won't grow?"
 * Kassiano et al. 2023, doi:10.1519/JSC.0000000000004460: 42 young women,
 * 8 weeks, 3 days a week, calf raise on a horizontal leg press. Thickness of
 * the inner calf (medial gastrocnemius): top half (0 to +25 deg) +3.4%, full
 * rep (-25 to +25) +6.7%, bottom half (-25 to 0) +15.2%, p <= 0.009.
 *
 * Scene times are placeholders until the voice file is here.
 */
const S = {hook: 0, legs: 3, bars: 10, rep: 15};
export const CALVES_SECONDS = 21;
const RED = '#FF3B3B';
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const TXT: React.CSSProperties = {position: 'absolute', fontFamily: FONT, fontWeight: 800, lineHeight: 1, color: '#fff', whiteSpace: 'nowrap', textShadow: '0 3px 18px #000, 0 0 6px #000'};
/** 0 = lowest, 1 = highest, eased, with a short hold at both ends */
const wave = (t: number, period: number) => {
  const x = (((t / period) % 1) + 1) % 1;
  return kf(x, [[0, 0], [0.06, 0], [0.46, 1], [0.54, 1], [0.97, 0], [1, 0]]);
};

/** The step: a solid block; its edge sits right under the ball of the foot. */
const Step: React.FC<{w?: number; h?: number; id: string}> = ({w: width = 150, h = 90, id}) => (
  <g>
    <linearGradient id={`${id}-front`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3B4640" /><stop offset="0.18" stopColor="#1C2320" /><stop offset="1" stopColor="#0B0F0D" /></linearGradient>
    <rect x={-3} y={0} width={width} height={h} rx={3} fill={`url(#${id}-front)`} stroke="#050807" strokeWidth={1} />
    <rect x={-3} y={0} width={width} height={6} rx={2.5} fill="#59665F" />
    <rect x={-3} y={0} width={width} height={1.6} rx={0.8} fill="#B9C5BE" />
    <rect x={-3} y={0} width={5} height={h} rx={2} fill="#4A564F" opacity={0.75} />
    <rect x={10} y={11} width={width - 26} height={2} rx={1} fill={LIME} opacity={0.65} />
  </g>
);

const arcD = (a: number, b: number, r: number) => {
  const p = heelPath(a, r);
  const q = heelPath(b, r);
  const R = Math.hypot(p.x, p.y);
  return `M${p.x} ${p.y} A${R} ${R} 0 0 ${b > a ? 1 : 0} ${q.x} ${q.y}`;
};
/** Range of the heel as a lime arc; the knob is where the heel is now. */
const HeelArc: React.FC<{from: number; to: number; heel: number; ghost?: boolean; r?: number; s?: number}> = ({from, to, heel, ghost = true, r = 17, s = 1}) => {
  const tick = (a: number) => {
    const p = heelPath(a, r - 5 * s);
    const q = heelPath(a, r + 5 * s);
    return `M${p.x} ${p.y} L${q.x} ${q.y}`;
  };
  const k = heelPath(heel, r);
  return (
    <g fill="none" strokeLinecap="round">
      {ghost ? <path d={arcD(-25, 25, r)} stroke="#6F7B74" strokeWidth={2 * s} strokeDasharray={`${1 * s} ${5 * s}`} /> : null}
      <path d={arcD(from, to, r)} stroke="#050807" strokeWidth={7.5 * s} opacity={0.6} />
      <path d={arcD(from, to, r)} stroke={LIME} strokeWidth={4 * s} />
      <path d={`${tick(from)} ${tick(to)}`} stroke={LIME} strokeWidth={3 * s} />
      <circle cx={k.x} cy={k.y} r={6.2 * s} fill="#fff" stroke="#0B120A" strokeWidth={1.6 * s} />
    </g>
  );
};

/** One or two big legs in the gym. (cx, cy) = the ball of the foot on screen. */
const BigLeg: React.FC<{t: number; heel: number; cx: number; cy: number; z: number; id: string; tension: number; arc?: [number, number]}> = ({t, heel, cx, cy, z, id, tension, arc}) => (
  <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
    <Defs /><defs><CalfDefs /></defs>
    <g style={{filter: 'blur(5px) brightness(0.9)'}}>
      <g transform={`translate(540 ${cy + 210}) scale(1.35) translate(-400 ${-FLOOR})`}><Room /></g>
    </g>
    <g transform={`translate(${cx} ${cy}) scale(${z})`}>
      {/* the other leg, a little further away, does the same rep */}
      <g transform="translate(24 -5) scale(0.97)"><CalfLeg heel={heel} id={`${id}f`} far /></g>
      <Step id={id} w={170} h={64} />
      <ellipse cx={14} cy={1} rx={30} ry={3} fill="#000" opacity={0.55} filter="url(#soft)" />
      <CalfLeg heel={heel} id={id} tension={tension} t={t} />
      {arc ? <HeelArc from={arc[0]} to={arc[1]} heel={heel} /> : null}
    </g>
  </svg>
);
const Shade: React.FC = () => <AbsoluteFill style={{background: 'linear-gradient(rgba(3,5,4,0.92) 0%, rgba(3,5,4,0.86) 24%, rgba(3,5,4,0.12) 36%, rgba(3,5,4,0) 74%, rgba(3,5,4,0.8) 82%, rgba(3,5,4,0.92) 100%)'}} />;

// ── three ranges ────────────────────────────────────────────────────────
const RANGE: {name: string; from: number; to: number}[] = [
  {name: 'TOP HALF', from: 0, to: 25},
  {name: 'FULL REP', from: -25, to: 25},
  {name: 'BOTTOM HALF', from: -25, to: 0},
];
const COL = [206, 500, 794]; // everything stays left of x 940
const Badge: React.FC<{i: number; x: number; y: number; size?: number; text: string; dim?: number}> = ({i, x, y, size = 50, text, dim = 0}) => (
  <div style={{...TXT, left: x - 150, width: 300, top: y, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, opacity: 1 - dim}}>
    <span style={{width: size * 1.35, height: size * 1.35, borderRadius: '50%', background: LIME, color: '#0B120A', textShadow: 'none', textAlign: 'center', fontSize: size * 1.15, lineHeight: `${size * 1.32}px`}}>{i + 1}</span>
    <span style={{fontSize: size}}>{text}</span>
  </div>
);
const Legs: React.FC<{t: number; active: number}> = ({t, active}) => {
  const Z = 1.9;
  const Y = 1140;
  return (
    <>
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        <Defs /><defs><CalfDefs /></defs>
        <g style={{filter: 'blur(4px) brightness(0.75)'}}><g transform={`translate(540 1330) scale(1.1) translate(-470 ${-FLOOR})`}><Room rack={false} /></g></g>
        <defs>
          <linearGradient id="cutTop" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#000" /><stop offset="1" stopColor="#fff" /></linearGradient>
          <mask id="cut" maskUnits="userSpaceOnUse" x={0} y={0} width={1080} height={1920}><rect x={0} y={570} width={1080} height={70} fill="url(#cutTop)" /><rect x={0} y={640} width={1080} height={1280} fill="#fff" /></mask>
        </defs>
        {RANGE.map((r, i) => {
          const heel = r.from + (r.to - r.from) * wave(t + 0.15 * i, r.to - r.from > 30 ? 2.2 : 1.7);
          const on = active === i;
          return (
            <g key={i} opacity={active < 0 || on ? 1 : 0.55}>
              <rect x={COL[i] - 142} y={574} width={284} height={842} rx={26} fill="#070B09" opacity={0.62} stroke={on ? LIME : '#3B4740'} strokeWidth={on ? 5 : 2.5} />
              <g mask="url(#cut)">
                <g transform={`translate(${COL[i] + 58} ${Y}) scale(${Z})`}>
                  <Step id={`st${i}`} w={42} h={62} />
                  <CalfLeg heel={heel} id={`leg${i}`} t={t} tension={on ? clamp(-heel / 20) : 0} shorts={false} />
                  <HeelArc from={r.from} to={r.to} heel={heel} r={18} s={1.35} />
                </g>
              </g>
            </g>
          );
        })}
      </svg>
      {RANGE.map((r, i) => <Badge key={i} i={i} x={COL[i]} y={1276} text={r.name} dim={active < 0 || active === i ? 0 : 0.55} />)}
    </>
  );
};

// ── results ─────────────────────────────────────────────────────────────
const PCT = [3.4, 6.7, 15.2];
const TOP = 742;
const H = 500;
const TW = 160;
const Bars: React.FC<{t: number; at: number[]}> = ({t, at}) => (
  <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
    <defs>
      <TubeDefs />
      {[['#FFFFFF', '#D3DDD6', '#93A399'], ['#FFFFFF', '#D3DDD6', '#93A399'], ['#E6FFD0', LIME, '#4C9A1C']].map((c, i) => <linearGradient key={i} id={`cf${i}`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor={c[0]} /><stop offset="0.45" stopColor={c[1]} /><stop offset="1" stopColor={c[2]} /></linearGradient>)}
    </defs>
    {PCT.map((p, i) => {
      const open = clamp((t - at[i]) / 0.5);
      const grow = pr(t, at[i] + 0.25, at[i] + 0.85, 'power3.out');
      const level = (p / 16) * H * grow; // one scale for all: a full tube = 16%
      const win = i === 2;
      const wavy = Array.from({length: 17}, (_, j) => `${-TW / 2 + (j * TW) / 16} ${(TOP + H - level + 4 * Math.sin(j * 0.7 + t * 8)).toFixed(1)}`).join('L');
      return (
        <g key={i} transform={`translate(${COL[i]} 0)`}>
          <rect x={-140} y={TOP - 152} width={280} height={H + 322} rx={28} fill="#050807" opacity={0.85} stroke={win && grow > 0 ? LIME : '#3B4740'} strokeWidth={win && grow > 0 ? 5 : 2.5} />
          <clipPath id={`ct${i}`}><rect x={-TW / 2} y={TOP} width={TW} height={H} rx={26} /></clipPath>
          <rect x={-TW / 2} y={TOP} width={TW} height={H} rx={26} fill="#0D1310" />
          <g clipPath={`url(#ct${i})`}>
            {grow > 0 ? <path d={`M${-TW / 2} ${TOP + H + 5} L${wavy} L${TW / 2} ${TOP + H + 5} Z`} fill={`url(#cf${i})`} /> : null}
            <rect x={-TW / 2} y={TOP} width={TW} height={H} fill="url(#glass)" />
          </g>
          <rect x={-TW / 2} y={TOP} width={TW} height={H} rx={26} fill="none" stroke="#8D9A92" strokeWidth={5} />
          <g fontFamily={FONT} fontWeight={800} textAnchor="middle">
            <text y={TOP - 34} fontSize={118} fill="#fff" opacity={1 - pr(t, at[i], at[i] + 0.15)}>?</text>
            <text y={TOP - 34} fontSize={94} fill={win ? LIME : '#fff'} opacity={clamp(grow * 3)}>+{(p * grow).toFixed(1)}%</text>
          </g>
          <Lock t={t} x={0} y={TOP + H * 0.56} open={open} seed={i * 1.7} />
        </g>
      );
    })}
  </svg>
);

// ── the slow rep ────────────────────────────────────────────────────────
const PHASE = [
  {name: 'SINK', at: S.rep},
  {name: 'PAUSE', at: S.rep + 2.2},
  {name: 'PUSH', at: S.rep + 3.5},
];
const slow = (t: number) => kf(t, [[S.rep, 25], [S.rep + 2.0, -25], [S.rep + 3.5, -25], [S.rep + 5, 25]]);
const TITLES: Title[] = [
  {from: -1, to: S.legs, size: 150, rows: [[w('CALVES', -1)], [w("WON'T GROW?", -1, RED)]]},
  {from: S.legs, to: S.bars, size: 130, rows: [[w('WHICH HALF', -1)], [w('GROWS MORE?', -1, LIME)]]},
  {from: S.bars, to: S.rep, size: 136, rows: [[w('INNER CALF', -1)], [w('THICKNESS', -1, LIME)]]},
  {from: S.rep, to: PHASE[1].at, size: 150, rows: [[w('LET YOUR', -1)], [w('HEEL SINK', -1, LIME)]]},
  {from: PHASE[1].at, to: PHASE[2].at, size: 190, rows: [[w('PAUSE', -1, LIME)]]},
  {from: PHASE[2].at, to: 99, size: 190, rows: [[w('PUSH', -1, LIME)]]},
];
const SMALL: React.CSSProperties = {...TXT, width: 900, textAlign: 'center', fontWeight: 600, fontSize: 34, top: 1440, textShadow: '0 0 3px #000, 0 0 7px #000, 0 2px 12px #000'};

export const Calves: React.FC = () => {
  const f = useCurrentFrame();
  const t = f / 30;
  const scene = t < S.legs ? 'hook' : t < S.bars ? 'legs' : t < S.rep ? 'bars' : 'rep';
  const hookHeel = -25 + 50 * wave(t, 1.6);
  const shift = scene === 'legs' || scene === 'bars' ? -40 : 0; // centred over the three columns
  return (
    <AbsoluteFill style={{background: '#050706', overflow: 'hidden'}}>
      {scene === 'hook' ? <BigLeg t={t} heel={hookHeel} cx={600} cy={1312} z={3.05} id="hk" tension={clamp(-hookHeel / 22)} arc={[-25, 25]} /> : null}
      {scene === 'rep' ? <BigLeg t={t} heel={slow(t)} cx={600} cy={1312} z={3.05} id="rp" tension={clamp(-slow(t) / 18)} arc={[-25, 25]} /> : null}
      {scene === 'hook' || scene === 'rep' ? <Shade /> : null}
      {scene === 'legs' ? <Legs t={t} active={Math.min(2, Math.floor((t - S.legs - 1) / 1.8))} /> : null}
      {scene === 'bars' ? (
        <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, filter: 'blur(4px) brightness(0.6)'}}><Defs /><g transform={`translate(540 1330) scale(1.1) translate(-470 ${-FLOOR})`}><Room /></g></svg>
      ) : null}
      <AbsoluteFill key={f} style={{willChange: 'transform'}}>
        {scene === 'bars' ? <Bars t={t} at={[S.bars + 0.6, S.bars + 1.7, S.bars + 2.8]} /> : null}
        {scene === 'bars' ? RANGE.map((r, i) => <Badge key={i} i={i} x={COL[i]} y={1266} text={r.name} />) : null}
        <div style={{position: 'absolute', inset: 0, transform: `translateX(${shift}px)`}}>
          <Titles t={t} list={TITLES} />
          {scene === 'hook' || scene === 'rep' ? null : <div style={{...SMALL, left: 90}}>Kassiano et al., 2023 · 42 young women</div>}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
