import React, {useMemo} from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import * as THREE from 'three';
import {brand, format} from '../brand/theme';
import {Callout} from '../components/Callout';
import {Captions} from '../components/Captions';
import {Flash} from '../components/Chrome';
import {Equation, Panel} from '../components/Diagrams';
import {Shot} from '../components/Shot';
import {Headline, Kicker} from '../components/Typography';
import {CameraState} from '../engine/camera';
import {createGlowMaterial} from '../engine/materials';
import {Capillary, Cell, FatCells, fattyAcid, glycerol, Membrane, Molecule, packCells, Particles} from '../engine/micro';
import {Dust, Stage} from '../engine/Stage';
import {clamp01, ease, mix3, progress, rng, track} from '../engine/timeline';
import type {SceneOf} from '../videos/schema';

const A_END = 160;
const B_START = 150;
const B_END = 310;
const C_START = 300;

const VESSEL: [number, number, number][] = [[-4.5, -2.7, 0.4], [-1.6, -1.75, 1.0], [1.2, -1.65, 1.2], [4.5, -2.3, 0.3]];
const vesselCurve = new THREE.CatmullRomCurve3(VESSEL.map((p) => new THREE.Vector3(...p)));

/** Receptor sites on the visible hemisphere of the hero cell (Fibonacci spread). */
const receptors: [number, number, number][] = Array.from({length: 12}, (_, i) => {
  const y = 0.75 - (i / 11) * 1.45;
  const r = Math.sqrt(1 - y * y);
  const a = i * 2.39996 + 0.6;
  const p = new THREE.Vector3(Math.cos(a) * r, y, Math.abs(Math.sin(a) * r) * 0.9 + 0.25).normalize();
  return [p.x, p.y, p.z];
});

const useNeighbours = () =>
  useMemo<Cell[]>(() => packCells(46, [10, 13, 5], 0.75, 1.15, 5, (p) => p.length() < 2.1 || p.z > 0.8).map((c) => ({...c, pos: [c.pos[0], c.pos[1], c.pos[2] - 1.6] as [number, number, number]})), []);

