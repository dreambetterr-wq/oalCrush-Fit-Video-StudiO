import React, {useMemo} from 'react';
import * as THREE from 'three';
import {SETS} from '../brand';

/**
 * Dark lab / studio: glossy floor with a fine grid, two treadmills (one per lane) whose belts move at the walker's
 * speed (the feet stay planted), two light strips along the back wall, six soft overhead lights (fixed count).
 */
export const BELT_Y = 0.11;
const P = SETS.lab;

const beltTexture = () => {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#121522';
  g.fillRect(0, 0, 64, 256);
  g.fillStyle = '#1d2236';
  for (let i = 0; i < 8; i++) g.fillRect(0, i * 32, 64, 3);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, 2);
  return t;
};

export const Treadmill: React.FC<{x: number; z: number; dist: number; slope?: number}> = ({x, z, dist, slope = 0}) => {
  const tex = useMemo(beltTexture, []);
  // belt surface moves toward −z: texture v grows toward +z, so shift by +dist / belt length
  tex.offset.y = (dist / 1.9) * 2;
  const frame = '#1a1f30';
  return (
    <group position={[x, 0, z]}>
      {/* incline: the deck pivots about the belt surface under the walker; a riser holds up the front end */}
      {slope > 0 ? (
        <mesh position={[0, (BELT_Y + Math.sin(slope) * 0.95) / 2, 0.82]} castShadow receiveShadow>
          <boxGeometry args={[0.7, BELT_Y + Math.sin(slope) * 0.95, 0.3]} />
          <meshStandardMaterial color={frame} roughness={0.5} metalness={0.4} />
        </mesh>
      ) : null}
      {/* inclined decks only: a lit floor line under each side edge, so the sloped edge above and this level line
          converge into a visible wedge, also from front shots */}
      {slope > 0
        ? [-1, 1].map((s) => (
            <mesh key={`f${s}`} position={[s * 0.395, 0.006, 0]}>
              <boxGeometry args={[0.012, 0.012, 2.08]} />
              <meshBasicMaterial color="#8CF24A" toneMapped={false} />
            </mesh>
          ))
        : null}
      {/* …closed by a vertical lit edge at each front corner: floor line, riser edge and deck edge make a triangle */}
      {slope > 0
        ? [-1, 1].map((s) => {
            const h = BELT_Y + Math.sin(slope) * 1.04;
            return (
              <mesh key={`v${s}`} position={[s * 0.395, h / 2, Math.cos(slope) * 1.04]}>
                <boxGeometry args={[0.012, h, 0.012]} />
                <meshBasicMaterial color="#8CF24A" toneMapped={false} />
              </mesh>
            );
          })
        : null}
      <group position={[0, BELT_Y, 0]} rotation={[-slope, 0, 0]}>
      <group position={[0, -BELT_Y, 0]}>
      <mesh position={[0, BELT_Y / 2 - 0.01, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.78, BELT_Y, 2.1]} />
        <meshStandardMaterial color={frame} roughness={0.5} metalness={0.4} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, BELT_Y + 0.001, 0]} receiveShadow>
        <planeGeometry args={[0.6, 1.9]} />
        <meshStandardMaterial map={tex} roughness={0.85} />
      </mesh>
      {/* inclined decks only: a lit edge along each side so the 12 % grade reads in a dark lab */}
      {slope > 0
        ? [-1, 1].map((s) => (
            <mesh key={`e${s}`} position={[s * 0.395, BELT_Y + 0.004, 0]}>
              <boxGeometry args={[0.012, 0.012, 2.08]} />
              <meshBasicMaterial color="#8CF24A" toneMapped={false} />
            </mesh>
          ))
        : null}
      {/* side rails only: posts and console would hide the legs in front shots */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[s * 0.4, 0.92, -0.2]}>
            <boxGeometry args={[0.03, 0.03, 0.7]} />
            <meshStandardMaterial color="#2a3150" metalness={0.6} roughness={0.35} />
          </mesh>
        </group>
      ))}
      </group>
      </group>
    </group>
  );
};

export const Lab: React.FC<{lanes: {x: number; z: number; dist: number; slope?: number}[]}> = ({lanes}) => {
  const grid = useMemo(() => {
    const g = new THREE.GridHelper(40, 80, P.grid, P.grid);
    (g.material as THREE.Material).transparent = true;
    (g.material as THREE.Material).opacity = 0.35;
    g.position.y = 0.002;
    return g;
  }, []);
  const z = lanes[0]?.z ?? 0;
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, z]} receiveShadow>
        <planeGeometry args={[40, 40]} />
        <meshStandardMaterial color={P.floor} roughness={0.35} metalness={0.3} />
      </mesh>
      <primitive object={grid} position={[0, 0.002, z]} />
      {/* back wall (behind the walkers, they face +z) with vertical light strips */}
      <mesh position={[0, 3, z - 6]}>
        <boxGeometry args={[24, 6, 0.2]} />
        <meshStandardMaterial color="#080b16" roughness={0.9} />
      </mesh>
      {/* horizontal strips (vertical ones would cut through the heads in front shots) */}
      {[0.45, 3.4].map((y) => (
        <mesh key={y} position={[0, y, z - 5.88]}>
          <boxGeometry args={[22, 0.05, 0.02]} />
          <meshBasicMaterial color="#5f86ff" toneMapped={false} />
        </mesh>
      ))}
      {lanes.map((l, i) => (
        <Treadmill key={i} x={l.x} z={l.z} dist={l.dist} slope={l.slope} />
      ))}
      {/* six overhead soft lights: fixed count */}
      {[-2.4, 0, 2.4].map((x) =>
        [-1.5, 1.8].map((dz) => <pointLight key={`${x}${dz}`} position={[x, 3.6, z + dz]} color={P.light} intensity={7} distance={9} decay={1.6} />),
      )}
    </group>
  );
};
