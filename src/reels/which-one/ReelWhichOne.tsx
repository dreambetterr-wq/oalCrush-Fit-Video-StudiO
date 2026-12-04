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
import {BAR_Y, POST_X, pullK, pullSwing} from './pullup';
import {
  ACCENT,
  CoachId,
  clockMinutes,
  countChangedAt,
  countOf,
  dayPhase,
  EGO_CRACK,
  EGO_FALL,
  EGO_RANGE,
  EGO_RELEASE,
  LAMP_ON,
  LOOP_FADE,
  MED_EGO,
  MED_OBS,
  MOT_RELEASE,
  MOT_SIT,
  MOT_STAND,
  ORDER,
  PHASE,
  PITCH,
  pr,
  quitAt,
  SECONDS,
  shot,
  STATION_X,
  wideCam,
  PLATE_GATE_X,
  PLATE_HORIZON,
  WIDE_W0,
} from './story';
import {Lang, STRINGS, Strings} from './strings';

export const WHICH_ONE_SECONDS = SECONDS;

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const col = (a: string, b: string, k: number) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), clamp01(k)).getHexString();
/** Three-stop colour over the day phase (0 day, 1 sunset, 2 night). */
const dayCol = (p: number, day: string, sunset: string, night: string) => (p <= 1 ? col(day, sunset, p) : col(sunset, night, p - 1));
const dayNum = (p: number, day: number, sunset: number, night: number) => (p <= 1 ? lerp(day, sunset, p) : lerp(sunset, night, p - 1));
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const hash = (n: number) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};

// ── camera with the landing shake ───────────────────────────────────────
const cameraAt = (t: number): {cam: CameraState; focus: CoachId | null} => {
  const s = shot(t);
  const k = t >= EGO_CRACK ? Math.max(0, 1 - (t - EGO_CRACK) / 0.45) : 0;
  if (k <= 0) return s;
  const a = 0.04 * k;
  const n1 = Math.sin(t * 91) * a;
  const n2 = Math.sin(t * 67 + 2) * a;
  return {...s, cam: {...s.cam, position: [s.cam.position[0] + n1, s.cam.position[1] + n2, s.cam.position[2]], roll: n1 * 0.5}};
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

/** Contact shadows under each coach (hanging = faint and wide, on the sand = tight and dark) and the post feet. */
const Contacts: React.FC<{t: number; p: number}> = ({t, p}) => {
  const alpha = useBlobAlpha();
  const tint = dayCol(p, '#3b2610', '#3a1a08', '#05081a');
  const out: React.ReactNode[] = [];
  for (const id of ORDER) {
    const x = STATION_X[id];
    const down = id === 'tomorrow' ? 1 : id === 'motivation' ? pr(t, MOT_RELEASE + 0.2, MOT_RELEASE + 0.5) : id === 'ego' ? pr(t, EGO_CRACK - 0.05, EGO_CRACK + 0.3) : 0;
    const zDown = id === 'tomorrow' ? 0.55 : id === 'motivation' ? lerp(0.15, 0.5, pr(t, MOT_SIT[0], MOT_SIT[1])) : 0.55;
    out.push(<Contact key={id + 'h'} x={x} z={-0.05} w={0.8} d={0.42} o={0.22 * (1 - down)} alpha={alpha} tint={tint} />);
    out.push(<Contact key={id + 's'} x={x} z={zDown} w={0.95} d={0.75} o={0.5 * down} alpha={alpha} tint={tint} />);
  }
  for (let i = 0; i < 6; i++) out.push(<Contact key={'post' + i} x={(i - 2.5) * PITCH} z={0} w={0.42} d={0.6} o={0.45} alpha={alpha} tint={tint} />);
  return <>{out}</>;
};

const metal = new THREE.MeshStandardMaterial({color: '#2a2a2a', roughness: 0.4, metalness: 0.6});
const postMat = new THREE.MeshStandardMaterial({color: '#141414', roughness: 0.72, metalness: 0.15});
const edgeMat = new THREE.LineBasicMaterial({color: 0xffffff, transparent: true, opacity: 0.45});
const SPAN = PITCH * 5;

/** Five stations: six shared posts and one continuous bar. */
const Rig5: React.FC = () => {
  const post = useMemo(() => new THREE.BoxGeometry(0.07, BAR_Y + 0.12, 0.07), []);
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
          <mesh geometry={post} material={postMat} position={[0, (BAR_Y + 0.12) / 2, 0]} castShadow receiveShadow />
          <lineSegments geometry={postEdges} material={edgeMat} position={[0, (BAR_Y + 0.12) / 2, 0]} />
          <mesh geometry={foot} material={postMat} position={[0, 0.0125, 0]} receiveShadow />
          <lineSegments geometry={footEdges} material={edgeMat} position={[0, 0.0125, 0]} />
        </group>
      ))}
      {/* top beam joins the posts above the bar */}
      <mesh geometry={beam} material={postMat} position={[0, BAR_Y + 0.155, 0]} castShadow />
      <lineSegments geometry={beamEdges} material={edgeMat} position={[0, BAR_Y + 0.155, 0]} />
      <mesh material={metal} position={[0, BAR_Y, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.019, 0.019, SPAN, 24]} />
      </mesh>
    </group>
  );
};
void POST_X;

