import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {FONT, LIME} from '../macro-test/MacroTest';
import {Titles, w, type Title} from '../titles';
import {Gym, repAt} from './Chest';
import {ChestCircle} from './ChestFront';
import {trioAt} from './ChestReel';
import {FreeBench, FreeBenchDefs} from './FreeBench';

const title = (a: string, b: string, second?: string): Title => ({from: -1, to: 99, size: second ? 134 : 150, rows: second ? [[w(a, -1), w(b, -1, LIME)], [w(second, -1)]] : [[w(a, -1), w(b, -1, LIME)]]});
const COL = [200, 535, 870];

/** silent test of the free bench: three groups with one bench change, then one large incline rep and one large flat rep */
export const FreeBenchTest: React.FC = () => {
  const f = useCurrentFrame();
  const part = f < 156 ? 0 : f < 246 ? 1 : 2;
  const trio = trioAt(f / 30);
  const k = part === 1 ? 1 : 0;
  const rep = repAt((f - (part === 1 ? 156 : 246)) / 30, 1.5);
  return (
    <AbsoluteFill style={{background: '#050706', overflow: 'hidden'}}>
      <AbsoluteFill key={f} style={{willChange: 'transform'}}>
        <Gym floor={1520} dumbbells={part > 0}>
          <defs><FreeBenchDefs /></defs>
          {part ? (
            <>
              <FreeBench k={k} rep={rep} x={338} floor={1440} z={1} />
              <ChestCircle x={868} y={682} r={150} upper={k} lower={1 - 0.12 * k} squeeze={rep} />
            </>
          ) : COL.map((cx, i) => {
            const g = [0, trio.k, 1][i];
            return (
              <g key={cx}>
                <FreeBench k={g} rep={trio.rep} x={cx - 24} floor={880} z={0.462} />
                <ChestCircle id={`c${i}`} x={cx} y={1044} r={120} ring={5} upper={g} lower={1 - 0.12 * g} squeeze={trio.rep} />
              </g>
            );
          })}
        </Gym>
        {part ? null : COL.map((cx, i) => <div key={cx} style={{position: 'absolute', left: cx - 160, width: 320, top: 1199, textAlign: 'center', fontFamily: FONT, fontWeight: 800, fontSize: 52, lineHeight: 1, color: '#fff', whiteSpace: 'nowrap'}}><span style={{color: LIME}}>{i + 1}</span> {['FLAT', 'HALF & HALF', 'INCLINE'][i]}</div>)}
        <Titles t={1} list={[part ? title(k ? 'INCLINE' : 'FLAT', 'ONLY') : title('FLAT,', 'INCLINE', 'OR BOTH?')]} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/** stills of the large incline scene: frame 0 bar on the chest, 1 bar at the top */
export const FreeBenchStills: React.FC = () => {
  const rep = useCurrentFrame() ? 1 : 0;
  return (
    <AbsoluteFill style={{background: '#050706', overflow: 'hidden'}}>
      <Gym floor={1520}>
        <defs><FreeBenchDefs /></defs>
        <FreeBench k={1} rep={rep} x={338} floor={1440} z={1} />
        <ChestCircle x={868} y={682} r={150} upper={1} lower={0.88} squeeze={rep} />
      </Gym>
      <Titles t={1} list={[{from: -1, to: 99, size: 116, rows: [[w('MORE', -1), w('INCLINE', -1, LIME)], [w('SETS', -1)]]}]} />
    </AbsoluteFill>
  );
};
