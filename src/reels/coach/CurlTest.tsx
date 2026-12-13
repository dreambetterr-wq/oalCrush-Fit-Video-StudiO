/**
 * GoalCrush Fit — 5 s curl test for the articulated coach rig (1080×1920, 30 fps).
 * One controlled rep: lift (1 s) → 1 s squeeze at the top → lower slowly (2 s). Elbow 140° → 40° → 140°.
 * Rep counter ticks 8 → 9 at the top; captions follow the phase; blink every 3 s; idle head bob/tilt + breathing.
 * Loops cleanly (first and last frames are the same pose).
 */
import React from 'react';
import {AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {Coach} from './Coach';

export const CURL_TEST_SECONDS = 5;
const A = '#8CF24A';
const NAVY = '#1D374A';
const FONT = '"Poppins", sans-serif';
const io = Easing.inOut(Easing.cubic);

// timeline (s)
const T = {up0: 0.4, up1: 1.4, down0: 2.4, down1: 4.4};

export const SetShapes: React.FC = () => (
  <g>
    <defs>
      <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#BFE6F7" />
        <stop offset="1" stopColor="#E6F6FC" />
      </linearGradient>
    </defs>
    <rect width={1080} height={1920} fill="url(#sky)" />
    <circle cx={880} cy={300} r={95} fill="#FFD866" />
    {/* hills */}
    <ellipse cx={200} cy={1010} rx={520} ry={250} fill="#A6D98C" />
    <ellipse cx={900} cy={1030} rx={560} ry={270} fill="#93CF7C" />
    {/* bushes */}
    {[
      [90, 930, 95],
      [230, 960, 80],
      [860, 930, 100],
      [1000, 960, 85],
      [760, 975, 70],
    ].map(([x, y, r], k) => (
      <circle key={k} cx={x} cy={y} r={r} fill={k % 2 ? '#5FAE53' : '#6CBB5E'} />
    ))}
    {/* ground */}
    <rect y={990} width={1080} height={930} fill="#79C163" />
    <rect y={1240} width={1080} height={8} fill="#6AAE55" />
    {/* bench */}
    <rect x={300} y={1040} width={480} height={56} rx={14} fill="#25384A" stroke="#1E2A33" strokeWidth={6} />
    {[340, 720].map((x) => (
      <rect key={x} x={x} y={1090} width={26} height={300} rx={6} fill="#25384A" stroke="#1E2A33" strokeWidth={6} />
    ))}
  </g>
);
const Set: React.FC = () => (
  <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
    <SetShapes />
  </svg>
);

export const CurlTest: React.FC = () => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = f / fps;
  const lift = interpolate(t, [T.up0, T.up1, T.down0, T.down1], [0, 1, 1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: io});
  // squeeze: a tiny extra contraction during the hold
  const squeeze = t > T.up1 && t < T.down0 ? 3 * Math.sin(((t - T.up1) / (T.down0 - T.up1)) * Math.PI) : 0;
  const elbow = 180 - 1.05 * (100 * lift + squeeze);
  // blink every 3 s (120 ms close + 120 ms open)
  const blinkAt = [1.0, 4.0];
  const blink = Math.max(...blinkAt.map((b) => {
    const u = (t - b) / 0.12;
    return u < 0 || u > 2 ? 0 : u < 1 ? u : 2 - u;
  }));
  const effort = interpolate(t, [T.up0 + 0.5, T.up1, T.down0, T.down0 + 0.6], [0, 1, 1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const pose = {
    elbow,
    shoulder: 8 * lift,
    blink,
    tilt: 2 * Math.sin((2 * Math.PI * t) / 5) - 1.5 * effort,
    bob: 4 * Math.sin((2 * Math.PI * t) / 2.5),
    effort,
    breath: 0.5 + 0.5 * Math.sin((2 * Math.PI * t) / 2.5),
  };
  const reps = t >= T.up1 ? 9 : 8;
  const pop = t >= T.up1 ? 1 + 0.25 * Math.max(0, 1 - (t - T.up1) / 0.3) : 1;
  const caption = t < T.up1 ? 'CONTROL THE MOVEMENT' : t < T.down0 ? 'SQUEEZE AT THE TOP' : 'LOWER IT SLOWLY';
  const capStart = t < T.up1 ? 0 : t < T.down0 ? T.up1 : T.down0;
  const capK = capStart === 0 ? 1 : Math.min(1, (t - capStart) / 0.2);
  const pauseOn = t >= T.up1 && t < T.down0 + 0.2;
  return (
    <AbsoluteFill style={{background: '#DCF1F9', overflow: 'hidden'}}>
      <Set />
      <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        <Coach pose={pose} />
      </svg>
      {/* header */}
      <div style={{position: 'absolute', left: 70, top: 70, color: NAVY, font: `900 58px/1 ${FONT}`}}>
        GOALCRUSH <span style={{color: '#2F9140'}}>FIT</span>
        <div style={{font: `700 30px/1.4 ${FONT}`, letterSpacing: 1, marginTop: 8}}>TRAIN SMARTER. BUILD STRONGER.</div>
      </div>
      {/* rep counter */}
      <div style={{position: 'absolute', left: 770, top: 60, width: 170, height: 170, borderRadius: 26, background: '#fff', border: `6px solid ${NAVY}`, textAlign: 'center', boxShadow: '0 8px 20px rgba(0,0,0,0.12)'}}>
        <div style={{font: `800 30px/1 ${FONT}`, color: NAVY, marginTop: 18, letterSpacing: 2}}>REPS</div>
        <div style={{font: `900 96px/1 ${FONT}`, color: '#2F9140', marginTop: 6, transform: `scale(${pop})`}}>{reps}</div>
      </div>
      {/* 1 sec pause callout */}
      {pauseOn ? (
        <div style={{position: 'absolute', left: 735, top: 560, padding: '14px 22px', borderRadius: 20, background: '#FFF7DF', border: '5px solid #F2B640', color: NAVY, font: `900 44px/1.05 ${FONT}`, opacity: Math.min(1, (t - T.up1) / 0.15)}}>
          1 SEC
          <br />
          PAUSE
        </div>
      ) : null}
      {/* caption */}
      <div style={{position: 'absolute', left: 110, width: 840, top: 1430, display: 'flex', justifyContent: 'center'}}>
        <div style={{padding: '20px 40px 24px', borderRadius: 28, background: '#fff', border: `6px solid ${NAVY}`, color: NAVY, font: `900 50px/1 ${FONT}`, letterSpacing: 1, whiteSpace: 'nowrap', transform: `scale(${0.92 + 0.08 * capK})`, opacity: 0.4 + 0.6 * capK, boxShadow: '0 8px 20px rgba(0,0,0,0.12)'}}>{caption}</div>
      </div>
      <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: 6, background: A}} />
    </AbsoluteFill>
  );
};
