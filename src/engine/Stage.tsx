import {useFrame, useThree} from '@react-three/fiber';
import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js';
import {OutputPass} from 'three/examples/jsm/postprocessing/OutputPass.js';
import {RenderPass} from 'three/examples/jsm/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {ThreeCanvas} from '@remotion/three';
import React, {useEffect, useMemo} from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import * as THREE from 'three';
import {CameraRig, CameraState} from './camera';
import {rng} from './timeline';

/**
 * <Stage> — the shared cinematic environment every 3D shot is built in:
 * deep backdrop, reflective platform with emissive rings, volumetric light
 * shafts, floating dust, studio lights and HDR bloom.
 */

const Backdrop: React.FC<{tint?: string; intensity?: number}> = ({tint = '#0b3b24', intensity = 1}) => {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {uTint: {value: new THREE.Color(tint)}, uIntensity: {value: intensity}},
        vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);}`,
        fragmentShader: `
          varying vec3 vP; uniform vec3 uTint; uniform float uIntensity;
          void main(){
            float horizon = exp(-pow(vP.y * 3.2, 2.0));
            float top = smoothstep(0.2, 1.0, vP.y);
            vec3 c = vec3(0.004, 0.009, 0.007) + uTint * (horizon * 0.22 + top * 0.05) * uIntensity;
            gl_FragColor = vec4(c, 1.0);
          }`,
      }),
    [tint, intensity],
  );
  return (
    <mesh material={mat} renderOrder={-10}>
      <sphereGeometry args={[40, 32, 16]} />
    </mesh>
  );
};

const Platform: React.FC<{time: number; glow?: number}> = ({time, glow = 1}) => {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: {uTime: {value: 0}, uGlow: {value: 1}},
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);}`,
        fragmentShader: `
          varying vec2 vUv; uniform float uTime; uniform float uGlow;
          void main(){
            vec2 p = (vUv - 0.5) * 2.0;
            float r = length(p);
            float fade = smoothstep(1.0, 0.15, r);
            vec2 g = abs(fract(p * 9.0) - 0.5);
            float grid = smoothstep(0.47, 0.5, max(g.x, g.y)) * 0.12;
            float ring1 = exp(-pow((r - 0.34) * 90.0, 2.0));
            float ring2 = exp(-pow((r - 0.5) * 160.0, 2.0)) * 0.5;
            float sweep = 0.5 + 0.5 * sin(atan(p.y, p.x) * 1.0 - uTime * 1.2);
            float pool = exp(-r * r * 9.0) * 0.35;
            vec3 green = vec3(0.21, 1.0, 0.55);
            vec3 c = green * (grid + ring1 * (0.6 + 0.4 * sweep) + ring2 + pool) * uGlow;
            float a = clamp((grid + ring1 + ring2 + pool) * fade, 0.0, 1.0);
            gl_FragColor = vec4(c * fade, a);
          }`,
      }),
    [],
  );
  mat.uniforms.uTime.value = time;
  mat.uniforms.uGlow.value = glow;
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.001, 0]} receiveShadow>
        <circleGeometry args={[3, 96]} />
        <meshPhysicalMaterial color="#050807" roughness={0.38} metalness={0.5} clearcoat={0.6} clearcoatRoughness={0.4} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]} material={mat}>
        <planeGeometry args={[3.2, 3.2]} />
      </mesh>
    </group>
  );
};

/** Fake volumetric light shaft: additive cone with vertical falloff. */
const LightShaft: React.FC<{position: [number, number, number]; color?: string; opacity?: number; radius?: number; height?: number}> = ({
  position,
  color = '#35ff8c',
  opacity = 0.12,
  radius = 0.9,
  height = 4,
}) => {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: {uColor: {value: new THREE.Color(color)}, uOpacity: {value: opacity}},
        vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV;
          void main(){ vUv = uv; vec4 wp = modelMatrix * vec4(position,1.0); vN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix * viewMatrix * wp; }`,
        fragmentShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV; uniform vec3 uColor; uniform float uOpacity;
          void main(){ float edge = pow(abs(dot(normalize(vN), vV)), 2.0); float a = uOpacity * edge * smoothstep(0.08, 0.9, vUv.y) * smoothstep(0.02, 0.4, vUv.y) * (1.0 - vUv.y * 0.35);
            gl_FragColor = vec4(uColor * a, a); }`,
      }),
    [color, opacity],
  );
  return (
    <mesh position={[position[0], position[1] - height / 2, position[2]]} material={mat}>
      <cylinderGeometry args={[0.02, radius, height, 48, 1, true]} />
    </mesh>
  );
};

