import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {GlassChest} from '../../mannequin2d/GlassChest';
import {Defs, Dumbbells, FLOOR, FONT, LIME, Room} from '../macro-test/MacroTest';
import {Lock, TubeDefs} from '../dropset/DropSet';
import {Titles, w, type Title} from '../titles';
import {SmithDefs, SmithPress} from './SmithPress';

/**
 * "Flat, incline or both?"
 * Chaves et al. 2020, Int J Exerc Sci 13(6):859-872 (PMC7449336). Untrained
 * young men, Smith machine, once a week for 8 weeks, same number of sets.
 * Chest muscle thickness by ultrasound in 30 men (10 per group), Table 3,
 * 2nd intercostal space (upper chest): flat 11.9 -> 15.7 mm (+3.8), half and
 * half 14.3 -> 18.8 (+4.5), incline at 44 deg 15.1 -> 24.5 (+9.4), p = 0.005.
 * 3rd and 5th spaces: no difference between groups (p = 0.095 and 0.227).
 */
const TXT: React.CSSProperties = {position: 'absolute', fontFamily: FONT, fontWeight: 800, lineHeight: 1, color: '#fff', whiteSpace: 'nowrap', textShadow: '0 3px 18px #000, 0 0 6px #000'};
const SMALL: React.CSSProperties = {...TXT, left: 60, width: 880, textAlign: 'center', fontWeight: 600, fontSize: 34, textShadow: '0 0 3px #000, 0 0 7px #000, 0 2px 12px #000'};
const SOURCE = 'Chaves et al., 2020 · 30 men scanned';

const Gym: React.FC<{floor: number; /** a head reaches up to the title */ clear?: boolean; children: React.ReactNode}> = ({floor, clear, children}) => (
  <>
    <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
      <Defs smooth={2.2} />
      <defs><SmithDefs /><TubeDefs /></defs>
      <g style={{filter: 'blur(5px) brightness(1.12)'}}><g transform={`translate(540 ${floor}) scale(1.3) translate(-400 ${-FLOOR})`}><Room rack={false} /><g transform="translate(20 -60)"><Dumbbells /></g></g></g>
      <radialGradient id="behind"><stop offset="0" stopColor="#2F7A4B" stopOpacity="0.6" /><stop offset="1" stopColor="#2F7A4B" stopOpacity="0" /></radialGradient>
      <ellipse cx={520} cy={floor - 500} rx={560} ry={560} fill="url(#behind)" />
      {children}
    </svg>
    <AbsoluteFill style={{background: `linear-gradient(rgba(3,5,4,0.95) 0%, rgba(3,5,4,0.9) 21%, rgba(3,5,4,0.55) ${clear ? 25 : 27}%, rgba(3,5,4,0) ${clear ? 28 : 33}%, rgba(3,5,4,0) 87%, rgba(3,5,4,0.85) 96%)`}} />
  </>
);
const Disc: React.FC<{n: number; x: number; y: number; r?: number; on?: boolean}> = ({n, x, y, r = 44, on = true}) => (
  <div style={{...TXT, left: x - r, top: y - r, width: 2 * r, height: 2 * r, borderRadius: r, background: on ? LIME : '#121A15', color: on ? '#0B120A' : '#fff', border: on ? 'none' : `4px solid ${LIME}`, boxSizing: 'border-box', textShadow: 'none', textAlign: 'center', fontSize: r * 1.45, lineHeight: `${2 * r - (on ? 0 : 8)}px`}}>{n}</div>
);
const T0: Record<string, Title> = {
  hook: {from: -1, to: 99, size: 132, rows: [[w('FLAT, INCLINE', -1)], [w('OR BOTH?', -1, LIME)]]},
  incline: {from: -1, to: 99, size: 132, rows: [[w('MORE', -1), w('INCLINE', -1, LIME)], [w('SETS', -1)]]},
  flat: {from: -1, to: 99, size: 150, rows: [[w('FLAT ONLY', -1)]]},
  scan: {from: -1, to: 99, size: 128, rows: [[w('SCANNED THE', -1)], [w('UPPER CHEST', -1, LIME)]]},
  results: {from: -1, to: 99, size: 128, rows: [[w('UPPER CHEST', -1)], [w('THICKNESS', -1, LIME)]]},
};
export const INCLINE = {k: 1, x: 440, floor: 1668, z: 1.67, height: 640};
export const FLAT = {k: 0, x: 402, floor: 1610, z: 1.52, height: 640};
const COL = [190, 485, 800];
const GROUP = [{name: 'FLAT ONLY', mm: 3.8}, {name: 'HALF & HALF', mm: 4.5}, {name: 'INCLINE ONLY', mm: 9.4}];

