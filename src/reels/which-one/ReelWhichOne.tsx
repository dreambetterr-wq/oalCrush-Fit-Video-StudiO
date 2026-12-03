import {useThree} from '@react-three/fiber';
import {ThreeCanvas} from '@remotion/three';
import React, {useLayoutEffect, useMemo} from 'react';
import {AbsoluteFill, Audio, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import * as THREE from 'three';
import {PoseRig} from '../../coach/poses';
import {CameraState, projectToScreen} from '../../engine/camera';
import {clamp01} from '../../engine/timeline';
import {reel} from '../kit';
import {PoseCoach} from './PoseCoach';
import {
  ACCENT,
  CLOSE_CRACK,
  CLOSE_DIS,
  CLOSE_OBS,
  CoachId,
  coachState,
  CoachState,
  clockMinutes,
  countChangedAt,
  dayPhase,
  EGO_CRACK,
  LANE,
  LOOP_FADE,
  MOTIVATION_SIT,
  ORDER,
  pr,
  SECONDS,
  shot,
  STREETLAMP_ON,
} from './story';
import {Lang, STRINGS, Strings} from './strings';

export const WHICH_ONE_SECONDS = SECONDS;

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const col = (a: string, b: string, k: number) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), clamp01(k)).getHexString();
/** Three-stop colour over the day phase (0 day, 1 sunset, 2 night). */
const dayCol = (p: number, day: string, sunset: string, night: string) => (p <= 1 ? col(day, sunset, p) : col(sunset, night, p - 1));
const dayNum = (p: number, day: number, sunset: number, night: number) => (p <= 1 ? lerp(day, sunset, p) : lerp(sunset, night, p - 1));
const hash = (n: number) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};

/** Lane-local point (x across the body, y up, z toward the head) → world. */
const laneToWorld = (id: CoachId, x: number, y: number, z: number): [number, number, number] => {
  const [lx, ly, lz] = LANE[id];
  return [lx + z, ly + y, lz - x];
};

// ── camera with the crack shake ─────────────────────────────────────────
const cameraAt = (t: number): {cam: CameraState; focus: CoachId | null} => {
  const s = shot(t);
  const k = Math.max(0, 1 - (t - EGO_CRACK) / 0.45) * (t >= EGO_CRACK ? 1 : 0);
  if (k <= 0) return s;
  const a = 0.05 * k;
  const n1 = Math.sin(t * 91) * a;
  const n2 = Math.sin(t * 67 + 2) * a;
  return {
    ...s,
    cam: {...s.cam, position: [s.cam.position[0] + n1, s.cam.position[1] + n2, s.cam.position[2]], roll: n1 * 0.6},
  };
};

const CameraDriver: React.FC<{state: CameraState}> = ({state}) => {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  useLayoutEffect(() => {
    camera.fov = state.fov;
    camera.aspect = size.width / size.height;
    camera.near = 0.005;
    camera.far = 100;
    camera.position.set(...state.position);
    camera.up.set(Math.sin(state.roll ?? 0), Math.cos(state.roll ?? 0), 0);
    camera.lookAt(...state.target);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
  });
  return null;
};

// ── 3D props ────────────────────────────────────────────────────────────
const useRadialAlpha = () =>
  useMemo(() => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d')!;
    const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    grd.addColorStop(0, '#fff');
    grd.addColorStop(0.7, '#fff');
    grd.addColorStop(1, '#000');
    g.fillStyle = grd;
    g.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(c);
  }, []);

const FLOOR_C: [number, number, number] = [0.9, 0, -2.6];
const FLOOR_R = 8;
/** Screen y where the floor fades into the sky (far edge along the view direction). */
const skyEdgeY = (cam: CameraState) => {
  const fx = cam.target[0] - cam.position[0];
  const fz = cam.target[2] - cam.position[2];
  const n = Math.hypot(fx, fz) || 1;
  const hz = projectToScreen([cam.position[0] + (fx / n) * 60, 0, cam.position[2] + (fz / n) * 60], cam, 1080, 1920).y;
  const edge = projectToScreen([FLOOR_C[0] + (fx / n) * FLOOR_R * 0.92, 0, FLOOR_C[2] + (fz / n) * FLOOR_R * 0.92], cam, 1080, 1920).y;
  return Math.max(hz, edge);
};

