import React from 'react';
import {Easing, interpolate} from 'remotion';
import {reel} from '../kit';
import DATA from './data.json';
import {KIT} from './KitCoach';
import {cameraAt, clipTime, MatchCutCfg} from './matchCut';
import {project} from './stage';

/**
 * v3: why the REAL ONE is right, drawn on the side view before the push-in.
 *   1. a straight line toes → shoulders → head: "Straight body = core ON"
 *   2. a pulsing glow on the chest + a floor arrow: "CHEST does the work" / "chest to the floor"
 *   3. the live elbow angle and a triceps label: "Elbows bend ~90°"
 * Points come from the tracked coach clip (data.json) projected with the shot's camera, so they follow every rep.
 */
const C = DATA.coach;
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const sample = (arr: number[], f: number) => {
  const i = Math.max(0, Math.min(arr.length - 1.001, f));
  const i0 = Math.floor(i);
  return lerp(arr[i0], arr[i0 + 1], i - i0);
};
const sample3 = (arr: number[][], f: number) => [0, 1, 2].map((k) => sample(arr.map((v) => v[k]), f)) as [number, number, number];
const clampI = (t: number, a: number, b: number, e: (x: number) => number = (x) => x) => interpolate(t, [a, b], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: e});
const pop = (t: number, a: number) => clampI(t, a, a + 0.35, Easing.out(Easing.back(1.6)));

const NEON = KIT.stripe;
const INK = '#0a0a0a';
/** the toes on screen in the static side view (measured on the render) */
const TOE = {x: 118, y: 1088};

const Pill: React.FC<{x: number; y: number; k: number; children: React.ReactNode; bg?: string; fg?: string; fs?: number}> = ({x, y, k, children, bg = '#fff', fg = INK, fs = 44}) =>
  k <= 0.001 ? null : (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        transform: `translate(-50%, -50%) scale(${0.6 + 0.4 * k})`,
        opacity: Math.min(1, k * 1.5),
        padding: `${fs * 0.32}px ${fs * 0.6}px ${fs * 0.26}px`,
        borderRadius: 999,
        background: bg,
        color: fg,
        border: `4px solid ${INK}`,
        fontFamily: reel.title,
        fontWeight: 800,
        fontSize: fs,
        lineHeight: 1.05,
        whiteSpace: 'nowrap',
        boxShadow: '0 10px 26px rgba(0,0,0,0.3)',
      }}
    >
      {children}
    </div>
  );

export const FormOverlay: React.FC<{c: MatchCutCfg; tLocal: number; at: {line: number; chest: number; slow: number; end: number}; t: number}> = ({c, tLocal, at, t}) => {
  const out = 1 - clampI(t, at.end - 0.35, at.end);
  if (out <= 0 || t < at.line - 0.05) return null;
  const cam = cameraAt(c, tLocal);
  const f = clipTime(c, tLocal) * C.fps;
  const sh = project(cam, sample3(C.shoulderR, f));
  const el = project(cam, sample3(C.elbow, f));
  const wr = project(cam, sample3(C.wrist, f));
  const ang = Math.round(sample(C.angle, f));

  // 1. body line: toes → shoulder, extended past the head
  const kL = clampI(t, at.line, at.line + 0.6, Easing.out(Easing.cubic));
  const dx = sh.x - TOE.x;
  const dy = sh.y - TOE.y;
  const end = {x: TOE.x + dx * 1.17 * kL, y: TOE.y + dy * 1.17 * kL};
  const mid = {x: TOE.x + dx * 0.5, y: TOE.y + dy * 0.5};

  // 2. chest: between the shoulder and the hands' line, a little toward the hips
  const chest = {x: sh.x - 95, y: sh.y + 70};
  const kC = pop(t, at.chest);
  const pulse = 0.75 + 0.25 * Math.sin(t * 7);
  const floorY = wr.y + 18;

  // 3. elbow angle + triceps
  const kE = pop(t, at.slow);
  const tri = {x: lerp(sh.x, el.x, 0.5), y: lerp(sh.y, el.y, 0.5)};

  return (
    <div style={{position: 'absolute', inset: 0, opacity: out}}>
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
        <defs>
          <radialGradient id="chestGlow">
            <stop offset="0%" stopColor={NEON} stopOpacity={0.95} />
            <stop offset="55%" stopColor={NEON} stopOpacity={0.45} />
            <stop offset="100%" stopColor={NEON} stopOpacity={0} />
          </radialGradient>
        </defs>
        {kL > 0 ? (
          <>
            <line x1={TOE.x} y1={TOE.y} x2={end.x} y2={end.y} stroke={INK} strokeWidth={14} strokeLinecap="round" opacity={0.55} />
            <line x1={TOE.x} y1={TOE.y} x2={end.x} y2={end.y} stroke={NEON} strokeWidth={8} strokeLinecap="round" strokeDasharray="26 16" />
            <circle cx={TOE.x} cy={TOE.y} r={12} fill={NEON} stroke={INK} strokeWidth={4} />
          </>
        ) : null}
        {kC > 0 ? (
          <>
            <ellipse cx={chest.x} cy={chest.y} rx={95 * kC * pulse} ry={62 * kC * pulse} fill="url(#chestGlow)" />
            {/* chest-to-floor arrow */}
            <line x1={chest.x} y1={chest.y + 30} x2={chest.x} y2={floorY - 4} stroke={INK} strokeWidth={12} strokeLinecap="round" opacity={0.55 * kC} />
            <line x1={chest.x} y1={floorY + 30} x2={chest.x} y2={floorY + 190} stroke={NEON} strokeWidth={4} strokeDasharray="8 8" opacity={kC} />
            <line x1={chest.x} y1={chest.y + 30} x2={chest.x} y2={floorY - 4} stroke={NEON} strokeWidth={7} strokeLinecap="round" opacity={kC} />
            <polygon points={`${chest.x - 22},${floorY - 22} ${chest.x + 22},${floorY - 22} ${chest.x},${floorY + 14}`} fill={NEON} stroke={INK} strokeWidth={4} opacity={kC} />
          </>
        ) : null}
        {kE > 0 ? (
          <>
            <circle cx={el.x} cy={el.y} r={34 * kE} fill="none" stroke={NEON} strokeWidth={7} />
            <circle cx={el.x} cy={el.y} r={9 * kE} fill={NEON} stroke={INK} strokeWidth={3} />
            <line x1={tri.x} y1={tri.y} x2={tri.x - 150 * kE} y2={tri.y - 190 * kE} stroke={NEON} strokeWidth={5} strokeLinecap="round" />
            <circle cx={tri.x} cy={tri.y} r={10 * kE} fill={NEON} stroke={INK} strokeWidth={3} />
          </>
        ) : null}
      </svg>
      <Pill x={mid.x - 20} y={mid.y + 125} k={kL}>
        <span style={{color: '#1FA33A'}}>✓</span> Straight body = core ON
      </Pill>
      <Pill x={Math.min(740, chest.x + 40)} y={floorY + 235} k={kC} bg={NEON}>
        ↑ CHEST does the work
      </Pill>
      <Pill x={tri.x - 150} y={tri.y - 225} k={kE} fs={40}>
        Triceps · elbow {ang}°
      </Pill>
    </div>
  );
};
