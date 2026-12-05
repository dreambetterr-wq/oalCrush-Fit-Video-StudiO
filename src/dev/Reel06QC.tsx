import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import React, {useLayoutEffect} from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import * as THREE from 'three';
import {Fat} from '../coach/coachAsset';
import {WALK_3MPH} from '../coach/gait';
import {PoseRig} from '../coach/poses';
import {treadmillAnchor, Treadmill} from '../coach/Treadmill';
import {newOutFor, poseFor, PropSlot, setupRig, SHIRT} from '../reels/reel06/Reel06';
import {ACCENT, BEAT_EAT, CoachId, faceOf, LABEL, ORDER, PRO_STAGES} from '../reels/reel06/story';
import {PoseCoach} from '../reels/which-one/PoseCoach';
import {BAR_Y, pullK} from '../reels/which-one/pullup';
import {Chair} from '../reels/which-one/ReelWhichOne';

/**
 * Reel 06 review gates (dev only).
 *  cast    — the five characters at the start (all the same fat body)
 *  stages  — PROTEIN's five body stages (frame 0 front, frame 1 side)
 *  losers  — the four others at the start (on the bar) and at the end (down), still fat
 *  pull    — pull-up test: fat BUNNY (slow, heavy) and fit PROTEIN (clean, faster)
 *  tread   — PROTEIN (stage 3) walking on the treadmill
 *  hands   — hands on the bar, close
 */
export type QCMode = 'cast' | 'stages' | 'losers' | 'pull' | 'tread' | 'hands' | 'eat';

const Cam: React.FC<{pos: [number, number, number]; look: [number, number, number]; fov: number}> = ({pos, look, fov}) => {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  useLayoutEffect(() => {
    camera.fov = fov;
    camera.position.set(...pos);
    camera.lookAt(...look);
    camera.updateProjectionMatrix();
  });
  return null;
};

const Lights: React.FC = () => (
  <>
    <hemisphereLight args={['#fff0ea', '#5a5a6a', 0.85]} />
    <directionalLight position={[-3, 6, 5]} intensity={2.0} color="#ffe7d8" castShadow />
    <directionalLight position={[2, 3, 9]} intensity={0.6} color="#fff0e6" />
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[30, 30]} />
      <meshStandardMaterial color="#d8d2c8" roughness={1} />
    </mesh>
  </>
);

const Bar: React.FC<{w: number; x?: number}> = ({w, x = 0}) => (
  <group>
    <mesh position={[x, BAR_Y, 0]} rotation={[0, 0, Math.PI / 2]}>
      <cylinderGeometry args={[0.019, 0.019, w, 20]} />
      <meshStandardMaterial color="#222" metalness={0.6} roughness={0.4} />
    </mesh>
    {[-1, 1].map((s) => (
      <mesh key={s} position={[x + (s * w) / 2, BAR_Y / 2, 0]}>
        <boxGeometry args={[0.07, BAR_Y, 0.07]} />
        <meshStandardMaterial color="#151515" roughness={0.6} />
      </mesh>
    ))}
  </group>
);

const Who: React.FC<{id: CoachId; x: number; fat: Fat; pose: (rig: PoseRig) => void; t?: number; rotY?: number; z?: number; y?: number; chub?: number; children?: React.ReactNode}> = ({id, x, fat, pose, t = 0, rotY = 0, z = 0, y = 0, chub, children}) => (
  <PoseCoach
    accent={ACCENT[id]}
    rim={0.25}
    rimClothes={false}
    position={[x, y, z]}
    rotationY={rotY}
    pose={(rig) => {
      setupRig(rig);
      pose(rig);
    }}
    shirt={SHIRT[id]}
    logo={id === 'protein' ? 'reel-05/goalcrush-logo.png' : undefined}
    logoW={0.155}
    face={chub === undefined ? faceOf(id, t) : {...faceOf(id, t), chub}}
    fat={fat}
  >
    {children}
  </PoseCoach>
);

