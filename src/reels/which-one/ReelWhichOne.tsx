import {useThree} from '@react-three/fiber';
import {ThreeCanvas} from '@remotion/three';
import React, {useLayoutEffect, useMemo} from 'react';
import {AbsoluteFill, Audio, Img, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import * as THREE from 'three';
import {cloneCoach, useCoachSource} from '../../coach/coachAsset';
import {PoseRig} from '../../coach/poses';
import {CameraState, projectToScreen} from '../../engine/camera';
import {clamp01} from '../../engine/timeline';
import {reel} from '../kit';
import {PoseCoach} from './PoseCoach';
import {BAR_Y, pullK, pullSwing} from './pullup';
import {
  ACCENT,
  CoachId,
  clockMinutes,
  countChangedAt,
  countOf,
  dayPhase,
  DIS_WIN,
  EGO_FALL,
  EGO_LAND,
  EGO_RANGE,
  EGO_RELEASE,
  END_CARD,
  TITLE_END,
  faceOf,
  LAMP_ON,
  LANE,
  LIME,
  LINES,
  LOOP_FADE,
  MOT_RELEASE,
  OBS_FALL,
  OBS_LAND,
  OBS_RELEASE,
  ORDER,
  PHASE,
  PITCH,
  pr,
  quitAt,
  SECONDS,
  shot,
  ShotKind,
  STATION_X,
  TOM,
  tomWeights,
  win,
} from './story';
import {Lang, STRINGS, Strings} from './strings';

export const WHICH_ONE_SECONDS = SECONDS;

/** DISCIPLINE wears the GoalCrush Fit kit: dark green-black with the logo on the chest. */
const BRAND_SHIRT = '#101713';
const W = 1080;
const H = 1920;
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const col = (a: string, b: string, k: number) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), clamp01(k)).getHexString();
/** Three-stop colour over the day phase (0 day, 1 sunset, 2 night). */
const dayCol = (p: number, day: string, sunset: string, night: string) => (p <= 1 ? col(day, sunset, p) : col(sunset, night, p - 1));
const dayNum = (p: number, day: number, sunset: number, night: number) => (p <= 1 ? lerp(day, sunset, p) : lerp(sunset, night, p - 1));
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const hash = (n: number) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};

/** TOMORROW turns toward the wide camera (front left). */
const ROT_Y: Record<CoachId, number> = {tomorrow: 0, motivation: 0, ego: 0, discipline: 0, obsession: 0};

// ── camera: the shot list + a shake on each landing ─────────────────────
const IMPACTS = [EGO_LAND, OBS_LAND];
const cameraAt = (t: number) => {
  const s = shot(t);
  let k = 0;
  for (const ti of IMPACTS) if (t >= ti) k = Math.max(k, 1 - (t - ti) / 0.5);
  if (k <= 0) return s;
  const a = 0.05 * k * k;
  const n1 = Math.sin(t * 91) * a;
  const n2 = Math.sin(t * 67 + 2) * a;
  return {...s, cam: {...s.cam, position: [s.cam.position[0] + n1, s.cam.position[1] + n2, s.cam.position[2]] as [number, number, number], roll: n1 * 0.6}};
};

const CameraDriver: React.FC<{state: CameraState}> = ({state}) => {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  useLayoutEffect(() => {
    camera.fov = state.fov;
    camera.aspect = size.width / size.height;
    camera.near = 0.05;
    camera.far = 120;
    camera.position.set(...state.position);
    camera.up.set(Math.sin(state.roll ?? 0), Math.cos(state.roll ?? 0), 0);
    camera.lookAt(...state.target);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
  });
  return null;
};

// ── stage ───────────────────────────────────────────────────────────────
/** Invisible sand: only catches the shadows (the plate shows the ground). */
const ShadowCatcher: React.FC<{p: number}> = ({p}) => (
  <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
    <planeGeometry args={[40, 40]} />
    <shadowMaterial transparent opacity={dayNum(p, 0.22, 0.3, 0.26)} color={dayCol(p, '#5a3d1e', '#4a2410', '#0c1230')} />
  </mesh>
);

/** Soft contact shadow: a dark radial blob on the sand. */
const Contact: React.FC<{x: number; z: number; w: number; d: number; o: number; alpha: THREE.Texture; tint: string}> = ({x, z, w, d, o, alpha, tint}) =>
  o <= 0.001 ? null : (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.004, z]} renderOrder={1}>
      <planeGeometry args={[w, d]} />
      <meshBasicMaterial color={tint} transparent opacity={o} alphaMap={alpha} depthWrite={false} />
    </mesh>
  );

const useBlobAlpha = () =>
  useMemo(() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d')!;
    const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, '#fff');
    grd.addColorStop(0.35, '#aaa');
    grd.addColorStop(1, '#000');
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }, []);

/** 0 while hanging, 1 once on the sand. */
const downOf = (id: CoachId, t: number) =>
  id === 'tomorrow'
    ? 1
    : id === 'motivation'
      ? pr(t, MOT_RELEASE + 0.15, MOT_RELEASE + 0.45)
      : id === 'ego'
        ? pr(t, EGO_LAND - 0.05, EGO_LAND + 0.3)
        : id === 'obsession'
          ? pr(t, OBS_LAND - 0.05, OBS_LAND + 0.3)
          : 0;

/** Contact shadows under each coach (hanging = faint and wide, on the sand = tight and dark) and the post feet. */
const Contacts: React.FC<{t: number; p: number}> = ({t, p}) => {
  const alpha = useBlobAlpha();
  const tint = dayCol(p, '#3b2610', '#3a1a08', '#05081a');
  const out: React.ReactNode[] = [];
  for (const id of ORDER) {
    if (id === 'tomorrow') {
      out.push(<Contact key="chair" x={LANE.tomorrow[0]} z={LANE.tomorrow[2] + 0.12} w={1.0} d={0.9} o={0.5} alpha={alpha} tint={tint} />);
      continue;
    }
    const x = STATION_X[id];
    const down = downOf(id, t);
    const zDown = id === 'ego' ? 0.6 : 0.5;
    out.push(<Contact key={id + 'h'} x={x} z={-0.05} w={0.8} d={0.42} o={0.22 * (1 - down)} alpha={alpha} tint={tint} />);
    out.push(<Contact key={id + 's'} x={x} z={zDown} w={0.95} d={0.8} o={0.5 * down} alpha={alpha} tint={tint} />);
  }
  for (let i = 0; i < 6; i++) out.push(<Contact key={'post' + i} x={(i - 2.5) * PITCH} z={0} w={0.42} d={0.6} o={0.45} alpha={alpha} tint={tint} />);
  return <>{out}</>;
};

const metal = new THREE.MeshStandardMaterial({color: '#2a2a2a', roughness: 0.4, metalness: 0.6});
const postMat = new THREE.MeshStandardMaterial({color: '#141414', roughness: 0.72, metalness: 0.15});
const edgeMat = new THREE.LineBasicMaterial({color: 0xffffff, transparent: true, opacity: 0.45});
const SPAN = PITCH * 5;

