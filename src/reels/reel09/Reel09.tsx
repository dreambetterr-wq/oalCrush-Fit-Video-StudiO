/**
 * Reel #09 "3 STAIRCASES": the 3D staircases + climbers (one canvas, fixed 3/4 iso view from the front-left,
 * slowly tracking up; two straight zoom-ins: the crash-diet slide and CONSISTENCY at the top) and the tiny
 * 2D text (title at the start, "WHICH ONE ARE YOU? 👇" at the end). Nothing in the bottom 20 % / right 12 %.
 */
import {useFrame, useThree} from '@react-three/fiber';
import {ThreeCanvas} from '@remotion/three';
import React, {useLayoutEffect, useMemo} from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import * as THREE from 'three';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {ConsClimber, CrashClimber, MotClimber, VIEW} from './Climber';
import {
  consP,
  crashSlideP,
  crashUp,
  CROWN_AT,
  FONT,
  LANES,
  lerp,
  lin,
  motP,
  PLATFORM,
  QUESTION_AT,
  RISE,
  RUN,
  SECONDS,
  SLIDE,
  SLIP,
  smooth,
  STAIR_W,
  stepTop,
  stepX,
  STEPS,
  TITLE,
  CONS_TOP,
  easeOut,
  backOut,
} from './story';

export const REEL09_SECONDS = SECONDS;
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// ── camera: a function of time only ──
const crashP = (t: number) => (t < SLIP[0] ? crashUp(t) : crashSlideP(Math.max(t, SLIDE[0])));
/** iso direction (from the target toward the camera): front-left and above */
const ISO = v3(-0.62, 0.52, 0.59).normalize();
export const camAt = (t: number) => {
  // early: the centroid of the three climbers, far enough to hold all three; later: CONSISTENCY
  const ps = [
    [crashP(t), LANES.crash],
    [consP(t), LANES.cons],
    [motP(t), LANES.mot],
  ];
  const cen = ps.reduce((a, [p, z]) => a.add(v3(stepX(p), stepTop(p), z).multiplyScalar(1 / 3)), v3(0, 0, 0));
  const range = Math.max(...ps.map((q) => q[0])) - Math.min(...ps.map((q) => q[0]));
  const c = consP(t) + 2;
  const k = smooth(lin(t, 9.5, 15.5));
  let target = cen.lerp(v3(stepX(c), stepTop(c), LANES.cons), k).add(v3(0.1, 0.85, 0));
  let dist = lerp(Math.min(34, Math.max(27, 21 + 0.6 * range)), 27, k);
  // zoom 1: the crash diet's slide
  const zc = smooth(lin(t, SLIDE[0] - 0.15, SLIDE[0] + 0.3)) * (1 - smooth(lin(t, SLIDE[1] + 0.1, SLIDE[1] + 0.6)));
  if (zc > 0) {
    const c = crashP(t);
    target = target.lerp(v3(stepX(c), stepTop(c) + 0.6, LANES.crash), zc);
    dist = lerp(dist, 15, zc);
  }
  // zoom 2: CONSISTENCY at the top
  const zt = smooth(lin(t, CONS_TOP + 0.1, CONS_TOP + 1.6));
  if (zt > 0) {
    target = target.lerp(v3(stepX(STEPS) + 0.9, stepTop(STEPS) + 0.85, LANES.cons), zt);
    dist = lerp(dist, 13, zt);
  }
  return {target, pos: target.clone().addScaledVector(ISO, dist), fov: 22};
};
const CameraRig: React.FC<{t: number}> = ({t}) => {
  const {camera} = useThree();
  const place = () => {
    const c = camAt(t);
    const cam = camera as THREE.PerspectiveCamera;
    cam.position.copy(c.pos);
    cam.fov = c.fov;
    cam.near = 0.5;
    cam.far = 120;
    cam.lookAt(c.target);
    cam.updateProjectionMatrix();
  };
  const c = camAt(t);
  VIEW.pos.copy(c.pos);
  VIEW.fov = c.fov;
  VIEW.target.copy(c.target);
  useLayoutEffect(place);
  useFrame(place, -1);
  return null;
};

