import {useThree} from '@react-three/fiber';
import {ThreeCanvas} from '@remotion/three';
import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import * as THREE from 'three';
import {face} from '../../coach/face';
import {BODY} from '../../coach/coachAsset';
import {setActivation, type Activation, type CoachMaterial} from '../../coach/coachMaterial';
import {BRAND} from '../brand';
import {GcfCoach} from '../cast/GcfCoach';
import {gait} from '../motion';
import E from '../episodes/slow-vs-brisk/script';
import type {Side} from '../types';

/**
 * Dev test (not part of any episode): the Ep 1 coaches, gaits and faces in the anatomical line-art look (uXray),
 * pure side view through an ORTHOGRAPHIC camera on black with a faint grid. Working muscles are tinted per team:
 * SLOW red, BRISK green, with the effort of each walk as the activation strength. No set, no treadmill, no street.
 * view: 'slow' | 'brisk' (one walker) or 'vs' (both, with the title).
 */
const XRAY = 1;
const MUSCLE: Record<Side, string> = {a: BRAND.red, b: BRAND.green};
const ACT: Record<Side, Activation> = {
  a: {glutes: 0.5, quads: 0.5, hamstrings: 0.45, calves: 0.55, shins: 0.4, core: 0.3},
  b: {glutes: 0.9, quads: 0.85, hamstrings: 0.8, calves: 1, shins: 0.7, core: 0.55, arms: 0.6},
};

/** orthographic side camera from +x, turned AZ toward the walkers' front so the face and the chest logo read;
 * `zoom` = pixels per metre */
const AZ = 0;
const OrthoRig: React.FC<{z: number; y: number; zoom: number}> = ({z, y, zoom}) => {
  const camera = useThree((s) => s.camera) as THREE.OrthographicCamera;
  camera.position.set(10 * Math.cos(AZ), y, z + 10 * Math.sin(AZ));
  camera.up.set(0, 1, 0);
  camera.lookAt(0, y, z);
  camera.zoom = zoom;
  camera.near = 0.1;
  camera.far = 50;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
  return null;
};


/**
 * Line-art look for THIS test only: the coach material's x-ray block is swapped, per material instance, for a
 * wireframe look. Body: near-transparent black, strong white fresnel outline, a white lattice following the body.
 * Team colour only as a glow on bare skin of working muscles (never on the shirt, shorts or shoes). White outlines
 * at the shirt and shorts edges, a cartoon eye on each side of the head, the kit's G logo on the side of the chest.
 * The shared material (src/coach/coachMaterial.ts) is not changed.
 */
const LINE_ART = `if (uXray > 0.001) {
  vec3 V = normalize(vViewPosition);
  vec3 N = normalize(normal);
  float facing = abs(dot(N, V));
  float rim = pow(1.0 - facing, 2.0);
  float contour = smoothstep(0.5, 0.85, 1.0 - facing);
  // wireframe: a lattice in bind space, so it follows the body as it moves
  vec3 q = vBind * 38.0;
  vec3 d = 0.5 - abs(fract(q) - 0.5);
  vec3 ln = 1.0 - smoothstep(vec3(0.0), fwidth(q) * 1.1, d);
  float wire = max(ln.y, max(ln.x, ln.z));
  float skin = smoothstep(0.3, 0.7, vColor.r);
  float sh = uShirtK > 0.0 ? shirtMask(vBind) : 0.0;
  float so = shortsMask(vBind);
  float edge = clamp(max(sh * (1.0 - sh), so * (1.0 - so)) * 6.0, 0.0, 1.0);
  float mus = vAct * skin * (1.0 - sh) * (1.0 - so);
  float fib = 0.55 + 0.45 * smoothstep(0.35, 0.5, abs(fract(vBind.y * 70.0 + vBind.x * 8.0) - 0.5));
  vec3 col = vec3(0.012);
  col += vec3(1.0) * (rim * 0.85 + contour * 0.95);
  col += vec3(0.85) * wire * 0.42;
  col = mix(col, uBlue * (0.55 + 0.6 * fib) * (1.0 + 1.2 * rim) + vec3(1.0) * contour * 0.4, mus * 0.95);
  col = mix(col, vec3(1.0), edge);
  float side = abs(vBind.x - uCx);
  // cartoon eye on the side of the head (side projection: z, y)
  vec2 e = vec2(vBind.z - (uHead.y - 0.034), vBind.y - (uHead.x - 0.115));
  float er = length(e);
  float eyeOn = step(uHead.w * 0.3, side);
  float ring = (1.0 - smoothstep(0.0025, 0.0045, abs(er - 0.021)));
  float pupil = 1.0 - smoothstep(0.0085, 0.0105, length(e - vec2(0.006, 0.0)));
  col = mix(col, vec3(1.0), eyeOn * max(ring, pupil));
  // kit G logo on the side of the chest (side projection), kit wearers only
  if (uLogoK > 0.0) {
    vec2 lp = vec2((uNeck.z + 0.1 - vBind.z) / 0.1 + 0.5, (vBind.y - (uLogoY - 0.005)) / 0.1 + 0.5);
    if (lp.x > 0.0 && lp.x < 1.0 && lp.y > 0.0 && lp.y < 1.0 && side > 0.09) {
      vec4 L = texture2D(uLogo, lp);
      vec3 lc = sRGBTransferEOTF(L).rgb;
      float g = L.a * step(0.25, lc.g - lc.b);
      col = mix(col, vec3(0.55, 0.95, 0.29) * 1.6, g);
      mus *= 1.0 - g;
      wire = max(wire, g);
    }
  }
  gl_FragColor.rgb = mix(gl_FragColor.rgb, col, uXray);
  gl_FragColor.a = mix(gl_FragColor.a, clamp(0.35 + rim + contour + wire * 0.6 + mus + edge, 0.0, 1.0), uXray);
}`;
const patched = new WeakSet<THREE.Material>();
const lineArt = (m: CoachMaterial) => {
  if (patched.has(m)) return;
  patched.add(m);
  const base = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    base.call(m, sh, r);
    sh.uniforms.uHead = {value: new THREE.Vector4(BODY.headTop, BODY.headFront, BODY.headBack, BODY.headHalfW)};
    sh.fragmentShader = sh.fragmentShader
      .replace('uniform vec3 uBlue;', 'uniform vec4 uHead; uniform vec3 uBlue;')
      .replace(/if \(uXray > 0\.001\) \{[\s\S]*?gl_FragColor\.rgb = mix\(gl_FragColor\.rgb, xray, uXray\);\s*\}/, LINE_ART);
  };
  m.customProgramCacheKey = () => 'gcf-line-art-test';
  m.needsUpdate = true;
};