/** Five stations: six shared posts and one continuous bar. */
/** posts reach well above the bar so the top beam never hides a head at the top of a rep */
const RIG_TOP = 0.48;
const Rig5: React.FC = () => {
  const post = useMemo(() => new THREE.BoxGeometry(0.07, BAR_Y + RIG_TOP, 0.07), []);
  const postEdges = useMemo(() => new THREE.EdgesGeometry(post), [post]);
  const foot = useMemo(() => new THREE.BoxGeometry(0.2, 0.025, 0.42), []);
  const footEdges = useMemo(() => new THREE.EdgesGeometry(foot), [foot]);
  const beam = useMemo(() => new THREE.BoxGeometry(SPAN + 0.07, 0.07, 0.07), []);
  const beamEdges = useMemo(() => new THREE.EdgesGeometry(beam), [beam]);
  const posts = Array.from({length: 6}, (_, i) => (i - 2.5) * PITCH);
  return (
    <group>
      {posts.map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <mesh geometry={post} material={postMat} position={[0, (BAR_Y + RIG_TOP) / 2, 0]} castShadow receiveShadow />
          <lineSegments geometry={postEdges} material={edgeMat} position={[0, (BAR_Y + RIG_TOP) / 2, 0]} />
          <mesh geometry={foot} material={postMat} position={[0, 0.0125, 0]} receiveShadow />
          <lineSegments geometry={footEdges} material={edgeMat} position={[0, 0.0125, 0]} />
        </group>
      ))}
      {/* top beam joins the posts above the bar */}
      <mesh geometry={beam} material={postMat} position={[0, BAR_Y + RIG_TOP - 0.035, 0]} castShadow />
      <lineSegments geometry={beamEdges} material={edgeMat} position={[0, BAR_Y + RIG_TOP - 0.035, 0]} />
      <mesh material={metal} position={[0, BAR_Y, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.019, 0.019, SPAN, 24]} />
      </mesh>
    </group>
  );
};

/** TOMORROW's lazy chair: a green plastic garden chair (lane space, seat ~0.46 m). */
const chairMat = new THREE.MeshStandardMaterial({color: '#3f8f5a', roughness: 0.55, metalness: 0});
export const Chair: React.FC = () => {
  const legs: [number, number][] = [
    [-0.22, -0.16],
    [0.22, -0.16],
    [-0.22, 0.3],
    [0.22, 0.3],
  ];
  return (
    <group>
      {/* seat */}
      <mesh material={chairMat} position={[0, 0.44, 0.07]} castShadow receiveShadow>
        <boxGeometry args={[0.52, 0.045, 0.5]} />
      </mesh>
      {/* back rest, leaning back */}
      <mesh material={chairMat} position={[0, 0.74, -0.2]} rotation={[-0.16, 0, 0]} castShadow>
        <boxGeometry args={[0.52, 0.5, 0.04]} />
      </mesh>
      {/* arm rests */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh material={chairMat} position={[s * 0.27, 0.64, 0.05]} castShadow>
            <boxGeometry args={[0.045, 0.035, 0.48]} />
          </mesh>
          <mesh material={chairMat} position={[s * 0.27, 0.54, 0.26]} castShadow>
            <boxGeometry args={[0.035, 0.2, 0.035]} />
          </mesh>
        </group>
      ))}
      {legs.map(([x, z]) => (
        <mesh key={`${x},${z}`} material={chairMat} position={[x, 0.21, z]} castShadow>
          <cylinderGeometry args={[0.02, 0.016, 0.42, 10]} />
        </mesh>
      ))}
    </group>
  );
};