const Env: React.FC = () => {
  const {gl, scene} = useThree();
  useLayoutEffect(() => {
    const pm = new THREE.PMREMGenerator(gl);
    const env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    scene.environmentIntensity = 0.22;
    return () => {
      env.dispose();
      pm.dispose();
    };
  }, [gl, scene]);
  return null;
};

/** soft top light that follows the camera target (shadows stay sharp around the action) */
const Lights: React.FC<{t: number}> = ({t}) => {
  const c = camAt(t);
  const target = useMemo(() => new THREE.Object3D(), []);
  target.position.copy(c.target);
  const key = c.target.clone().add(v3(-3, 9, 4));
  return (
    <>
      <hemisphereLight args={['#d9d2c4', '#0b0a09', 0.35]} />
      <primitive object={target} />
      <directionalLight
        position={key.toArray()}
        intensity={2.6}
        color="#fff3df"
        target={target}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-9}
        shadow-camera-right={9}
        shadow-camera-top={9}
        shadow-camera-bottom={-9}
        shadow-camera-near={0.5}
        shadow-camera-far={40}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />
      <directionalLight position={c.target.clone().add(v3(4, 3, 6)).toArray()} intensity={0.35} color="#b8c4d6" />
    </>
  );
};

// ── staircases ──
const stoneMat = new THREE.MeshStandardMaterial({color: '#2f2d2a', roughness: 0.85, metalness: 0.02});
const edgeMat = new THREE.MeshStandardMaterial({color: '#d9b35a', roughness: 0.3, metalness: 0.8, emissive: '#6a4a10', emissiveIntensity: 0.55});
const Staircase: React.FC<{z: number}> = ({z}) => {
  const steps = useMemo(() => {
    const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), stoneMat, STEPS);
    const e = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), edgeMat, STEPS);
    const o = new THREE.Object3D();
    for (let k = 1; k <= STEPS; k++) {
      const h = stepTop(k);
      o.position.set(stepX(k), h / 2, z);
      o.scale.set(RUN, h, STAIR_W);
      o.updateMatrix();
      m.setMatrixAt(k - 1, o.matrix);
      // thin gold edge along the nose of each step
      o.position.set((k - 1) * RUN + 0.008, h - 0.004, z);
      o.scale.set(0.022, 0.012, STAIR_W + 0.002);
      o.updateMatrix();
      e.setMatrixAt(k - 1, o.matrix);
    }
    m.castShadow = true;
    m.receiveShadow = true;
    return {m, e};
  }, [z]);
  const top = stepTop(STEPS);
  return (
    <>
      <primitive object={steps.m} />
      <primitive object={steps.e} />
      {/* top platform */}
      <mesh position={[STEPS * RUN + PLATFORM / 2, top / 2, z]} material={stoneMat} castShadow receiveShadow>
        <boxGeometry args={[PLATFORM, top, STAIR_W]} />
      </mesh>
      <mesh position={[STEPS * RUN + 0.008, top - 0.004, z]} material={edgeMat}>
        <boxGeometry args={[0.022, 0.012, STAIR_W + 0.002]} />
      </mesh>
    </>
  );
};

const texCache = new Map<string, {tex: THREE.CanvasTexture; aspect: number}>();
const textTex = (text: string, color: string, px: number, weight = 700) => {
  const key = `${text}|${color}|${px}|${weight}`;
  if (!texCache.has(key)) {
    const c = document.createElement('canvas');
    const g = c.getContext('2d')!;
    g.font = `${weight} ${px}px Poppins, Inter, sans-serif`;
    const w = Math.ceil(g.measureText(text).width + px * 0.4);
    c.width = w;
    c.height = Math.ceil(px * 1.3);
    g.font = `${weight} ${px}px Poppins, Inter, sans-serif`;
    g.fillStyle = color;
    g.textBaseline = 'middle';
    g.fillText(text, px * 0.2, c.height / 2);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    texCache.set(key, {tex, aspect: w / c.height});
  }
  return texCache.get(key)!;
};
/** step numbers on the near side of the front staircase ("DAY 1" on the first) */
const Numbers: React.FC = () => {
  const zf = LANES.mot + STAIR_W / 2 + 0.002;
  return (
    <>
      {Array.from({length: STEPS}, (_, i) => {
        const k = i + 1;
        const label = k === 1 ? 'DAY 1' : String(k);
        const {tex, aspect} = textTex(label, '#e2d6b8', 64, 700);
        const h = 0.1;
        return (
          <mesh key={k} position={[stepX(k) + (k === 1 ? 0.06 : 0), stepTop(k) - 0.05, zf]}>
            <planeGeometry args={[h * aspect, h]} />
            <meshBasicMaterial map={tex} transparent toneMapped={false} opacity={0.85} />
          </mesh>
        );
      })}
    </>
  );
};
/** "DAY 90" on top of the middle platform */
const Day90: React.FC = () => {
  const {tex, aspect} = textTex('DAY 90', '#e7c873', 120, 800);
  const h = 0.32;
  return (
    <mesh position={[STEPS * RUN + PLATFORM / 2, stepTop(STEPS) + 0.003, LANES.cons + 0.33]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[h * aspect, h]} />
      <meshBasicMaterial map={tex} transparent toneMapped={false} />
    </mesh>
  );
};