const Labels: React.FC<{items: string[]; xs: number[]; y?: number; size?: number}> = ({items, xs, y = 40, size = 34}) => (
  <>
    {items.map((s, i) => (
      <div key={i} style={{position: 'absolute', top: y, left: xs[i] - 180, width: 360, textAlign: 'center', fontFamily: 'sans-serif', fontWeight: 800, fontSize: size, color: '#222'}}>
        {s}
      </div>
    ))}
  </>
);

/** screen x of world x for a camera at z (straight on, vertical fov) */
const sx = (x: number, camX: number, z: number, fov: number, W: number, H: number) => W / 2 + ((x - camX) * (H / 2)) / Math.tan(((fov / 2) * Math.PI) / 180) / z;

const sitDown = (rig: PoseRig, i: number) => rig.sitBack(i * 0.7, new THREE.Vector3(0, 0.11, 0.35), 1.02, 0.5);

export const Reel06QC: React.FC<{mode: QCMode}> = ({mode}) => {
  const f = useCurrentFrame();
  const {fps, width: W, height: H} = useVideoConfig();
  const t = f / fps;
  let scene: React.ReactNode = null;
  let cam: {pos: [number, number, number]; look: [number, number, number]; fov: number} = {pos: [0, 1.0, 9], look: [0, 1.0, 0], fov: 24};
  let labels: React.ReactNode = null;

  if (mode === 'cast' || mode === 'stages') {
    const D = 1.05;
    const xs = [-2, -1, 0, 1, 2].map((i) => i * D);
    const side = mode === 'stages' && f === 1;
    cam = {pos: [0, 0.98, 7.6], look: [0, 0.98, 0], fov: 24};
    const names = mode === 'cast' ? ORDER.map((id) => LABEL[id]) : PRO_STAGES.map((s) => s.name);
    scene = (
      <>
        {xs.map((x, i) => {
          const id: CoachId = mode === 'cast' ? ORDER[i] : 'protein';
          const fat: Fat = mode === 'cast' ? 1 : {trunk: PRO_STAGES[i].trunk, limbs: PRO_STAGES[i].limbs};
          return <Who key={i} id={id} x={x} fat={fat} chub={mode === 'stages' ? PRO_STAGES[i].trunk : undefined} rotY={side ? Math.PI / 2 : 0} pose={(rig) => rig.standIdle(0)} />;
        })}
      </>
    );
    labels = <Labels items={names} xs={xs.map((x) => sx(x, 0, 7.6, 24, W, H))} size={30} />;
  } else if (mode === 'losers') {
    // frame 0: on the bar at the start · frame 1: at the end of the video (down)
    const ids: CoachId[] = ['tomorrow', 'bunny', 'monday', 'scale'];
    const D = 1.35;
    const xs = [-1.5, -0.5, 0.5, 1.5].map((i) => i * D);
    const end = f >= 1;
    cam = f === 2 ? {pos: [-9, 0.9, 0.4], look: [-2.0, 0.7, 0.2], fov: 20} : {pos: [0, 1.15, 10], look: [0, 1.15, 0], fov: 24};
    scene = (
      <>
        {!end && <Bar w={4.5} x={0.68} />}
        {ids.map((id, i) =>
          id === 'tomorrow' ? (
            <Who key={id} id={id} x={xs[i]} rotY={0.6} fat={1} t={end ? 28 : 0} pose={(rig) => void rig.sitChair(end ? 28 : 0, {open: 1}, new THREE.Vector3(0, 0.52, 0))}>
              <Chair />
            </Who>
          ) : (
            <Who key={id} id={id} x={xs[i]} fat={1} t={end ? 28 : 3} pose={(rig) => (end ? sitDown(rig, i) : rig.pullUp({k: 0.45, bar: BAR_Y}))} />
          ),
        )}
      </>
    );
    labels = <Labels items={ids.map((id) => `${LABEL[id]}${end ? ' · END' : ' · START'}`)} xs={xs.map((x) => sx(x, 0, 10, 24, W, H))} size={28} />;
  } else if (mode === 'pull') {
    // fat: one rep every 3.0 s (slow, heavy, chin to the bar) · fit: one rep every 1.5 s
    const fatPh = t / 3.0 + 0.58;
    const fitPh = t / 1.5 + 0.58;
    const shake = 0.012 * Math.sin(t * 41) * Math.sin(Math.PI * Math.min(1, Math.max(0, ((fatPh % 1) - 0.0) / 0.5)));
    cam = {pos: [0, 1.75, 5.2], look: [0, 1.75, 0], fov: 30};
    scene = (
      <>
        <Bar w={2.6} />
        <Who id="bunny" x={-0.62} fat={1} t={3} pose={(rig) => rig.pullUp({k: pullK(fatPh), bar: BAR_Y, swing: shake})} />
        <Who id="protein" x={0.62} fat={0} t={26.5} pose={(rig) => rig.pullUp({k: pullK(fitPh), bar: BAR_Y, swing: 0})} />
      </>
    );
    labels = <Labels items={['BUNNY (fat) · 3.0 s / rep', 'PROTEIN (fit) · 1.5 s / rep']} xs={[sx(-0.62, 0, 5.2, 30, W, H), sx(0.62, 0, 5.2, 30, W, H)]} size={26} y={H - 70} />;
  } else if (mode === 'tread') {
    const a = treadmillAnchor(0);
    const s3 = PRO_STAGES[2];
    cam = {pos: [2.6, 1.15, 3.4], look: [0, 0.95, 0.9], fov: 34};
    scene = (
      <group>
        <Treadmill incline={0} beltTravel={WALK_3MPH.speed * t} noConsole />
        <Who id="protein" x={a.x} y={a.y} z={a.z} fat={{trunk: s3.trunk, limbs: s3.limbs}} t={16} pose={(rig) => rig.poseGait(t, WALK_3MPH, 0, 0)} />
      </group>
    );
  } else if (mode === 'eat') {
    // 0: plate on the kitchen scale · 1: scooping (fork loaded) · 2: bite at the lips · 3: the bite from the side
    const T = [BEAT_EAT[0] + 0.9, BEAT_EAT[0] + 0.18, BEAT_EAT[0] + 0.55, BEAT_EAT[0] + 0.55][f] ?? 0;
    const out = newOutFor();
    const s2 = PRO_STAGES[1];
    cam = f === 3 ? {pos: [2.2, 1.45, 0.75], look: [0, 1.35, 0.75], fov: 30} : f === 1 ? {pos: [0.55, 1.05, 1.9], look: [0.3, 1.15, 0.85], fov: 22} : {pos: [0.12, 1.42, 2.6], look: [0.08, 1.3, 0.5], fov: 30};
    scene = (
      <Who id="protein" x={0} fat={{trunk: s2.trunk, limbs: s2.limbs}} t={T} chub={s2.trunk} pose={poseFor('protein', T, out)}>
        <PropSlot get={() => out} t={T} />
      </Who>
    );
    labels = <Labels items={[['plate on the scale', 'scooping', 'bite (front)', 'bite (side)'][f] ?? '']} xs={[W / 2]} size={30} />;
  } else if (mode === 'hands') {
    // 0/1: fat hand on the bar (hang / top) · 2/3: fit hand on the bar (hang / top)
    const fit = f >= 2;
    const k = f % 2 === 0 ? 0 : 1;
    cam = {pos: [0.42, BAR_Y - 0.02, 0.75], look: [0.3, BAR_Y, 0], fov: 30};
    scene = (
      <>
        <Bar w={1.4} />
        <Who id={fit ? 'protein' : 'bunny'} x={0} fat={fit ? 0 : 1} t={fit ? 26.5 : 3} pose={(rig) => rig.pullUp({k, bar: BAR_Y})} />
      </>
    );
    labels = <Labels items={[`${fit ? 'PROTEIN fit' : 'BUNNY fat'} · ${k ? 'top' : 'hang'}`]} xs={[W / 2]} size={30} />;
  }

  return (
    <AbsoluteFill style={{background: 'linear-gradient(#eef0f4, #d4d8e0)'}}>
      <ThreeCanvas width={W} height={H} shadows gl={{antialias: true, toneMapping: THREE.ACESFilmicToneMapping, preserveDrawingBuffer: true}} camera={{fov: 24, position: [0, 1, 9]}}>
        <Cam {...cam} />
        <Lights />
        {scene}
      </ThreeCanvas>
      {labels}
    </AbsoluteFill>
  );
};
