/**
 * Reel #08 3D: the fat block on the bathroom scale (hook / question / loop end), the spinning toilet roll,
 * the fat blob → muscle fibres morph (fails), and the CO2 molecules leaving the breath cloud.
 * One canvas; each beat shows its own group and drives the camera.
 */
import {useFrame, useThree} from '@react-three/fiber';
import {ThreeCanvas} from '@remotion/three';
import React, {useLayoutEffect, useMemo} from 'react';
import * as THREE from 'three';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {BreathShot, HeatShot, MANNEQUIN_HEAD, SweatShot} from './Mannequin';
import {backOut, CTA, DATA, DROP_LAND, easeInOut, easeOut, GUESSES, HOOK, KG_COUNT, lin, LIME, MATCH_CUT, QUESTION, REVEAL, TWIST, VANISH, X_LEAD} from './story';

const W = 1080;
const H = 1920;
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** deterministic pseudo-random in [0,1) */
const rnd = (i: number) => {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const noise3 = (x: number, y: number, z: number) =>
  Math.sin(x * 5.1 + y * 1.7) * 0.5 + Math.sin(y * 6.3 + z * 2.9) * 0.3 + Math.sin(z * 7.7 + x * 3.3) * 0.2;

export type Beat = 'scale' | 'sweat' | 'roll' | 'muscle' | 'heat' | 'breath' | 'co2' | 'none';
export const beatAt = (t: number): Beat => {
  if (t < QUESTION[1] || t >= TWIST[0]) return 'scale';
  const g = GUESSES.find((x) => t >= x.at[0] && t < x.at[1]);
  if (g?.id === 'sweat') return 'sweat';
  if (g?.id === 'poop') return 'roll';
  if (g?.id === 'muscle') return 'muscle';
  if (g?.id === 'heat') return 'heat';
  if (t >= REVEAL[0] && t < MATCH_CUT) return 'breath';
  if (t >= MATCH_CUT && t < DATA[1]) return 'co2';
  return 'none';
};

// ── textures ──
const texCache = new Map<string, THREE.Texture>();
const canvasTex = (key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
  const ready = typeof document !== 'undefined' && document.fonts.check('800 40px "Poppins"');
  const k = `${key}|${ready ? 1 : 0}`;
  let tx = texCache.get(k);
  if (!tx) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    draw(c.getContext('2d')!);
    tx = new THREE.CanvasTexture(c);
    tx.colorSpace = THREE.SRGBColorSpace;
    tx.anisotropy = 8;
    texCache.set(k, tx);
  }
  return tx;
};
const lcdTex = (txt: string) =>
  canvasTex(`lcd:${txt}`, 512, 192, (g) => {
    g.fillStyle = '#0b1408';
    g.fillRect(0, 0, 512, 192);
    g.font = '800 118px "Poppins", sans-serif';
    g.textAlign = 'right';
    g.textBaseline = 'middle';
    g.shadowColor = LIME;
    g.shadowBlur = 24;
    g.fillStyle = '#b8ff6a';
    g.fillText(txt, 400, 104);
    g.font = '700 54px "Poppins", sans-serif';
    g.textAlign = 'left';
    g.fillText('kg', 410, 128);
  });
const tileTex = () =>
  canvasTex('tile', 512, 512, (g) => {
    g.fillStyle = '#16171a';
    g.fillRect(0, 0, 512, 512);
    g.strokeStyle = '#0a0a0b';
    g.lineWidth = 8;
    for (let i = 0; i <= 512; i += 256) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i, 512);
      g.stroke();
      g.beginPath();
      g.moveTo(0, i);
      g.lineTo(512, i);
      g.stroke();
    }
  });
const stripeTex = () =>
  canvasTex('fibre2', 64, 1024, (g) => {
    for (let y = 0; y < 1024; y += 6) {
      g.fillStyle = (y / 6) % 2 ? '#a8152a' : '#c8283c';
      g.fillRect(0, y, 64, 6);
    }
  });