/** Phone: graphite body, thin lime rim, three lenses on the back (+y), glowing feed on the screen (−y, facing him). */
export const Phone: React.FC<{pos: THREE.Vector3; quat: THREE.Quaternion; t: number; night: number; /** the screen's glow light (default on) */ light?: boolean}> = ({pos, quat, t, night, light = true}) => {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {uT: {value: 0}},
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);}`,
        fragmentShader: `varying vec2 vUv; uniform float uT;
          void main(){
            float y = vUv.y * 4.0 + uT;
            float cell = fract(y);
            float id = floor(y);
            float img = step(0.12, cell) * step(cell, 0.78) * step(0.1, vUv.x) * step(vUv.x, 0.9);
            float h = fract(sin(id * 12.9898) * 43758.5453);
            vec3 c = mix(vec3(1.0, 0.55, 0.75), vec3(0.45, 0.8, 1.0), h);
            vec3 col = mix(vec3(0.16, 0.2, 0.3), c * 1.25, img);
            gl_FragColor = vec4(col, 1.0);
          }`,
        toneMapped: false,
      }),
    [],
  );
  const s = Math.floor(t / 1.1);
  const f = (t / 1.1) % 1;
  mat.uniforms.uT.value = s * 0.9 + 0.9 * Math.min(1, f / 0.25) ** 0.5;
  const {w, t: th, l} = {w: 0.078, t: 0.011, l: 0.156};
  return (
    <group position={pos.toArray()} quaternion={quat.toArray() as [number, number, number, number]}>
      {/* graphite body */}
      <mesh castShadow>
        <boxGeometry args={[w - 0.003, th, l - 0.003]} />
        <meshStandardMaterial color="#1f2228" roughness={0.28} metalness={0.55} />
      </mesh>
      {/* thin lime rim around the edge */}
      <mesh>
        <boxGeometry args={[w, th * 0.55, l]} />
        <meshStandardMaterial color="#8BD23F" emissive="#8BD23F" emissiveIntensity={0.35} roughness={0.35} metalness={0.3} />
      </mesh>
      {/* camera island + three dark lenses on the back */}
      <mesh position={[0.017, th / 2 + 0.0012, 0.054]}>
        <boxGeometry args={[0.03, 0.0024, 0.03]} />
        <meshStandardMaterial color="#2a2e36" roughness={0.3} metalness={0.6} />
      </mesh>
      {[
        [0.01, 0.047],
        [0.024, 0.047],
        [0.017, 0.061],
      ].map(([x, z], i) => (
        <mesh key={i} position={[x, th / 2 + 0.0028, z]}>
          <cylinderGeometry args={[0.0052, 0.0052, 0.0025, 20]} />
          <meshStandardMaterial color="#07080a" roughness={0.12} metalness={0.8} />
        </mesh>
      ))}
      {/* glowing screen, facing him */}
      <mesh position={[0, -th / 2 - 0.0004, 0]} rotation={[Math.PI / 2, 0, 0]} material={mat}>
        <planeGeometry args={[w - 0.008, l - 0.01]} />
      </mesh>
      {light ? <pointLight position={[0, -0.12, 0.08]} intensity={0.6 + night * 1.2} distance={0.9} decay={2} color="#9cc0ff" /> : null}
    </group>
  );
};

// ── poses ───────────────────────────────────────────────────────────────
type PhoneOut = {pos: THREE.Vector3; quat: THREE.Quaternion} | null;
/** Reads the phone frame lazily: the pose runs while PoseCoach renders, after the parent built its children. */
const PhoneSlot: React.FC<{get: () => PhoneOut; t: number; night: number}> = ({get, t, night}) => {
  const p = get();
  return p ? <Phone pos={p.pos} quat={p.quat} t={t} night={night} /> : null;
};

/** Hanging on the bar at rep phase `ph`. */
const hang = (rig: PoseRig, ph: number, t: number, lo = 0, hi = 1, amp = 1) => {
  const {swing, kick} = pullSwing(ph, amp);
  rig.pullUp({k: pullK(ph, lo, hi), bar: BAR_Y, swing, kick, time: t});
};

/** Let go at `k`, fall for `tau` s; when `dur` is given the fall is time-scaled to land exactly then. */
const drop = (rig: PoseRig, k: number, tau: number, dur?: number) => {
  if (dur === undefined) return rig.dropFromBar(k, BAR_Y, tau);
  const {landT} = rig.dropFromBar(k, BAR_Y, 0);
  return rig.dropFromBar(k, BAR_Y, (tau / dur) * landT);
};

/** Sitting on the sand, exhausted, the head lifted so the face reads. */
const slump = (rig: PoseRig, t: number, lift: number, at: THREE.Vector3, breathRate = 5.2) => {
  rig.sitTired(Math.sin(t * breathRate), 0, at);
  rig.look(0, -lift);
};

export const poseFor = (id: CoachId, t: number, out: {phone: PhoneOut}) => (rig: PoseRig) => {
  switch (id) {
    case 'tomorrow':
      out.phone = rig.sitChair(t, tomWeights(t), v3(0, 0.52, 0));
      return;
    case 'motivation': {
      if (t < MOT_RELEASE) return hang(rig, PHASE.motivation(t), t, 0, 1, 1.3);
      const tau = t - MOT_RELEASE;
      const {landT} = drop(rig, 0, 0);
      drop(rig, 0, tau);
      if (tau <= landT) return;
      const landed = rig.snapshot();
      rig.standIdle(t, v3(0, 0, 0.12));
      const stand = rig.snapshot();
      rig.blend(landed, stand, pr(tau, landT, landT + 0.3, 'power2.out'));
      if (tau < landT + 0.55) return;
      const a = rig.snapshot();
      slump(rig, t, 0.75, v3(0, 0.12, 0.3));
      const b = rig.snapshot();
      rig.blend(a, b, pr(tau, landT + 0.55, landT + 1.15, 'power2.inOut'));
      return;
    }
    case 'ego': {
      if (t < EGO_RELEASE) return hang(rig, PHASE.ego(t), t, EGO_RANGE[0], EGO_RANGE[1], 0.8);
      const k = pullK(PHASE.ego(EGO_RELEASE), EGO_RANGE[0], EGO_RANGE[1]);
      const tau = t - EGO_RELEASE;
      drop(rig, k, Math.min(tau, EGO_FALL), EGO_FALL);
      if (tau <= EGO_FALL) return;
      const landed = rig.snapshot();
      rig.sitBack(t, v3(0, 0.11, 0.32));
      rig.look(0.15 * Math.sin(t * 2.1), -0.75, 0.1 * Math.sin(t * 3.3));
      const sit = rig.snapshot();
      rig.blend(landed, sit, pr(tau, EGO_FALL, EGO_FALL + 0.4, 'power3.in'));
      return;
    }
    case 'obsession': {
      if (t < OBS_RELEASE) return hang(rig, PHASE.obsession(t), t, 0, 1, 0.9);
      const k = pullK(PHASE.obsession(OBS_RELEASE));
      const tau = t - OBS_RELEASE;
      drop(rig, k, Math.min(tau, OBS_FALL), OBS_FALL);
      if (tau <= OBS_FALL) return;
      const landed = rig.snapshot();
      slump(rig, t, 0.6, v3(0, 0.12, 0.3), 8);
      const b = rig.snapshot();
      rig.blend(landed, b, pr(tau, OBS_FALL, OBS_FALL + 0.5, 'power3.in'));
      return;
    }
    case 'discipline':
      return hang(rig, PHASE.discipline(t), t, 0, 1, 0.7);
  }
};

// ── light: matched to the plates ────────────────────────────────────────
type V3 = [number, number, number];
const mixV = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const dayV = (p: number, a: V3, b: V3, c: V3) => (p <= 1 ? mixV(a, b, p) : mixV(b, c, p - 1));
/** The plate's lamp (on the gate pillar), above and a little in front of the bars. */
const LAMP: V3 = [0.4, 4.3, 1.3];

const Lights: React.FC<{p: number; t: number}> = ({p, t}) => {
  const target = useMemo(() => {
    const o = new THREE.Object3D();
    o.position.set(0, 1.2, 0);
    return o;
  }, []);
  const spotTargets = useMemo(
    () =>
      (['discipline', 'obsession'] as CoachId[]).map((id) => {
        const o = new THREE.Object3D();
        o.position.set(STATION_X[id], 1.5, 0);
        return o;
      }),
    [],
  );
  const night = clamp01(p - 1);
  const keyPos = dayV(p, [-4, 9, 3.5], [-5.5, 3.4, -6], [-4, 8, 3]);
  const keyCol = dayCol(p, '#fff0d4', '#ff9a4e', '#9fb6ff');
  const keyI = dayNum(p, 2.5, 2.7, 0.55);
  const lamp = t >= LAMP_ON ? (t < LAMP_ON + 0.5 ? (hash(Math.floor(t * 30)) > 0.45 ? 1 : 0.15) : 1) : 0;
  return (
    <>
      <primitive object={target} />
      {spotTargets.map((o, i) => (
        <primitive key={i} object={o} />
      ))}
      <hemisphereLight args={[dayCol(p, '#d6e9ff', '#ffb894', '#6d82c4'), dayCol(p, '#e3c99c', '#d99a66', '#3a4266'), dayNum(p, 0.8, 0.75, 0.6)]} />
      <directionalLight
        position={keyPos}
        target={target}
        intensity={keyI}
        color={keyCol}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-camera-top={6}
        shadow-camera-bottom={-4}
        shadow-camera-near={0.5}
        shadow-camera-far={30}
        shadow-radius={6}
        shadow-bias={-0.0005}
        shadow-normalBias={0.03}
      />
      {/* front fill: keeps the faces readable at sunset / night */}
      <directionalLight position={[2, 3, 9]} target={target} intensity={dayNum(p, 0.4, 0.8, 0.35)} color={dayCol(p, '#fff4e4', '#ffb58a', '#8ea4e8')} />
      {spotTargets.map((o, i) => (
        <spotLight
          key={i}
          position={LAMP}
          target={o}
          angle={0.36}
          penumbra={0.75}
          intensity={26 * lamp * night}
          distance={12}
          decay={1.3}
          color="#ffd59a"
          castShadow={i === 1}
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
          shadow-bias={-0.0005}
        />
      ))}
    </>
  );
};

/** DISCIPLINE's winning rep: the working muscles glow. */
const winGlow = (t: number) => {
  const g = pr(t, DIS_WIN - 0.5, DIS_WIN) * (1 - pr(t, END_CARD + 0.6, END_CARD + 1.4));
  return g > 0 ? {arms: g, back: g, core: g * 0.8} : {};
};

const Scene3D: React.FC<{t: number; cam: CameraState}> = ({t, cam}) => {
  const p = dayPhase(t);
  const night = clamp01(p - 1);
  return (
    <ThreeCanvas
      width={W}
      height={H}
      style={{position: 'absolute', inset: 0, filter: 'contrast(0.95) saturate(0.95)'}}
      shadows
      gl={{antialias: true, alpha: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1, preserveDrawingBuffer: true}}
      camera={{fov: 22, position: [0, 2, 30], near: 0.05, far: 120}}
      onCreated={({gl}) => {
        gl.setClearColor(0x000000, 0);
        gl.shadowMap.enabled = true;
        gl.shadowMap.type = THREE.PCFSoftShadowMap;
      }}
    >
      <CameraDriver state={cam} />
      <Lights p={p} t={t} />
      <ShadowCatcher p={p} />
      <Contacts t={t} p={p} />
      <Rig5 />
      {ORDER.map((id) => {
        const out = {phone: null as PhoneOut};
        const q = quitAt[id];
        const quit = q !== undefined && t > q + 1;
        return (
          <PoseCoach
            key={id}
            accent={ACCENT[id]}
            rim={(quit ? 0.35 : 0.55) + 0.45 * night}
            position={LANE[id]}
            rotationY={ROT_Y[id]}
            pose={poseFor(id, t, out)}
            shirt={id === 'obsession' ? null : id === 'tomorrow' ? '#565d6b' : id === 'discipline' ? BRAND_SHIRT : ACCENT[id]}
            logo={id === 'discipline' ? 'reel-05/goalcrush-logo.png' : undefined}
            logoW={0.155}
            act={id === 'discipline' ? winGlow(t) : {}}
            face={faceOf(id, t)}
          >
            {id === 'tomorrow' ? (
              <>
                <Chair />
                <PhoneSlot get={() => out.phone} t={t} night={night} />
              </>
            ) : null}
          </PoseCoach>
        );
      })}
    </ThreeCanvas>
  );
};

// ── overlays ────────────────────────────────────────────────────────────
const isAr = (lang: Lang) => lang === 'ary';
const fontFor = (lang: Lang, weight: 'title' | 'body') => (isAr(lang) ? '"IBM Plex Sans Arabic","Cairo",sans-serif' : weight === 'title' ? reel.title : reel.body);

let measureCtx: CanvasRenderingContext2D | null = null;
/** Rendered text width in px (canvas measure with the real, loaded font). */
const textW = (text: string, font: string, letterSpacingPx = 0) => {
  if (!measureCtx && typeof document !== 'undefined') measureCtx = document.createElement('canvas').getContext('2d');
  if (!measureCtx) return text.length * 20;
  measureCtx.font = font;
  return measureCtx.measureText(text).width + letterSpacingPx * text.length;
};
type Rect = {l: number; t: number; r: number; b: number};
const hits = (a: Rect, b: Rect, pad: number) => a.l < b.r + pad && b.l < a.r + pad && a.t < b.b + pad && b.t < a.b + pad;
/** frame-edge margin for bubbles (px) */
const EDGE = 40;
const BUBBLE_TAIL = 34;
const bubbleFs = (lang: Lang, big?: boolean) => (isAr(lang) ? 62 : 58) * (big ? 1.15 : 1);
/** Box of a bubble whose tail points at (ax, ay); `side` = which way the box extends from the tail; nudged clear of `avoid`. */
const bubbleLayout = (ax: number, ay: number, text: string, lang: Lang, big: boolean | undefined, side: number, avoid: Rect[]) => {
  const ar = isAr(lang);
  const fs = bubbleFs(lang, big);
  const w = Math.ceil(textW(text, `800 ${fs}px ${fontFor(lang, 'title')}`, ar ? 0 : -0.01 * fs)) + 80;
  const h = fs * (ar ? 1.45 : 1.2) + 36;
  let left = clamp(side > 0 ? ax - w * 0.18 : ax - w * 0.82, EDGE, W - EDGE - w);
  let top = clamp(ay - h - BUBBLE_TAIL, 190, H - 420);
  for (let it = 0; it < 6; it++) {
    const r = {l: left, t: top, r: left + w, b: top + h};
    const o = avoid.find((a) => hits(r, a, 16));
    if (!o) break;
    // slide sideways off the tag (to the side with room), else drop below it
    const toR = o.r + 16;
    const toL = o.l - 16 - w;
    if (toR + w <= W - EDGE && (side > 0 || toL < EDGE)) left = toR;
    else if (toL >= EDGE) left = toL;
    else top = Math.min(H - 420, o.b + 16);
  }
  return {left, top, w, h};
};

/**
 * Big speech bubble. (ax, ay) = where the tail points (beside the speaker's mouth);
 * the box sits above it, on the side with more room, always inside the frame.
 */
const Bubble: React.FC<{ax: number; ay: number; text: string; k: number; color: string; lang: Lang; big?: boolean; box: {left: number; top: number; w: number; h: number}}> = ({ax, ay, text, k, color, lang, big, box}) => {
  if (k <= 0.001) return null;
  const ar = isAr(lang);
  const fs = bubbleFs(lang, big);
  const {left, top, w: estW, h: boxH} = box;
  const tailH = BUBBLE_TAIL;
  const tipY = Math.max(ay, top + boxH + tailH * 0.6);
  const baseX = clamp(ax, left + 40, left + estW - 40);
  const s = 0.4 + 0.6 * k;
  return (
    <div style={{position: 'absolute', inset: 0, opacity: Math.min(1, k * 2.5), transformOrigin: `${baseX}px ${tipY}px`, transform: `scale(${s})`}}>
      <svg style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}} width={W} height={H}>
        <path d={`M ${baseX - 22} ${top + boxH - 6} L ${clamp(ax, baseX - 60, baseX + 60)} ${tipY} L ${baseX + 22} ${top + boxH - 6} Z`} fill="#fff" stroke={color} strokeWidth={6} strokeLinejoin="round" />
      </svg>
      <div
        style={{
          position: 'absolute',
          left,
          top,
          width: estW,
          height: boxH,
          boxSizing: 'border-box',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#ffffff',
          color: '#0a0a0a',
          fontFamily: fontFor(lang, 'title'),
          fontWeight: 800,
          fontSize: fs,
          lineHeight: 1,
          borderRadius: 40,
          whiteSpace: 'nowrap',
          direction: ar ? 'rtl' : 'ltr',
          unicodeBidi: 'isolate',
          letterSpacing: ar ? 0 : '-0.01em',
          border: `6px solid ${color}`,
          boxShadow: '0 12px 34px rgba(0,0,0,0.45)',
        }}
      >
        <span dir={ar ? 'rtl' : 'ltr'} style={{direction: ar ? 'rtl' : 'ltr', unicodeBidi: 'isolate'}}>
          {text}
        </span>
      </div>
      {/* hide the tail's joint line inside the box */}
      <div style={{position: 'absolute', left: baseX - 19, top: top + boxH - 12, width: 38, height: 8, background: '#fff'}} />
    </div>
  );
};

const Crown: React.FC<{size: number; k: number}> = ({size, k}) => (
  <svg width={size} height={size * 0.72} viewBox="0 0 100 72" style={{transform: `scale(${k}) rotate(${(1 - k) * -25}deg)`, transformOrigin: '50% 100%', filter: `drop-shadow(0 0 12px ${LIME})`}}>
    <path d="M6 66 L12 18 L32 40 L50 6 L68 40 L88 18 L94 66 Z" fill={LIME} stroke="#0a0a0a" strokeWidth={5} strokeLinejoin="round" />
    {[12, 50, 88].map((x, i) => (
      <circle key={i} cx={x} cy={[18, 6, 18][i]} r={6} fill="#fff" stroke="#0a0a0a" strokeWidth={3} />
    ))}
  </svg>
);

/** Spark rays bursting out of a point (the win). */
const Sparks: React.FC<{dt: number; r: number}> = ({dt, r}) => {
  if (dt < 0 || dt > 1.4) return null;
  const k = pr(dt, 0, 0.5, 'power3.out');
  const o = 1 - pr(dt, 0.6, 1.4);
  return (
    <svg style={{position: 'absolute', left: -r * 1.6, top: -r * 1.6, overflow: 'visible', opacity: o}} width={r * 3.2} height={r * 3.2} viewBox={`${-r * 1.6} ${-r * 1.6} ${r * 3.2} ${r * 3.2}`}>
      {Array.from({length: 12}, (_, i) => {
        const a = (i / 12) * Math.PI * 2 + 0.2;
        const r0 = r * (0.45 + 0.75 * k);
        const r1 = r0 + r * (0.35 - 0.25 * k) * (i % 2 ? 0.6 : 1);
        return <line key={i} x1={Math.cos(a) * r0} y1={Math.sin(a) * r0} x2={Math.cos(a) * r1} y2={Math.sin(a) * r1} stroke={i % 3 ? LIME : '#fff'} strokeWidth={9} strokeLinecap="round" />;
      })}
    </svg>
  );
};

/** Name tag + counter above a coach's head. Anchor = bottom centre. */
const Tag: React.FC<{x: number; y: number; id: CoachId; s: Strings; lang: Lang; count: number; pop: number; k: number; scale: number; labelFs: number; countFs: number; pulse: number; won: number; t: number}> = ({x, y, id, s, lang, count, pop, k, scale, labelFs, countFs, pulse, won, t}) => {
  if (k <= 0.001) return null;
  const ar = isAr(lang);
  const c = won > 0 ? col(ACCENT[id], LIME, won) : ACCENT[id];
  const p = ease3(pop);
  return (
    <div style={{position: 'absolute', left: x, top: y, width: 0, height: 0, opacity: k, direction: 'ltr'}}>
      <div style={{position: 'absolute', left: 0, bottom: 0, transform: `translateX(-50%) scale(${scale * (1 + 0.1 * pulse)})`, transformOrigin: '50% 100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2}}>
        {won > 0 ? (
          <div style={{marginBottom: -4}}>
            <Crown size={74} k={pr(t, DIS_WIN, DIS_WIN + 0.45, 'back.out(2.5)')} />
          </div>
        ) : null}
        <div
          style={{
            fontFamily: fontFor(lang, 'title'),
            fontWeight: ar ? 700 : 800,
            fontSize: labelFs,
            letterSpacing: ar ? 0 : '0.035em',
            lineHeight: ar ? 1.45 : 1.1,
            color: '#0a0a0a',
            background: c,
            padding: ar ? '1px 13px 4px' : '6px 11px 5px',
            borderRadius: 8,
            whiteSpace: 'nowrap',
            direction: ar ? 'rtl' : 'ltr',
            unicodeBidi: 'isolate',
            boxShadow: `0 2px 10px rgba(0,0,0,0.35), 0 0 ${10 + 26 * Math.max(pulse, won)}px ${c}${pulse > 0.05 || won > 0 ? 'cc' : '00'}`,
          }}
        >
          {s.label[id]}
        </div>
        <div style={{position: 'relative'}}>
          {won > 0 ? (
            <div style={{position: 'absolute', left: '50%', top: '50%'}}>
              <Sparks dt={t - DIS_WIN} r={90} />
            </div>
          ) : null}
          <div
            style={{
              fontFamily: reel.title,
              fontWeight: 800,
              fontSize: countFs,
              lineHeight: 1,
              color: c,
              fontVariantNumeric: 'tabular-nums',
              letterSpacing: '-0.03em',
              WebkitTextStroke: '4px rgba(10,10,10,0.9)',
              paintOrder: 'stroke fill',
              textShadow: `0 4px 14px rgba(0,0,0,0.55), 0 0 ${12 + 26 * Math.max(p, won)}px ${c}${won > 0 ? 'cc' : '77'}`,
              transform: `scale(${1 + 0.3 * p + 0.12 * won})`,
              transformOrigin: '50% 25%',
            }}
          >
            {count}
          </div>
        </div>
      </div>
    </div>
  );
};
const ease3 = (x: number) => x * x * (3 - 2 * x);

/** Comic sound word (BRUK! / KRAK!) on impact. */
const Burst: React.FC<{t: number; t0: number; x: number; y: number; text: string; ink: string; back: string; tilt: number}> = ({t, t0, x, y, text, ink, back, tilt}) => {
  const dt = t - t0;
  if (dt < 0 || dt > 1.6) return null;
  const k = pr(dt, 0, 0.14, 'back.out(3)');
  const out = 1 - pr(dt, 1.15, 1.6);
  const jag = 'polygon(50% 0%, 61% 22%, 86% 8%, 78% 34%, 100% 42%, 80% 56%, 94% 80%, 66% 72%, 58% 100%, 46% 76%, 20% 94%, 26% 66%, 0% 58%, 20% 42%, 6% 18%, 34% 26%)';
  const jit = dt < 0.4 ? Math.sin(dt * 90) * 6 * (1 - dt / 0.4) : 0;
  return (
    <>
      <AbsoluteFill style={{background: '#fff', opacity: 0.5 * Math.max(0, 1 - dt / 0.12)}} />
      <div style={{position: 'absolute', left: x + jit, top: y, width: 0, height: 0, transform: `scale(${k * 1.05}) rotate(${tilt}deg)`, opacity: out}}>
        <div style={{position: 'absolute', left: -380, top: -230, width: 760, height: 460, background: back, clipPath: jag}} />
        <div style={{position: 'absolute', left: -350, top: -205, width: 700, height: 410, background: '#ffe14a', clipPath: jag}} />
        <div
          style={{
            position: 'absolute',
            left: -300,
            width: 600,
            top: -75,
            textAlign: 'center',
            fontFamily: reel.title,
            fontWeight: 900,
            fontSize: 140,
            lineHeight: 1,
            color: ink,
            letterSpacing: '-0.02em',
            WebkitTextStroke: '6px #0a0a0a',
            paintOrder: 'stroke fill',
            textShadow: '8px 8px 0 #0a0a0a',
          }}
        >
          {text}
        </div>
      </div>
    </>
  );
};

/** Z z z rising from the sleeping head. */
const Zzz: React.FC<{x: number; y: number; k: number; t: number; scale: number}> = ({x, y, k, t, scale}) => {
  if (k <= 0.01) return null;
  return (
    <div style={{position: 'absolute', left: x, top: y, width: 0, height: 0, opacity: k}}>
      {[0, 1, 2].map((i) => {
        const u = ((t / 1.6 + i / 3) % 1 + 1) % 1;
        const fs = (46 + 34 * u) * scale;
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: (u * 120 + Math.sin(u * 6 + i) * 18) * scale,
              top: -u * 230 * scale,
              fontFamily: reel.title,
              fontWeight: 900,
              fontSize: fs,
              color: '#dfe7ff',
              WebkitTextStroke: `${4 * scale}px #0a0a0a`,
              paintOrder: 'stroke fill',
              opacity: Math.sin(u * Math.PI),
              transform: `rotate(${-12 + 20 * u}deg)`,
            }}
          >
            Z
          </div>
        );
      })}
    </div>
  );
};