const Receptors: React.FC<{lit: (i: number) => number; scale?: number}> = ({lit, scale = 1}) => {
  const stalk = useMemo(() => new THREE.MeshStandardMaterial({color: '#cfe9dc', roughness: 0.4, emissive: '#35ff8c', emissiveIntensity: 0.2}), []);
  return (
    <group scale={scale}>
      {receptors.map((p, i) => {
        const v = new THREE.Vector3(...p);
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v);
        const l = lit(i);
        return (
          <group key={i} position={v.clone().multiplyScalar(1.03)} quaternion={q}>
            <mesh material={stalk} position={[0, 0.04, 0]}>
              <cylinderGeometry args={[0.012, 0.02, 0.09, 10]} />
            </mesh>
            <mesh position={[0, 0.1, 0]} material={createGlowMaterial('#35ff8c', 0.35 + 0.65 * l)} scale={0.03 + 0.02 * l}>
              <icosahedronGeometry args={[1, 1]} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};

/** Shot A — hormones leave the capillary and dock on the fat cell. */
const SignalShot: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const neighbours = useNeighbours();
  const camera = signalCamera(frame);
  const arrive = (i: number) => 24 + i * 7 + 46;
  return (
    <Stage camera={camera} platform={false} shafts={false} dust={false} lighting="soft" bloom={0.7} background="#060302" backdropTint="#3a1a04">
      <FatCells cells={neighbours} time={t} />
      <FatCells cells={[{pos: [0, 0, 0], r: 0.97, seed: 0.3}]} time={t} burn={progress(frame, 90, 150)} nuclei />
      <Membrane radius={1.03} />
      <Receptors lit={(i) => progress(frame, arrive(i), arrive(i) + 10)} />
      <Capillary points={VESSEL} radius={0.3} time={t} cells={70} speed={0.04} />
      <Particles
        count={receptors.length}
        size={0.045}
        color="#35ff8c"
        pathOf={(i) => {
          const start = 24 + i * 7;
          const k = clamp01((frame - start) / 46);
          if (k <= 0) return null;
          const from = vesselCurve.getPointAt(0.25 + (i / receptors.length) * 0.5);
          const to = new THREE.Vector3(...receptors[i]).multiplyScalar(1.16);
          const e = ease('power2.inOut')(k);
          const mid = from.clone().lerp(to, 0.5).add(new THREE.Vector3(0, 0.6, 0.6));
          const p = from.clone().multiplyScalar((1 - e) * (1 - e)).add(mid.multiplyScalar(2 * e * (1 - e))).add(to.clone().multiplyScalar(e * e));
          return [p.x, p.y, p.z];
        }}
      />
      <Dust time={t} count={200} center={[0, 0, 1.5]} spread={[6, 7, 3]} color="#ffd9a0" size={0.02} opacity={0.35} />
    </Stage>
  );
};
const signalCamera = (frame: number): CameraState => ({
  position: [track([{at: 0, value: 0.9}, {at: A_END, value: -0.2}], frame), track([{at: 0, value: 0.5}, {at: A_END, value: -0.1}], frame), track([{at: 0, value: 7.2}, {at: A_END, value: 4.9, ease: 'power2.out'}], frame)],
  target: [0, -0.45, 0],
  fov: 40,
});

/** Shot B — a triglyceride is cleaved into glycerol + 3 fatty acids. */
const SplitShot: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const fa = useMemo(() => fattyAcid(16), []);
  const gly = useMemo(() => glycerol(), []);
  const split = progress(frame, 70, 140, 'power3.inOut');
  const enzymeIn = progress(frame, 10, 62, 'power2.out');
  const ang = track([{at: 0, value: -0.5}, {at: 160, value: 0.35}], frame);
  const camera: CameraState = {position: [Math.sin(ang) * 5.4, 0.3, Math.cos(ang) * 5.4], target: [0, -0.15, 0], fov: 36};
  const chainY = [0.4, 0, -0.4];
  const chainDir: [number, number, number][] = [[0.5, 1.0, 0.3], [0.9, 0.0, -0.4], [0.5, -1.0, 0.4]];
  return (
    <Stage camera={camera} platform={false} shafts={false} dust={false} lighting="soft" bloom={0.8} background="#0a0502" backdropTint="#5a2a06" envIntensity={0.8}>
      <group position={[0, 0.62, 0]} rotation={[0, 0, -Math.PI / 2]} scale={0.6}>
        <Molecule def={gly} position={[-0.2 * split, 0, 0]} rotation={[0, 0, 0.1 * split]} glow={split > 0.3 ? '#3a8f63' : undefined} />
        {chainY.map((y, i) => {
          const d = chainDir[i];
          const pos = mix3([0.05, y, 0], [0.05 + d[0] * 1.1, y + d[1] * 0.9, d[2]], split);
          return <Molecule key={i} def={fa} position={pos} rotation={[t * 0.4 * split * (i - 1), 0, (i - 1) * 0.12 * split]} glow={split > 0.5 ? '#7a4a08' : undefined} />;
        })}
      </group>
      {/* Lipase enzyme (ATGL / HSL), stylised */}
      <group position={mix3([-1.9, 2.6, 0.8], [-0.02, 0.66, 0.35], enzymeIn)} scale={0.24 * (1 - progress(frame, 120, 150))}>
        <Membrane radius={1} color="#35ff8c" />
        <mesh material={createGlowMaterial('#35ff8c', 0.18)}>
          <icosahedronGeometry args={[0.8, 3]} />
        </mesh>
      </group>
      <Particles count={16} size={0.016} color="#fff1c2" pathOf={(i) => {
        if (frame < 70 || frame > 120) return null;
        const r = rng(i + 3);
        const k = (frame - 70) / 50;
        return [(r() - 0.5) * 1.6 * k, 0.6 + (r() - 0.5) * 1.6 * k, (r() - 0.5) * 1.2 * k];
      }} />
      <Dust time={t} count={300} center={[0, 0, 0]} spread={[6, 6, 6]} color="#ffcf7a" size={0.018} opacity={0.5} />
    </Stage>
  );
};

/** Shot C — fatty acids stream into the blood while the cell shrinks. */
const ReleaseShot: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = (frame + C_START) / fps;
  const neighbours = useNeighbours();
  const shrink = 1 - 0.3 * progress(frame, 15, 145, 'power1.inOut');
  const camera: CameraState = {
    position: [track([{at: 0, value: -0.3}, {at: 150, value: 0.6}], frame), track([{at: 0, value: 0.0}, {at: 150, value: 0.3}], frame), track([{at: 0, value: 4.6}, {at: 150, value: 6.6, ease: 'power1.inOut'}], frame)],
    target: [0, -0.55, 0],
    fov: 40,
  };
  return (
    <Stage camera={camera} platform={false} shafts={false} dust={false} lighting="soft" bloom={0.7} background="#060302" backdropTint="#3a1a04">
      <FatCells cells={neighbours} time={t} scaleOf={() => 1 - 0.12 * progress(frame, 15, 145)} />
      <FatCells cells={[{pos: [0, 0, 0], r: 0.97 * shrink, seed: 0.3}]} time={t} burn={0.6} />
      <Membrane radius={1.03 * shrink} />
      <Receptors lit={() => 0.6} scale={shrink} />
      <Capillary points={VESSEL} radius={0.3} time={t} cells={70} speed={0.04} />
      <Particles
        count={90}
        size={0.03}
        color="#ffd27a"
        pathOf={(i) => {
          const r = rng(i * 13 + 1);
          const start = 4 + i * 1.4;
          const k = (frame - start) / 34;
          if (k <= 0) return null;
          // leave the membrane …
          const dir = new THREE.Vector3(r() - 0.5, -0.3 - r() * 0.7, r() * 0.8 + 0.2).normalize();
          const p0 = dir.clone().multiplyScalar(shrink * 1.05);
          const s0 = 0.3 + r() * 0.4;
          if (k < 1) {
            const vp = vesselCurve.getPointAt(s0);
            const e = ease('power1.in')(k);
            const p = p0.lerp(vp, e);
            return [p.x, p.y, p.z];
          }
          // … then ride the bloodstream
          const s = s0 + (k - 1) * 0.06;
          if (s > 1) return null;
          const p = vesselCurve.getPointAt(s);
          return [p.x + (r() - 0.5) * 0.2, p.y + (r() - 0.5) * 0.2, p.z + (r() - 0.5) * 0.2];
        }}
      />
      <Dust time={t} count={200} center={[0, 0, 1.5]} spread={[6, 7, 3]} color="#ffd9a0" size={0.02} opacity={0.35} />
    </Stage>
  );
};

/**
 * 04 — Lipolysis in three shots: hormone signal → triglyceride cleavage →
 * fatty acids released into the blood while the adipocyte shrinks.
 */
export const LipolysisScene: React.FC<{scene: SceneOf<'lipolysis'>}> = ({scene}) => {
  const frame = useCurrentFrame();
  const D = scene.durationInFrames;
  const [s1, s2, s3] = scene.steps;
  return (
    <AbsoluteFill>
      <Shot from={0} to={A_END} fadeIn={0} fadeOut={10}>
        <SignalShot />
      </Shot>
      <Shot from={B_START} to={B_END} fadeIn={10} fadeOut={10}>
        <SplitShot />
      </Shot>
      <Shot from={C_START} to={D} fadeIn={10} fadeOut={0}>
        <ReleaseShot />
      </Shot>
      <Flash at={B_START + 5} duration={14} peak={0.5} color="#ffe7b0" />
      <Flash at={C_START + 5} duration={14} peak={0.4} />
      <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(3,2,1,0.8) 0%, rgba(3,2,1,0) 30%, rgba(3,2,1,0) 62%, rgba(3,2,1,0.75) 100%)'}} />

      {/* Step titles */}
      {[
        {s: s1, from: 8, to: A_END},
        {s: s2, from: B_START + 10, to: B_END},
        {s: s3, from: C_START + 10, to: D},
      ].map(({s, from, to}, i) =>
        frame >= from - 1 && frame < to ? (
          <AbsoluteFill key={i} style={{top: format.safe.top + 60, alignItems: 'center'}}>
            <Kicker text={s.kicker} start={from} end={to} />
            <div style={{height: 24}} />
            <Headline text={s.headline} start={from + 4} end={to} size={88} />
          </AbsoluteFill>
        ) : null,
      )}

      <Callout
        camera={signalCamera(frame)}
        spec={{anchor: [receptors[2][0] * 1.16, receptors[2][1] * 1.16, receptors[2][2] * 1.16], title: scene.hormone, detail: 'Binds β-receptors', side: 'right', labelY: 760, start: 80, end: A_END - 4}}
      />
      <div style={{position: 'absolute', left: format.safe.side, right: format.safe.side, top: 1060}}>
        <Equation
          start={B_START + 70}
          end={B_END}
          size={40}
          terms={[
            {text: 'Triglyceride', color: brand.colors.fat},
            {text: '→', op: true},
            {text: 'Glycerol', color: brand.colors.white},
            {text: '+', op: true},
            {text: '3 Fatty acids', color: brand.colors.green},
          ]}
        />
      </div>
      <div style={{position: 'absolute', left: format.safe.side, right: format.safe.side, top: 1050, opacity: progress(frame, 375, 395) * (1 - progress(frame, D - 10, D))}}>
        <Panel style={{textAlign: 'center', padding: '26px 30px'}}>
          <Headline text={scene.takeaway} start={378} size={54} stagger={2} lineHeight={1.1} />
        </Panel>
      </div>
      <Captions cues={scene.captions} />
    </AbsoluteFill>
  );
};