/** spindle-shaped muscle fibre (thick middle, tapered ends) */
const fibreGeo = (() => {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 24; i++) {
    const y = -0.5 + i / 24;
    pts.push(new THREE.Vector2(0.012 + 0.05 * Math.pow(Math.sin(Math.PI * (i / 24)), 0.7), y));
  }
  return new THREE.LatheGeometry(pts, 24);
})();
const paperTex = () =>
  canvasTex('paper', 256, 1024, (g) => {
    g.fillStyle = '#f7f5f0';
    g.fillRect(0, 0, 256, 1024);
    g.fillStyle = 'rgba(0,0,0,0.12)';
    for (let y = 120; y < 1024; y += 220) for (let x = 6; x < 256; x += 16) g.fillRect(x, y, 8, 3);
    g.fillStyle = 'rgba(0,0,0,0.04)';
    for (let i = 0; i < 400; i++) g.fillRect((i * 97) % 256, (i * 211) % 1024, 3, 3);
  });
const puffTex = () =>
  canvasTex('puff', 128, 128, (g) => {
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,0.9)');
    gr.addColorStop(0.45, 'rgba(255,255,255,0.35)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
  });

// ── geometry ──
/** rounded, slightly lumpy box (the fat block, the scale) */
const roundedBox = (w: number, h: number, d: number, r: number, lump = 0) => {
  const geo = new THREE.BoxGeometry(w, h, d, 40, 28, 36);
  const p = geo.attributes.position as THREE.BufferAttribute;
  const inner = v3(w / 2 - r, h / 2 - r, d / 2 - r);
  const q = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    q.fromBufferAttribute(p, i);
    const c = v3(THREE.MathUtils.clamp(q.x, -inner.x, inner.x), THREE.MathUtils.clamp(q.y, -inner.y, inner.y), THREE.MathUtils.clamp(q.z, -inner.z, inner.z));
    const n = q.clone().sub(c);
    const len = n.length() || 1;
    n.divideScalar(len);
    const out = c.add(n.clone().multiplyScalar(r + lump * noise3(q.x * 2.2, q.y * 2.2, q.z * 2.2)));
    p.setXYZ(i, out.x, out.y, out.z);
  }
  geo.computeVertexNormals();
  return geo;
};

// ── materials ──
const M = {
  fat: new THREE.MeshPhysicalMaterial({color: '#f1bf3a', roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.12, sheen: 0.6, sheenColor: new THREE.Color('#fff1a8'), emissive: new THREE.Color('#6b4300'), emissiveIntensity: 0.18}),
  scaleTop: new THREE.MeshPhysicalMaterial({color: '#121315', roughness: 0.08, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.05}),
  scaleBase: new THREE.MeshStandardMaterial({color: '#d9dadc', roughness: 0.35, metalness: 0.6}),
  floor: new THREE.MeshStandardMaterial({color: '#5a5d63', roughness: 0.32, metalness: 0.05}),
  wall: new THREE.MeshStandardMaterial({color: '#3a3c40', roughness: 0.6}),
  paper: new THREE.MeshPhysicalMaterial({color: '#ffffff', roughness: 0.85, sheen: 0.4, side: THREE.DoubleSide}),
  core: new THREE.MeshStandardMaterial({color: '#a5753f', roughness: 0.9, side: THREE.DoubleSide}),
  chrome: new THREE.MeshStandardMaterial({color: '#e6e8ea', roughness: 0.12, metalness: 1}),
  fibre: new THREE.MeshPhysicalMaterial({color: '#ffffff', roughness: 0.38, clearcoat: 0.8, clearcoatRoughness: 0.25, transparent: true}),
  carbon: new THREE.MeshPhysicalMaterial({color: '#151515', roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05}),
  oxygen: new THREE.MeshPhysicalMaterial({color: '#e1262e', roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05}),
  bond: new THREE.MeshStandardMaterial({color: '#cfcfcf', roughness: 0.3, metalness: 0.4}),
};

