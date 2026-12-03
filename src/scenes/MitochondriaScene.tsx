import React, {useMemo} from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import * as THREE from 'three';
import {brand, format} from '../brand/theme';
import {Callout} from '../components/Callout';
import {Captions} from '../components/Captions';
import {DonutChart, Equation, StatCard} from '../components/Diagrams';
import {Headline} from '../components/Typography';
import {CameraState} from '../engine/camera';
import {co2, h2o, Mitochondrion, Molecule, Particles} from '../engine/micro';
import {Dust, Stage} from '../engine/Stage';
import {clamp01, ease, progress, rng, track} from '../engine/timeline';
import type {SceneOf} from '../videos/schema';

const PHASE2 = 205;

const mitoCamera = (frame: number): CameraState => {
  const a = track([{at: 0, value: -0.35}, {at: PHASE2, value: 0.15}, {at: 420, value: 0.3}], frame);
  const r = track([{at: 0, value: 7.4}, {at: PHASE2 - 20, value: 6.4, ease: 'power1.inOut'}, {at: PHASE2 + 60, value: 10.5, ease: 'power3.inOut'}], frame);
  return {position: [Math.sin(a) * r, track([{at: PHASE2, value: 0.4}, {at: PHASE2 + 60, value: -1.6}], frame), Math.cos(a) * r], target: [0, track([{at: PHASE2, value: -0.1}, {at: PHASE2 + 60, value: -0.9}], frame), 0], fov: 36};
};

/**
 * 05 — Inside the mitochondrion: fatty acids enter, β-oxidation lights the
 * cristae, ATP bursts out. Then the camera pulls back as CO₂ and H₂O — the
 * real exhaust of fat loss — rise through frame, with the stoichiometry and
 * the 84 / 16 split.
 */
