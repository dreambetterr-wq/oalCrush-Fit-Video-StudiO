import React, {useMemo} from 'react';
import * as THREE from 'three';

/** Bar height (m). Dead-hang feet clear the floor by ~0.2 m. */
export const BAR_Y = 2.32;
export const POST_X = 0.72;

const fract = (x: number) => x - Math.floor(x);
const sm = (x: number) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};

/**
 * Rep profile. Phase ph counts reps (an integer = arriving at the top).
 * One cycle: pull up (fast) → short hold → lower (slower) → short dead hang.
 * The cycle is shifted so ph = n lands exactly at the top.
 * range [lo, hi] of k (0 = dead hang, 1 = chin over bar): EGO uses [0.45, 0.95].
 */
export const pullK = (ph: number, lo = 0, hi = 1) => {
  const u = fract(ph + 0.42); // u = 0.42 → top
  let k: number;
  if (u < 0.08) k = 0; // dead hang
  else if (u < 0.42) k = sm((u - 0.08) / 0.34); // pull
  else if (u < 0.5) k = 1; // hold
  else k = 1 - sm((u - 0.5) / 0.5); // lower
  return lo + (hi - lo) * k;
};
/** Pendulum swing and knee kick that follow the rep. */
export const pullSwing = (ph: number, amp = 1) => {
  const u = fract(ph + 0.42);
  return {
    swing: amp * 0.045 * Math.sin((u - 0.1) * Math.PI * 2),
    kick: amp * (u > 0.06 && u < 0.45 ? Math.sin(((u - 0.06) / 0.39) * Math.PI) : 0),
  };
};

const metal = new THREE.MeshStandardMaterial({color: '#2a2a2a', roughness: 0.4, metalness: 0.6});
const body = new THREE.MeshStandardMaterial({color: '#141414', roughness: 0.72, metalness: 0.15});
const edgeMat = new THREE.LineBasicMaterial({color: 0xffffff, transparent: true, opacity: 0.5});

/** One pull-up station: two square posts and a round bar, treadmill-kit materials. */
export const PullUpBar: React.FC<{position?: [number, number, number]}> = ({position = [0, 0, 0]}) => {
  const post = useMemo(() => new THREE.BoxGeometry(0.07, BAR_Y + 0.12, 0.07), []);
  const postEdges = useMemo(() => new THREE.EdgesGeometry(post), [post]);
  const foot = useMemo(() => new THREE.BoxGeometry(0.2, 0.025, 0.36), []);
  const footEdges = useMemo(() => new THREE.EdgesGeometry(foot), [foot]);
  return (
    <group position={position}>
      {[-POST_X, POST_X].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <mesh geometry={post} material={body} position={[0, (BAR_Y + 0.12) / 2, 0]} castShadow receiveShadow />
          <lineSegments geometry={postEdges} material={edgeMat} position={[0, (BAR_Y + 0.12) / 2, 0]} />
          <mesh geometry={foot} material={body} position={[0, 0.0125, 0]} receiveShadow />
          <lineSegments geometry={footEdges} material={edgeMat} position={[0, 0.0125, 0]} />
        </group>
      ))}
      <mesh material={metal} position={[0, BAR_Y, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.019, 0.019, POST_X * 2, 20]} />
      </mesh>
    </group>
  );
};