const SunIcon: React.FC<{c: string}> = ({c}) => (
  <svg width={44} height={44} viewBox="-22 -22 44 44">
    <circle r={8} fill={c} />
    {Array.from({length: 8}, (_, i) => {
      const a = (i * Math.PI) / 4;
      return <line key={i} x1={Math.cos(a) * 12} y1={Math.sin(a) * 12} x2={Math.cos(a) * 18} y2={Math.sin(a) * 18} stroke={c} strokeWidth={3.2} strokeLinecap="round" />;
    })}
  </svg>
);
const MoonIcon: React.FC = () => (
  <svg width={44} height={44} viewBox="-22 -22 44 44">
    <path d="M6 -15 A15 15 0 1 0 15 8 A12 12 0 1 1 6 -15 Z" fill="#dfe7ff" />
  </svg>
);

/** Small clock, the sun/moon icon beside it. Hidden under the end card. */
const Clock: React.FC<{t: number}> = ({t}) => {
  const m = clockMinutes(t);
  const hh = String(Math.floor(m / 60)).padStart(2, '0');
  const mm = String(m % 60).padStart(2, '0');
  const p = dayPhase(t);
  return (
    <div style={{position: 'absolute', right: 52, top: 100, display: 'flex', alignItems: 'center', gap: 12, padding: '6px 18px 6px 12px', borderRadius: 40, background: 'rgba(8,10,20,0.45)', direction: 'ltr', opacity: 0.9 * (1 - pr(t, END_CARD - 0.3, END_CARD)) * pr(t, TITLE_END, TITLE_END + 0.4)}}>
      {p < 1.5 ? <SunIcon c={col('#ffe9a8', '#ff9a4a', clamp01(p))} /> : <MoonIcon />}
      <span style={{fontFamily: '"JetBrains Mono", monospace', fontWeight: 500, fontSize: 40, color: '#fff', letterSpacing: '0.02em', fontVariantNumeric: 'tabular-nums'}}>
        {hh}:{mm}
      </span>
    </div>
  );
};

