import {useThree} from '@react-three/fiber';
import {ThreeCanvas} from '@remotion/three';
import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import * as THREE from 'three';
import {face} from '../../coach/face';
import {setActivation, type Activation, type CoachMaterial} from '../../coach/coachMaterial';
import {BRAND} from '../brand';
import {GcfCoach} from '../cast/GcfCoach';
import {gait} from '../motion';
import E from '../episodes/slow-vs-brisk/script';
import type {Side} from '../types';

/**
 * Dev test (not part of any episode): the Ep 1 coaches, gaits and faces in the anatomical line-art look (uXray),
 * pure side view through an ORTHOGRAPHIC camera on black with a faint grid. Working muscles are tinted per team:
 * SLOW red, BRISK green, with the effort of each walk as the activation strength. No set, no treadmill, no street.
 * view: 'slow' | 'brisk' (one walker) or 'vs' (both, with the title).
 */
const XRAY = 1;
const MUSCLE: Record<Side, string> = {a: BRAND.red, b: BRAND.green};
const ACT: Record<Side, Activation> = {
  a: {glutes: 0.5, quads: 0.5, hamstrings: 0.45, calves: 0.55, shins: 0.4, core: 0.3},
  b: {glutes: 0.9, quads: 0.85, hamstrings: 0.8, calves: 1, shins: 0.7, core: 0.55, arms: 0.6},
};

/** orthographic side camera from +x, turned AZ toward the walkers' front so the face and the chest logo read;
 * `zoom` = pixels per metre */
const AZ = 0;
const OrthoRig: React.FC<{z: number; y: number; zoom: number}> = ({z, y, zoom}) => {
  const camera = useThree((s) => s.camera) as THREE.OrthographicCamera;
  camera.position.set(10 * Math.cos(AZ), y, z + 10 * Math.sin(AZ));
  camera.up.set(0, 1, 0);
  camera.lookAt(0, y, z);
  camera.zoom = zoom;
  camera.near = 0.1;
  camera.far = 50;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
  return null;
};

const Walker: React.FC<{side: Side; z: number; t: number}> = ({side, z, t}) => {
  const c = E.characters[side];
  const g = gait(E, c.gait);
  const phase = (side === 'a' ? 0.25 : 0) + t / g.period;
  return (
    <GcfCoach
      gait={{g, phase}}
      motion={c.motion}
      shirt={c.shirt ?? undefined}
      face={face(c.face)}
      position={[0, 0, z]}
      xray={1}
      attach={(root) => {
        // after KitCoach has written its uniforms: team muscle colour + this walk's activation
        root.traverse((o) => {
          const m = (o as THREE.SkinnedMesh).isSkinnedMesh ? ((o as THREE.SkinnedMesh).material as CoachMaterial) : null;
          const ud = m?.userData as {uBlue?: {value: THREE.Color}} | undefined;
          if (!m || !ud?.uBlue) return;
          // keep 12 % of the normal shading under the line-art, so the kit's G logo and the shorts still read
          (m.userData as {uXray: {value: number}}).uXray.value = XRAY;
          ud.uBlue.value.set(MUSCLE[side]);
          setActivation(m, ACT[side], ACT[side]);
        });
        return null;
      }}
    />
  );
};

const GRID: React.CSSProperties = {
  background: '#000',
  backgroundImage: 'linear-gradient(rgba(255,255,255,0.08) 2px, transparent 2px), linear-gradient(90deg, rgba(255,255,255,0.08) 2px, transparent 2px)',
  backgroundSize: '60px 60px',
};

export const LineArtTest: React.FC<{view?: 'slow' | 'brisk' | 'vs'}> = ({view = 'vs'}) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const t = frame / fps;
  const vs = view === 'vs';
  // +z reads to the LEFT from this camera: SLOW on the left, BRISK on the right, both walking left
  const walkers: {side: Side; z: number}[] = vs ? [{side: 'a', z: 0.75}, {side: 'b', z: -0.75}] : [{side: view === 'slow' ? 'a' : 'b', z: 0}];
  const label = (s: Side) => E.characters[s];
  return (
    <AbsoluteFill style={GRID}>
      <ThreeCanvas width={width} height={height} orthographic style={{position: 'absolute', inset: 0}} gl={{antialias: true, alpha: true, stencil: true, toneMapping: THREE.ACESFilmicToneMapping, preserveDrawingBuffer: true}} onCreated={({gl}) => gl.setClearColor(0x000000, 0)}>
        <OrthoRig z={0} y={vs ? 1.15 : 1.0} zoom={vs ? 330 : 520} />
        <hemisphereLight args={['#c9d4ff', '#05070f', 0.9]} />
        <directionalLight position={[6, 5, 3]} intensity={1.4} />
        {walkers.map((w) => (
          <Walker key={w.side} side={w.side} z={w.z} t={t} />
        ))}
      </ThreeCanvas>
      {vs ? (
        <div style={{position: 'absolute', left: 0, right: 0, top: 230, textAlign: 'center', fontFamily: BRAND.title, fontWeight: 800, fontSize: 128, letterSpacing: '-0.02em', color: '#fff', lineHeight: 1}}>
          <span style={{color: label('a').color}}>SLOW</span> <span style={{fontSize: 80, color: 'rgba(255,255,255,0.8)'}}>vs</span> <span style={{color: label('b').color}}>BRISK</span>
        </div>
      ) : (
        <div style={{position: 'absolute', left: 0, right: 0, top: 230, textAlign: 'center', fontFamily: BRAND.title, fontWeight: 800, fontSize: 110, color: label(walkers[0].side).color}}>{label(walkers[0].side).label}</div>
      )}
    </AbsoluteFill>
  );
};