const Walker: React.FC<{side: Side; z: number; t: number}> = ({side, z, t}) => {
  const c = E.characters[side];
  const g = gait(E, c.gait);
  const phase = (side === 'a' ? 0.25 : 0) + t / g.period;
  return (
    <GcfCoach
      gait={{g, phase}}
      motion={c.motion}
      shirt={c.shirt ?? undefined}
      face={face(c.face)}
      position={[0, 0, z]}
      xray={1}
      attach={(root) => {
        // after KitCoach has written its uniforms: team muscle colour + this walk's activation
        root.traverse((o) => {
          const m = (o as THREE.SkinnedMesh).isSkinnedMesh ? ((o as THREE.SkinnedMesh).material as CoachMaterial) : null;
          const ud = m?.userData as {uBlue?: {value: THREE.Color}} | undefined;
          if (!m || !ud?.uBlue) return;
          lineArt(m);
          (m.userData as {uXray: {value: number}}).uXray.value = XRAY;
          ud.uBlue.value.set(MUSCLE[side]);
          setActivation(m, ACT[side], ACT[side]);
        });
        return null;
      }}
    />
  );
};

const GRID: React.CSSProperties = {
  background: '#000',
  backgroundImage: 'linear-gradient(rgba(255,255,255,0.08) 2px, transparent 2px), linear-gradient(90deg, rgba(255,255,255,0.08) 2px, transparent 2px)',
  backgroundSize: '60px 60px',
};

export const LineArtTest: React.FC<{view?: 'slow' | 'brisk' | 'vs'}> = ({view = 'vs'}) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const t = frame / fps;
  const vs = view === 'vs';
  // +z reads to the LEFT from this camera: SLOW on the left, BRISK on the right, both walking left
  const walkers: {side: Side; z: number}[] = vs ? [{side: 'a', z: 0.5}, {side: 'b', z: -0.5}] : [{side: view === 'slow' ? 'a' : 'b', z: 0}];
  const label = (s: Side) => E.characters[s];
  return (
    <AbsoluteFill style={GRID}>
      <ThreeCanvas width={width} height={height} orthographic style={{position: 'absolute', inset: 0}} gl={{antialias: true, alpha: true, stencil: true, toneMapping: THREE.ACESFilmicToneMapping, preserveDrawingBuffer: true}} onCreated={({gl}) => gl.setClearColor(0x000000, 0)}>
        <OrthoRig z={vs ? 0.06 : 0} y={vs ? 1.1 : 1.0} zoom={vs ? 560 : 520} />
        <hemisphereLight args={['#c9d4ff', '#05070f', 0.9]} />
        <directionalLight position={[6, 5, 3]} intensity={1.4} />
        {walkers.map((w) => (
          <Walker key={w.side} side={w.side} z={w.z} t={t} />
        ))}
      </ThreeCanvas>
      {vs ? (
        <div style={{position: 'absolute', left: 0, right: 0, top: 230, textAlign: 'center', fontFamily: BRAND.title, fontWeight: 800, fontSize: 128, letterSpacing: '-0.02em', color: '#fff', lineHeight: 1}}>
          <span style={{color: label('a').color}}>SLOW</span> <span style={{fontSize: 80, color: 'rgba(255,255,255,0.8)'}}>vs</span> <span style={{color: label('b').color}}>BRISK</span>
        </div>
      ) : (
        <div style={{position: 'absolute', left: 0, right: 0, top: 230, textAlign: 'center', fontFamily: BRAND.title, fontWeight: 800, fontSize: 110, color: label(walkers[0].side).color}}>{label(walkers[0].side).label}</div>
      )}
    </AbsoluteFill>
  );
};
