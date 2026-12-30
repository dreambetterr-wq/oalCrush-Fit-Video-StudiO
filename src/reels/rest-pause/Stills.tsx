import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {FlatDefs} from '../curls/flat/Figures';
import {MannequinDefs} from '../../mannequin2d/Mannequin2D';
import {BarDefs} from '../curls/Columns';
import {Text} from '../curls/science/ScienceReel';
import {LIME} from '../macro-test/MacroTest';
import {Titles, w, type Title} from '../titles';
import {LegPress, PressDefs} from './LegPress';

/** The three stills to approve: hook, rest-pause, result. */
const X = [343, 829]; // hips of the two athletes
const MID = [296, 782]; // middle of the two columns
const Z = 0.7;
const GREY = '#D3DDD6';
const NAMES = ['3 × 6', 'REST-PAUSE'];
const TITLES: Title[] = [
  {from: 0, to: 1, size: 134, rows: [[w('YOUR', -1, LIME), w('LEGS', -1, LIME)], [w('THE', -1, LIME), w('SLOW', -1, LIME), w('WAY', -1, LIME)]]},
  {from: 1, to: 2, size: 134, rows: [[w('FAILURE', -1)], [w('REST', -1, LIME), w('20', -1, LIME), w('SEC', -1, LIME)]]},
  {from: 2, to: 3, size: 134, rows: [[w('THIGH', -1), w('GROWTH', -1, LIME)]]},
];
const Gym: React.FC<{floor: number; push: number[]; work: number[]; dim: number[]; children?: React.ReactNode}> = ({floor, push, work, dim, children}) => (
  <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0}}>
    <defs>
      <MannequinDefs /><FlatDefs /><BarDefs /><PressDefs />
      <radialGradient id="rpGlow"><stop offset="0" stopColor="#1B552F" /><stop offset="0.45" stopColor="#0E3019" /><stop offset="1" stopColor="#040605" stopOpacity="0" /></radialGradient>
      <radialGradient id="rpPool"><stop offset="0" stopColor="#3B7A50" stopOpacity="0.55" /><stop offset="1" stopColor="#3B7A50" stopOpacity="0" /></radialGradient>
      <radialGradient id="rpShade"><stop offset="0" stopColor="#000" stopOpacity="0.75" /><stop offset="1" stopColor="#000" stopOpacity="0" /></radialGradient>
    </defs>
    <rect width={1080} height={1920} fill="#040605" />
    <ellipse cx={540} cy={930} rx={820} ry={760} fill="url(#rpGlow)" />
    {[0, 1].map((i) => <ellipse key={i} cx={MID[i]} cy={floor + 6} rx={300} ry={52} fill="url(#rpPool)" opacity={1 - 0.8 * dim[i]} />)}
    {[0, 1].map((i) => (
      <g key={i}>
        <ellipse cx={X[i] - 74} cy={floor + 3} rx={240} ry={17} fill="url(#rpShade)" />
        <g transform={`translate(${X[i]} ${floor}) scale(${-Z} ${Z})`}><LegPress push={push[i]} work={work[i]} dim={dim[i]} /></g>
      </g>
    ))}
    {children}
  </svg>
);
const fade = (d: number) => ({opacity: 1 - 0.66 * d});
const Labels: React.FC<{y: number; count: number[]; dim: number[]; rest?: number}> = ({y, count, dim, rest}) => (
  <>
    {[0, 1].map((i) => (
      <div key={i} style={fade(dim[i])}>
        <Text x={MID[i]} y={y} size={66}>{NAMES[i]}</Text>
        <Text x={MID[i]} y={y + 96} size={rest !== undefined && i ? 112 : 128} color={LIME}>{count[i]}</Text>
      </div>
    ))}
  </>
);
const Source: React.FC = () => <Text x={540} y={1478} size={36} weight={600} color="#DCE6E0">Prestes et al., 2019 · 18 trained lifters · small study</Text>;

export const RestPauseStills: React.FC = () => {
  const f = useCurrentFrame();
  const R = 78, left = 14; // seconds left of the 20
  const PX = 25; // px per percent, both bars from zero
  const BASE = 1362;
  return (
    <AbsoluteFill style={{background: '#040605', overflow: 'hidden'}}>
      {f === 0 ? <><Gym floor={1262} push={[0.3, 0.3]} work={[1, 1]} dim={[0, 1]} /><Labels y={556} count={[1, 1]} dim={[0, 1]} /></> : null}
      {f === 1 ? (
        <>
          <Gym floor={1262} push={[1, 0.94]} work={[0, 0.2]} dim={[1, 0]}>
            <g transform={`translate(${MID[1]} 698) rotate(-90)`} fill="none" strokeWidth={13} strokeLinecap="round">
              <circle r={R} stroke="#24402F" />
              <circle r={R} stroke={LIME} strokeDasharray={`${(2 * Math.PI * R * left) / 20} 999`} />
            </g>
          </Gym>
          <Labels y={540} count={[18, 10]} dim={[1, 0]} rest={left} />
          <Text x={MID[1] + 104} y={670} size={56} align="left">{left} s</Text>
          <Source />
        </>
      ) : null}
      {f === 2 ? (
        <>
          <Gym floor={930} push={[0.75, 0.75]} work={[1, 1]} dim={[0, 0]}>
            {[1, 11].map((n, i) => <g key={i}><rect x={MID[i] - 95} y={BASE - n * PX} width={190} height={n * PX} fill={i ? 'url(#barLime)' : 'url(#barGrey)'} /><rect x={MID[i] - 125} y={BASE} width={250} height={5} rx={2.5} fill="#98A49E" /></g>)}
          </Gym>
          {[1, 11].map((n, i) => <React.Fragment key={i}><Text x={MID[i]} y={BASE - n * PX - 116} size={104} color={i ? LIME : GREY}>+{n}%</Text><Text x={MID[i]} y={BASE + 24} size={66} color={i ? LIME : GREY}>{NAMES[i]}</Text></React.Fragment>)}
          <Source />
        </>
      ) : null}
      <Titles t={f} list={TITLES} />
    </AbsoluteFill>
  );
};
