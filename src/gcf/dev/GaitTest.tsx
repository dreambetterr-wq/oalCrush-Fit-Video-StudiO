import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {Stage} from '../Stage';
import {GcfCoach} from '../cast/GcfCoach';
import {gait} from '../motion';
import {face} from '../../coach/face';
import E from '../episodes/slow-vs-brisk/script';
import type {Side} from '../types';

/**
 * Dev check (not part of any episode): both walkers in pure side view, split screen (SLOW top, BRISK bottom),
 * each camera tracking its walker at the walker's own speed, so a planted foot must stay still on the ground.
 */
const Panel: React.FC<{side: Side; t: number; top: number; h: number; draft: boolean}> = ({side, t, top, h, draft}) => {
  const c = E.characters[side];
  const g = gait(E, c.gait);
  const z = g.speed * t;
  const phase = (side === 'a' ? 0.25 : 0) + t / g.period;
  const dist = 3.6;
  const cam = {position: [dist, 1.0, z] as [number, number, number], target: [0, 0.95, z] as [number, number, number], fov: 38};
  return (
    <div style={{position: 'absolute', left: 0, top, width: 1080, height: h, overflow: 'hidden'}}>
      <Stage set="street" cam={cam} lanes={[{x: 0, z, dist: z}]} height={h} dpr={draft ? 0.5 : 1}>
        <GcfCoach gait={{g, phase}} motion={c.motion} shirt={c.shirt ?? undefined} face={face(c.face)} position={[0, 0, z]} />
      </Stage>
      <div style={{position: 'absolute', left: 40, top: 30, font: '800 64px Inter, Arial, sans-serif', color: c.color, textShadow: '0 3px 10px #000'}}>
        {c.label} · {g.speed.toFixed(2)} m/s · {Math.round(120 / g.period)} steps/min
      </div>
    </div>
  );
};

export const GaitTest: React.FC<{draft?: boolean}> = ({draft = false}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  return (
    <AbsoluteFill style={{background: '#050a1c'}}>
      <Panel side="a" t={t} top={0} h={958} draft={draft} />
      <Panel side="b" t={t} top={962} h={958} draft={draft} />
    </AbsoluteFill>
  );
};

/** one walker filling the frame, camera tracking straight in front of (view 'front') or behind it ('back') */
export const GaitTestFB: React.FC<{side?: Side; view?: 'front' | 'back'; draft?: boolean}> = ({side = 'a', view = 'front', draft = false}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const c = E.characters[side];
  const g = gait(E, c.gait);
  const z = g.speed * t;
  const phase = (side === 'a' ? 0.25 : 0) + t / g.period;
  const dz = view === 'front' ? 4.4 : -4.4;
  const cam = {position: [0, 1.15, z + dz] as [number, number, number], target: [0, 0.95, z] as [number, number, number], fov: 34};
  return (
    <AbsoluteFill style={{background: '#050a1c'}}>
      <Stage set="street" cam={cam} lanes={[{x: 0, z, dist: z}]} dpr={draft ? 0.5 : 1}>
        <GcfCoach gait={{g, phase}} motion={c.motion} shirt={c.shirt ?? undefined} face={face(c.face)} position={[0, 0, z]} />
      </Stage>
      <div style={{position: 'absolute', left: 50, top: 60, font: '800 60px Inter, Arial, sans-serif', color: c.color, textShadow: '0 3px 10px #000'}}>
        {c.label} · {view.toUpperCase()} VIEW
      </div>
    </AbsoluteFill>
  );
};