// ── environment + camera ──
const Env: React.FC<{beat: Beat}> = ({beat}) => {
  const {gl, scene} = useThree();
  useLayoutEffect(() => {
    const pm = new THREE.PMREMGenerator(gl);
    const env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    return () => {
      env.dispose();
      pm.dispose();
    };
  }, [gl, scene]);
  // the thermal shot needs almost no ambient reflection, so its brightness (= heat) comes from the warm core light
  useLayoutEffect(() => {
    scene.environmentIntensity = beat === 'heat' ? 0.02 : 0.35;
  }, [scene, beat]);
  return null;
};
/** depth fog only for the molecules (fake depth of field) */
const FogFor: React.FC<{beat: Beat}> = ({beat}) => {
  const {scene} = useThree();
  useLayoutEffect(() => {
    scene.fog = beat === 'co2' ? new THREE.Fog(0x050505, 2.5, 7.5) : null;
  }, [scene, beat]);
  return null;
};
/** camera shake (decaying) after an impact at time a */
const shake = (t: number, a: number, amp: number) => {
  const u = t - a;
  if (u < 0 || u > 0.45) return v3(0, 0, 0);
  const d = amp * Math.exp(-u * 9);
  return v3(Math.sin(u * 90) * d, Math.sin(u * 71 + 1) * d, 0);
};
const CameraRig: React.FC<{t: number; beat: Beat}> = ({t, beat}) => {
  const {camera} = useThree();
  // also on every frame: the mannequin shots aim at his head, which is only known once he is posed
  const place = () => {
    const cam = camera as THREE.PerspectiveCamera;
    let pos = v3(0, 0.9, 2.5);
    let at = v3(0, 0.3, 0);
    let fov = 34;
    if (beat === 'scale') {
      // hook: locked + shake on the slam · question: slow push in · twist/CTA: back to the hook framing (loop)
      const push = easeInOut(lin(t, QUESTION[0], QUESTION[1])) * (t < TWIST[0] ? 1 : 1 - easeInOut(lin(t, TWIST[0], CTA[1] - 0.6)));
      pos = v3(0, 1.45 - 0.25 * push, 2.9 - 0.8 * push);
      at = v3(0, 0.22 - 0.05 * push, 0);
      fov = 40;
      pos.add(shake(t, DROP_LAND, 0.05));
    } else if (beat === 'roll') {
      const g = GUESSES[1];
      // three-quarter view: the roll's end (paper rings + cardboard core) faces the camera
      pos = v3(1.55 - 0.35 * lin(t, g.at[0], g.at[1]), 0.75, 2.5);
      at = v3(0, 0.05, 0);
      fov = 38;
      pos.add(shake(t, g.at[1] - X_LEAD, 0.04));
    } else if (beat === 'muscle') {
      const g = GUESSES[2];
      const u = lin(t, g.at[0], g.at[1]);
      pos = v3(Math.sin(u * 1.2) * 0.6, 0.1, 3.6 - 0.4 * u);
      at = v3(0, 0, 0);
      pos.add(shake(t, g.at[1] - X_LEAD, 0.05));
    } else if (beat === 'sweat') {
      // macro close-up on his right temple (the side facing the camera), slow push in
      const g = GUESSES[0];
      const u = lin(t, g.at[0], g.at[1]);
      const h = MANNEQUIN_HEAD;
      pos = h.clone().add(v3(-0.85 + 0.15 * u, 0.0, 0.38 - 0.06 * u));
      at = h.clone().add(v3(0, -0.05, 0.01));
      fov = 30;
      pos.add(shake(t, g.at[1] - X_LEAD, 0.01));
    } else if (beat === 'heat') {
      const g = GUESSES[3];
      const u = lin(t, g.at[0], g.at[1]);
      pos = v3(0, 1.0, 4.1 - 0.4 * u);
      at = v3(0, 0.95, 0);
      fov = 34;
      pos.add(shake(t, g.at[1] - X_LEAD, 0.04));
    } else if (beat === 'breath') {
      // side profile of the head and chest; drifts toward the cloud (the match cut goes into it)
      const u = lin(t, REVEAL[0], MATCH_CUT);
      const h = MANNEQUIN_HEAD;
      pos = h.clone().add(v3(-0.1 - 0.2 * u, -0.12, 1.75 - 0.45 * u));
      at = h.clone().add(v3(-0.08 - 0.14 * u, -0.2, 0));
      fov = 40;
    } else if (beat === 'co2') {
      const u = lin(t, MATCH_CUT, DATA[1]);
      pos = v3(0.1 * u, 0.1 * u, 3.0 - 0.5 * u);
      at = v3(0, 0.2, -1);
      fov = 40;
    }
    cam.fov = fov;
    cam.position.copy(pos);
    cam.lookAt(at);
    cam.updateProjectionMatrix();
  };
  useLayoutEffect(place);
  useFrame(place, -1);
  return null;
};