const Scene: React.FC<{t: number}> = ({t}) => (
  <ThreeCanvas
    width={1080}
    height={1920}
    style={{position: 'absolute', inset: 0}}
    shadows
    gl={{antialias: true, alpha: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.0, preserveDrawingBuffer: true}}
    camera={{fov: 22, position: [-10, 10, 10], near: 0.5, far: 120}}
    onCreated={({gl}) => {
      gl.setClearColor(0x000000, 0);
      gl.shadowMap.enabled = true;
      gl.shadowMap.type = THREE.PCFSoftShadowMap;
    }}
  >
    <Env />
    <CameraRig t={t} />
    <Lights t={t} />
    <Staircase z={LANES.crash} />
    <Staircase z={LANES.cons} />
    <Staircase z={LANES.mot} />
    <Numbers />
    <Day90 />
    <CrashClimber t={t} />
    <ConsClimber t={t} />
    <MotClimber t={t} />
  </ThreeCanvas>
);

// ── 2D ──
const Small: React.FC<{t: number; at: readonly [number, number]; children: React.ReactNode; instant?: boolean}> = ({t, at, children, instant}) => {
  if (t < at[0] || t >= at[1]) return null;
  const k = instant ? 1 : lin(t, at[0], at[0] + 0.25);
  const o = Math.min(1, k * 2) * (1 - lin(t, at[1] - 0.3, at[1]));
  return (
    <div style={{position: 'absolute', left: 60, right: 140, top: 250, textAlign: 'center', opacity: o, transform: `translateY(${10 * (1 - easeOut(k))}px) scale(${0.85 + 0.15 * backOut(k, 2)})`, font: `800 52px/1.15 ${FONT}`, color: '#fff', letterSpacing: 2, textShadow: '0 4px 18px rgba(0,0,0,0.8)'}}>
      {children}
    </div>
  );
};

export const Reel09: React.FC<{cover?: boolean}> = ({cover}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  // cover: CONSISTENCY fit on DAY 90 with the crown, before the end question comes in
  const t = cover ? 24.3 : frame / fps;
  return (
    <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% -10%, #2a2723 0%, #121110 45%, #060606 100%)', overflow: 'hidden'}}>
      <Scene t={t} />
      <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.55) 100%)'}} />
      {cover ? (
        <div style={{position: 'absolute', left: 60, right: 140, top: 230, textAlign: 'center', font: `800 92px/1.08 ${FONT}`, color: '#fff', letterSpacing: 2, textShadow: '0 6px 24px rgba(0,0,0,0.85)'}}>
          WHICH ONE
          <br />
          ARE YOU? <span style={{fontFamily: '"Noto Color Emoji"'}}>👀</span>
        </div>
      ) : null}
      {cover ? null : <Small t={t} at={TITLE} instant>3 WAYS TO LOSE WEIGHT</Small>}
      <Small t={cover ? 0 : t} at={[QUESTION_AT, SECONDS + 1]}>
        WHICH ONE ARE YOU? <span style={{fontFamily: '"Noto Color Emoji"'}}>👇</span>
      </Small>
    </AbsoluteFill>
  );
};
export {CROWN_AT, RISE};
