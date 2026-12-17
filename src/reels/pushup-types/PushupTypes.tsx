import React from 'react';
import {AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import type {CameraState} from '../../engine/camera';
import {KitCoach} from './KitCoach';
import {MatchCutShot} from './matchCut';
import {Stage3D, StreetBackdrop} from './stage';
import {BUBBLE, CARD_CAPTION, COUNT, countAt, CUT_AT, END_AT, FORM, FREEZE, LINES, REAL_SIDE, SHOTS, shotAt, TITLE_END, WORDS} from './timeline';
import {FormOverlay} from './form';
import {TypeId, TYPES} from './types';
import {Bubble, CardTitle, Counter, EndCta, GREEN, HookTitle, MidCta, Subtitles, TypeBadge} from './ui';

/**
 * "5 TYPES OF PEOPLE DOING PUSH-UPS" (42 s). One big coach per shot on the blurred cartoon street from reel 06,
 * a low 3/4 front camera so the face reads; the REAL ONE ends on the approved match cut into the anatomy card.
 */

/** per type: camera (lane space: toes at the origin, head toward +z, the coach's right at −x), bubble box and tail tip */
type Framing = {cam: CameraState; horizon: number; bubble: {x: number; y: number}; tip: {x: number; y: number}};
const camAt = (az: number, d: number, y: number, target: [number, number, number], fov = 38): CameraState => ({
  position: [target[0] - Math.sin(az) * d, y, target[2] + Math.cos(az) * d],
  target,
  fov,
});
const STD = camAt(0.62, 4.0, 0.3, [0.0, 0.62, 0.95]);
const FRAMING: Record<TypeId, Framing> = {
  worm: {cam: STD, horizon: 860, bubble: {x: 400, y: 640}, tip: {x: 600, y: 800}},
  nodder: {cam: STD, horizon: 860, bubble: {x: 400, y: 640}, tip: {x: 600, y: 800}},
  mountain: {cam: camAt(0.62, 4.3, 0.35, [0.0, 0.74, 0.9]), horizon: 860, bubble: {x: 420, y: 560}, tip: {x: 620, y: 760}},
  half: {cam: STD, horizon: 860, bubble: {x: 330, y: 700}, tip: {x: 560, y: 840}},
  real: {cam: STD, horizon: 860, bubble: {x: 400, y: 640}, tip: {x: 600, y: 800}},
};

const TypeScene: React.FC<{id: TypeId; t: number}> = ({id, t}) => {
  const T = TYPES[id];
  const f = FRAMING[id];
  return (
    <AbsoluteFill>
      <StreetBackdrop horizon={f.horizon} zoom={1.35} blur={7} />
      <Stage3D cam={f.cam}>
        <KitCoach pose={(rig) => T.pose(rig, t)} shirt={T.shirt ?? undefined} face={T.face} />
      </Stage3D>
    </AbsoluteFill>
  );
};

const SIDE_FROM = SHOTS.find((s) => s.id === 'realSide')!.from;
const COUNT_CHANGE = (t: number) => {
  // the moment the counter last changed (for the pop)
  const n = countAt(t);
  return COUNT.from + ((n - 1) / (COUNT.max - 1)) * (COUNT.to - COUNT.from);
};

/** comedy SFX, on the funny moments */
const SFX: {at: number; k: string; v?: number}[] = [
  ...SHOTS.slice(1).filter((x) => x.id !== 'freeze').map((x) => ({at: x.from - 0.18, k: 'whoosh', v: 0.35})),
  ...Object.values(BUBBLE).map((b) => ({at: b!.from, k: 'pop', v: 0.45})),
  {at: 4.0, k: 'boing', v: 0.45}, // the WORM's hips hit the bottom
  {at: 7.2, k: 'boing', v: 0.35},
  {at: 10.8, k: 'boing', v: 0.3}, // the NODDER's head dip
  {at: 18.2, k: 'boing', v: 0.4}, // the MOUNTAIN
  {at: FORM.line, k: 'pop', v: 0.45},
  {at: FORM.chest, k: 'pop', v: 0.45},
  {at: FORM.slow, k: 'pop', v: 0.45},
  ...Array.from({length: COUNT.max}, (_, i) => ({at: COUNT.from + (i / (COUNT.max - 1)) * (COUNT.to - COUNT.from), k: 'tick', v: 0.22})),
  {at: CUT_AT, k: 'ding', v: 0.4},
  {at: END_AT - 0.15, k: 'whoosh', v: 0.4},
];

/** light music bed: low under the voice, cut by the record scratch for the freeze, out at the end */
const Music: React.FC = () => {
  const {fps, durationInFrames} = useVideoConfig();
  return (
    <Audio
      src={staticFile('audio/pushup-types/music.wav')}
      volume={(f) => {
        const t = f / fps;
        const inK = Math.min(1, t / 0.6);
        const outK = Math.min(1, (durationInFrames / fps - t) / 1.2);
        const frz = t >= FREEZE.from && t < FREEZE.to ? 0 : t >= FREEZE.to && t < FREEZE.to + 0.4 ? (t - FREEZE.to) / 0.4 : 1;
        return 0.16 * inK * Math.max(0, outK) * frz;
      }}
    />
  );
};

export const PushupTypes: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const shot = shotAt(t);
  const typeId: TypeId = shot.id === 'freeze' ? FREEZE.of : shot.id === 'realSide' ? 'real' : shot.id;
  const T = TYPES[typeId];

  let scene: React.ReactNode;
  if (shot.id === 'realSide') scene = <MatchCutShot c={REAL_SIDE} t={t - SIDE_FROM} street labelFs={40} />;
  else if (shot.id === 'freeze') scene = <TypeScene id={FREEZE.of} t={FREEZE.at - SHOTS.find((x) => x.id === FREEZE.of)!.from} />;
  else scene = <TypeScene id={shot.id} t={t - shot.from} />;

  const tCount = shot.id === 'freeze' ? FREEZE.at : t;
  const b = BUBBLE[typeId];
  const f = FRAMING[typeId];
  const badgeFrom = shot.id === 'worm' ? TITLE_END : shot.from + 0.05;
  const showBadge = t >= (shot.id === 'worm' ? TITLE_END : 0) && !(shot.id === 'realSide' && t >= CUT_AT) && shot.id !== 'freeze';
  return (
    <AbsoluteFill style={{background: '#d9c9a8'}}>
      {scene}
      <HookTitle t={t} end={TITLE_END} />
      {showBadge ? <TypeBadge n={T.n} name={T.name} color={T.badge} t={t} from={shot.id === 'realSide' ? 0 : badgeFrom} /> : null}
      {b && shot.id !== 'freeze' ? <Bubble text={T.bubble} color={T.badge} t={t} from={b.from} to={b.to} box={f.bubble} tip={f.tip} /> : null}
      {typeId === 'half' && shot.id !== 'freeze' ? <Counter n={countAt(tCount)} max={COUNT.max} color={T.badge} t={tCount} changedAt={COUNT_CHANGE(tCount)} x={810} y={600} show={t >= COUNT.from ? 1 : 0} /> : null}
      {shot.id === 'realSide' && t < FORM.end ? <FormOverlay c={REAL_SIDE} tLocal={t - SIDE_FROM} at={FORM} t={t} /> : null}
      {shot.id === 'realSide' && t < END_AT ? <CardTitle text={CARD_CAPTION} t={t} from={CUT_AT + REAL_SIDE.open} /> : null}
      <MidCta t={t} from={FREEZE.from} to={FREEZE.to} />
      <EndCta
        t={t}
        from={END_AT}
        names={(['worm', 'nodder', 'mountain', 'half', 'real'] as TypeId[]).map((id) => ({label: ['WORM', 'NODDER', 'MOUNTAIN', 'HALF', 'REAL'][TYPES[id].n - 1], color: TYPES[id].badge === GREEN ? GREEN : TYPES[id].badge}))}
      />
      {shot.id !== 'freeze' ? <Subtitles words={WORDS} t={t} y={t >= END_AT ? 1560 : 1490} /> : null}
      <Music />
      {SFX.map((e, i) => (
        <Sequence key={`sfx${i}`} from={Math.max(0, Math.round(e.at * fps))} durationInFrames={Math.round(1.3 * fps)} layout="none">
          <Audio src={staticFile(`audio/pushup-types/sfx-${e.k}.wav`)} volume={e.v ?? 0.5} />
        </Sequence>
      ))}
      {LINES.map((l) => (
        <Sequence key={l.id} from={Math.round(l.at * fps)} durationInFrames={Math.ceil((l.duration + 0.3) * fps)} layout="none">
          <Audio src={staticFile(l.file)} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