// ── HOOK: fat block slams on the scale, 10.0 kg, vanishes in a puff ──
const fatGeo = roundedBox(0.66, 0.42, 0.5, 0.11, 0.012);
const scaleGeo = roundedBox(0.95, 0.06, 0.95, 0.03);
const PUFFS = Array.from({length: 46}, (_, i) => ({dir: v3(rnd(i) - 0.5, rnd(i + 50) * 0.8 + 0.1, rnd(i + 99) - 0.5).normalize(), sp: 0.35 + 0.6 * rnd(i + 7), s: 0.12 + 0.2 * rnd(i + 13)}));
const ScaleScene: React.FC<{t: number}> = ({t}) => {
  const fallK = lin(t, 0, DROP_LAND);
  const restY = 0.06 + 0.21;
  const y = t < DROP_LAND ? 2.4 - (2.4 - restY) * fallK * fallK : restY;
  const sq = t >= DROP_LAND ? Math.exp(-(t - DROP_LAND) * 10) * Math.cos((t - DROP_LAND) * 38) : 0;
  const gone = t >= VANISH[0] && t < TWIST[0] + 99 ? easeOut(lin(t, VANISH[0], VANISH[0] + 0.16)) : 0;
  const vis = t < VANISH[0] + 0.16 && t < HOOK[1];
  const kg = t < KG_COUNT[0] ? 0 : t < VANISH[0] ? 10 * easeOut(lin(t, KG_COUNT[0], KG_COUNT[1])) : Math.max(0, 10 * (1 - easeOut(lin(t, VANISH[0] + 0.05, VANISH[1] + 0.1))));
  const shown = t >= HOOK[1] ? 0 : kg;
  const puff = lin(t, VANISH[0], VANISH[0] + 0.75);
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[8, 8]} />
        <primitive object={floorMat()} attach="material" />
      </mesh>
      <mesh position={[0, 1.5, -1.5]} receiveShadow>
        <planeGeometry args={[8, 4]} />
        <primitive object={wallMat()} attach="material" />
      </mesh>
      {/* scale */}
      <mesh geometry={scaleGeo} material={M.scaleTop} position={[0, 0.03, 0]} castShadow receiveShadow />
      <mesh position={[0, 0.006, 0]} material={M.scaleBase}>
        <boxGeometry args={[0.9, 0.012, 0.9]} />
      </mesh>
      <mesh position={[0, 0.0605, 0.36]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.3, 0.11]} />
        <meshBasicMaterial map={lcdTex(shown.toFixed(1))} toneMapped={false} />
      </mesh>
      {/* the fat block */}
      {vis ? (
        <mesh geometry={fatGeo} material={M.fat} position={[0, y - 0.21 * 0.18 * sq * 0, -0.04]} scale={[(1 + 0.1 * sq) * (1 - gone), (1 - 0.18 * sq) * (1 - gone), (1 + 0.1 * sq) * (1 - gone)]} rotation={[0, 0.25, 0]} castShadow />
      ) : null}
      {/* puff */}
      {puff > 0 && puff < 1
        ? PUFFS.map((p, i) => {
            const k = easeOut(puff);
            const pos = v3(0, restY, -0.04).add(p.dir.clone().multiplyScalar(p.sp * k * 0.7));
            return (
              <sprite key={i} position={pos} scale={[p.s * (0.6 + 1.6 * k), p.s * (0.6 + 1.6 * k), 1]}>
                <spriteMaterial map={puffTex()} transparent opacity={0.85 * (1 - puff)} depthWrite={false} color={i % 3 ? '#fff7d6' : '#ffe27a'} />
              </sprite>
            );
          })
        : null}
    </group>
  );
};
let floorM: THREE.MeshStandardMaterial | null = null;
const floorMat = () => {
  if (!floorM) {
    floorM = M.floor.clone();
    const tx = tileTex().clone();
    tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
    tx.repeat.set(8, 8);
    tx.needsUpdate = true;
    floorM.map = tx;
  }
  return floorM;
};
let wallM: THREE.MeshStandardMaterial | null = null;
const wallMat = () => {
  if (!wallM) {
    wallM = M.wall.clone();
    const tx = tileTex().clone();
    tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
    tx.repeat.set(8, 4);
    tx.needsUpdate = true;
    wallM.map = tx;
  }
  return wallM;
};

