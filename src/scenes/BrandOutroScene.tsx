import React, {useMemo} from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import * as THREE from 'three';
import {brand, format} from '../brand/theme';
import {Particles} from '../engine/micro';
import {Stage} from '../engine/Stage';
import {clamp01, ease, progress, rng, track} from '../engine/timeline';
import type {SceneOf} from '../videos/schema';

/** Hexagon outline as a 2D shape with a hole (the crest ring). */
const hexRing = (R: number, w: number) => {
  const pts = (r: number) => Array.from({length: 6}, (_, i) => new THREE.Vector2(Math.cos(Math.PI / 2 + (i * Math.PI) / 3) * r, Math.sin(Math.PI / 2 + (i * Math.PI) / 3) * r));
  const shape = new THREE.Shape(pts(R));
  shape.holes.push(new THREE.Path(pts(R - w).reverse()));
  return shape;
};

/** Thick chevron "^" as a filled polygon. */
const chevron = (half: number, h: number, t: number) =>
  new THREE.Shape([
    new THREE.Vector2(-half, -h / 2),
    new THREE.Vector2(0, h / 2),
    new THREE.Vector2(half, -h / 2),
    new THREE.Vector2(half - t * 1.2, -h / 2),
    new THREE.Vector2(0, h / 2 - t * 1.45),
    new THREE.Vector2(-half + t * 1.2, -h / 2),
  ]);

const extrude = {depth: 0.14, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.03, bevelSegments: 6, curveSegments: 6};

const Emblem: React.FC<{reveal: number; time: number}> = ({reveal, time}) => {
  const {ring, chevA, chevB, green, chrome} = useMemo(() => {
    const ring = new THREE.ExtrudeGeometry(hexRing(1, 0.17), extrude);
    const chevA = new THREE.ExtrudeGeometry(chevron(0.5, 0.52, 0.16), extrude);
    const chevB = new THREE.ExtrudeGeometry(chevron(0.33, 0.34, 0.13), extrude);
    [ring, chevA, chevB].forEach((g) => g.center());
    const green = new THREE.MeshPhysicalMaterial({color: '#21d978', metalness: 0.9, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08, emissive: '#0b5a30', emissiveIntensity: 0.25});
    const chrome = new THREE.MeshPhysicalMaterial({color: '#eef7f2', metalness: 1, roughness: 0.12, clearcoat: 1});
    return {ring, chevA, chevB, green, chrome};
  }, []);
  const spin = (1 - ease('expo.out')(reveal)) * Math.PI * 1.5;
  return (
    <group position={[0, 1.68, 0]} rotation={[0.1 * Math.sin(time * 0.8), spin + 0.18 * Math.sin(time * 0.6), 0]} scale={0.25 + 0.17 * ease('expo.out')(reveal)}>
      <mesh geometry={ring} material={green} />
      <mesh geometry={chevA} material={chrome} position={[0, 0.12, 0.06]} />
      <mesh geometry={chevB} material={green} position={[0, -0.33, 0.06]} />
    </group>
  );
};

/**
 * 07 — Premium brand ending: particles converge into a chrome-and-emerald 3D
 * crest, the wordmark tracks in, tagline + CTA + sources.
 */
