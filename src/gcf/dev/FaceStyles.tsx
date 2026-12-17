import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {face} from '../../coach/face';
import {BRAND} from '../brand';
import {GcfCoach} from '../cast/GcfCoach';
import {gait} from '../motion';
import {BELT_Y} from '../sets/Lab';
import {Stage} from '../Stage';
import SCRIPT from '../episodes/slow-vs-brisk/script';
import type {FaceStyle} from '../types';

/**
 * PREVIEW ONLY (G5): the same BRISK coach with the four face styles, one band each (head and chest, 3/4 front),
 * walking in place in the lab. The approved default stays 'cartoon' until a style is chosen.
 */
const STYLES: FaceStyle[] = ['cartoon', 'refined', 'subtle', 'none'];
const NAMES: Record<FaceStyle, string> = {cartoon: 'CURRENT (default)', refined: 'REFINED (pilot)', subtle: 'SUBTLE (preview)', none: 'FACELESS (preview)'};
const BAND = 480;

export const FaceStyles: React.FC = () => {
  const t = useCurrentFrame() / useVideoConfig().fps;
  const g = gait(SCRIPT, 'avg');
  const f = face(SCRIPT.characters.b.face);
  return (
    <AbsoluteFill style={{background: '#000'}}>
      {STYLES.map((st, i) => (
        <div key={st} style={{position: 'absolute', left: 0, top: i * BAND, width: 1080, height: BAND, overflow: 'hidden', borderBottom: '3px solid #000'}}>
          <Stage set="lab" width={1080} height={BAND} cam={{position: [0.75, 1.78, 1.75], target: [0.16, 1.58, -0.06], fov: 26}} lanes={[{x: 0, z: 0, dist: t * g.speed}]}>
            <GcfCoach gait={{g, phase: t / g.period}} face={f} faceStyle={st} position={[0, BELT_Y, 0]} />
          </Stage>
          <div style={{position: 'absolute', left: 40, bottom: 34, fontFamily: BRAND.body, fontWeight: 800, fontSize: 36, letterSpacing: '0.1em', color: st === 'cartoon' ? BRAND.green : '#fff'}}>{NAMES[st]}</div>
        </div>
      ))}
    </AbsoluteFill>
  );
};