// ── POOPED OUT?: a toilet roll spinning, the sheet unrolling ──
const RollScene: React.FC<{t: number}> = ({t}) => {
  const g = GUESSES[1];
  const u = t - g.at[0];
  const spin = u * 9 + 3 * u * u;
  const len = 0.2 + 0.75 * easeOut(lin(t, g.at[0], g.at[1] - 0.4));
  const paperMat = useMemo(() => {
    const m = M.paper.clone();
    const tx = paperTex().clone();
    tx.wrapT = THREE.RepeatWrapping;
    tx.needsUpdate = true;
    m.map = tx;
    return m;
  }, []);
  if (paperMat.map) paperMat.map.offset.y = -spin * 0.06;
  return (
    <group position={[0, 0.35, 0]}>
      <mesh position={[0, 0, -0.5]}>
        <planeGeometry args={[6, 6]} />
        <primitive object={wallMat()} attach="material" />
      </mesh>
      {/* holder */}
      <mesh material={M.chrome} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.035, 0.035, 0.78, 24]} />
      </mesh>
      <group rotation={[spin, 0, 0]}>
        <mesh material={M.paper} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.36, 0.36, 0.5, 64, 1, true]} />
        </mesh>
        {/* roll ends: paper rings + the cardboard core */}
        {[-1, 1].map((s) => (
          <group key={s}>
            <mesh position={[s * 0.25, 0, 0]} rotation={[0, Math.PI / 2, 0]} material={M.paper}>
              <ringGeometry args={[0.1, 0.36, 64]} />
            </mesh>
            <mesh position={[s * 0.25, 0, 0]} rotation={[0, Math.PI / 2, 0]} material={M.core}>
              <ringGeometry args={[0.085, 0.1, 48]} />
            </mesh>
          </group>
        ))}
        <mesh material={M.core} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.1, 0.1, 0.5, 48, 1, true]} />
        </mesh>
      </group>
      {/* the hanging sheet, waving */}
      <mesh position={[0, -len / 2, 0.36]} rotation={[0.08 * Math.sin(u * 7), 0, 0.03 * Math.sin(u * 5)]} material={paperMat}>
        <planeGeometry args={[0.5, len, 1, 8]} />
      </mesh>
    </group>
  );
};