/** Opening title over the establishing shot: fully there on frame 0 (and in the loop cross-fade). */
const Title: React.FC<{t: number; s: Strings; lang: Lang}> = ({t, s, lang}) => {
  const k = 1 - pr(t, TITLE_END - 0.25, TITLE_END, 'power2.in');
  if (k <= 0) return null;
  const ar = isAr(lang);
  return (
    <>
      <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(3,5,14,0.55) 0%, rgba(3,5,14,0.2) 20%, rgba(3,5,14,0) 28%)', opacity: k}} />
      <div style={{position: 'absolute', left: 30, right: 30, top: ar ? 120 : 140, textAlign: 'center', direction: ar ? 'rtl' : 'ltr', opacity: k, transform: `translateY(${-(1 - k) * 30}px)`}}>
        {s.title.split('\n').map((ln, i) => (
          <div
            key={i}
            style={{
              fontFamily: fontFor(lang, 'title'),
              fontWeight: ar ? 700 : 800,
              fontSize: ar ? 100 : 112,
              lineHeight: ar ? 1.35 : 1.0,
              letterSpacing: ar ? 0 : '-0.02em',
              color: i === 0 ? '#fff' : LIME,
              textShadow: '0 6px 30px rgba(0,0,0,0.65), 0 2px 4px rgba(0,0,0,0.5)',
              whiteSpace: 'nowrap',
            }}
          >
            {ln}
          </div>
        ))}
      </div>
    </>
  );
};

