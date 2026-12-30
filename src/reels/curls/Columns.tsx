import React from 'react';
import {FONT, LIME} from '../macro-test/MacroTest';
import {InclineCurl, PreacherCurl} from './Benches';

/** Layout of the two columns: exercise or bar, arm circle, label. */
export const COL = [285, 795];
export const RING = {y: 1225, r: 135};
const FLOOR = 1010; // floor under the hip; the shoes reach about 1050
const Z = 0.82;
/** units from the hip to the middle of the picture */
const MIDDLE = [-15, -94];
export const BASE = 1050;
const PCT = 330 / 11.2; // px per percent, from zero
const NAMES = ['INCLINE', 'PREACHER'];
export const TXT: React.CSSProperties = {position: 'absolute', fontFamily: FONT, fontWeight: 800, color: '#fff', textAlign: 'center', whiteSpace: 'nowrap', lineHeight: 1, textShadow: '0 3px 16px rgba(0,0,0,0.9)'};

/** only: draw one of the two */
export const Exercises: React.FC<{rep: number; only?: number}> = ({rep, only}) => (
  <>
    {only === 1 ? null : <InclineCurl rep={rep} x={COL[0] - MIDDLE[0] * Z} floor={FLOOR} z={Z} />}
    {only === 0 ? null : <PreacherCurl rep={rep} x={COL[1] - MIDDLE[1] * Z} floor={FLOOR} z={Z} />}
  </>
);
export const BarDefs: React.FC = () => (
  <>
    <linearGradient id="cuBack" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#030604" stopOpacity="0.3" /><stop offset="0.3" stopColor="#030604" stopOpacity="0.55" /><stop offset="0.75" stopColor="#030604" stopOpacity="0.55" /><stop offset="1" stopColor="#030604" stopOpacity="0" /></linearGradient>
    <linearGradient id="barGrey"><stop offset="0" stopColor="#FFFFFF" /><stop offset="0.45" stopColor="#D3DDD6" /><stop offset="1" stopColor="#93A399" /></linearGradient>
    <linearGradient id="barLime"><stop offset="0" stopColor="#E6FFD0" /><stop offset="0.45" stopColor={LIME} /><stop offset="1" stopColor="#4C9A1C" /></linearGradient>
  </>
);
type B = {values: [number, number]; win: number};
export const Bars: React.FC<B & {grow: [number, number]}> = ({values, win, grow}) => (
  <>
    {COL.map((x, i) => {
      const h = values[i] * PCT * grow[i];
      return (
        <g key={x}>
          <rect x={x - 160} y={BASE} width={320} height={5} rx={2.5} fill="#98A49E" />
          {h > 0.5 ? <rect x={x - 95} y={BASE - h} width={190} height={h} fill={i === win ? 'url(#barLime)' : 'url(#barGrey)'} /> : null}
        </g>
      );
    })}
  </>
);
export const BarText: React.FC<B & {show: [number, number]}> = ({values, win, show}) => (
  <>
    {COL.map((x, i) => (show[i] > 0 ? <div key={x} style={{...TXT, left: x - 200, width: 400, top: BASE - values[i] * PCT - 116, fontSize: 108, color: i === win ? LIME : '#fff', opacity: Math.min(1, show[i] * 2), transform: `scale(${show[i]})`, transformOrigin: '50% 100%'}}>+{values[i].toFixed(1)}%</div> : null))}
  </>
);
type Two = {size?: number[]; opacity?: number[]};
export const Labels: React.FC<Two> = ({size = [1, 1], opacity = [1, 1]}) => (
  <>{COL.map((x, i) => <div key={x} style={{...TXT, left: x - 200, width: 400, top: 1385, fontSize: 60, opacity: opacity[i], transform: `scale(${size[i]})`}}><span style={{color: LIME}}>{i + 1}</span> {NAMES[i]}</div>)}</>
);
/** names of the two zones, beside the arm in the circle; 1 = lit (upper on arm 1, lower on arm 2) */
export const ZoneText: React.FC<Two & {upper?: number; lower?: number}> = ({upper = 0, lower = 0, size = [1, 1], opacity = [1, 1]}) => (
  <>
    {COL.map((x, i) => (['UPPER', 'LOWER'] as const).map((n, j) => {
      const lit = (j === 0 ? upper : lower) * (i === j ? 1 : 0) > 0.5;
      return <div key={`${x}${n}`} style={{...TXT, left: x + 47, textAlign: 'left', top: 1180 + j * 62, fontSize: 27, opacity: opacity[i], transform: `scale(${size[i]})`, transformOrigin: `-47px ${RING.y - 1180 - j * 62}px`, color: lit ? LIME : '#E8EFEA'}}>{n}</div>;
    }))}
  </>
);
export const Source: React.FC<{opacity?: number}> = ({opacity = 1}) => (
  <div style={{...TXT, left: 0, width: 1080, top: 1472, fontSize: 36, fontWeight: 600, color: '#DCE6E0', opacity}}>Kassiano et al., 2025 · 63 young women · elbow flexors</div>
);