/** Phone with a scrolling feed on its screen. */
const Phone: React.FC<{pos: THREE.Vector3; tilt: number; t: number; night: number}> = ({pos, tilt, t, night}) => {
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
            vec3 c = mix(vec3(0.85, 0.35, 0.55), vec3(0.3, 0.6, 1.0), h);
            vec3 col = mix(vec3(0.06), c * 0.9, img);
            gl_FragColor = vec4(col, 1.0);
          }`,
      }),
    [],
  );
  const s = Math.floor(t / 1.1);
  const f = (t / 1.1) % 1;
  mat.uniforms.uT.value = s * 0.9 + 0.9 * Math.min(1, f / 0.25) ** 0.5;
  return (
    <group position={pos.toArray()} rotation={[tilt, 0, 0]}>
      <mesh castShadow>
        <boxGeometry args={[0.078, 0.009, 0.156]} />
        <meshStandardMaterial color="#111" roughness={0.4} metalness={0.3} />
      </mesh>
      <mesh position={[0, -0.0052, 0]} rotation={[Math.PI / 2, 0, 0]} material={mat}>
        <planeGeometry args={[0.07, 0.146]} />
      </mesh>
      <pointLight position={[0, -0.14, 0.1]} intensity={0.5 + night * 1.2} distance={0.9} decay={2} color="#9cc0ff" />
    </group>
  );
};

// ── poses ───────────────────────────────────────────────────────────────
type PhoneOut = {pos: THREE.Vector3; tilt: number} | null;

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

const poseFor = (id: CoachId, t: number, out: {phone: PhoneOut}) => (rig: PoseRig) => {
  switch (id) {
    case 'tomorrow':
      out.phone = rig.sitPhone(t, v3(0, 0.12, 0.42));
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
      rig.blend(landed, stand, pr(tau, landT, landT + MOT_STAND, 'power2.out'));
      if (t < MOT_SIT[0]) return;
      const a = rig.snapshot();
      rig.sitTired(Math.sin(t * 5.2), 0, v3(0, 0.12, 0.3));
      const b = rig.snapshot();
      rig.blend(a, b, pr(t, MOT_SIT[0], MOT_SIT[1], 'power2.inOut'));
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
      const sit = rig.snapshot();
      rig.blend(landed, sit, pr(tau, EGO_FALL, EGO_FALL + 0.42, 'power3.in'));
      return;
    }
    case 'discipline':
      return hang(rig, PHASE.discipline(t), t, 0, 1, 0.7);
    case 'obsession':
      return hang(rig, PHASE.obsession(t), t, 0, 1, 0.9);
  }
};

const PhoneSlot: React.FC<{out: {phone: PhoneOut}; t: number; night: number}> = ({out, t, night}) =>
  out.phone ? <Phone pos={out.phone.pos} tilt={out.phone.tilt} t={t} night={night} /> : null;

// ── light: matched to the plates ────────────────────────────────────────
// day: high warm sun from the upper left; sunset: low sun behind the wall on the left
// (shadows fall forward-right, as on the plate's sand); night: cool moon + the street
// lamp above the gate on DISCIPLINE and OBSESSION. Strong sand bounce = low contrast.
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
  const keyI = dayNum(p, 2.5, 2.7, 0.5);
  const lamp = t >= LAMP_ON ? (t < LAMP_ON + 0.5 ? (hash(Math.floor(t * 30)) > 0.45 ? 1 : 0.15) : 1) : 0;
  return (
    <>
      <primitive object={target} />
      {spotTargets.map((o, i) => (
        <primitive key={i} object={o} />
      ))}
      {/* sky above, warm sand bounce below: keeps the coaches soft like the cartoon plates */}
      <hemisphereLight args={[dayCol(p, '#d6e9ff', '#ffb894', '#6d82c4'), dayCol(p, '#e3c99c', '#d99a66', '#3a4266'), dayNum(p, 0.8, 0.75, 0.55)]} />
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
      {/* front fill: at sunset the sun is behind them, the sky lights their front */}
      <directionalLight position={[2, 3, 9]} target={target} intensity={dayNum(p, 0.35, 0.75, 0.25)} color={dayCol(p, '#fff4e4', '#ffb58a', '#8ea4e8')} />
      {/* the street lamp above the gate: on DISCIPLINE and OBSESSION */}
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

/** OBSESSION's last rep in the final 3/4 shot: the working muscles glow (blue x-ray accent). */
const heroGlow = (t: number) => {
  const g = pr(t, 29.0, 29.5) * (1 - pr(t, 30.4, 30.9));
  return g > 0 ? {arms: g, back: g, core: g * 0.8} : {};
};

const Scene3D: React.FC<{t: number; cam: CameraState}> = ({t, cam}) => {
  const {width, height} = useVideoConfig();
  const p = dayPhase(t);
  const night = clamp01(p - 1);
  return (
    <ThreeCanvas
      width={width}
      height={height}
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
        const quit = quitAt[id] !== undefined && t > (quitAt[id] as number) + 1;
        return (
          <PoseCoach
            key={id}
            accent={ACCENT[id]}
            rim={(quit ? 0.35 : 0.55) + 0.45 * night}
            position={[STATION_X[id], 0, 0]}
            rotationY={0}
            pose={poseFor(id, t, out)}
            shirt={id === 'obsession' ? null : ACCENT[id]}
            act={id === 'obsession' ? heroGlow(t) : {}}
          >
            {id === 'tomorrow' ? <PhoneSlot out={out} t={t} night={night} /> : null}
          </PoseCoach>
        );
      })}
    </ThreeCanvas>
  );
};

// ── overlays ────────────────────────────────────────────────────────────
const isAr = (lang: Lang) => lang === 'ary';
const fontFor = (lang: Lang, weight: 'title' | 'body') => (isAr(lang) ? '"IBM Plex Sans Arabic","Cairo",sans-serif' : weight === 'title' ? reel.title : reel.body);

const Bubble: React.FC<{x: number; y: number; text: string; k: number; color: string; lang: Lang; tail?: 'left' | 'right'}> = ({x, y, text, k, color, lang, tail = 'left'}) => {
  if (k <= 0.001) return null;
  const s = 0.6 + 0.4 * Math.min(1, k * 1.25);
  const ar = isAr(lang);
  return (
    <div style={{position: 'absolute', left: x, top: y, transform: `translate(${tail === 'left' ? '-14%' : '-86%'}, -100%) scale(${s})`, transformOrigin: tail === 'left' ? '14% 100%' : '86% 100%', opacity: Math.min(1, k * 3)}}>
      <div
        style={{
          background: '#ffffff',
          color: '#0a0a0a',
          fontFamily: fontFor(lang, 'body'),
          fontWeight: ar ? 700 : 600,
          fontSize: ar ? 36 : 32,
          lineHeight: ar ? 1.45 : 1.2,
          padding: ar ? '10px 24px 12px' : '12px 22px',
          borderRadius: 26,
          whiteSpace: 'nowrap',
          direction: ar ? 'rtl' : 'ltr',
          boxShadow: `0 0 0 4px ${color}, 0 10px 30px rgba(0,0,0,0.45)`,
        }}
      >
        {text}
      </div>
      <div style={{position: 'absolute', [tail]: '14%', bottom: -16, width: 0, height: 0, borderLeft: '14px solid transparent', borderRight: '14px solid transparent', borderTop: '18px solid #fff', transform: `translateX(${tail === 'left' ? -14 : 14}px)`}} />
    </div>
  );
};

/** Name tag + counter that floats above a coach's head. Anchor = bottom centre. */
const Tag: React.FC<{x: number; y: number; id: CoachId; s: Strings; lang: Lang; count: number; pop: number; k: number; scale: number; pulse: number}> = ({x, y, id, s, lang, count, pop, k, scale, pulse}) => {
  if (k <= 0.001) return null;
  const ar = isAr(lang);
  const c = ACCENT[id];
  return (
    <div style={{position: 'absolute', left: x, top: y, width: 0, height: 0, opacity: k, direction: 'ltr'}}>
      <div style={{position: 'absolute', left: 0, bottom: 0, transform: `translateX(-50%) scale(${scale * (1 + 0.1 * pulse)})`, transformOrigin: '50% 100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4}}>
        <div
          style={{
            fontFamily: fontFor(lang, 'title'),
            fontWeight: ar ? 700 : 800,
            fontSize: ar ? 27 : 21,
            letterSpacing: ar ? 0 : '0.05em',
            lineHeight: ar ? 1.45 : 1.1,
            color: '#0a0a0a',
            background: c,
            padding: ar ? '1px 12px 4px' : '6px 10px 5px',
            borderRadius: 8,
            whiteSpace: 'nowrap',
            direction: ar ? 'rtl' : 'ltr',
            boxShadow: `0 2px 10px rgba(0,0,0,0.35), 0 0 ${10 + 26 * pulse}px ${c}${pulse > 0.05 ? 'cc' : '00'}`,
          }}
        >
          {s.label[id]}
        </div>
        <div
          style={{
            fontFamily: reel.title,
            fontWeight: 800,
            fontSize: 76,
            lineHeight: 1,
            color: c,
            fontVariantNumeric: 'tabular-nums',
            letterSpacing: '-0.03em',
            WebkitTextStroke: '3px rgba(10,10,10,0.85)',
            paintOrder: 'stroke fill',
            textShadow: `0 3px 12px rgba(0,0,0,0.55), 0 0 ${10 + 18 * pop}px ${c}66`,
            transform: `scale(${1 + 0.22 * pop})`,
            transformOrigin: '50% 80%',
          }}
        >
          {count}
        </div>
      </div>
    </div>
  );
};

const Crack: React.FC<{t: number; x: number; y: number; text: string}> = ({t, x, y, text}) => {
  const dt = t - EGO_CRACK;
  if (dt < 0 || dt > 1.8) return null;
  const k = pr(dt, 0, 0.12, 'back.out(3)');
  const out = 1 - pr(dt, 1.3, 1.8);
  const jag = 'polygon(50% 0%, 61% 22%, 86% 8%, 78% 34%, 100% 42%, 80% 56%, 94% 80%, 66% 72%, 58% 100%, 46% 76%, 20% 94%, 26% 66%, 0% 58%, 20% 42%, 6% 18%, 34% 26%)';
  return (
    <>
      <AbsoluteFill style={{background: '#fff', opacity: 0.45 * Math.max(0, 1 - dt / 0.12)}} />
      <div style={{position: 'absolute', left: x, top: y, transform: `translate(-50%, -50%) scale(${k}) rotate(-8deg)`, opacity: out}}>
        <div style={{position: 'absolute', left: -150, top: -150, width: 700, height: 420, background: '#FF3B3B', clipPath: jag, opacity: 0.95}} />
        <div style={{position: 'absolute', left: -130, top: -130, width: 660, height: 380, background: '#ffe14a', clipPath: jag}} />
        <div style={{position: 'relative', width: 400, textAlign: 'center', fontFamily: reel.title, fontWeight: 800, fontSize: 112, color: '#FF3B3B', letterSpacing: '-0.02em', WebkitTextStroke: '5px #0a0a0a', paintOrder: 'stroke fill', textShadow: '6px 6px 0 #0a0a0a'}}>
          {text}
        </div>
      </div>
    </>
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

/** Small clock, the sun/moon icon beside it (never on top). */
const Clock: React.FC<{t: number}> = ({t}) => {
  const m = clockMinutes(t);
  const hh = String(Math.floor(m / 60)).padStart(2, '0');
  const mm = String(m % 60).padStart(2, '0');
  const p = dayPhase(t);
  return (
    <div style={{position: 'absolute', right: 52, top: 100, display: 'flex', alignItems: 'center', gap: 12, padding: '6px 18px 6px 12px', borderRadius: 40, background: 'rgba(8,10,20,0.45)', direction: 'ltr', opacity: 0.9 * (1 - pr(t, 30.3, 30.7))}}>
      {p < 1.5 ? <SunIcon c={col('#ffe9a8', '#ff9a4a', clamp01(p))} /> : <MoonIcon />}
      <span style={{fontFamily: '"JetBrains Mono", monospace', fontWeight: 500, fontSize: 40, color: '#fff', letterSpacing: '0.02em', fontVariantNumeric: 'tabular-nums'}}>
        {hh}:{mm}
      </span>
    </div>
  );
};

const Q0 = 30.6;
const Question: React.FC<{t: number; s: Strings; lang: Lang}> = ({t, s, lang}) => {
  if (t < Q0) return null;
  const ar = isAr(lang);
  const lines = s.question.split('\n');
  return (
    <div style={{position: 'absolute', left: 40, right: 40, top: 230, textAlign: 'center', direction: ar ? 'rtl' : 'ltr'}}>
      {lines.map((ln, i) => {
        const kk = pr(t, Q0 + i * 0.18, Q0 + 0.55 + i * 0.18, 'power3.out');
        return (
          <div key={i} style={{padding: ar ? '4px 0' : 0}}>
            <div
              style={{
                fontFamily: fontFor(lang, 'title'),
                fontWeight: ar ? 700 : 800,
                fontSize: ar ? 104 : 116,
                lineHeight: ar ? 1.35 : 1.0,
                letterSpacing: ar ? 0 : '-0.02em',
                color: i === lines.length - 1 ? reel.lime : '#fff',
                opacity: Math.min(1, kk * 2),
                transform: `translateY(${(1 - kk) * 40}px)`,
                textShadow: '0 6px 30px rgba(0,0,0,0.6)',
                whiteSpace: 'nowrap',
              }}
            >
              {ln}
            </div>
          </div>
        );
      })}
    </div>
  );
};

/** Headless copies of the five coaches, posed exactly like the 3D ones, to find their heads. */
const useHeadRigs = () => {
  const src = useCoachSource();
  return useMemo(() => (src ? ORDER.map(() => new PoseRig(cloneCoach(src))) : null), [src]);
};
/** 1 while the coach hangs on the bar, 0 once on the floor. */
const onBar = (id: CoachId, t: number) =>
  id === 'tomorrow' ? 0 : id === 'motivation' ? 1 - pr(t, MOT_RELEASE, MOT_RELEASE + 0.6) : id === 'ego' ? 1 - pr(t, EGO_RELEASE, EGO_CRACK + 0.5) : 1;

const Overlay: React.FC<{t: number; cam: CameraState; focus: CoachId | null; lang: Lang}> = ({t, cam, focus, lang}) => {
  const s = STRINGS[lang];
  const W = 1080;
  const H = 1920;
  const rigs = useHeadRigs();
  if (!rigs) return null;
  const heads = Object.fromEntries(
    ORDER.map((id, i) => {
      poseFor(id, t, {phone: null})(rigs[i]);
      const h = rigs[i].joint('Head');
      return [id, new THREE.Vector3(STATION_X[id] + h.x, h.y, h.z)];
    }),
  ) as Record<CoachId, THREE.Vector3>;
  const popOf = (id: CoachId) => {
    const dt = t - countChangedAt(id, t);
    return dt >= 0 && dt < 0.3 ? 1 - dt / 0.3 : 0;
  };
  // after the question lands, each tag pulses once, left → right
  const askPulse = (i: number) => {
    const c = 31.6 + i * 0.42;
    return t > c - 0.2 && t < c + 0.5 ? Math.sin(clamp01((t - c + 0.2) / 0.7) * Math.PI) : 0;
  };
  /** Tag anchor: above the head. On the bar it follows the head at half travel (readable while the reps bounce). */
  const tagPt = (id: CoachId) => {
    const h = heads[id];
    const hang = onBar(id, t);
    const y = lerp(h.y + 0.3, 0.5 * h.y + 0.5 * (BAR_Y + 0.22) + 0.33, hang);
    const x = lerp(h.x, STATION_X[id], 0.5);
    return projectToScreen([x, y, h.z], cam, W, H);
  };
  /** Screen point just beside the head, for speech bubbles. */
  const sidePt = (id: CoachId, dx: number, dy: number) => {
    const h = heads[id];
    return projectToScreen([h.x + dx, h.y + dy, h.z], cam, W, H);
  };
  const bubbles: React.ReactNode[] = [];
  if (!focus) {
    const a = sidePt('tomorrow', 0.2, -0.1);
    bubbles.push(<Bubble key="later" x={a.x} y={a.y} text={s.later} k={pr(t, 1.0, 1.35, 'back.out(2)') * (1 - pr(t, 3.3, 3.6))} color={ACCENT.tomorrow} lang={lang} />);
    const e = sidePt('ego', 0.26, -0.3);
    const best = pr(t, 6.5, 6.85, 'back.out(2)') * (1 - pr(t, 8.4, 8.65)) + pr(t, 15.5, 15.85, 'back.out(2)') * (1 - pr(t, 17.2, 17.45));
    bubbles.push(<Bubble key="best" x={e.x} y={e.y} text={s.best} k={best} color={ACCENT.ego} lang={lang} />);
    const m = sidePt('motivation', 0.2, -0.12);
    bubbles.push(<Bubble key="monday" x={m.x} y={m.y} text={s.monday} k={pr(t, 11.8, 12.15, 'back.out(2)') * (1 - pr(t, 14.4, 14.7))} color={ACCENT.motivation} lang={lang} />);
  }
  const crackPt = projectToScreen([STATION_X.ego + 0.35, 2.45, 0.3], cam, W, H);
  return (
    <AbsoluteFill style={{direction: 'ltr'}}>
      {ORDER.map((id, i) => {
        // medium shots: only the focused coach's tag (the 3/4 view stacks the others)
        if (focus && id !== focus) return null;
        const pt = tagPt(id);
        if (!pt.visible) return null;
        const q = quitAt[id];
        const quit = q === undefined || id === 'tomorrow' ? 0 : pr(t, q + 0.6, q + 1.4);
        const k = 1 - 0.5 * quit;
        // keep the whole tag inside the frame while the camera drifts
        const half = (lang === 'ary' ? 70 : 92) * (focus ? 1.3 : 1);
        return <Tag key={id} x={Math.min(W - half - 10, Math.max(half + 10, pt.x))} y={pt.y} id={id} s={s} lang={lang} count={countOf(id, t)} pop={popOf(id)} k={k} scale={focus ? 1.3 : 1} pulse={askPulse(i)} />;
      })}
      {bubbles}
      {focus === 'ego' ? <Crack t={t} x={Math.min(760, Math.max(320, crackPt.x))} y={Math.min(1000, Math.max(560, crackPt.y))} text={s.crack} /> : null}
      <Clock t={t} />
      <Question t={t} s={s} lang={lang} />
    </AbsoluteFill>
  );
};

// ── backdrop plates ─────────────────────────────────────────────────────
const PLATES = ['day', 'sunset', 'night'] as const;
const PLATE_WALL_BASE = 1370;
/**
 * The cartoon plate behind the 3D scene, cross-faded by the time of day.
 * Wide: plate horizon on the camera horizon, a slight push-in with the dolly (far
 * plane, less than the bars). Medium shots: a blurred, zoomed crop around the coach.
 */
const Backdrop: React.FC<{t: number; cam: CameraState; focus: CoachId | null}> = ({t, cam, focus}) => {
  const p = dayPhase(t);
  const op = [1, clamp01(p), clamp01(p - 1)];
  // where the camera horizon is on screen (a far point at eye height straight ahead)
  const fx = cam.target[0] - cam.position[0];
  const fz = cam.target[2] - cam.position[2];
  const n = Math.hypot(fx, fz) || 1;
  const hz = projectToScreen([cam.position[0] + (fx / n) * 2000, cam.position[1], cam.position[2] + (fz / n) * 2000], cam, 1080, 1920).y;
  let s: number;
  let cx: number;
  let sx: number;
  let blur = 0;
  if (focus) {
    s = 2.1;
    const pxPerM = 1080 / WIDE_W0;
    cx = PLATE_GATE_X + STATION_X[focus] * pxPerM + 120; // the 3/4 camera looks a little to the left
    cx = Math.min(1080 - 540 / s, Math.max(540 / s, cx));
    sx = 540;
    blur = 10;
  } else {
    s = 1.12 + 0.035 * clamp01(t / SECONDS); // margin for the orbit drift
    cx = PLATE_GATE_X;
    sx = projectToScreen([0, 0, -30], cam, 1080, 1920).x;
  }
  // plate point (cx, horizon) → screen (sx, hz), scaled by s
  const tx = sx - cx * s;
  // medium: pin the plate's wall base to the floor a few metres behind the bar
  const ty = focus ? projectToScreen([STATION_X[focus], 0, -5], cam, 1080, 1920).y - PLATE_WALL_BASE * s : hz - PLATE_HORIZON * s;
  return (
    <AbsoluteFill style={{overflow: 'hidden', background: '#000'}}>
      {PLATES.map((name, i) =>
        op[i] > 0.001 ? (
          <Img
            key={name}
            src={staticFile(`reel-05/bg/${name}.jpg`)}
            style={{position: 'absolute', left: 0, top: 0, width: 1080, height: 1920, transformOrigin: '0 0', transform: `translate(${tx}px, ${ty}px) scale(${s})`, opacity: op[i], filter: blur ? `blur(${blur}px)` : undefined}}
          />
        ) : null,
      )}
      {focus ? <AbsoluteFill style={{background: 'rgba(0,0,0,0.12)'}} /> : null}
    </AbsoluteFill>
  );
};

/** One complete frame of the story at time t. */
const Frame: React.FC<{t: number; lang: Lang}> = ({t, lang}) => {
  const {cam, focus} = cameraAt(t);
  return (
    <AbsoluteFill>
      <Backdrop t={t} cam={cam} focus={focus} />
      <Scene3D t={t} cam={cam} />
      <Overlay t={t} cam={cam} focus={focus} lang={lang} />
    </AbsoluteFill>
  );
};

const ReelAudio: React.FC = () => <Audio src={staticFile('audio/reel-05/which-one-sfx.wav')} />;

export const ReelWhichOne: React.FC<{lang?: Lang; sound?: boolean}> = ({lang = 'en', sound = false}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const fadeStart = SECONDS - LOOP_FADE;
  // the fade reaches 1 on the final frame, which then shows t = −1/30 s: the very
  // next frame in the loop is frame 0, so the motion continues seamlessly
  const k = t >= fadeStart ? clamp01((frame - fadeStart * fps) / (LOOP_FADE * fps - 1)) : 0;
  return (
    <AbsoluteFill style={{background: '#050505'}} className={isAr(lang) ? 'reel-rtl' : undefined}>
      <Frame t={t} lang={lang} />
      {k > 0 ? (
        <AbsoluteFill style={{opacity: k, background: '#050505'}}>
          <Frame t={t - SECONDS} lang={lang} />
        </AbsoluteFill>
      ) : null}
      {sound ? <ReelAudio /> : null}
    </AbsoluteFill>
  );
};
