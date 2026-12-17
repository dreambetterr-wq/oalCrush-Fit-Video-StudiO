import React, {useMemo} from 'react';
import * as THREE from 'three';
import {SETS} from '../brand';

/**
 * Park path at dusk: grass, a pale gravel path along +z, seeded low-poly trees and bushes, rolling hills in the
 * distance, warm path lamps. Six point lights (fixed count) at the lamps nearest the camera.
 */
const P = SETS.park;
const Z0 = -60;
const Z1 = 160;
const PATH_W = 3.0;
const LAMP_EVERY = 14;

const rand = (seed: number) => {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
};

type Tree = {x: number; z: number; h: number; r: number; kind: number; tint: number};
const trees = (): Tree[] => {
  const r = rand(909);
  const out: Tree[] = [];
  for (const side of [-1, 1])
    for (let z = Z0; z < Z1; z += 3 + r() * 5) out.push({x: side * (PATH_W / 2 + 2.5 + r() * 9), z, h: 2.5 + r() * 3.5, r: 1 + r() * 1.3, kind: r() < 0.55 ? 0 : 1, tint: r()});
  return out;
};

export const Park: React.FC<{camZ: number}> = ({camZ}) => {
  const T = useMemo(trees, []);
  const leafMats = useMemo(() => [0, 1, 2].map((i) => new THREE.MeshStandardMaterial({color: new THREE.Color('#1f3a2a').lerp(new THREE.Color('#3b5a35'), i / 2), roughness: 0.95, flatShading: true})), []);
  const trunk = useMemo(() => new THREE.MeshStandardMaterial({color: '#2b211c', roughness: 1}), []);
  const lamps = useMemo(() => Array.from({length: Math.ceil((Z1 - Z0) / LAMP_EVERY)}, (_, i) => Z0 + i * LAMP_EVERY), []);
  const lit = [...lamps].sort((x, y) => Math.abs(x - camZ + 4) - Math.abs(y - camZ + 4)).slice(0, 3);
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, (Z0 + Z1) / 2]} receiveShadow>
        <planeGeometry args={[200, Z1 - Z0]} />
        <meshStandardMaterial color={P.grass} roughness={1} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.003, (Z0 + Z1) / 2]} receiveShadow>
        <planeGeometry args={[PATH_W, Z1 - Z0]} />
        <meshStandardMaterial color={P.path} roughness={0.95} />
      </mesh>
      {/* far hills */}
      {[-40, -15, 20, 45].map((x, i) => (
        <mesh key={x} position={[x, -6, Z1 - 10 - i * 6]} scale={[30, 12, 10]}>
          <sphereGeometry args={[1, 18, 10]} />
          <meshStandardMaterial color="#3a2f4f" roughness={1} />
        </mesh>
      ))}
      {T.map((t, i) => (
        <group key={i} position={[t.x, 0, t.z]}>
          <mesh position={[0, t.h * 0.3, 0]} material={trunk} castShadow>
            <cylinderGeometry args={[0.09, 0.14, t.h * 0.6, 6]} />
          </mesh>
          <mesh position={[0, t.h * 0.72, 0]} material={leafMats[Math.floor(t.tint * 3)]} castShadow>
            {t.kind === 0 ? <icosahedronGeometry args={[t.r, 0]} /> : <coneGeometry args={[t.r * 0.9, t.h * 0.8, 7]} />}
          </mesh>
        </group>
      ))}
      {lamps.map((z) => (
        <group key={z} position={[PATH_W / 2 + 0.5, 0, z]}>
          <mesh position={[0, 1.7, 0]}>
            <cylinderGeometry args={[0.04, 0.06, 3.4, 8]} />
            <meshStandardMaterial color="#141420" />
          </mesh>
          <mesh position={[0, 3.45, 0]}>
            <sphereGeometry args={[0.16, 12, 8]} />
            <meshBasicMaterial color={P.light} toneMapped={false} />
          </mesh>
        </group>
      ))}
      {lit.map((z) =>
        [0, 1].map((k) => <pointLight key={`${z}${k}`} position={k ? [PATH_W / 2 + 0.5, 3.3, z] : [-(PATH_W / 2 + 0.5), 3.3, z + LAMP_EVERY / 2]} color={P.light} intensity={9} distance={12} decay={1.6} />),
      )}
    </group>
  );
};