/** End card: logo, the question, the plan line, then "comment:" with the five names in their colours. */
/** breathing room kept between counter tags (px) */
const TAG_PAD = 22;
const tagPad = (t: number) => (t >= END_CARD ? TAG_PAD : 16);
const COMMENT_ORDER: CoachId[] = ['tomorrow', 'motivation', 'ego', 'obsession', 'discipline'];
const EndCard: React.FC<{t: number; s: Strings; lang: Lang}> = ({t, s, lang}) => {
  if (t < END_CARD) return null;
  const ar = isAr(lang);
  const lines = s.question.split('\n');
  const shade = pr(t, END_CARD, END_CARD + 0.5);
  const kl = pr(t, END_CARD, END_CARD + 0.4, 'back.out(1.8)');
  const k2 = pr(t, END_CARD + 0.55, END_CARD + 0.95, 'power3.out');
  const k3 = pr(t, END_CARD + 0.95, END_CARD + 1.35, 'power3.out');
  const TITLE = ar ? 104 : 116;
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(3,5,14,0.86) 0%, rgba(3,5,14,0.72) 30%, rgba(3,5,14,0.35) 44%, rgba(3,5,14,0) 54%)', opacity: shade}} />
      <div style={{position: 'absolute', left: 40, right: 40, top: 70, display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', direction: ar ? 'rtl' : 'ltr'}}>
        <Img src={staticFile('reel-05/goalcrush-logo.png')} style={{width: 100, height: 100, opacity: Math.min(1, kl * 2), transform: `scale(${0.6 + 0.4 * kl})`, marginBottom: 12}} />
        {lines.map((ln, i) => {
          const kk = pr(t, END_CARD + 0.15 + i * 0.16, END_CARD + 0.6 + i * 0.16, 'back.out(1.6)');
          return (
            <div
              key={i}
              style={{
                fontFamily: fontFor(lang, 'title'),
                fontWeight: ar ? 700 : 800,
                fontSize: TITLE,
                lineHeight: ar ? 1.3 : 1.0,
                letterSpacing: ar ? 0 : '-0.02em',
                color: i === lines.length - 1 ? LIME : '#fff',
                opacity: Math.min(1, kk * 2),
                transform: `translateY(${(1 - kk) * 40}px) scale(${0.85 + 0.15 * kk})`,
                textShadow: '0 6px 30px rgba(0,0,0,0.6)',
                whiteSpace: 'nowrap',
              }}
            >
              {ln}
            </div>
          );
        })}
        <div
          style={{
            marginTop: 30,
            maxWidth: 980,
            fontFamily: fontFor(lang, 'title'),
            fontWeight: ar ? 700 : 800,
            fontSize: Math.round(TITLE * (ar ? 0.56 : 0.58)),
            lineHeight: ar ? 1.4 : 1.08,
            letterSpacing: ar ? 0 : '-0.01em',
            color: '#fff',
            opacity: k2,
            transform: `translateY(${(1 - k2) * 26}px)`,
            textShadow: '0 4px 20px rgba(0,0,0,0.7)',
            whiteSpace: 'pre-line',
          }}
        >
          {s.plan}
        </div>
        <div
          style={{
            marginTop: 26,
            maxWidth: 1000,
            fontFamily: fontFor(lang, 'title'),
            fontWeight: ar ? 700 : 800,
            fontSize: ar ? 40 : 38,
            lineHeight: ar ? 1.55 : 1.3,
            letterSpacing: ar ? 0 : '0.02em',
            color: '#fff',
            opacity: k3,
            transform: `translateY(${(1 - k3) * 20}px)`,
            textShadow: '0 3px 14px rgba(0,0,0,0.8)',
          }}
        >
          <span>{s.comment} </span>
          {COMMENT_ORDER.map((id, i) => (
            <React.Fragment key={id}>
              <span style={{color: ACCENT[id], whiteSpace: 'nowrap'}}>{s.label[id]}</span>
              {i < COMMENT_ORDER.length - 1 ? <span style={{color: 'rgba(255,255,255,0.7)'}}> / </span> : null}
            </React.Fragment>
          ))}
        </div>
      </div>
    </AbsoluteFill>
  );
};