/** Floating dust motes. Positions are seeded; motion is a pure function of time. */
export const Dust: React.FC<{count?: number; time: number; spread?: [number, number, number]; center?: [number, number, number]; size?: number; color?: string; opacity?: number}> = ({
  count = 400,
  time,
  spread = [3.6, 3.5, 3.6],
  center = [0, 1.2, 0],
  size = 0.012,
  color = '#bfffd9',
  opacity = 0.55,
}) => {
  const {geo, base} = useMemo(() => {
    const r = rng(7);
    const base = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      // keep motes in a cylinder so none drift into the lens
      const a = r() * Math.PI * 2, rad = Math.sqrt(r()) * 0.5;
      base[i * 4] = Math.cos(a) * rad * spread[0];
      base[i * 4 + 1] = (r() - 0.5) * spread[1];
      base[i * 4 + 2] = Math.sin(a) * rad * spread[2];
      base[i * 4 + 3] = r();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    return {geo, base};
  }, [count, spread]);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < count; i++) {
    const s = base[i * 4 + 3];
    pos.setXYZ(
      i,
      center[0] + base[i * 4] + Math.sin(time * 0.3 + s * 40) * 0.05,
      center[1] + ((base[i * 4 + 1] + time * (0.02 + s * 0.04) + spread[1] / 2) % spread[1]) - spread[1] / 2,
      center[2] + base[i * 4 + 2] + Math.cos(time * 0.25 + s * 17) * 0.05,
    );
  }
  pos.needsUpdate = true;
  return (
    <points geometry={geo}>
      <pointsMaterial size={size} color={color} transparent opacity={opacity} depthWrite={false} blending={THREE.AdditiveBlending} sizeAttenuation />
    </points>
  );
};

/** Neutral studio reflections for PBR materials (generated, no HDR download). */
const StudioEnvironment: React.FC<{intensity?: number}> = ({intensity = 0.35}) => {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const env = useMemo(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const tex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    return tex;
  }, [gl]);
  useEffect(() => {
    scene.environment = env;
    scene.environmentIntensity = intensity;
    return () => {
      scene.environment = null;
    };
  }, [scene, env, intensity]);
  return null;
};

/** Applies camera before every render (covers both reconciler orderings). */
const CameraSync: React.FC<{state: CameraState}> = ({state}) => {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  useFrame(() => {
    const aspect = camera.aspect;
    camera.fov = state.fov;
    camera.position.set(...state.position);
    camera.lookAt(...state.target);
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
  }, -1);
  return null;
};

/** HDR bloom + filmic output, rendered after the scene (useFrame priority 1). */
const PostFX: React.FC<{strength: number}> = ({strength}) => {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const {composer, bloom} = useMemo(() => {
    const composer = new EffectComposer(gl);
    composer.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(new THREE.Vector2(size.width, size.height), 0.9, 0.5, 0.42);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
    return {composer, bloom};
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, scene, camera]);
  useEffect(() => {
    composer.setPixelRatio(gl.getPixelRatio());
    composer.setSize(size.width, size.height);
  }, [composer, gl, size.width, size.height]);
  bloom.strength = 0.85 * strength;
  useFrame(() => composer.render(), 1);
  return null;
};

export type StageProps = {
  camera: CameraState;
  children: React.ReactNode;
  platform?: boolean;
  shafts?: boolean;
  dust?: boolean;
  backdropTint?: string;
  bloom?: number;
  fog?: [string, number, number] | null;
  background?: string;
  envIntensity?: number;
  lighting?: 'studio' | 'soft';
};

export const Stage: React.FC<StageProps> = ({
  camera,
  children,
  platform = true,
  shafts = true,
  dust = true,
  backdropTint,
  bloom = 1,
  fog = null,
  background = '#020403',
  envIntensity = 0.45,
  lighting = 'studio',
}) => {
  const frame = useCurrentFrame();
  const {width, height, fps} = useVideoConfig();
  const time = frame / fps;
  return (
    <ThreeCanvas
      width={width}
      height={height}
      style={{position: 'absolute', inset: 0}}
      gl={{antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05, preserveDrawingBuffer: true}}
      camera={{fov: camera.fov, position: [...camera.position] as [number, number, number], near: 0.005, far: 100}}
    >
      <color attach="background" args={[background]} />
      {fog ? <fog attach="fog" args={fog} /> : null}
      <CameraRig state={camera} />
      <CameraSync state={camera} />
      <Backdrop tint={backdropTint} />
      <StudioEnvironment intensity={envIntensity} />
      {lighting === 'studio' ? (
        <>
          {/* Studio lighting: cool key, green rims, low fill */}
          <ambientLight intensity={0.12} />
          <hemisphereLight args={['#cfffe5', '#020403', 0.35]} />
          <directionalLight position={[1.5, 3, 2.5]} intensity={2.2} color="#f4fff9" />
          <pointLight position={[-1.6, 1.6, -1.2]} intensity={6} color="#35ff8c" distance={6} />
          <pointLight position={[1.7, 1.2, -1.4]} intensity={5} color="#35ff8c" distance={6} />
          <pointLight position={[0, 1.1, 1.6]} intensity={1.4} color="#9fffd0" distance={4} />
        </>
      ) : (
        <>
          {/* Soft lighting for microscopic shots */}
          <ambientLight intensity={0.18} />
          <hemisphereLight args={['#e8fff2', '#1a0d04', 0.45]} />
          <directionalLight position={[2, 4, 5]} intensity={1.1} color="#fff6ea" />
          <directionalLight position={[-4, -1, -3]} intensity={0.6} color="#35ff8c" />
        </>
      )}
      {platform ? <Platform time={time} /> : null}
      {shafts ? (
        <>
          <LightShaft position={[0, 4.2, 0]} opacity={0.09} radius={0.95} height={4.4} color="#c9ffe2" />
          <LightShaft position={[-1.3, 4.5, -1.6]} opacity={0.06} radius={0.7} height={4.6} />
          <LightShaft position={[1.4, 4.5, -1.8]} opacity={0.05} radius={0.6} height={4.6} />
        </>
      ) : null}
      {dust ? <Dust time={time} /> : null}
      {children}
      {bloom > 0 ? <PostFX strength={bloom} /> : null}
    </ThreeCanvas>
  );
};
