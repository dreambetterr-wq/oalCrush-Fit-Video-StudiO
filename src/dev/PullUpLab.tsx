import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {Panel, SplitStage} from '../engine/SplitStage';
import {PoseCoach} from '../reels/which-one/PoseCoach';
import {BAR_Y, PullUpBar, pullK, pullSwing} from '../reels/which-one/pullup';

/** 3 s test: one coach doing IK pull-ups, side view (top) and front view (bottom). */
export const PullUpLab: React.FC<{rate?: number; lo?: number; hi?: number; fixK?: number; back?: boolean; view?: 'split' | 'hand'}> = ({rate = 0.8, lo = 0, hi = 1, fixK, back, view = 'split'}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const ph = 0.15 + t * rate;
  const k = fixK ?? pullK(ph, lo, hi);
  const {swing, kick} = pullSwing(ph);
  const handPanels: Panel[] = [
    {rect: {x: 0, y: 0, w: 1080, h: 640}, camera: {position: [0.36, 2.3, 0.75], target: [0.36, 2.27, -0.02], fov: 22}, lane: [0, 0, 0]},
    {rect: {x: 0, y: 640, w: 1080, h: 640}, camera: {position: [1.05, 2.2, 0.36], target: [0.36, 2.27, -0.02], fov: 22}, lane: [0, 0, 0]},
    {rect: {x: 0, y: 1280, w: 1080, h: 640}, camera: {position: [0, 1.4, 4.6], target: [0, 1.35, 0], fov: 36}, lane: [0, 0, 0]},
  ];
  const panels: Panel[] = view === 'hand' ? handPanels : [
    {rect: {x: 0, y: 0, w: 1080, h: 960}, camera: {position: [3.45, 1.45, 3.1], target: [0, 1.35, 0], fov: 34}, lane: [0, 0, 0]},
    {rect: {x: 0, y: 960, w: 1080, h: 960}, camera: {position: [0, 1.35, back ? -4.6 : 4.6], target: [0, 1.35, 0], fov: 34}, lane: [0, 0, 0]},
  ];
  return (
    <AbsoluteFill style={{background: '#050505'}}>
      <SplitStage panels={panels} background="#050505">
        <hemisphereLight args={['#fff1dc', '#151515', 0.7]} />
        {/* key light high above the bar: a low frontal key flattens the raised chest */}
        <directionalLight position={[1.6, 7.5, 4.5]} intensity={2.6} castShadow shadow-mapSize-width={2048} shadow-mapSize-height={2048} shadow-camera-left={-3} shadow-camera-right={3} shadow-camera-top={4} shadow-camera-bottom={-1} />
        <directionalLight position={[-3, 3, -3]} intensity={0.8} color="#dfe6ff" />
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[20, 20]} />
          <meshStandardMaterial color="#0d0d0d" roughness={0.95} />
        </mesh>
        <PullUpBar />
        <PoseCoach accent="#3D7BFF" rim={0.6} position={[0, 0, 0]} rotationY={0} pose={(rig) => rig.pullUp({k, bar: BAR_Y, swing, kick, time: t})} />
      </SplitStage>
      {(view === 'hand' ? ['HAND · FRONT', 'HAND · SIDE', 'FULL BODY · FRONT'] : ['3/4 SIDE', 'FRONT']).map((l, i) => (
        <div key={l} style={{position: 'absolute', left: 40, top: 40 + i * (view === 'hand' ? 640 : 960), fontFamily: '"JetBrains Mono", monospace', fontSize: 30, color: 'rgba(255,255,255,0.7)'}}>
          {l} · k={k.toFixed(2)} · rep {Math.max(0, Math.floor(ph))}
        </div>
      ))}
      {(view === 'hand' ? [638, 1278] : [958]).map((y) => (
        <div key={y} style={{position: 'absolute', left: 0, right: 0, top: y, height: 4, background: '#222'}} />
      ))}
    </AbsoluteFill>
  );
};
