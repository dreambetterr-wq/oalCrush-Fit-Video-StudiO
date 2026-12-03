import React, {useMemo} from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {format} from '../brand/theme';
import {Callout} from '../components/Callout';
import {Captions} from '../components/Captions';
import {Flash} from '../components/Chrome';
import {StatCard} from '../components/Diagrams';
import {Shot} from '../components/Shot';
import {Headline, Kicker} from '../components/Typography';
import {AnatomyFigure} from '../engine/AnatomyFigure';
import {useAnatomy} from '../engine/anatomy';
import {CameraState, orbit} from '../engine/camera';
import {Capillary, FatCells, packCells} from '../engine/micro';
import {Dust, Stage} from '../engine/Stage';
import {progress, track} from '../engine/timeline';
import type {SceneOf} from '../videos/schema';

const CUT = 100;

/** Shot A — push from the full figure into the belly's fat layer. */
const DiveShot: React.FC = () => {
  const frame = useCurrentFrame();
  const anatomy = useAnatomy();
  const p = progress(frame, 0, CUT + 10, 'power3.in');
  const camera: CameraState = {
    position: orbit([0, 0, 0], 6.4 - 6.15 * p, 0.25 * (1 - p), 1.3 - 0.24 * p),
    target: [0, 1.06, 0.1 * p],
    fov: 30 - 4 * p,
  };
  return (
    <AbsoluteFill>
      <Stage camera={camera}>
        {anatomy ? <AnatomyFigure anatomy={anatomy} look={{hologram: 1, fat: 1, fatTint: progress(frame, 0, 30), grid: 0.6, bones: 0.25}} /> : null}
      </Stage>
      <Callout camera={camera} spec={{anchor: [0.04, 1.06, 0.175], title: 'Subcutaneous fat', detail: 'Stored energy', side: 'right', labelY: 1000, start: 20, end: 85}} />
    </AbsoluteFill>
  );
};

const tissueCamera = (frame: number): CameraState => ({
  position: [track([{at: 0, value: -0.4}, {at: 175, value: 0.3}], frame), track([{at: 0, value: 0.5}, {at: 175, value: -0.1}], frame), track([{at: 0, value: 6.2}, {at: 175, value: 4.6, ease: 'power1.out'}], frame)],
  target: [0, -0.2, 0],
  fov: 40,
});

/** Shot B — drifting through adipose tissue. */
const TissueShot: React.FC<{local: number}> = ({local}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = (frame + local) / fps;
  const cells = useMemo(
    () => packCells(120, [7, 9, 5], 0.38, 0.62, 11, (p) => Math.hypot(p.x - 0.6, p.z - 1.6) < 0.5 || (p.z > 1.2 && Math.abs(p.x) < 1.1 && Math.abs(p.y) < 1.4)),
    [],
  );
  const camera = tissueCamera(frame);
  return (
    <AbsoluteFill>
      <Stage camera={camera} platform={false} shafts={false} dust={false} lighting="soft" bloom={0.55} background="#070302" backdropTint="#3a1a04" fog={['#070302', 3.5, 9]}>
        <FatCells cells={cells} time={t} />
        <Capillary points={[[-3, -2.2, 1.2], [-1, -1.2, 1.6], [0.8, -0.6, 1.4], [3, 0.4, 0.6]]} radius={0.16} time={t} cells={50} speed={0.06} />
        <Dust time={t} count={250} center={[0, 0, 1]} spread={[5, 6, 4]} color="#ffd9a0" size={0.02} opacity={0.4} />
      </Stage>
    </AbsoluteFill>
  );
};

/**
 * 03 — Zoom inside the body: the camera dives through the holographic skin
 * into the subcutaneous fat, cuts on a flash to the magnified tissue.
 */
export const FatTissueScene: React.FC<{scene: SceneOf<'fatTissue'>}> = ({scene}) => {
  const D = scene.durationInFrames;
  const B = CUT - 2; // shot B start; cues inside the shot are relative to it
  const frame = useCurrentFrame();
  const tissueCam = tissueCamera(frame - B);
  return (
    <AbsoluteFill>
      <Shot from={0} to={CUT + 8} fadeIn={0} fadeOut={8}>
        <DiveShot />
      </Shot>
      <Shot from={CUT - 2} to={D} fadeIn={8} fadeOut={0}>
        <TissueShot local={CUT} />
        <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(3,2,1,0.85) 0%, rgba(3,2,1,0.0) 32%, rgba(3,2,1,0) 58%, rgba(3,2,1,0.8) 100%)'}} />
        <AbsoluteFill style={{top: format.safe.top + 60, alignItems: 'center'}}>
          <Kicker text={scene.kicker} start={12} end={D - B} />
          <div style={{height: 24}} />
          <Headline text={scene.headline} start={16} size={92} end={D - B} />
        </AbsoluteFill>
        <Callout camera={tissueCam} spec={{anchor: [-0.55, -1.0, 1.62], title: 'Capillary', detail: 'Delivery route', side: 'right', labelY: 930, start: 50, end: D - B}} />
        <div style={{position: 'absolute', left: format.safe.side, right: format.safe.side, top: 1010, display: 'flex', gap: 24}}>
          <StatCard {...scene.stat} start={40} end={D - B} size={84} style={{flex: 1}} />
          <StatCard {...scene.cellStat} start={95} end={D - B} size={84} color="#ffc24a" style={{flex: 1}} />
        </div>
      </Shot>
      <Flash at={CUT} duration={18} />
      <Captions cues={scene.captions} />
    </AbsoluteFill>
  );
};
