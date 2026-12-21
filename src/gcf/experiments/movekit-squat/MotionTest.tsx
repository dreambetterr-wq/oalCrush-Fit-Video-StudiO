import React from 'react';
import {AbsoluteFill, Img, staticFile, useCurrentFrame} from 'remotion';
import {BRAND} from '../../brand';
import MOTION from '../../../../public/gcf/movekit/barbell-squat/motion.json';
import META from '../../../../public/gcf/movekit/barbell-squat/meta.json';

/**
 * MOVEMENT TEST (iteration 2): both mannequins side by side, fixed wide camera, no grading tricks, so the motion
 * itself can be judged. Live hip-height traces under the figures; each figure is tagged "real" or "in-between".
 */
export const MT_SECONDS = 10;
type Team = 'deep' | 'half';
type Track = {img: string[]; pos: number[]; depth: number[]; glutes: number[][]};
const TR = MOTION as unknown as Record<Team, Track> & {hipDropPx: Record<Team, number>};
const C = META.crop as {w: number; h: number};
const COLOR = {deep: BRAND.green, half: BRAND.red};
const S = 0.8;
const FEET = 1022;
const FLOOR = 1330;
const X = {deep: 30, half: 560};
const at = (team: Team, f: number) => (f + (team === 'deep' ? 0 : 0)) % TR[team].img.length;
const TOP_Y = TR.deep.glutes[14][1]; // standing hip (source frame 128)

const Figure: React.FC<{team: Team; f: number}> = ({team, f}) => {
  const k = at(team, f);
  const name = TR[team].img[k];
  const hipY = FLOOR - (FEET - TR[team].glutes[k][1]) * S;
  const lowY = FLOOR - (FEET - Math.max(...TR[team].glutes.map((g) => g[1]))) * S;
  const topY = FLOOR - (FEET - TOP_Y) * S;
  const c = COLOR[team];
  return (
    <>
      <div style={{position: 'absolute', left: X[team] + 40, top: FLOOR - 24, width: 400, height: 48, borderRadius: '50%', background: 'radial-gradient(ellipse, rgba(0,0,0,0.7), transparent 70%)'}} />
      <Img src={staticFile(`gcf/movekit/barbell-squat/${name}.webp`)} style={{position: 'absolute', left: X[team], top: FLOOR - FEET * S, width: C.w * S, height: C.h * S, filter: `drop-shadow(0 0 1.5px ${c}) drop-shadow(0 0 18px ${c}55)`}} />
      {/* standing hip and lowest hip of this team */}
      {[topY, lowY].map((y, i) => (
        <div key={i} style={{position: 'absolute', left: X[team] + 10, width: 470, top: y, borderTop: `3px dashed ${i ? c : 'rgba(255,255,255,0.45)'}`}} />
      ))}
      <div style={{position: 'absolute', left: X[team] + 10, top: hipY - 9, width: 18, height: 18, borderRadius: 9, background: '#fff', boxShadow: `0 0 14px ${c}`, transform: `translateX(${(TR[team].glutes[k][0]) * S - 20}px)`}} />
      <div style={{position: 'absolute', left: X[team], width: 490, top: 300, textAlign: 'center', fontFamily: BRAND.title, fontWeight: 800, fontSize: 56, color: c}}>{team === 'deep' ? 'TEAM DEEP' : 'TEAM HALF'}</div>
      <div style={{position: 'absolute', left: X[team], width: 490, top: 372, textAlign: 'center', fontFamily: BRAND.body, fontWeight: 700, fontSize: 34, color: '#fff'}}>
        hip drop {Math.round(TR[team].glutes[k][1] - TOP_Y)} / {Math.round(TR.hipDropPx[team])} px
      </div>
      <div style={{position: 'absolute', left: X[team], width: 490, top: 418, textAlign: 'center', fontFamily: 'monospace', fontSize: 28, color: name[0] !== 'f' ? '#ffd27a' : 'rgba(255,255,255,0.6)'}}>
        {name[0] === 'i' ? `in-between ${TR[team].pos[k].toFixed(2)}` : name[0] === 'l' ? `loop settle ${name.slice(-1)}/5` : `real frame ${name.slice(1)}`}
      </div>
    </>
  );
};

/** hip-height trace for the last 4 s */
const Trace: React.FC<{f: number}> = ({f}) => {
  const W = 960;
  const H = 260;
  const span = 120;
  const pts = (team: Team) =>
    Array.from({length: Math.min(span, f + 1)}, (_, i) => {
      const g = f - i;
      const k = at(team, g);
      const drop = TR[team].glutes[k][1] - TOP_Y;
      return `${W - (i / span) * W},${20 + (drop / 170) * (H - 40)}`;
    }).join(' ');
  return (
    <div style={{position: 'absolute', left: 60, top: 1420, width: W, height: H + 70}}>
      <div style={{fontFamily: BRAND.body, fontWeight: 700, fontSize: 34, color: 'rgba(222,230,255,0.9)', marginBottom: 10}}>Hip height (measured, last 4 s) · down = deeper</div>
      <svg width={W} height={H} style={{background: 'rgba(10,16,38,0.74)', borderRadius: 16}}>
        <line x1={0} x2={W} y1={20} y2={20} stroke="rgba(255,255,255,0.3)" strokeDasharray="6 6" />
        {(['half', 'deep'] as Team[]).map((t) => (
          <polyline key={t} points={pts(t)} fill="none" stroke={COLOR[t]} strokeWidth={5} strokeLinejoin="round" />
        ))}
      </svg>
    </div>
  );
};

export const MovekitMotionTest: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 45%, #141a2e 0%, #06080f 70%)'}}>
      <div style={{position: 'absolute', left: 0, right: 0, top: 170, textAlign: 'center', fontFamily: BRAND.title, fontWeight: 800, fontSize: 52, color: '#fff'}}>MOVEMENT TEST · real speed</div>
      <div style={{position: 'absolute', left: 0, right: 0, top: FLOOR, height: 3, background: 'rgba(150,175,255,0.25)'}} />
      <Figure team="deep" f={f} />
      <Figure team="half" f={f} />
      <Trace f={f} />
    </AbsoluteFill>
  );
};
