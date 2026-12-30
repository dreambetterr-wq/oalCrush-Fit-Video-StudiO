import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {Gym} from '../chest/Chest';
import {FreeBenchDefs} from '../chest/FreeBench';
import {ArmCircle} from './ArmFront';
import {InclineCurl, PreacherCurl} from './Benches';
import {LIME} from '../macro-test/MacroTest';
import {Titles, w, type Title} from '../titles';
import {BarDefs, Bars, BarText, COL, Exercises, Labels, RING, Source, ZoneText} from './Columns';

/** work view: both exercises, large, at five places of the movement */
export const CurlsWork: React.FC = () => {
  const rep = useCurrentFrame() / 4;
  return (
    <AbsoluteFill style={{background: '#050706', overflow: 'hidden'}}>
      <Gym floor={1520} dumbbells={false}>
        <defs><FreeBenchDefs /></defs>
        <InclineCurl rep={rep} x={250} floor={1000} z={0.8} />
        <PreacherCurl rep={rep} x={800} floor={1000} z={0.8} />
        <ArmCircle id="a" x={285} y={1300} r={200} upper={rep} />
        <ArmCircle id="b" x={795} y={1300} r={200} lower={rep} />
      </Gym>
    </AbsoluteFill>
  );
};

// ── the two stills for approval ─────────────────────────────────────────
const LIME_TITLE: Title = {from: -1, to: 99, size: 134, rows: [[w('INCLINE', -1, LIME), w('OR', -1, LIME)], [w('PREACHER?', -1, LIME)]]};
const HIGHER: Title = {from: -1, to: 99, size: 150, rows: [[w('HIGHER', -1), w('UP', -1, LIME)]]};
export const CurlsStills: React.FC = () => {
  const results = useCurrentFrame() === 1;
  return (
    <AbsoluteFill style={{background: '#050706', overflow: 'hidden'}}>
      <Gym floor={1520} dumbbells={false}>
        <defs><FreeBenchDefs /><BarDefs /></defs>
        <rect x={0} y={400} width={1080} height={760} fill="url(#cuBack)" />
        {results ? <Bars values={[11.2, 8.3]} win={0} grow={[1, 1]} /> : <Exercises rep={0} />}
        {COL.map((x, i) => <ArmCircle key={x} id={`arm${i}`} x={x} y={RING.y} r={RING.r} upper={results && i === 0 ? 1 : 0} />)}
      </Gym>
      <Labels />
      {results ? <BarText values={[11.2, 8.3]} win={0} show={[1, 1]} /> : null}
      <ZoneText upper={results ? 1 : 0} />
      <Titles t={1} list={[results ? HIGHER : LIME_TITLE]} />
      {results ? <Source /> : null}
    </AbsoluteFill>
  );
};
