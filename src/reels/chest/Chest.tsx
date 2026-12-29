import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {Defs, Dumbbells, FLOOR, LIME, Room} from '../macro-test/MacroTest';
import {Titles, w, type Title} from '../titles';
import {ChestCircle, CircleLines} from './ChestFront';
import {MACHINE} from './SmithMachine';
import {chestPoint, SmithDefs, SmithPress} from './SmithPress';

/**
 * "Flat, incline or both?"
 * Chaves et al. 2020, Int J Exerc Sci 13(6):859-872 (PMC7449336). Untrained
 * young men, Smith machine, once a week for 8 weeks, same number of sets.
 * Chest muscle thickness by ultrasound in 30 men (10 per group), Table 3,
 * 2nd intercostal space (upper chest): flat 11.9 -> 15.7 mm (+3.8), half and
 * half 14.3 -> 18.8 (+4.5), incline at 44 deg 15.1 -> 24.5 (+9.4), p = 0.005.
 * 3rd and 5th spaces: no difference between groups (p = 0.095 and 0.227).
 */
export const Gym: React.FC<{floor: number; dumbbells?: boolean; children: React.ReactNode}> = ({floor, dumbbells = true, children}) => (
  <>
    <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
      <Defs smooth={2.2} />
      <defs><SmithDefs /></defs>
      <g transform={`translate(540 ${floor}) scale(1.3) translate(-400 ${-FLOOR})`}>
        <g style={{filter: 'blur(7px) brightness(1.05)'}}><Room rack={false} /></g>
        {dumbbells ? <g transform="translate(20 -60)" style={{filter: 'blur(11px) brightness(0.45)'}} opacity={0.75}><Dumbbells /></g> : null}
      </g>
      <radialGradient id="behind"><stop offset="0" stopColor="#2F7A4B" stopOpacity="0.55" /><stop offset="1" stopColor="#2F7A4B" stopOpacity="0" /></radialGradient>
      <ellipse cx={520} cy={floor - 440} rx={560} ry={560} fill="url(#behind)" />
      {children}
    </svg>
    <AbsoluteFill style={{background: 'linear-gradient(rgba(3,5,4,0.95) 0%, rgba(3,5,4,0.9) 17%, rgba(3,5,4,0.35) 24%, rgba(3,5,4,0) 26%, rgba(3,5,4,0) 81%, rgba(3,5,4,0.85) 92%)'}} />
  </>
);
/** one machine for both exercises: same place, same size */
const AT = {x: MACHINE.x, floor: MACHINE.floor, z: 1.5};
export const INCLINE = {k: 1, ...AT};
const FLAT = {k: 0, ...AT};
/** over 30 px of air between the ring and the right upright */
export const CIRCLE = {x: 788, y: 762, r: 210};
const MORE: Title = {from: -1, to: 99, size: 128, rows: [[w('MORE', -1), w('INCLINE', -1, LIME)], [w('SETS', -1)]]};

const Scene: React.FC<{k: number; rep: number; x: number; floor: number; z: number}> = (p) => (
  <Gym floor={p.floor}>
    <SmithPress {...p} glow={p.k} behind={<CircleLines {...CIRCLE} to={chestPoint(p)} />} />
    <ChestCircle {...CIRCLE} upper={p.k} lower={1 - 0.12 * p.k} squeeze={p.rep} />
  </Gym>
);
/** the one still for approval */
export const ChestStills: React.FC = () => (
  <AbsoluteFill style={{background: '#050706', overflow: 'hidden'}}>
    <Scene {...INCLINE} rep={0.9} />
    <Titles t={1} list={[MORE]} />
  </AbsoluteFill>
);
/** 0 = bar on the chest, 1 = top; starts at the top, `half` seconds each way */
export const repAt = (t: number, half: number) => 0.5 + 0.5 * Math.cos((Math.PI * t) / half);

/** silent motion test: one incline rep, one flat rep */
export const ChestTest: React.FC = () => {
  const f = useCurrentFrame();
  const flat = f >= 90;
  const t = (f % 90) / 30;
  return (
    <AbsoluteFill style={{background: '#050706', overflow: 'hidden'}}>
      <AbsoluteFill key={f} style={{willChange: 'transform'}}>
        <Scene {...(flat ? FLAT : INCLINE)} rep={repAt(t, 1.5)} />
        <Titles t={1} list={[flat ? TEST[1] : TEST[0]]} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
const TEST: Title[] = ['INCLINE', 'FLAT'].map((n) => ({from: -1, to: 99, size: 150, rows: [[w(n, -1), w('ONLY', -1, LIME)]]}));