/** Headless copies of the five coaches, posed exactly like the 3D ones, to find their heads. */
const useHeadRigs = () => {
  const src = useCoachSource();
  return useMemo(() => (src ? ORDER.map(() => new PoseRig(cloneCoach(src))) : null), [src]);
};
/** 1 while the coach hangs on the bar. */
const onBar = (id: CoachId, t: number) => (id === 'tomorrow' ? 0 : 1 - downOf(id, t));

const Overlay: React.FC<{t: number; cam: CameraState; focus: CoachId | null; kind: ShotKind; lang: Lang}> = ({t, cam, focus, kind, lang}) => {
  const s = STRINGS[lang];
  const rigs = useHeadRigs();
  if (!rigs) return null;
  const toWorld = (id: CoachId, p: THREE.Vector3) => p.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), ROT_Y[id]).add(v3(...LANE[id]));
  // TOMORROW's hands (phone / stretch): his tag must stay above them
  let tomHands: THREE.Vector3[] = [];
  const heads = Object.fromEntries(
    ORDER.map((id, i) => {
      poseFor(id, t, {phone: null})(rigs[i]);
      if (id === 'tomorrow') tomHands = (['RightHand', 'LeftHand', 'RightHandMiddle3', 'LeftHandMiddle3'] as const).map((j) => toWorld(id, rigs[i].joint(j)));
      return [id, toWorld(id, rigs[i].joint('Head'))];
    }),
  ) as Record<CoachId, THREE.Vector3>;
  const proj = (p: THREE.Vector3) => projectToScreen([p.x, p.y, p.z], cam, W, H);
  const popOf = (id: CoachId) => {
    const dt = t - countChangedAt(id, t);
    return dt >= 0 && dt < 0.25 ? 1 - dt / 0.25 : 0;
  };
  // after the question lands, each tag pulses once, left → right
  const askPulse = (i: number) => {
    const c = END_CARD + 0.9 + i * 0.3;
    return t > c - 0.2 && t < c + 0.5 ? Math.sin(clamp01((t - c + 0.2) / 0.7) * Math.PI) : 0;
  };
  // front-view opening: tags sized to fit one level row, one per bay
  const tagScale = kind === 'wide' ? (t < 2.5 ? 0.88 : 0.92) : kind === 'medium' ? 1.25 : 1.4;
  /** Tag anchor: above the head; on the bar it follows the head at half travel (readable while the reps bounce). */
  const tagPt = (id: CoachId) => {
    const h = heads[id];
    const hang = onBar(id, t);
    // TOMORROW's tag hugs his head in the opening wide (under the bars, clear of the others)
    const above = id === 'tomorrow' && t < TITLE_END + 1 ? 0.17 : 0.32;
    const y = lerp(h.y + above, 0.5 * h.y + 0.5 * (BAR_Y + 0.22) + 0.35, hang);
    const p = proj(v3(lerp(h.x, LANE[id][0], 0.5 * hang), y, h.z));
    if (kind === 'close') p.y = Math.min(p.y, 470);
    if (id === 'tomorrow' && kind !== 'close') {
      // a raised phone / hand never covers his counter: the tag sits above the highest hand (phone ≈ 0.16 m above the palm)
      for (const hp of tomHands) {
        const q = proj(v3(hp.x, hp.y + 0.2, hp.z));
        if (Math.abs(q.x - p.x) < 170) p.y = Math.min(p.y, q.y - 14);
      }
    }
    return p;
  };
  const won = pr(t, DIS_WIN, DIS_WIN + 0.25);
  // tag boxes: anchor (bottom centre), then push overlapping tags apart (the farther one moves up)
  type Box = {id: CoachId; i: number; x: number; y: number; w: number; h: number; z: number};
  const boxes: Box[] = [];
  const ar = isAr(lang);
  // wide shots: name pills 29 px (EN) / 34 px (Darija) on screen, counters 96 px
  const labelFs = kind === 'wide' ? (ar ? 34 : 29) / tagScale : ar ? 29 : 23;
  const countFs = kind === 'wide' ? 96 / tagScale : 96;
  const pad = tagPad(t);
  ORDER.forEach((id, i) => {
    if (focus && id !== focus) return;
    const pt = tagPt(id);
    if (!pt.visible || pt.x < -40 || pt.x > W + 40) return;
    // measured box (screen px): pill = text + padding; counter = two digits
    const pill = textW(s.label[id], `${ar ? 700 : 800} ${labelFs}px ${fontFor(lang, 'title')}`, ar ? 0 : 0.035 * labelFs) + (ar ? 26 : 22);
    const cnt = textW(String(countOf(id, t)).padStart(2, '0'), `800 ${countFs}px ${reel.title}`, -0.03 * countFs) + 8;
    const w = Math.max(pill, cnt) * tagScale + 4;
    const crown = id === 'discipline' && won > 0 ? 70 * tagScale : 0;
    const h = (labelFs * (ar ? 1.45 : 1.1) + (ar ? 5 : 11) + 2 + countFs) * tagScale + crown;
    const top = Math.max(150 + h, 200 + 160 * tagScale + crown);
    boxes.push({id, i, x: clamp(pt.x, w / 2 + 16, W - w / 2 - 16), y: clamp(pt.y, top, H - 260), w, h, z: heads[id].z});
  });
  // front-view opening: the four hanging tags form one level row
  if (kind === 'wide' && t < 2.5) {
    const row = boxes.filter((b) => b.id !== 'tomorrow');
    const y = Math.min(...row.map((b) => b.y));
    row.forEach((b) => (b.y = y));
  }
  const overlap = (a: Box, b: Box) => {
    const ox = (a.w + b.w) / 2 + pad - Math.abs(a.x - b.x);
    const oy = Math.min(a.y, b.y) + pad - Math.max(a.y - a.h, b.y - b.h);
    return ox > 0 && oy > 0 ? ox : 0;
  };
  for (let it = 0; it < 10; it++)
    for (const a of boxes)
      for (const b of boxes) {
        if (a === b || a.z < b.z || (a.z === b.z && a.i > b.i)) continue;
        const ox = overlap(a, b);
        if (!ox) continue;
        // small overlaps: slide both apart sideways (keeps a level row); otherwise b (behind) moves up out of a's box
        if (ox < 0.45 * Math.min(a.w, b.w)) {
          const dir = b.x >= a.x ? 1 : -1;
          const nb = clamp(b.x + (dir * ox) / 2 + dir, b.w / 2 + 16, W - b.w / 2 - 16);
          const na = clamp(a.x - (dir * (ox - Math.abs(nb - b.x))) - dir, a.w / 2 + 16, W - a.w / 2 - 16);
          b.x = nb;
          a.x = na;
          if (!overlap(a, b)) continue;
        }
        b.y = a.y - a.h - pad;
      }
  const tags = boxes.map(({id, i, x, y}) => {
    const q = quitAt[id];
    const quit = q === undefined ? 0 : pr(t, q + 0.8, q + 1.6);
    return (
      <Tag
        key={id}
        x={x}
        y={y}
        id={id}
        s={s}
        lang={lang}
        count={countOf(id, t)}
        pop={popOf(id)}
        k={1 - 0.45 * quit}
        scale={tagScale}
        labelFs={labelFs}
        countFs={countFs}
        pulse={askPulse(i)}
        won={id === 'discipline' ? won : 0}
        t={t}
      />
    );
  });
  const tagRects: Rect[] = boxes.map((b) => ({l: b.x - b.w / 2, t: b.y - b.h, r: b.x + b.w / 2, b: b.y}));
  // speech bubbles: the tail points to just beside the speaker's mouth
  const bubbles = LINES.map((l, i) => {
    if (focus && focus !== l.id) return null;
    const k = pr(t, l.t0, l.t0 + 0.22, 'back.out(2.2)') * (1 - pr(t, l.t1 - 0.15, l.t1));
    if (k <= 0) return null;
    const h = heads[l.id];
    const c = proj(h);
    const side = c.x < W / 2 ? 1 : -1;
    // the end-card "Tomorrow!" sits beside him, lower than his counter, so it never covers it
    const tom = l.key === 'tomorrow' && kind !== 'close';
    // "Later…": beside his own head, on the side away from the waving hand (screen left), clear of his tag
    const later = l.key === 'later';
    const sd = later ? -1 : side;
    const sideM = later ? 0.16 : kind === 'close' ? 0.27 : 0.15;
    const a = tom ? proj(v3(h.x, h.y - 0.05, h.z + 0.08)) : proj(v3(h.x + sd * sideM, h.y + (later ? 0.1 : kind === 'close' ? 0.2 : 0.1), h.z + 0.08));
    // screen-space shift: well to the side of his counter and at mouth height, so the bubble sits below the tag
    if (tom) {
      a.x += side * 250;
      a.y += 60;
    }
    const big = l.key === 'tomorrow';
    const box = bubbleLayout(a.x, a.y, s[l.key], lang, big, sd, tagRects);
    return <Bubble key={i} ax={a.x} ay={a.y} text={s[l.key]} k={k} color={ACCENT[l.id]} lang={lang} big={big} box={box} />;
  });
  // impacts
  const egoPt = proj(v3(STATION_X.ego, 0, 0.5));
  const obsPt = proj(v3(STATION_X.obsession, 0, 0.5));
  // Zzz while TOMORROW sleeps
  const zk = pr(t, TOM.sleep[0] + 0.8, TOM.sleep[0] + 1.3) * (1 - pr(t, TOM.wake - 0.1, TOM.wake + 0.05));
  const th = heads.tomorrow;
  const zp = proj(v3(th.x + 0.12, th.y + 0.18, th.z));
  const zScale = kind === 'wide' ? 1 : 1.6;
  return (
    <AbsoluteFill style={{direction: 'ltr'}}>
      {!focus || focus === 'tomorrow' ? <Zzz x={zp.x} y={zp.y} k={zk} t={t} scale={zScale} /> : null}
      {tags}
      {bubbles}
      <Burst t={t} t0={EGO_LAND} x={clamp(egoPt.x + (egoPt.x < W / 2 ? 200 : -200), 330, 750)} y={clamp(egoPt.y - 260, 700, 1350)} text={s.bruk} ink="#FF3B3B" back="#0a0a0a" tilt={-8} />
      <Burst t={t} t0={OBS_LAND} x={clamp(obsPt.x + (obsPt.x < W / 2 ? 200 : -200), 330, 750)} y={clamp(obsPt.y - 260, 700, 1350)} text={s.krak} ink={ACCENT.obsession} back="#0a0a0a" tilt={7} />
      <Clock t={t} />
      <Title t={t} s={s} lang={lang} />
      <EndCard t={t} s={s} lang={lang} />
    </AbsoluteFill>
  );
};

