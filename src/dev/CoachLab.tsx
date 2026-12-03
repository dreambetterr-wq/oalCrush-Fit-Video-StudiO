import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {gaitActivation} from '../coach/Coach';
import {RUN, WALK_3MPH} from '../coach/gait';
import {Lane} from '../coach/Lane';
import {gradeToAngle} from '../coach/Treadmill';
import {CameraState} from '../engine/camera';
import {Panel, SplitStage} from '../engine/SplitStage';

/** Dev lab: QC the procedural gaits, treadmill and muscle shader. */
export const CoachLab: React.FC<{view: 'split' | 'walk' | 'run' | 'side'; xray: number}> = ({view, xray}) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const t = frame / fps;
  const inc = gradeToAngle(0.12);
  const cam = (side: 1 | -1, az: number, dist: number, h = 1.25, ty = 1.12, fov = 30): CameraState => ({
    position: [side * Math.cos(az) * dist, h, 0.85 + Math.sin(az) * dist],
    target: [0, ty, 0.85],
    fov,
  });
  const L: [number, number, number] = [-15, 0, 0];
  const R: [number, number, number] = [15, 0, 0];
  let panels: Panel[];
  if (view === 'split') {
    panels = [
      {rect: {x: 0, y: 0, w: width / 2, h: height}, camera: cam(-1, 0.85, 7.4, 1.35, 1.05, 34), lane: L},
      {rect: {x: width / 2, y: 0, w: width / 2, h: height}, camera: cam(1, 0.85, 7.4, 1.35, 1.05, 34), lane: R},
    ];
  } else if (view === 'side') {
    panels = [
      {rect: {x: 0, y: 0, w: width, h: height / 2}, camera: cam(-1, 0.02, 4.2, 0.9, 0.85, 34), lane: L},
      {rect: {x: 0, y: height / 2, w: width, h: height / 2}, camera: cam(1, 0.02, 4.2, 0.9, 0.85, 34), lane: R},
    ];
  } else {
    panels = [{rect: {x: 0, y: 0, w: width, h: height}, camera: cam(view === 'walk' ? -1 : 1, 0.6, 5.6, 1.3, 1.1, 34), lane: view === 'walk' ? L : R}];
  }
  return (
    <AbsoluteFill style={{background: '#050505'}}>
      <SplitStage panels={panels}>
        <ambientLight intensity={0.05} />
        <hemisphereLight args={['#ffffff', '#050505', 0.25]} />
        <Lane origin={L} incline={inc} gait={WALK_3MPH} time={t} activation={gaitActivation(t, WALK_3MPH, 0.12)} xray={xray} keySide={-1} />
        <Lane origin={R} incline={0} gait={RUN} time={t} activation={gaitActivation(t, RUN, 0)} xray={xray} keySide={1} phaseOffset={0.25} />
      </SplitStage>
    </AbsoluteFill>
  );
};