export const BrandOutroScene: React.FC<{scene: SceneOf<'brandOutro'>; sources: string[]}> = ({scene, sources}) => {
  const frame = useCurrentFrame();
  const {fps, width} = useVideoConfig();
  const t = frame / fps;
  const reveal = clamp01((frame - 10) / 60);
  const camera = {position: [0, 1.35, track([{at: 0, value: 6.5}, {at: scene.durationInFrames, value: 5.2, ease: 'power1.out'}], frame)] as [number, number, number], target: [0, 1.05, 0] as [number, number, number], fov: 30};
  const word = ease('expo.out')(clamp01((frame - 45) / 40));
  const tag = ease('expo.out')(clamp01((frame - 75) / 30));
  const cta = ease('back.out(1.6)')(clamp01((frame - 100) / 26));
  const src = clamp01((frame - 120) / 20);
  const sweep = ((frame - 60) / 50) * 1.6 - 0.3;
  return (
    <AbsoluteFill>
      <Stage camera={camera} shafts dust>
        <Emblem reveal={reveal} time={t} />
        <spotLight position={[0, 4, 3]} angle={0.4} penumbra={0.8} intensity={8} color="#ffffff" />
        <Particles
          count={140}
          size={0.012}
          color="#7dffb6"
          pathOf={(i) => {
            const r = rng(i + 900);
            const k = ease('power3.inOut')(clamp01((frame - r() * 20) / 55));
            if (k >= 1) return null;
            const from = new THREE.Vector3((r() - 0.5) * 6, 1.4 + (r() - 0.5) * 6, (r() - 0.5) * 4);
            const a = r() * Math.PI * 2;
            const to = new THREE.Vector3(Math.cos(a) * 0.42, 1.68 + Math.sin(a) * 0.42, 0);
            const p = from.lerp(to, k);
            return [p.x, p.y, p.z];
          }}
        />
      </Stage>
      <AbsoluteFill style={{top: 1080, alignItems: 'center'}}>
        <div
          style={{
            position: 'relative',
            fontFamily: brand.fonts.display,
            fontWeight: 700,
            fontSize: 112,
            letterSpacing: `${0.02 + (1 - word) * 0.3}em`,
            color: brand.colors.white,
            opacity: word,
            filter: `blur(${(1 - word) * 12}px)`,
            textShadow: '0 0 50px rgba(53,255,140,0.25)',
            whiteSpace: 'nowrap',
            backgroundImage: `linear-gradient(100deg, #f4fbf7 ${sweep * 100 - 10}%, #b9ffd8 ${sweep * 100}%, #f4fbf7 ${sweep * 100 + 10}%)`,
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
          }}
        >
          GOALCRUSH
        </div>
        <div style={{display: 'flex', alignItems: 'center', gap: 22, marginTop: 4, opacity: word}}>
          <span style={{width: 120 * word, height: 2, background: brand.colors.green, boxShadow: `0 0 10px ${brand.colors.green}`}} />
          <span style={{fontFamily: brand.fonts.display, fontWeight: 700, fontSize: 58, letterSpacing: '0.5em', color: brand.colors.green, marginRight: '-0.5em'}}>FIT</span>
          <span style={{width: 120 * word, height: 2, background: brand.colors.green, boxShadow: `0 0 10px ${brand.colors.green}`}} />
        </div>
        <div style={{marginTop: 46, fontFamily: brand.fonts.body, fontWeight: 500, fontSize: 40, color: brand.colors.white, opacity: tag, transform: `translateY(${(1 - tag) * 20}px)`}}>
          {scene.tagline}
        </div>
        <div
          style={{
            marginTop: 44,
            padding: '18px 32px',
            borderRadius: 60,
            border: `2px solid ${brand.colors.green}`,
            background: 'rgba(53,255,140,0.1)',
            boxShadow: '0 0 40px rgba(53,255,140,0.25)',
            fontFamily: brand.fonts.mono,
            fontSize: 22,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            color: brand.colors.green,
            opacity: cta,
            transform: `scale(${0.85 + 0.15 * cta})`,
          }}
        >
          {scene.cta} · {brand.handle}
        </div>
      </AbsoluteFill>
      <div style={{position: 'absolute', left: format.safe.side, right: format.safe.side, bottom: 120, opacity: src * 0.85, width: width - format.safe.side * 2}}>
        <div style={{fontFamily: brand.fonts.mono, fontSize: 16, letterSpacing: '0.18em', color: brand.colors.green, marginBottom: 8}}>SOURCES</div>
        {sources.map((s, i) => (
          <div key={i} style={{fontFamily: brand.fonts.body, fontSize: 19, color: brand.colors.muted, lineHeight: 1.45}}>
            {s}
          </div>
        ))}
      </div>
      <AbsoluteFill style={{background: '#000', opacity: progress(frame, scene.durationInFrames - 14, scene.durationInFrames)}} />
    </AbsoluteFill>
  );
};