// ── backdrop plates ─────────────────────────────────────────────────────
const PLATES = ['day', 'sunset', 'night'] as const;
/** Plate composition (1080×1920): horizon line and the gate the bars stand in front of. */
const PLATE_HORIZON = 1154;
const PLATE_GATE_X = 586;
/** Plate width in metres at the bars when the plate is shown 1:1. */
const PLATE_W = 5.05;
/**
 * The cartoon plate behind the 3D scene, cross-faded by the time of day.
 * The plate horizon sits on the camera horizon and the gate behind x = 0; it zooms
 * (softly, it is far) as the camera closes in, and blurs for mediums / close-ups.
 * It always covers the whole frame (no edge ever shows).
 */
const Backdrop: React.FC<{t: number; cam: CameraState; kind: ShotKind}> = ({t, cam, kind}) => {
  const p = dayPhase(t);
  const op = [1, clamp01(p), clamp01(p - 1)];
  const [px, py, pz] = cam.position;
  const fx = cam.target[0] - px;
  const fy = cam.target[1] - py;
  const fz = cam.target[2] - pz;
  const n = Math.hypot(fx, fz) || 1;
  const hz = projectToScreen([px + (fx / n) * 2000, py, pz + (fz / n) * 2000], cam, W, H).y;
  const dist = Math.hypot(fx, fy, fz);
  const vw = 2 * dist * Math.tan(((cam.fov / 2) * Math.PI) / 180) * (W / H);
  const s = clamp(Math.sqrt(PLATE_W / vw) * 1.18, 1.18, 2.6);
  // the gate drifts with the camera's heading and sideways position (a far plane: little parallax)
  const heading = Math.atan2(fx, -fz);
  const sx = W / 2 - heading * 700 - px * 40;
  let tx = sx - PLATE_GATE_X * s;
  let ty = hz - PLATE_HORIZON * s;
  tx = clamp(tx, W - W * s, 0);
  ty = clamp(ty, H - H * s, 0);
  const blur = kind === 'close' ? 11 : kind === 'medium' ? 5 : 0;
  return (
    <AbsoluteFill style={{overflow: 'hidden', background: '#000'}}>
      {PLATES.map((name, i) =>
        op[i] > 0.001 ? (
          <Img
            key={name}
            src={staticFile(`reel-05/bg/${name}.jpg`)}
            style={{position: 'absolute', left: 0, top: 0, width: W, height: H, transformOrigin: '0 0', transform: `translate(${tx}px, ${ty}px) scale(${s})`, opacity: op[i], filter: blur ? `blur(${blur}px)` : undefined}}
          />
        ) : null,
      )}
      {kind !== 'wide' ? <AbsoluteFill style={{background: 'rgba(0,0,0,0.1)'}} /> : null}
    </AbsoluteFill>
  );
};

/** One complete frame of the story at time t. */
const Frame: React.FC<{t: number; lang: Lang}> = ({t, lang}) => {
  const {cam, focus, kind} = cameraAt(t);
  return (
    <AbsoluteFill style={{overflow: 'hidden'}}>
      <Backdrop t={t} cam={cam} kind={kind} />
      <Scene3D t={t} cam={cam} />
      <Overlay t={t} cam={cam} focus={focus} kind={kind} lang={lang} />
    </AbsoluteFill>
  );
};
void win;

const ReelAudio: React.FC = () => <Audio src={staticFile('audio/reel-05/which-one-sfx.wav')} />;

export const ReelWhichOne: React.FC<{lang?: Lang; sound?: boolean}> = ({lang = 'en', sound = false}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  // loop: the end card holds to the end, a 4-frame white flash (0 → 0.92), then a hard cut to frame 0
  const last = Math.round(SECONDS * fps) - 1;
  const flash = 0.92 * clamp01((frame - (last - 4)) / 4);
  return (
    <AbsoluteFill style={{background: '#050505', overflow: 'hidden'}} className={isAr(lang) ? 'reel-rtl' : undefined}>
      <Frame t={t} lang={lang} />
      {flash > 0 ? <AbsoluteFill style={{background: '#fff', opacity: flash}} /> : null}
      {sound ? <ReelAudio /> : null}
    </AbsoluteFill>
  );
};
