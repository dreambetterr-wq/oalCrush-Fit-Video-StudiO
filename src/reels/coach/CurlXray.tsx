/**
 * GoalCrush Fit — internal muscle mechanics, 5 s proof of concept (1080×1920, 30 fps).
 *  0.0–0.4  medium shot, coach at rest
 *  0.4–1.6  camera pushes in to the arm; as the dumbbell starts moving (0.7) the x-ray sweeps down the arm
 *  0.7–2.3  concentric lift: biceps + brachialis shorten/thicken, triceps lengthens, tendons pulse
 *  2.3–3.1  squeeze at the top · 3.1–4.3 slow eccentric lowering
 *  3.7–4.7  camera returns to the full character, skin comes back
 * Labels (screen space, ≥42 px, each held ≥1.5 s) point at live anatomy positions.
 */
import React from 'react';
import {AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {Coach} from './Coach';
import {SetShapes} from './CurlTest';
import {FIB, HL, anatomyGeo} from './Anatomy';
import {V, add, armGeom, lerpV, mul} from './rig';

export const CURL_XRAY_SECONDS = 5;
const NAVY = '#1D374A';
const FONT = '"Poppins", sans-serif';
const io = Easing.inOut(Easing.cubic);
const T = {up0: 0.7, up1: 2.3, down0: 3.1, down1: 4.3};
const cl = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

const LABELS = [
  {at: 1.5, color: HL, title: 'BICEPS BRACHII', sub: 'PRIMARY ELBOW FLEXOR'},
  {at: 1.9, color: FIB, title: 'MUSCLE FIBERS', sub: 'CONTRACT'},
  {at: 2.3, color: '#F1EBDD', title: 'TENDON', sub: 'TRANSMITS FORCE'},
];
const LAB_OUT = 3.85;
const CARD_Y = 1100;
const CARD_H = 132;
const CARD_GAP = 12;
const LANES = [96, 120, 144];

export const CurlXray: React.FC = () => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = f / fps;

  // ── motion ──
  const lift = interpolate(t, [T.up0, T.up1, T.down0, T.down1], [0, 1, 1, 0], {...cl, easing: io});
  const squeeze = t > T.up1 && t < T.down0 ? 3 * Math.sin(((t - T.up1) / (T.down0 - T.up1)) * Math.PI) : 0;
  const elbow = 172 - 122 * lift - squeeze;
  const shoulder = 5 * lift;
  const act = t < T.down0 ? interpolate(t, [T.up0, T.up0 + 0.35], [0, 1], cl) : interpolate(t, [T.down0, T.down0 + 0.3, T.down1, T.down1 + 0.3], [1, 0.65, 0.65, 0], cl);
  const xray = interpolate(t, [T.up0, 1.5, 3.8, 4.6], [0, 1, 1, 0], {...cl, easing: io});
  const blink = Math.max(
    ...[0.25, 3.25].map((b) => {
      const u = (t - b) / 0.12;
      return u < 0 || u > 2 ? 0 : u < 1 ? u : 2 - u;
    }),
  );
  const effort = interpolate(t, [T.up0 + 0.6, T.up1, T.down0, T.down0 + 0.6], [0, 1, 1, 0], cl);
  const pose = {
    elbow,
    shoulder,
    blink,
    tilt: 1.5 * Math.sin((2 * Math.PI * t) / 5) - 1.5 * effort,
    bob: 3 * Math.sin((2 * Math.PI * t) / 2.5),
    effort,
    breath: 0.5 + 0.5 * Math.sin((2 * Math.PI * t) / 2.5),
    xray,
    dim: 0.5 * xray,
    act,
    time: t,
  };

  // ── camera: medium → close-up on the arm → back ──
  const k = interpolate(t, [0.4, 1.6, 3.7, 4.7], [0, 1, 1, 0], {...cl, easing: io});
  const s = 1 + 1.8 * k;
  const focus = lerpV({x: 540, y: 960}, {x: 680, y: 830}, k);
  const anchor = lerpV({x: 540, y: 960}, {x: 640, y: 640}, k);
  const toScreen = (p: V): V => add(anchor, mul({x: p.x - focus.x, y: p.y - focus.y}, s));

  // live anatomy anchors for the labels
  const g = armGeom(-6 + shoulder, 180 - elbow);
  const geo = anatomyGeo(g, act);
  const bicMid = add(lerpV(geo.bic.A, geo.bic.B, 0.5), mul(geo.bic.nrm, geo.bic.hA * 0.9));
  const fibPt = add(lerpV(geo.bic.A, geo.bic.B, 0.35), mul(geo.bic.nrm, -geo.bic.hP * 0.2));
  const tenPt = lerpV(geo.bic.B, geo.bicI, 0.5);
  const targets = [bicMid, fibPt, tenPt].map(toScreen);

  return (
    <AbsoluteFill style={{background: '#DCF1F9', overflow: 'hidden'}}>
      <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        <g transform={`translate(${anchor.x} ${anchor.y}) scale(${s}) translate(${-focus.x} ${-focus.y})`}>
          <SetShapes />
          <Coach pose={pose} />
        </g>
        {/* leader lines (drawn under the cards) */}
        {LABELS.map((l, i) => {
          const o = Math.min(interpolate(t, [l.at, l.at + 0.25], [0, 1], cl), interpolate(t, [LAB_OUT, LAB_OUT + 0.2], [1, 0], cl));
          if (o <= 0) return null;
          const p = targets[i];
          const lane = LANES[i];
          const grow = interpolate(t, [l.at, l.at + 0.3], [0, 1], cl);
          const yEnd = CARD_Y + i * (CARD_H + CARD_GAP) + CARD_H / 2;
          const d = `M ${lane} ${yEnd} L ${lane} ${p.y} L ${p.x} ${p.y}`;
          return (
            <g key={i} opacity={o}>
              <path d={d} fill="none" stroke="#0C1822" strokeOpacity={0.5} strokeWidth={7} pathLength={1} strokeDasharray={`${grow} 1`} />
              <path d={d} fill="none" stroke={l.color} strokeWidth={3.5} pathLength={1} strokeDasharray={`${grow} 1`} />
              <circle cx={p.x} cy={p.y} r={9 * grow} fill={l.color} stroke="#0C1822" strokeWidth={3} />
              <circle cx={p.x} cy={p.y} r={9 + 14 * ((t * 1.4) % 1)} fill="none" stroke={l.color} strokeWidth={2.5} opacity={grow * (1 - ((t * 1.4) % 1))} />
            </g>
          );
        })}
      </svg>

      {/* label cards */}
      {LABELS.map((l, i) => {
        const o = Math.min(interpolate(t, [l.at, l.at + 0.25], [0, 1], cl), interpolate(t, [LAB_OUT, LAB_OUT + 0.2], [1, 0], cl));
        if (o <= 0) return null;
        const x = interpolate(t, [l.at, l.at + 0.3], [-40, 0], {...cl, easing: Easing.out(Easing.cubic)});
        return (
          <div key={i} style={{position: 'absolute', left: 60, top: CARD_Y + i * (CARD_H + CARD_GAP), width: 860, height: CARD_H, boxSizing: 'border-box', padding: '16px 28px 0 96px', borderRadius: 22, background: 'rgba(12,24,34,0.88)', border: `3px solid ${l.color}`, opacity: o, transform: `translateX(${x}px)`}}>
            <div style={{position: 'absolute', left: LANES[i] - 60 - 14, top: CARD_H / 2 - 14 - 3, width: 28, height: 28, borderRadius: 14, background: l.color}} />
            <div style={{font: `900 48px/1.05 ${FONT}`, color: '#fff', letterSpacing: 1}}>{l.title}</div>
            <div style={{font: `700 42px/1.2 ${FONT}`, color: l.color, letterSpacing: 1}}>{l.sub}</div>
          </div>
        );
      })}

      {/* header */}
      <div style={{position: 'absolute', left: 70, top: 70, color: xray > 0.5 ? '#fff' : NAVY, font: `900 58px/1 ${FONT}`}}>
        GOALCRUSH <span style={{color: xray > 0.5 ? '#8CF24A' : '#2F9140'}}>FIT</span>
        <div style={{font: `700 30px/1.4 ${FONT}`, letterSpacing: 1, marginTop: 8}}>INSIDE A BICEPS CURL</div>
      </div>
    </AbsoluteFill>
  );
};
