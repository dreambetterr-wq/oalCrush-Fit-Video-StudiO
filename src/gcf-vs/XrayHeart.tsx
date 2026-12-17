import React, {useEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';

/**
 * X-ray overlay for a walking coach: a glowing heart that beats at `beatHz`, and arteries along the limbs with blood
 * pulses flowing at `flow` m/s. Built from the posed bones every frame, drawn through the translucent body.
 * Rendered through KitCoach's `attach`, so positions are in the coach's parent space.
 */
const fract = (x: number) => x - Math.floor(x);
/** lub-dub: two quick bumps per beat, 0..1 */
export const beatPulse = (t: number, hz: number) => {
  const u = fract(t * hz);
  return Math.exp(-((u - 0.04) ** 2) / 0.0012) + 0.6 * Math.exp(-((u - 0.2) ** 2) / 0.0016);
};

const heartGeometry = (() => {
  let g: THREE.BufferGeometry | null = null;
  return () => {
    if (g) return g;
    const s = new THREE.Shape();
    s.moveTo(0, -0.5);
    s.bezierCurveTo(-0.15, -0.32, -0.62, -0.1, -0.55, 0.22);
    s.bezierCurveTo(-0.5, 0.48, -0.18, 0.55, 0, 0.3);
    s.bezierCurveTo(0.18, 0.55, 0.5, 0.48, 0.55, 0.22);
    s.bezierCurveTo(0.62, -0.1, 0.15, -0.32, 0, -0.5);
    g = new THREE.ExtrudeGeometry(s, {depth: 0.3, bevelEnabled: true, bevelThickness: 0.18, bevelSize: 0.12, bevelSegments: 6, curveSegments: 24});
    g.center();
    return g;
  };
})();

const glowTexture = (() => {
  let tex: THREE.Texture | null = null;
  return () => {
    if (tex) return tex;
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d')!;
    const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.35, 'rgba(255,255,255,0.35)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 128);
    tex = new THREE.CanvasTexture(c);
    return tex;
  };
})();

const vesselMaterial = (color: string) =>
  new THREE.ShaderMaterial({
    uniforms: {uTime: {value: 0}, uFlow: {value: 1}, uLen: {value: 1}, uK: {value: 1}, uBeat: {value: 0}, uColor: {value: new THREE.Color(color)}},
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uTime; uniform float uFlow; uniform float uLen; uniform float uK; uniform float uBeat; uniform vec3 uColor; varying vec2 vUv;
      void main(){
        float d = vUv.x * uLen - uTime * uFlow;          // metres along the vessel, moving with the blood
        float cell = fract(d / 0.16);
        float pulse = smoothstep(0.0, 0.25, cell) * (1.0 - smoothstep(0.35, 0.7, cell));
        float edge = 1.0 - abs(vUv.y - 0.5) * 2.0;        // brighter core across the tube
        float a = (0.32 + 0.9 * pulse + 0.35 * uBeat) * (0.4 + 0.6 * edge);
        gl_FragColor = vec4(uColor * (0.7 + 0.9 * pulse), a * uK);
      }`,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

/** arteries: from the heart through these bones */
const PATHS = [
  ['Neck', 'Head'],
  ['LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand'],
  ['RightShoulder', 'RightArm', 'RightForeArm', 'RightHand'],
  ['Spine1', 'Spine', 'Hips', 'LeftUpLeg', 'LeftLeg', 'LeftFoot'],
  ['Spine1', 'Spine', 'Hips', 'RightUpLeg', 'RightLeg', 'RightFoot'],
];

export const XrayHeart: React.FC<{root: THREE.Object3D; bones: Record<string, THREE.Bone>; k: number; t: number; beatHz: number; flow: number; color?: string}> = ({root, bones, k, t, beatHz, flow, color = '#ff3b4a'}) => {
  const mats = useMemo(() => PATHS.map(() => vesselMaterial(color)), [color]);
  const prev = useRef<THREE.BufferGeometry[]>([]);
  // bone positions in the coach's parent space
  const toParent = root.matrix.clone().multiply(root.matrixWorld.clone().invert());
  const at = (n: string) => new THREE.Vector3().setFromMatrixPosition(bones[n].matrixWorld).applyMatrix4(toParent);
  const s1 = at('Spine1');
  const s2 = at('Spine2');
  const heart = s1.clone().lerp(s2, 0.7).add(new THREE.Vector3(0.035, 0, 0.07));
  const beat = beatPulse(t, beatHz);
  const geoms = PATHS.map((path) => {
    const pts = [heart.clone(), ...path.map((n) => at(n).add(new THREE.Vector3(0, 0, 0.025)))];
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    return {g: new THREE.TubeGeometry(curve, 72, 0.011, 6, false), len: curve.getLength()};
  });
  useEffect(() => {
    const old = prev.current;
    prev.current = geoms.map((x) => x.g);
    old.forEach((g) => g.dispose());
  });
  if (k <= 0.001) return null;
  const sc = 0.105 * (1 + 0.16 * beat);
  return (
    <group>
      {geoms.map((x, i) => {
        const m = mats[i];
        m.uniforms.uTime.value = t;
        m.uniforms.uFlow.value = flow;
        m.uniforms.uLen.value = x.len;
        m.uniforms.uK.value = k;
        m.uniforms.uBeat.value = beat;
        return <mesh key={i} geometry={x.g} material={m} renderOrder={10} frustumCulled={false} />;
      })}
      <mesh geometry={heartGeometry()} position={heart.toArray()} scale={[sc, sc, sc]} renderOrder={11}>
        <meshBasicMaterial color={new THREE.Color(color).multiplyScalar(1.4 + 1.6 * beat)} transparent opacity={k} depthTest={false} toneMapped={false} />
      </mesh>
      <sprite position={heart.toArray()} scale={[0.42 * (1 + 0.25 * beat), 0.42 * (1 + 0.25 * beat), 1]} renderOrder={9}>
        <spriteMaterial map={glowTexture()} color={color} transparent opacity={k * (0.45 + 0.45 * beat)} depthTest={false} depthWrite={false} blending={THREE.AdditiveBlending} />
      </sprite>
      <pointLight position={heart.toArray()} color={color} intensity={k * (0.6 + 2.4 * beat)} distance={1.4} decay={2} />
    </group>
  );
};