// ── TURNED INTO MUSCLE?: a fat blob morphs into red muscle fibres, then cracks ──
// indexed (shared vertices) so the normals are smooth, not faceted
const blobGeo = mergeVertices(new THREE.IcosahedronGeometry(0.55, 12).deleteAttribute('normal').deleteAttribute('uv'));
const blobBase = (blobGeo.attributes.position.array as Float32Array).slice();
const FIBRES = (() => {
  const out: {x: number; z: number}[] = [{x: 0, z: 0}];
  for (let ring = 1; ring <= 2; ring++) for (let k = 0; k < 6 * ring; k++) {
    const a = (k / (6 * ring)) * Math.PI * 2;
    out.push({x: Math.cos(a) * 0.105 * ring, z: Math.sin(a) * 0.105 * ring});
  }
  return out;
})();
const MuscleScene: React.FC<{t: number}> = ({t}) => {
  const g = GUESSES[2];
  const u = t - g.at[0];
  const crack = t - (g.at[1] - X_LEAD - 0.1);
  const morph = easeInOut(lin(u, 0.45, 1.25));
  // wobble the blob
  const p = blobGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = blobBase[i * 3];
    const y = blobBase[i * 3 + 1];
    const z = blobBase[i * 3 + 2];
    const n = 1 + 0.09 * noise3(x * 2 + u * 1.3, y * 2 - u, z * 2 + u * 0.7);
    p.setXYZ(i, x * n, y * n * (1 + 0.6 * morph), z * n);
  }
  p.needsUpdate = true;
  blobGeo.computeVertexNormals();
  const fibreMat = useMemo(() => {
    const m = M.fibre.clone();
    m.map = stripeTex();
    return m;
  }, []);
  const grey = Math.min(1, Math.max(0, crack * 3));
  fibreMat.color.set('#ffffff').lerp(new THREE.Color('#5a5a5a'), grey * 0.7);
  return (
    <group rotation={[0, 0.4 + 0.25 * u, 0.12]}>
      {morph < 1 ? (
        <mesh geometry={blobGeo} scale={1 - morph} material={M.fat} />
      ) : null}
      {FIBRES.map((f, i) => {
        const grow = easeOut(lin(u, 0.55 + 0.03 * i, 1.35 + 0.03 * i));
        if (grow <= 0) return null;
        // crack: the bundle snaps in the middle, both halves tilt apart and drop
        return [-1, 1].map((s) => {
          const c = Math.max(0, crack);
          const off = s * (0.04 + 0.5 * c * c + 0.05 * rnd(i + s));
          const tilt = s * c * (0.6 + 0.6 * rnd(i * 3 + s)) * (f.x >= 0 ? 1 : -1);
          return (
            <mesh key={`${i}${s}`} geometry={fibreGeo} material={fibreMat} position={[f.x + tilt * 0.15, s * 0.36 * grow + off - 0.8 * c * c, f.z]} rotation={[0, 0, tilt]} scale={[1, 0.72 * grow, 1]} />
          );
        });
      })}
    </group>
  );
};

// ── REVEAL: CO2 molecules drifting out of the breath cloud ──
const MOLS = Array.from({length: 13}, (_, i) => ({
  start: v3(-0.05 + 0.9 * (rnd(i) - 0.5), -0.6 + 0.5 * rnd(i + 3), 0.6 * rnd(i + 5) - 0.2),
  vel: v3(-0.9 + 1.9 * rnd(i + 11), 0.05 + 0.25 * rnd(i + 17), -0.5 - 2.4 * rnd(i + 23)),
  delay: 0.12 * i,
  spin: v3(rnd(i + 31) - 0.5, rnd(i + 37) - 0.5, rnd(i + 41) - 0.5).multiplyScalar(2.4),
}));
const Molecule: React.FC<{pos: THREE.Vector3; rot: THREE.Euler; s: number}> = ({pos, rot, s}) => (
  <group position={pos} rotation={rot} scale={s}>
    <mesh material={M.carbon}>
      <sphereGeometry args={[0.16, 48, 32]} />
    </mesh>
    {[-1, 1].map((k) => (
      <group key={k}>
        <mesh material={M.oxygen} position={[k * 0.3, 0, 0]}>
          <sphereGeometry args={[0.14, 48, 32]} />
        </mesh>
        {/* double bond */}
        {[-0.035, 0.035].map((dz) => (
          <mesh key={dz} material={M.bond} position={[k * 0.15, 0, dz]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.018, 0.018, 0.16, 12]} />
          </mesh>
        ))}
      </group>
    ))}
  </group>
);
const CLOUD = Array.from({length: 40}, (_, i) => ({p: v3(-0.4 + 0.9 * rnd(i + 61), -0.7 + 0.6 * rnd(i + 67), 0.3 * rnd(i + 71)), s: 0.35 + 0.5 * rnd(i + 73)}));
const Co2Scene: React.FC<{t: number}> = ({t}) => {
  const u = t - MATCH_CUT + 0.25;
  const cloud = 1 - easeOut(lin(u, 0.1, 1.4));
  return (
    <group>
      {cloud > 0
        ? CLOUD.map((c, i) => (
            <sprite key={i} position={c.p.clone().add(v3(0.3 * u, 0.15 * u, 0))} scale={[c.s * (1 + u), c.s * (1 + u), 1]}>
              <spriteMaterial map={puffTex()} transparent opacity={0.55 * cloud} depthWrite={false} />
            </sprite>
          ))
        : null}
      {MOLS.map((m, i) => {
        const k = Math.max(0, u - m.delay);
        const grow = easeOut(lin(k, 0, 0.35));
        if (grow <= 0) return null;
        const pos = m.start.clone().add(m.vel.clone().multiplyScalar(k * 0.75));
        return <Molecule key={i} pos={pos} rot={new THREE.Euler(m.spin.x * k, m.spin.y * k, m.spin.z * k)} s={backOut(grow) * 0.5} />;
      })}
    </group>
  );
};

