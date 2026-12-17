import {ThreeCanvas} from '@remotion/three';
import React from 'react';
import * as THREE from 'three';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {BRAND} from '../brand';
import {BLUE, HEART_LABELS, HeartModel, RED, heartPulse, heartSystole} from '../science/AnatomicalHeart';

/**
 * PREVIEW / VERIFICATION ONLY: the anatomical heart alone, front view (the viewer faces the character, so the
 * character's left is on the right of the screen, as in an anatomy atlas), slow turn of ±30°, labelled chambers
 * and vessels, flow marks moving at the BRISK walker's rate. Not used in the episode.
 */
const W = 1080;
const H = 1920;
const S = 1.0;

export const HeartPreview: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const t = frame / fps;
  const k = frame / (durationInFrames - 1);
  const yaw = -0.52 * Math.cos(Math.PI * k); // −30° → +30°
  const cam = new THREE.PerspectiveCamera(24, W / H, 0.01, 10);
  cam.position.set(0, 0.012, 0.98);
  cam.lookAt(0, 0.012, 0);
  cam.updateMatrixWorld(true);
  const m = new THREE.Matrix4().makeRotationY(yaw).multiply(new THREE.Matrix4().makeScale(S, S, S));
  const hz = 2.0;
  const labels = HEART_LABELS.map((l) => {
    const p = l.at.clone().applyMatrix4(m);
    const front = p.z > -0.03;
    const q = p.clone().project(cam);
    return {...l, x: (q.x * 0.5 + 0.5) * W, y: (-q.y * 0.5 + 0.5) * H, front};
  });
  return (
    <AbsoluteFill style={{background: 'radial-gradient(circle at 50% 45%, #10162a 0%, #05070d 70%)'}}>
      <ThreeCanvas width={W} height={H} camera={{fov: 24, position: [0, 0.012, 0.98], near: 0.01, far: 10}} onCreated={({camera}) => camera.lookAt(0, 0.012, 0)}>
        <HeartModel matrix={m} k={1} t={t} pulse={heartPulse(t, hz, fps)} systole={heartSystole(t, hz, fps)} flow={1.1} />
      </ThreeCanvas>
      <svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
        {labels.map((l) => {
          const right = l.x > W / 2;
          const tx = right ? Math.max(l.x + 60, 790) : Math.min(l.x - 60, 290);
          return (
            <g key={l.text} opacity={l.front ? 1 : 0.55}>
              <circle cx={l.x} cy={l.y} r={6} fill={l.color} stroke="#000" strokeWidth={2} />
              <line x1={l.x} y1={l.y} x2={tx} y2={l.y} stroke={l.color} strokeWidth={2} opacity={0.8} />
              <text x={tx + (right ? 8 : -8)} y={l.y + 10} fill={l.color} fontFamily={BRAND.body} fontWeight={700} fontSize={28} textAnchor={right ? 'start' : 'end'}>
                {l.text}
              </text>
            </g>
          );
        })}
      </svg>
      <div style={{position: 'absolute', left: 60, right: 60, top: 120, color: '#fff', fontFamily: BRAND.title, fontWeight: 800, fontSize: 56}}>Anatomical heart · front view</div>
      <div style={{position: 'absolute', left: 60, right: 60, top: 200, color: BRAND.label, fontFamily: BRAND.body, fontSize: 32, lineHeight: 1.4}}>
        Character's left = right of screen. Turns ±30°.
        <br />
        <span style={{color: RED}}>■ oxygen-rich</span> &nbsp; <span style={{color: BLUE}}>■ oxygen-poor</span> &nbsp; moving marks = blood flow
      </div>
    </AbsoluteFill>
  );
};