const Results: React.FC<{grown: number[]}> = ({grown}) => {
  const base = 1366;
  const px = 29; // per mm, one scale for all three, from zero
  return (
    <>
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        <defs>
          {[['#FFFFFF', '#D3DDD6', '#93A399'], ['#E6FFD0', LIME, '#4C9A1C']].map((c, i) => <linearGradient key={i} id={`bar${i}`}><stop offset="0" stopColor={c[0]} /><stop offset="0.4" stopColor={c[1]} /><stop offset="1" stopColor={c[2]} /></linearGradient>)}
        </defs>
        <path d={`M70 ${base} H930`} stroke="#93A099" strokeWidth={4} />
        {GROUP.map((g, i) => <rect key={i} x={COL[i] - 80} y={base - g.mm * px * grown[i]} width={160} height={g.mm * px * grown[i]} fill={`url(#bar${i === 2 ? 1 : 0})`} />)}
      </svg>
      {GROUP.map((g, i) => (
        <React.Fragment key={i}>
          <div style={{...TXT, left: COL[i] - 150, width: 300, top: base - g.mm * px * grown[i] - (i === 2 ? 98 : 88), textAlign: 'center', fontSize: i === 2 ? 96 : 84, color: i === 2 ? LIME : '#fff'}}>+{(g.mm * grown[i]).toFixed(1)}<span style={{fontSize: '0.55em'}}> mm</span></div>
          <div style={{position: 'absolute', left: COL[i] - 150, width: 300, top: base + 24, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 9}}>
            <div style={{position: 'relative', width: 44, height: 44}}><Disc n={i + 1} x={22} y={22} r={22} /></div>
            <div style={{...TXT, position: 'static', fontSize: 41}}>{g.name}</div>
          </div>
        </React.Fragment>
      ))}
    </>
  );
};

/** still frames for approval, one per frame */
export const ChestStills: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: '#050706', overflow: 'hidden'}}>
      {f === 0 ? <><Gym floor={1668}><SmithPress {...INCLINE} rep={1} glow={1} /></Gym><Titles t={1} list={[T0.incline]} /></> : null}
      {f === 1 ? (
        <>
          <Gym floor={1668}><SmithPress {...INCLINE} rep={0.12} glow={1} /></Gym>
          <div style={{position: 'absolute', top: -34}}><Titles t={1} list={[T0.hook]} /></div>
          {[1, 2, 3].map((n) => <Disc key={n} n={n} x={360 + (n - 1) * 112} y={534} r={39} />)}
          <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}><g transform="translate(700 535) scale(0.5)"><Lock t={0} x={0} y={0} open={0} seed={0} /></g></svg>
        </>
      ) : null}
      {f === 2 ? <><Gym floor={1610}><SmithPress {...FLAT} rep={0} /></Gym><Disc n={1} x={214} y={330} r={62} /><div style={{position: 'absolute', left: 60, top: 0}}><Titles t={1} list={[T0.flat]} /></div></> : null}
      {f === 3 ? (
        <>
          <Gym floor={1640} clear>
            <g transform="translate(500 1622) scale(2.95)">
              <GlassChest upper={1} glow={0.8}>
                <path d="M-60 -207 H60" stroke={LIME} strokeWidth={9} opacity={0.45} filter="url(#glow)" />
                <path d="M-60 -207 H60" stroke="#EFFFE0" strokeWidth={1.7} strokeLinecap="round" />
                {[-60, 60].map((x) => <path key={x} d={`M${x} -212 V-202`} stroke={LIME} strokeWidth={2.6} strokeLinecap="round" />)}
              </GlassChest>
            </g>
          </Gym>
          <Titles t={1} list={[T0.scan]} />
          <div style={{...SMALL, top: 1462}}>{SOURCE}</div>
        </>
      ) : null}
      {f === 4 ? (
        <>
          <Gym floor={1640} clear><g transform="translate(500 1112) scale(1.58)"><GlassChest upper={1} glow={0.7} grow={9.4} /></g></Gym>
          <AbsoluteFill style={{background: 'linear-gradient(rgba(3,5,4,0) 45%, rgba(3,5,4,1) 50%, rgba(3,5,4,1) 100%)'}} />
          <Titles t={1} list={[T0.results]} />
          <Results grown={[1, 1, 1]} />
          <div style={{...SMALL, top: 1462}}>{SOURCE}</div>
        </>
      ) : null}
    </AbsoluteFill>
  );
};

/** movement check: bench angle and bar height */
export const ChestTest: React.FC = () => {
  const f = useCurrentFrame();
  const [k, rep, glow] = [[1, 0, 1], [1, 0.35, 1], [1, 1, 1], [0, 0, 0], [0, 0.5, 0], [0, 1, 0], [0.5, 0, 0], [0.5, 1, 0]][f];
  return (
    <AbsoluteFill style={{background: '#050706'}}>
      <Gym floor={1668}><SmithPress {...INCLINE} k={k} rep={rep} glow={glow} /></Gym>
    </AbsoluteFill>
  );
};