const Lights: React.FC<{beat: Beat}> = ({beat}) =>
  beat === 'breath' ? (
    <>
      {/* cold night: blue key, faint fill */}
      <ambientLight intensity={0.08} color="#9fbfff" />
      <spotLight position={[-1.8, 2.6, 1.4]} angle={0.6} penumbra={0.9} intensity={26} color="#a9c8ff" />
      <directionalLight position={[1.5, 2, -2]} intensity={1.6} color="#7fa8ff" />
    </>
  ) : beat === 'heat' ? (
    <>
      {/* even frontal light: the torso reads brightest (= hottest) after the false-colour filter */}
      <ambientLight intensity={0.02} />
      <directionalLight position={[0, 1.4, 4]} intensity={0.35} />
      {/* warm core: head and chest read hottest, hands and feet coolest */}
      <pointLight position={[0, 1.3, 0.7]} intensity={3.2} distance={1.7} decay={2} />
    </>
  ) : (
  <>
    <ambientLight intensity={0.12} />
    <spotLight position={[-1.6, 3.2, 2.2]} angle={0.55} penumbra={0.8} intensity={beat === 'scale' ? 38 : 30} color="#fff4e6" castShadow shadow-mapSize-width={2048} shadow-mapSize-height={2048} shadow-bias={-0.0004} />
    {/* lime rim from behind */}
    <directionalLight position={[2, 1.4, -2.5]} intensity={2.2} color={LIME} />
    <directionalLight position={[-2, 0.5, -2]} intensity={0.8} color="#7fb0ff" />
  </>
  );

export const Scene3D: React.FC<{t: number}> = ({t}) => {
  const beat = beatAt(t);
  if (beat === 'none') return null;
  return (
    <ThreeCanvas
      width={W}
      height={H}
      style={{position: 'absolute', inset: 0}}
      shadows
      gl={{antialias: true, alpha: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.0, preserveDrawingBuffer: true}}
      camera={{fov: 34, position: [0, 0.9, 2.5], near: 0.05, far: 60}}
      onCreated={({gl}) => {
        gl.setClearColor(0x000000, 0);
        gl.shadowMap.enabled = true;
        gl.shadowMap.type = THREE.PCFSoftShadowMap;
      }}
    >
      <Env beat={beat} />
      <FogFor beat={beat} />
      <CameraRig t={t} beat={beat} />
      <Lights beat={beat} />
      {beat === 'scale' ? <ScaleScene t={t} /> : null}
      {beat === 'sweat' ? <SweatShot t={t} /> : null}
      {beat === 'heat' ? <HeatShot t={t} /> : null}
      {beat === 'breath' ? <BreathShot t={t} /> : null}
      {beat === 'roll' ? <RollScene t={t} /> : null}
      {beat === 'muscle' ? <MuscleScene t={t} /> : null}
      {beat === 'co2' ? <Co2Scene t={t} /> : null}
    </ThreeCanvas>
  );
};