export const MitochondriaScene: React.FC<{scene: SceneOf<'mitochondria'>}> = ({scene}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const D = scene.durationInFrames;
  const camera = mitoCamera(frame);
  const activity = progress(frame, 40, 90);
  const c = useMemo(() => co2(), []);
  const w = useMemo(() => h2o(), []);
  const exhaust = useMemo(() => {
    const r = rng(77);
    return Array.from({length: 34}, (_, i) => ({kind: i % 6 === 5 ? 'h2o' : 'co2', x: (r() - 0.5) * 7, z: (r() - 0.5) * 4 - 0.5, delay: r() * 120, speed: 0.9 + r() * 0.8, spin: r() * 6}));
  }, []);
  const mitoRot: [number, number, number] = [0.35, 1.2 + t * 0.08, 0.55];

  return (
    <AbsoluteFill>
      <Stage camera={camera} platform={false} shafts={false} dust={false} lighting="soft" bloom={0.5} background="#030806" backdropTint="#0d4a2a" envIntensity={0.3}>
        <Mitochondrion time={t} activity={activity} position={[0, 0, 0]} rotation={mitoRot} scale={0.5} />
        {/* fatty acids streaming in */}
        <Particles
          count={60}
          size={0.045}
          color="#ffd27a"
          pathOf={(i) => {
            const r = rng(i + 100);
            const start = i * 3;
            const k = (frame - start) / 60;
            if (k <= 0 || k >= 1 || frame > PHASE2 + 40) return null;
            const from = new THREE.Vector3(-4 + r() * 1.5, 2.5 + r() * 2, (r() - 0.5) * 2);
            const to = new THREE.Vector3((r() - 0.5) * 0.6, (r() - 0.5) * 1.2, (r() - 0.5) * 0.6);
            const p = from.lerp(to, ease('power2.in')(k));
            return [p.x, p.y, p.z];
          }}
        />
        {/* ATP bursting out */}
        <Particles
          count={120}
          size={0.04}
          color="#35ff8c"
          pathOf={(i) => {
            const r = rng(i * 7 + 5);
            const start = 70 + i * 1.3;
            const k = (frame - start) / 55;
            if (k <= 0 || k >= 1) return null;
            const dir = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize();
            const p = dir.multiplyScalar(0.3 + ease('expo.out')(k) * 2.6);
            return [p.x, p.y, p.z];
          }}
          opacity={1 - progress(frame, PHASE2 + 40, PHASE2 + 80)}
        />
        {/* CO₂ + H₂O exhaust */}
        {exhaust.map((m, i) => {
          const k = (frame - PHASE2 - m.delay * 0.6) / fps;
          if (k <= 0) return null;
          const y = -5 + k * m.speed * 1.6;
          return <Molecule key={i} def={m.kind === 'co2' ? c : w} position={[m.x, y, m.z]} rotation={[m.spin + k, m.spin * 2 + k * 0.7, 0]} scale={1.5} glow={m.kind === 'co2' ? '#1a3a2a' : '#0a2a4a'} />;
        })}
        <Dust time={t} count={300} center={[0, 0, 0]} spread={[8, 9, 6]} color="#b8ffd8" size={0.025} opacity={0.4} />
      </Stage>
      <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(1,4,3,0.85) 0%, rgba(1,4,3,0) 30%, rgba(1,4,3,0) 62%, rgba(1,4,3,0.75) 100%)'}} />

      {frame < PHASE2 ? (
        <AbsoluteFill style={{top: format.safe.top + 70, alignItems: 'center'}}>
          <Headline text={scene.headline} start={8} end={PHASE2} size={88} />
        </AbsoluteFill>
      ) : (
        <AbsoluteFill style={{top: format.safe.top + 70, alignItems: 'center'}}>
          <Headline text={scene.outcomeHeadline} start={PHASE2 + 6} end={D} size={96} />
        </AbsoluteFill>
      )}
      <Callout camera={camera} spec={{anchor: [0.45, 0.5, 0.25], title: 'Mitochondrion', detail: 'Cell power plant', side: 'right', labelY: 600, start: 30, end: 150}} />
      <Callout camera={camera} spec={{anchor: [-0.2, -0.3, 0.2], title: 'β-oxidation', detail: 'Fat → fuel', side: 'left', labelY: 1180, start: 60, end: 150}} />
      <div style={{position: 'absolute', left: format.safe.side + 80, right: format.safe.side + 80, top: 1000}}>
        <StatCard {...scene.atp} start={140} end={PHASE2} size={110} style={{textAlign: 'center'}} />
      </div>
      <div style={{position: 'absolute', left: format.safe.side, right: format.safe.side, top: 620}}>
        <Equation
          start={PHASE2 + 30}
          end={PHASE2 + 112}
          size={42}
          terms={[
            {text: 'C55H104O6', color: brand.colors.fat},
            {text: '+', op: true},
            {text: '78 O2', color: brand.colors.oxygen},
            {text: '→', op: true},
            {text: '55 CO2', color: brand.colors.white},
            {text: '+', op: true},
            {text: '52 H2O', color: brand.colors.oxygen},
            {text: '+', op: true},
            {text: 'Energy', color: brand.colors.green},
          ]}
        />
        <div style={{textAlign: 'center', marginTop: 14, fontFamily: brand.fonts.mono, fontSize: 20, letterSpacing: '0.12em', color: brand.colors.faint, opacity: clamp01((frame - PHASE2 - 40) / 15) * (1 - progress(frame, PHASE2 + 100, PHASE2 + 112))}}>
          OXIDATION OF A TYPICAL TRIGLYCERIDE
        </div>
      </div>
      <div style={{position: 'absolute', left: 0, right: 0, top: 590, display: 'flex', justifyContent: 'center'}}>
        <DonutChart
          start={PHASE2 + 112}
          end={D}
          size={460}
          title="Exhaled"
          segments={[
            {value: scene.exhaledPct, label: 'as CO₂', color: brand.colors.green},
            {value: scene.waterPct, label: 'as water', color: brand.colors.oxygen},
          ]}
        />
      </div>
      <Captions cues={scene.captions} />
    </AbsoluteFill>
  );
};
