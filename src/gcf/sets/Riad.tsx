import React, {useMemo} from 'react';
import * as THREE from 'three';
import {StairMaster, Treadmill} from './Lab';

/**
 * The Moroccan gym (GCF VS · incline vs StairMaster): the supplied interior photo is the background plate
 * (public/gcf/sets/riad-gym.webp, drawn behind the canvas by Stage, never regenerated). This set adds only what the
 * 3D needs to sit in it, matched to the photo's camera (level, eye 1.42 m, vertical fov 45°, back wall ≈ 10.9 m away):
 *   · an invisible floor that only receives shadows, plus a soft contact shadow under each machine;
 *   · the warm sunset from the arched window behind (the shadow-casting light, rim on the bodies) and six warm
 *     point lights standing in for the sconces / LED strips (same light count as the other sets);
 *   · the two machines in matte black with lit edges in each coach's colour (the photo's treadmill has the same
 *     neon trim).
 */
export const RIAD = {camHeight: 1.42, fov: 45, wall: 10.9};
const FRAME = '#0c0c0d';

const contactTex = () => {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const r = g.createRadialGradient(64, 64, 6, 64, 64, 64);
  r.addColorStop(0, 'rgba(0,0,0,1)');
  r.addColorStop(0.55, 'rgba(0,0,0,0.55)');
  r.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
};

export const Riad: React.FC<{lanes: {x: number; z: number; dist: number; slope?: number; stair?: boolean; accent?: string; yaw?: number}[]}> = ({lanes}) => {
  const tex = useMemo(contactTex, []);
  const sun = useMemo(() => new THREE.Object3D(), []);
  sun.position.set(0, 0.9, 0);
  sun.updateMatrixWorld();
  return (
    <group>
      {/* shadow catcher: the photo's rubber floor shows through, only shadows darken it */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0]} receiveShadow>
        <planeGeometry args={[30, 30]} />
        <shadowMaterial color="#1c1008" opacity={0.32} />
      </mesh>
      {lanes.map((l, i) => (
        <mesh key={`c${i}`} rotation={[-Math.PI / 2, 0, l.yaw ?? 0]} position={[l.x, 0.002, l.z]} renderOrder={-1}>
          <planeGeometry args={[1.2, l.stair ? 1.7 : 2.6]} />
          <meshBasicMaterial map={tex} color="#140a04" transparent opacity={0.7} depthWrite={false} toneMapped={false} />
        </mesh>
      ))}
      {/* the window: warm low sun from behind and above, casting the shadows toward the camera */}
      <primitive object={sun} />
      <directionalLight
        position={[0.8, 9, -7]}
        target={sun}
        intensity={2.6}
        color="#ffb36b"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-4}
        shadow-camera-right={4}
        shadow-camera-top={4}
        shadow-camera-bottom={-4}
        shadow-camera-far={30}
        shadow-bias={-0.0004}
        shadow-radius={4}
      />
      {/* sconces / LED strips: warm, soft, fixed count */}
      {(
        [
          [-2.4, 2.3, -3.5],
          [2.4, 2.3, -3.5],
          [-1.2, 3.2, 1.2],
          [1.2, 3.2, 1.2],
          [0, 2.6, 3.5],
          [0, 1.2, -2.5],
        ] as [number, number, number][]
      ).map((p, i) => (
        <pointLight key={i} position={p} color={i === 5 ? '#ff9a52' : '#ffcf9a'} intensity={i === 5 ? 2.2 : 3.2} distance={8} decay={1.7} />
      ))}
      {lanes.map((l, i) =>
        <group key={i} position={[l.x, 0, l.z]} rotation={[0, l.yaw ?? 0, 0]}>
          {l.stair ? <StairMaster x={0} z={0} travel={l.dist} accent={l.accent} frame={FRAME} premium gym /> : <Treadmill x={0} z={0} dist={l.dist} slope={l.slope} accent={l.accent} frame={FRAME} belt="#ffffff" premium gym />}
        </group>,
      )}
    </group>
  );
};