const Floor: React.FC<{p: number}> = ({p}) => {
  const alpha = useRadialAlpha();
  const grid = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: {uOpacity: {value: 0.06}, uColor: {value: new THREE.Color('#ffffff')}},
        vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);}`,
        fragmentShader: `varying vec2 vP; uniform float uOpacity; uniform vec3 uColor;
          void main(){
            vec2 g = abs(fract(vP / 0.8) - 0.5);
            float w = fwidth(vP.x / 0.8) * 1.2;
            float line = 1.0 - smoothstep(0.0, w, 0.5 - max(g.x, g.y));
            float fade = smoothstep(7.5, 2.5, length(vP));
            gl_FragColor = vec4(uColor, line * fade * uOpacity);
          }`,
      }),
    [],
  );
  grid.uniforms.uOpacity.value = dayNum(p, 0.07, 0.06, 0.045);
  return (
    <group position={FLOOR_C}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[FLOOR_R, 96]} />
        <meshStandardMaterial color={dayCol(p, '#141414', '#17110d', '#07090d')} roughness={0.95} metalness={0} transparent alphaMap={alpha} depthWrite={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.003, 0]} material={grid}>
        <planeGeometry args={[20, 20]} />
      </mesh>
    </group>
  );
};

const StreetLamp: React.FC<{on: number}> = ({on}) => {
  const target = useMemo(() => {
    const o = new THREE.Object3D();
    o.position.set(1.0, 0, -0.85);
    return o;
  }, []);
  // overhead lamp between the last two rows
  const head: [number, number, number] = [1.75, 4.05, -0.8];
  return (
    <group>
      <primitive object={target} />
      <spotLight
        position={head}
        target={target}
        angle={0.62}
        penumbra={0.55}
        intensity={70 * on}
        distance={14}
        decay={1.4}
        color="#ffcf8f"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />
    </group>
  );
};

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
  // flick-scroll: quick moves, then pauses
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
      <pointLight position={[0, -0.12, 0.06]} intensity={0.6 + night * 0.9} distance={0.9} decay={2} color="#9cc0ff" />
    </group>
  );
};

/** Pose dispatcher for a coach state. */
const poseFor = (st: CoachState, t: number) => (rig: PoseRig) => {
  switch (st.pose) {
    case 'plank':
      rig.plank({depth: st.depth, look: st.look, sag: st.sag, shake: st.shake, time: t});
      return;
    case 'prone':
      rig.prone(t);
      return;
    case 'sit':
      rig.sitTired(Math.sin(t * 5.2));
      return;
    case 'phone':
      rig.lieWithPhone(t);
      return;
    case 'blend': {
      if (st.from === 'plank') rig.plank({depth: st.depth, time: t});
      else rig.prone(t);
      const a = rig.snapshot();
      if (st.to === 'prone') rig.prone(t);
      else rig.sitTired(Math.sin(t * 5.2));
      const b = rig.snapshot();
      rig.blend(a, b, st.k);
    }
  }
};

const Lights: React.FC<{p: number; t: number}> = ({p, t}) => {
  const target = useMemo(() => {
    const o = new THREE.Object3D();
    o.position.set(0.9, 0, -3);
    return o;
  }, []);
  // sun arcs from high/front to low/right (long sunset shadows); the moon takes over after
  const sunK = clamp01(p);
  const sunAng = lerp(0.95, 0.16, sunK);
  const sunYaw = lerp(0.35, 1.25, sunK);
  const sunPos: [number, number, number] = [0.9 + 12 * Math.cos(sunAng) * Math.sin(sunYaw), 12 * Math.sin(sunAng), -3 + 12 * Math.cos(sunAng) * Math.cos(sunYaw) * -1];
  const moonPos: [number, number, number] = [0.9 - 6, 9, -3 + 3];
  const night = clamp01(p - 1);
  const sunI = p <= 1 ? lerp(2.6, 2.1, p) : 2.1 * Math.max(0, 1 - night * 2.2);
  const moonI = 0.55 * pr(p, 1.45, 2, 'sine.inOut');
  const lamp = t >= STREETLAMP_ON ? (t < STREETLAMP_ON + 0.5 ? (hash(Math.floor(t * 30)) > 0.45 ? 1 : 0.15) : 1) : 0;
  return (
    <>
      <primitive object={target} />
      <hemisphereLight args={[dayCol(p, '#e6eeff', '#ffc7a6', '#41537f'), '#151515', dayNum(p, 0.75, 0.5, 0.3)]} />
      <ambientLight intensity={dayNum(p, 0.12, 0.08, 0.04)} />
      <directionalLight
        position={sunPos}
        target={target}
        intensity={sunI}
        color={dayCol(Math.min(p, 1), '#fff4e2', '#ff8a3c', '#ff8a3c')}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-7}
        shadow-camera-right={7}
        shadow-camera-top={7}
        shadow-camera-bottom={-7}
        shadow-camera-near={1}
        shadow-camera-far={40}
        shadow-bias={-0.0005}
        shadow-normalBias={0.03}
      />
      <directionalLight position={moonPos} target={target} intensity={moonI} color="#9db8ff" />
      <StreetLamp on={lamp * pr(p, 1.4, 1.8)} />
    </>
  );
};

const Scene3D: React.FC<{t: number; cam: CameraState}> = ({t, cam}) => {
  const {width, height} = useVideoConfig();
  const p = dayPhase(t);
  const night = clamp01(p - 1);
  return (
    <ThreeCanvas
      width={width}
      height={height}
      style={{position: 'absolute', inset: 0}}
      shadows
      gl={{antialias: true, alpha: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1, preserveDrawingBuffer: true}}
      camera={{fov: 34, position: [0, 4, 8], near: 0.005, far: 100}}
      onCreated={({gl}) => {
        gl.setClearColor(0x000000, 0);
        gl.shadowMap.enabled = true;
        gl.shadowMap.type = THREE.PCFSoftShadowMap;
      }}
    >
      <CameraDriver state={cam} />
      <Lights p={p} t={t} />
      <Floor p={p} />
      {ORDER.map((id) => {
        const st = coachState(id, t);
        let phone: {pos: THREE.Vector3; tilt: number} | null = null;
        const pose = poseFor(st, t);
        const posePhone = (rig: PoseRig) => {
          phone = rig.lieWithPhone(t);
        };
        return (
          <PoseCoach key={id} accent={ACCENT[id]} rim={0.55 + 0.45 * night} position={LANE[id]} pose={st.pose === 'phone' ? posePhone : pose}>
            {st.pose === 'phone' ? <PhoneSlot get={() => phone} t={t} night={night} /> : null}
          </PoseCoach>
        );
      })}
    </ThreeCanvas>
  );
};

/** Renders the phone after the coach has been posed (pose runs first during render). */
const PhoneSlot: React.FC<{get: () => {pos: THREE.Vector3; tilt: number} | null; t: number; night: number}> = ({get, t, night}) => {
  const ph = get();
  if (!ph) return null;
  return <Phone pos={ph.pos} tilt={ph.tilt} t={t} night={night} />;
};

// ── sky (HTML, behind the transparent canvas) ───────────────────────────
const Sky: React.FC<{t: number; cam: CameraState}> = ({t, cam}) => {
  const p = dayPhase(t);
  const hz = skyEdgeY(cam);
  const top = dayCol(p, '#0d2742', '#251742', '#02040b');
  const mid = dayCol(p, '#24557d', '#8a3550', '#071226');
  const hor = dayCol(p, '#5d93bd', '#ff8c42', '#0f2140');
  const night = clamp01(p - 1);
  const sunK = clamp01(p);
  const sunX = lerp(690, 760, sunK);
  const sunY = lerp(Math.min(hz - 260, 190), hz - 26, sunK * sunK);
  const sunR = lerp(44, 70, sunK);
  const sunA = 1 - pr(p, 1.25, 1.6, 'none');
  const moonA = pr(p, 1.5, 1.95, 'sine.inOut');
  const moonY = lerp(hz - 40, Math.min(hz - 300, 230), moonA);
  return (
    <AbsoluteFill style={{background: '#050505'}}>
      <div style={{position: 'absolute', left: 0, right: 0, top: 0, height: Math.max(0, hz) + 40, background: `linear-gradient(180deg, ${top} 0%, ${mid} 62%, ${hor} 100%)`}} />
      {/* stars */}
      {night > 0.01
        ? Array.from({length: 60}, (_, i) => {
            const x = hash(i + 1) * 1080;
            const y = hash(i + 101) * Math.max(10, hz - 60);
            const tw = 0.6 + 0.4 * Math.sin(t * (1.5 + hash(i + 7) * 3) + i);
            const r = 1 + hash(i + 13) * 2;
            return <div key={i} style={{position: 'absolute', left: x, top: y, width: r, height: r, borderRadius: r, background: '#fff', opacity: night * tw * 0.85}} />;
          })
        : null}
      {/* sun */}
      {sunA > 0.01 ? (
        <div
          style={{
            position: 'absolute',
            left: sunX - sunR,
            top: sunY - sunR,
            width: sunR * 2,
            height: sunR * 2,
            borderRadius: '50%',
            background: col('#fff7df', '#ff9a4a', sunK),
            opacity: sunA,
            boxShadow: `0 0 ${60 + 80 * sunK}px ${20 + 40 * sunK}px ${col('#ffe9b0', '#ff6a2a', sunK)}88`,
          }}
        />
      ) : null}
      {/* moon */}
      {moonA > 0.01 ? (
        <div style={{position: 'absolute', left: 190, top: moonY - 40, width: 80, height: 80, borderRadius: '50%', background: '#e9eefc', opacity: moonA, boxShadow: '0 0 60px 18px rgba(170,195,255,0.35)', overflow: 'hidden'}}>
          <div style={{position: 'absolute', left: 26, top: -8, width: 80, height: 80, borderRadius: '50%', background: '#0a1428', opacity: 0.0}} />
        </div>
      ) : null}
      <div style={{position: 'absolute', left: 0, right: 0, top: hz - 60, height: 160, background: `linear-gradient(180deg, transparent, ${hor}55 40%, transparent)`, opacity: 0.6}} />
    </AbsoluteFill>
  );
};

// ── overlays ────────────────────────────────────────────────────────────
const isAr = (lang: Lang) => lang === 'ary';
const fontFor = (lang: Lang, weight: 'title' | 'body') => (isAr(lang) ? '"IBM Plex Sans Arabic","Cairo",sans-serif' : weight === 'title' ? reel.title : reel.body);

const Bubble: React.FC<{x: number; y: number; text: string; k: number; color: string; lang: Lang; tail?: 'left' | 'right'}> = ({x, y, text, k, color, lang, tail = 'left'}) => {
  if (k <= 0.001) return null;
  const s = 0.6 + 0.4 * Math.min(1, k * 1.25) - (k > 0.8 ? 0 : 0);
  return (
    <div style={{position: 'absolute', left: x, top: y, transform: `translate(${tail === 'left' ? '-14%' : '-86%'}, -100%) scale(${s})`, transformOrigin: tail === 'left' ? '14% 100%' : '86% 100%', opacity: Math.min(1, k * 3)}}>
      <div
        style={{
          background: '#ffffff',
          color: '#0a0a0a',
          fontFamily: fontFor(lang, 'body'),
          fontWeight: isAr(lang) ? 700 : 600,
          fontSize: isAr(lang) ? 38 : 34,
          lineHeight: isAr(lang) ? 1.45 : 1.2,
          padding: isAr(lang) ? '12px 26px 14px' : '14px 24px',
          borderRadius: 28,
          whiteSpace: 'nowrap',
          direction: isAr(lang) ? 'rtl' : 'ltr',
          boxShadow: `0 0 0 4px ${color}, 0 10px 30px rgba(0,0,0,0.45)`,
        }}
      >
        {text}
      </div>
      <div style={{position: 'absolute', [tail]: '14%', bottom: -16, width: 0, height: 0, borderLeft: '14px solid transparent', borderRight: '14px solid transparent', borderTop: '18px solid #fff', transform: `translateX(${tail === 'left' ? -14 : 14}px)`}} />
    </div>
  );
};

const Label: React.FC<{x: number; y: number; id: CoachId; s: Strings; lang: Lang; count: number; pop: number; k: number; dim?: number; scale?: number; pulse?: number; align?: 'center' | 'feet'}> = ({
  x,
  y,
  id,
  s,
  lang,
  count,
  pop,
  k,
  dim = 1,
  scale = 1,
  pulse = 0,
  align = 'feet',
}) => {
  if (k <= 0.001) return null;
  const c = ACCENT[id];
  const ar = isAr(lang);
  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        transform: align === 'feet' ? `translate(-100%, -50%) scale(${scale * (1 + 0.08 * pulse)})` : `translate(-50%, -100%) scale(${scale * (1 + 0.08 * pulse)})`,
        transformOrigin: align === 'feet' ? '100% 50%' : '50% 100%',
        display: 'flex',
        alignItems: 'center',
        gap: 14,
        flexDirection: 'row',
        opacity: k * dim,
        direction: 'ltr',
      }}
    >
      <div
        style={{
          fontFamily: fontFor(lang, 'title'),
          fontWeight: ar ? 700 : 800,
          fontSize: ar ? 34 : 30,
          letterSpacing: ar ? 0 : '0.08em',
          lineHeight: ar ? 1.5 : 1.1,
          color: '#0a0a0a',
          background: c,
          padding: ar ? '2px 16px 6px' : '7px 14px 6px',
          borderRadius: 10,
          direction: ar ? 'rtl' : 'ltr',
          whiteSpace: 'nowrap',
          boxShadow: `0 0 ${18 + 30 * pulse}px ${c}${pulse > 0 ? 'cc' : '66'}`,
        }}
      >
        {s.label[id]}
      </div>
      <div
        style={{
          fontFamily: reel.title,
          fontWeight: 800,
          fontSize: 58,
          lineHeight: 1,
          color: c,
          fontVariantNumeric: 'tabular-nums',
          minWidth: 70,
          textShadow: `0 0 18px ${c}88, 0 2px 10px rgba(0,0,0,0.6)`,
          transform: `scale(${1 + 0.3 * pop})`,
          transformOrigin: '0% 60%',
        }}
      >
        {count}
      </div>
    </div>
  );
};

const BigNumber: React.FC<{id: CoachId; count: number; s: Strings; lang: Lang; k: number; pop: number}> = ({id, count, s, lang, k, pop}) => {
  if (k <= 0.001) return null;
  const c = ACCENT[id];
  const ar = isAr(lang);
  return (
    <div style={{position: 'absolute', left: 0, right: 0, top: 250, textAlign: 'center', opacity: Math.min(1, k * 2.5), transform: `translateY(${(1 - k) * 30}px)`}}>
      <div style={{fontFamily: reel.title, fontWeight: 800, fontSize: 300, lineHeight: 1, color: c, letterSpacing: '-0.04em', fontVariantNumeric: 'tabular-nums', textShadow: `0 0 60px ${c}88`, transform: `scale(${1 + 0.12 * pop})`}}>
        {count}
      </div>
      <div
        style={{
          display: 'inline-block',
          marginTop: 18,
          fontFamily: fontFor(lang, 'title'),
          fontWeight: ar ? 700 : 800,
          fontSize: ar ? 52 : 46,
          letterSpacing: ar ? 0 : '0.12em',
          lineHeight: ar ? 1.5 : 1.1,
          color: '#0a0a0a',
          background: c,
          padding: ar ? '2px 28px 8px' : '10px 24px 8px',
          borderRadius: 12,
          direction: ar ? 'rtl' : 'ltr',
        }}
      >
        {s.label[id]}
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
      <AbsoluteFill style={{background: '#fff', opacity: 0.55 * Math.max(0, 1 - dt / 0.12)}} />
      <div style={{position: 'absolute', left: x, top: y, transform: `translate(-50%, -50%) scale(${k}) rotate(-8deg)`, opacity: out}}>
        <div style={{position: 'absolute', left: -150, top: -150, width: 700, height: 420, background: '#FF3B3B', clipPath: jag, opacity: 0.95}} />
        <div style={{position: 'absolute', left: -130, top: -130, width: 660, height: 380, background: '#ffe14a', clipPath: jag}} />
        <div
          style={{
            position: 'relative',
            width: 400,
            textAlign: 'center',
            fontFamily: reel.title,
            fontWeight: 800,
            fontSize: 112,
            color: '#FF3B3B',
            letterSpacing: '-0.02em',
            WebkitTextStroke: '5px #0a0a0a',
            paintOrder: 'stroke fill',
            textShadow: '6px 6px 0 #0a0a0a',
            marginTop: 0,
          }}
        >
          {text}
        </div>
      </div>
      {/* crack lines across the screen */}
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, opacity: out * pr(dt, 0, 0.06, 'none')}}>
        <polyline points={`${x},${y} ${x - 120},${y + 60} ${x - 170},${y + 160} ${x - 300},${y + 210} ${x - 380},${y + 330}`} stroke="#fff" strokeWidth={5} fill="none" />
        <polyline points={`${x},${y} ${x + 90},${y - 80} ${x + 220},${y - 90} ${x + 300},${y - 200}`} stroke="#fff" strokeWidth={4} fill="none" />
        <polyline points={`${x},${y} ${x + 40},${y + 140} ${x + 150},${y + 220}`} stroke="#fff" strokeWidth={3} fill="none" />
      </svg>
    </>
  );
};

const Clock: React.FC<{t: number}> = ({t}) => {
  const m = clockMinutes(t);
  const hh = String(Math.floor(m / 60)).padStart(2, '0');
  const mm = String(m % 60).padStart(2, '0');
  const p = dayPhase(t);
  const icon = p < 1.5 ? '☀' : '☾';
  return (
    <div style={{position: 'absolute', right: 64, top: 120, display: 'flex', alignItems: 'center', gap: 14, direction: 'ltr', opacity: 0.92 * (1 - pr(t, 30.8, 31.2))}}>
      <span style={{fontSize: 40, color: p < 1.5 ? col('#ffe9a8', '#ff9a4a', clamp01(p)) : '#dfe7ff', fontFamily: 'sans-serif'}}>{icon}</span>
      <span style={{fontFamily: '"JetBrains Mono", monospace', fontWeight: 500, fontSize: 44, color: '#fff', letterSpacing: '0.02em', fontVariantNumeric: 'tabular-nums'}}>
        {hh}:{mm}
      </span>
    </div>
  );
};

const Question: React.FC<{t: number; s: Strings; lang: Lang}> = ({t, s, lang}) => {
  const k = pr(t, 31.05, 31.6, 'power3.out');
  if (k <= 0.001) return null;
  const ar = isAr(lang);
  const lines = s.question.split('\n');
  return (
    <div style={{position: 'absolute', left: 60, right: 60, top: 150, textAlign: 'center', direction: ar ? 'rtl' : 'ltr'}}>
      {lines.map((ln, i) => {
        const kk = pr(t, 31.05 + i * 0.18, 31.6 + i * 0.18, 'power3.out');
        return (
          <div key={i} style={{overflow: 'visible', padding: ar ? '6px 0' : 0}}>
            <div
              style={{
                fontFamily: fontFor(lang, 'title'),
                fontWeight: ar ? 700 : 800,
                fontSize: ar ? 108 : 116,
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

const Overlay: React.FC<{t: number; cam: CameraState; focus: CoachId | null; lang: Lang}> = ({t, cam, focus, lang}) => {
  const s = STRINGS[lang];
  const proj = (id: CoachId, x: number, y: number, z: number) => projectToScreen(laneToWorld(id, x, y, z), cam, 1080, 1920);
  const states = Object.fromEntries(ORDER.map((id) => [id, coachState(id, t)])) as Record<CoachId, CoachState>;
  const popOf = (id: CoachId) => {
    const dt = t - countChangedAt(id, t);
    return dt >= 0 && dt < 0.3 ? 1 - dt / 0.3 : 0;
  };
  const askPulse = (i: number) => {
    const c = 31.9 + i * 0.42;
    return t > c - 0.2 && t < c + 0.5 ? Math.sin(clamp01((t - c + 0.2) / 0.7) * Math.PI) : 0;
  };
  const wide = focus === null;
  // which coaches have stopped (dim their labels a little)
  const stopped = (id: CoachId) => (id === 'tomorrow' ? 0.75 : id === 'motivation' && t > MOTIVATION_SIT[0] ? 0.8 : id === 'ego' && t > EGO_CRACK ? 0.8 : 1);
  // labels sit above the body centre; the phone coach's label above the phone
  const labelPt = (id: CoachId) => proj(id, 0, 0.18, -0.22);
  const headPt = (id: CoachId) => (id === 'motivation' && t > MOTIVATION_SIT[0] ? proj(id, 0, 1.15, 0.75) : proj(id, 0, 0.75, 1.0));
  const egoHead = proj('ego', 0, 0.55, 1.75);
  const crackPt = proj('ego', 0, 0.3, 1.0);
  return (
    <AbsoluteFill style={{direction: 'ltr'}}>
      {wide
        ? ORDER.map((id, i) => {
            const pt = labelPt(id);
            if (!pt.visible) return null;
            return <Label key={id} x={pt.x} y={pt.y} id={id} s={s} lang={lang} count={states[id].count} pop={popOf(id)} k={1} dim={stopped(id)} pulse={askPulse(i)} />;
          })
        : null}
      {/* close-ups: one big number */}
      {focus === 'obsession' ? <BigNumber id="obsession" count={states.obsession.count} s={s} lang={lang} k={pr(t, CLOSE_OBS[0], CLOSE_OBS[0] + 0.35)} pop={popOf('obsession')} /> : null}
      {focus === 'discipline' ? <BigNumber id="discipline" count={states.discipline.count} s={s} lang={lang} k={pr(t, CLOSE_DIS[0], CLOSE_DIS[0] + 0.35)} pop={popOf('discipline')} /> : null}
      {focus === 'motivation' || focus === 'ego'
        ? (() => {
            const pt = headPt(focus);
            return <Label x={Math.min(760, Math.max(320, pt.x))} y={Math.max(330, pt.y - 260)} id={focus} s={s} lang={lang} count={states[focus].count} pop={popOf(focus)} k={1} scale={1.35} align="center" />;
          })()
        : null}
      {/* bubbles */}
      {(() => {
        const out: React.ReactNode[] = [];
        // TOMORROW "Later…" (wide shot, 0:01)
        if (wide) {
          const h = proj('tomorrow', 0, 0.75, 1.55);
          out.push(<Bubble key="later" x={h.x + 20} y={h.y - 20} text={s.later} k={pr(t, 0.9, 1.25, 'back.out(2)') * (1 - pr(t, 3.3, 3.6))} color={ACCENT.tomorrow} lang={lang} />);
          // EGO "I'm the best" while it looks over at the others
          const e = proj('ego', 0, 0.75, 1.7);
          out.push(<Bubble key="best" x={e.x + 10} y={e.y - 5} text={s.best} k={pr(t, 6.5, 6.85, 'back.out(2)') * (1 - pr(t, 8.4, 8.65)) + pr(t, 16.1, 16.45, 'back.out(2)') * (1 - pr(t, 17.9, 18.15))} color={ACCENT.ego} lang={lang} />);
          // MOTIVATION "Monday" after it sat down (wide)
          const m = proj('motivation', 0, 1.2, 0.8);
          out.push(<Bubble key="monday" x={m.x + 10} y={m.y - 5} text={s.monday} k={pr(t, 11.6, 11.9, 'back.out(2)') * (1 - pr(t, 13.6, 13.9))} color={ACCENT.motivation} lang={lang} />);
        }
        if (focus === 'motivation') {
          const m = proj('motivation', 0, 1.15, 0.8);
          out.push(<Bubble key="monday-c" x={330} y={560} text={s.monday} k={pr(t, 10.5, 10.8, 'back.out(2)')} color={ACCENT.motivation} lang={lang} />);
        }
        return out;
      })()}
      {focus === 'ego' ? <Crack t={t} x={Math.min(780, Math.max(300, crackPt.x))} y={Math.min(1300, Math.max(600, crackPt.y - 260))} text={s.crack} /> : null}
      {egoHead.visible ? null : null}
      <Clock t={t} />
      <Question t={t} s={s} lang={lang} />
    </AbsoluteFill>
  );
};

/** One complete frame of the story at time t. */
const Frame: React.FC<{t: number; lang: Lang}> = ({t, lang}) => {
  const {cam, focus} = cameraAt(t);
  return (
    <AbsoluteFill>
      <Sky t={t} cam={cam} />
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
        <AbsoluteFill style={{opacity: k}}>
          <Frame t={t - SECONDS} lang={lang} />
        </AbsoluteFill>
      ) : null}
      {sound ? <ReelAudio /> : null}
    </AbsoluteFill>
  );
};
