import React, {useMemo} from 'react';
import * as THREE from 'three';
import {createFatCellMaterial, createGlowMaterial} from './materials';
import {rng} from './timeline';

/**
 * Microscopic world: adipocytes, capillaries with red blood cells, molecules
 * (triglyceride, fatty acids, CO₂, H₂O), hormones and a mitochondrion.
 * Every component is a pure function of props + time → deterministic.
 */

export type Cell = {pos: [number, number, number]; r: number; seed: number};

/** Deterministic relaxed packing of cells inside a box. */
export const packCells = (count: number, box: [number, number, number], rMin: number, rMax: number, seed = 1, keepOut?: (p: THREE.Vector3) => boolean): Cell[] => {
  const r = rng(seed);
  const cells: Cell[] = [];
  let tries = 0;
  while (cells.length < count && tries < count * 200) {
    tries++;
    const rad = rMin + (rMax - rMin) * r();
    const p = new THREE.Vector3((r() - 0.5) * box[0], (r() - 0.5) * box[1], (r() - 0.5) * box[2]);
    if (keepOut && keepOut(p)) continue;
    // allow slight overlap → polyhedral "pressed" cell boundaries like real tissue
    if (cells.some((c) => p.distanceTo(new THREE.Vector3(...c.pos)) < (c.r + rad) * 0.86)) continue;
    cells.push({pos: [p.x, p.y, p.z], r: rad, seed: r()});
  }
  return cells;
};

const tmpM = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion();
const tmpS = new THREE.Vector3();
const tmpP = new THREE.Vector3();

/** Instanced adipocytes with lipid shading + nuclei. `scaleOf` shrinks cells over time. */
export const FatCells: React.FC<{
  cells: Cell[];
  time: number;
  burn?: number;
  scaleOf?: (i: number, c: Cell) => number;
  nuclei?: boolean;
}> = ({cells, time, burn = 0, scaleOf, nuclei = true}) => {
  const mat = useMemo(() => createFatCellMaterial(), []);
  const {mesh, nucleusMesh} = useMemo(() => {
    const geo = new THREE.SphereGeometry(1, 56, 40);
    geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(cells.map((c) => c.seed)), 1));
    geo.setAttribute('aBurn', new THREE.InstancedBufferAttribute(new Float32Array(cells.map((c) => c.seed)), 1));
    const mesh = new THREE.InstancedMesh(geo, mat, cells.length);
    mesh.frustumCulled = false;
    const nucleusMesh = new THREE.InstancedMesh(
      new THREE.SphereGeometry(1, 20, 14),
      new THREE.MeshStandardMaterial({color: '#5b3a8c', roughness: 0.4, emissive: '#2a1450', emissiveIntensity: 0.6}),
      cells.length,
    );
    nucleusMesh.frustumCulled = false;
    return {mesh, nucleusMesh};
  }, [cells, mat]);
  mat.uniforms.uTime.value = time;
  mat.uniforms.uBurn.value = burn;
  cells.forEach((c, i) => {
    const s = c.r * (scaleOf ? scaleOf(i, c) : 1);
    tmpM.compose(tmpP.set(...c.pos), tmpQ.identity(), tmpS.set(s, s, s));
    mesh.setMatrixAt(i, tmpM);
    // nucleus squeezed against the membrane (typical of white adipocytes)
    const a = c.seed * Math.PI * 2;
    tmpP.set(c.pos[0] + Math.cos(a) * s * 0.93, c.pos[1] + Math.sin(a * 1.7) * s * 0.35, c.pos[2] + Math.sin(a) * s * 0.93);
    tmpM.compose(tmpP, tmpQ.setFromEuler(new THREE.Euler(0, a, 0.3)), tmpS.set(s * 0.12, s * 0.2, s * 0.05));
    nucleusMesh.setMatrixAt(i, tmpM);
  });
  mesh.instanceMatrix.needsUpdate = true;
  nucleusMesh.instanceMatrix.needsUpdate = true;
  return (
    <>
      <primitive object={mesh} />
      {nuclei ? <primitive object={nucleusMesh} /> : null}
    </>
  );
};

/** Translucent cell membrane (fresnel shell). */
export const Membrane: React.FC<{radius: number; position?: [number, number, number]; color?: string; opacity?: number}> = ({radius, position = [0, 0, 0], color = '#ffe2a6', opacity = 1}) => {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {uColor: {value: new THREE.Color(color)}, uOpacity: {value: 1}},
        vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vec4 wp = modelMatrix*vec4(position,1.0); vN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition-wp.xyz); gl_Position = projectionMatrix*viewMatrix*wp; }`,
        fragmentShader: `varying vec3 vN; varying vec3 vV; uniform vec3 uColor; uniform float uOpacity;
          void main(){ float f = pow(1.0-abs(dot(normalize(vN), vV)), 3.0); float a = uOpacity*(0.04 + f*0.9); gl_FragColor = vec4(uColor*a, a); }`,
      }),
    [color],
  );
  mat.uniforms.uOpacity.value = opacity;
  return (
    <mesh position={position} scale={radius} material={mat}>
      <sphereGeometry args={[1, 64, 48]} />
    </mesh>
  );
};

/** Blood vessel with flowing red blood cells. */
export const Capillary: React.FC<{points: [number, number, number][]; radius: number; time: number; cells?: number; speed?: number; opacity?: number}> = ({
  points,
  radius,
  time,
  cells = 60,
  speed = 0.05,
  opacity = 1,
}) => {
  const {curve, tube, rbc, seeds, wallMat} = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    const tube = new THREE.TubeGeometry(curve, 160, radius, 40, false);
    // biconcave disc profile
    const prof: THREE.Vector2[] = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      const x = t * 1;
      const y = 0.18 + 0.22 * Math.sin(t * Math.PI) * (t > 0.5 ? 1 : 0.6) - 0.12 * (1 - t) * (1 - t);
      prof.push(new THREE.Vector2(x, Math.max(0.02, y * Math.sqrt(1 - t * t * 0.999))));
    }
    const half = new THREE.LatheGeometry(prof, 32);
    const disc = new THREE.InstancedMesh(half, new THREE.MeshPhysicalMaterial({color: '#c4122f', roughness: 0.35, clearcoat: 0.6, sheen: 1, sheenColor: new THREE.Color('#ff6a7a'), side: THREE.DoubleSide}), cells * 2);
    disc.frustumCulled = false;
    const r = rng(42);
    const seeds = Array.from({length: cells}, () => [r(), r(), r(), r()]);
    const wallMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {uOpacity: {value: 1}},
      vertexShader: `varying vec3 vN; varying vec3 vV; varying vec2 vUv; void main(){ vUv = uv; vec4 wp = modelMatrix*vec4(position,1.0); vN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition-wp.xyz); gl_Position = projectionMatrix*viewMatrix*wp; }`,
      fragmentShader: `varying vec3 vN; varying vec3 vV; varying vec2 vUv; uniform float uOpacity;
        void main(){ float f = pow(1.0-abs(dot(normalize(vN), vV)), 2.0); float cells = 0.5+0.5*sin(vUv.x*220.0)*sin(vUv.y*30.0);
          vec3 c = mix(vec3(0.55,0.04,0.1), vec3(1.0,0.45,0.5), f) * (0.25 + f*0.9 + cells*0.08); float a = uOpacity*(0.12 + f*0.6); gl_FragColor = vec4(c*a, a); }`,
    });
    return {curve, tube, rbc: disc, seeds, wallMat};
  }, [points, radius, cells]);
  wallMat.uniforms.uOpacity.value = opacity;
  const up = new THREE.Vector3(0, 1, 0);
  seeds.forEach((s, i) => {
    const t = (s[0] + time * speed * (0.8 + s[1] * 0.4)) % 1;
    const p = curve.getPointAt(t);
    const tan = curve.getTangentAt(t);
    const n = new THREE.Vector3().crossVectors(tan, up).normalize();
    const b = new THREE.Vector3().crossVectors(tan, n).normalize();
    const ang = s[2] * Math.PI * 2;
    const off = s[3] * radius * 0.55;
    p.addScaledVector(n, Math.cos(ang) * off).addScaledVector(b, Math.sin(ang) * off);
    const rot = new THREE.Quaternion().setFromEuler(new THREE.Euler(time * (s[1] - 0.5) * 2 + s[2] * 6, time * 0.7 + s[0] * 6, s[3] * 3));
    const sc = radius * 0.32;
    tmpM.compose(p, rot, tmpS.set(sc, sc, sc));
    rbc.setMatrixAt(i * 2, tmpM);
    // mirrored half (lathe is one-sided in y): flip y
    tmpM.compose(p, rot, tmpS.set(sc, -sc, sc));
    rbc.setMatrixAt(i * 2 + 1, tmpM);
  });
  rbc.instanceMatrix.needsUpdate = true;
  return (
    <group>
      <mesh geometry={tube} material={wallMat} />
      <primitive object={rbc} />
    </group>
  );
};

// ---------------------------------------------------------------------------
// Molecules (stylised ball-and-stick)
// ---------------------------------------------------------------------------
const atomColors: Record<string, string> = {C: '#2b3330', O: '#ff3b4e', H: '#e9f5ef', N: '#4f7cff'};
const atomGeo = new THREE.SphereGeometry(1, 24, 16);
const bondGeo = new THREE.CylinderGeometry(1, 1, 1, 12);
const atomMats: Record<string, THREE.Material> = {};
const atomMat = (el: string, glow?: string) => {
  const key = el + (glow ?? '');
  if (!atomMats[key]) {
    atomMats[key] = new THREE.MeshPhysicalMaterial({
      color: atomColors[el] ?? '#888',
      roughness: 0.25,
      metalness: 0.1,
      clearcoat: 1,
      emissive: glow ?? (el === 'C' ? '#0b2a1a' : '#000000'),
      emissiveIntensity: glow ? 0.8 : 0.4,
    });
  }
  return atomMats[key];
};
const bondMat = new THREE.MeshStandardMaterial({color: '#9fb5aa', roughness: 0.4, metalness: 0.3});

export type Atom = {el: string; p: [number, number, number]};
export type MoleculeDef = {atoms: Atom[]; bonds: [number, number][]};

export const Molecule: React.FC<{def: MoleculeDef; position?: [number, number, number]; rotation?: [number, number, number]; scale?: number; glow?: string; opacity?: number}> = ({
  def,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
  glow,
}) => {
  const bonds = useMemo(
    () =>
      def.bonds.map(([a, b]) => {
        const pa = new THREE.Vector3(...def.atoms[a].p);
        const pb = new THREE.Vector3(...def.atoms[b].p);
        const mid = pa.clone().add(pb).multiplyScalar(0.5);
        const dir = pb.clone().sub(pa);
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
        return {mid, q, len: dir.length()};
      }),
    [def],
  );
  return (
    <group position={position} rotation={rotation} scale={scale}>
      {def.atoms.map((a, i) => (
        <mesh key={i} geometry={atomGeo} material={atomMat(a.el, glow)} position={a.p} scale={a.el === 'H' ? 0.045 : a.el === 'O' ? 0.075 : 0.068} />
      ))}
      {bonds.map((b, i) => (
        <mesh key={i} geometry={bondGeo} material={bondMat} position={b.mid} quaternion={b.q} scale={[0.02, b.len, 0.02]} />
      ))}
    </group>
  );
};

/** Saturated fatty-acid chain (zig-zag carbons + carboxyl head). */
export const fattyAcid = (carbons = 16, step = 0.22): MoleculeDef => {
  const atoms: Atom[] = [];
  const bonds: [number, number][] = [];
  for (let i = 0; i < carbons; i++) {
    atoms.push({el: 'C', p: [i * step * 0.87, i % 2 ? 0.12 : -0.0, 0]});
    if (i) bonds.push([i - 1, i]);
  }
  // carboxyl group at C1 (left end)
  atoms.push({el: 'O', p: [-0.17, 0.16, 0]});
  bonds.push([0, atoms.length - 1]);
  atoms.push({el: 'O', p: [-0.17, -0.16, 0.05]});
  bonds.push([0, atoms.length - 1]);
  return {atoms, bonds};
};

/** Glycerol backbone (3 carbons, 3 oxygens). */
export const glycerol = (): MoleculeDef => ({
  atoms: [
    {el: 'C', p: [0, 0.4, 0]},
    {el: 'C', p: [0.05, 0, 0]},
    {el: 'C', p: [0, -0.4, 0]},
    {el: 'O', p: [-0.22, 0.48, 0]},
    {el: 'O', p: [-0.2, 0.05, 0.08]},
    {el: 'O', p: [-0.22, -0.48, 0]},
  ],
  bonds: [[0, 1], [1, 2], [0, 3], [1, 4], [2, 5]],
});

export const co2 = (): MoleculeDef => ({atoms: [{el: 'O', p: [-0.24, 0, 0]}, {el: 'C', p: [0, 0, 0]}, {el: 'O', p: [0.24, 0, 0]}], bonds: [[0, 1], [1, 2]]});
export const h2o = (): MoleculeDef => ({atoms: [{el: 'O', p: [0, 0, 0]}, {el: 'H', p: [-0.15, -0.12, 0]}, {el: 'H', p: [0.15, -0.12, 0]}], bonds: [[0, 1], [0, 2]]});

/** Glowing particle swarm along arbitrary paths. pathOf(i, t) → position (null = hidden). */
export const Particles: React.FC<{count: number; size: number; color: string; pathOf: (i: number) => [number, number, number] | null; opacity?: number}> = ({count, size, color, pathOf, opacity = 1}) => {
  const {mesh, halo} = useMemo(() => {
    const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), createGlowMaterial(color, 1), count);
    const halo = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), createGlowMaterial(color, 0.18), count);
    mesh.frustumCulled = halo.frustumCulled = false;
    return {mesh, halo};
  }, [count, color]);
  (mesh.material as THREE.MeshBasicMaterial).opacity = opacity;
  (halo.material as THREE.MeshBasicMaterial).opacity = 0.18 * opacity;
  for (let i = 0; i < count; i++) {
    const p = pathOf(i);
    const s = p ? size : 0;
    tmpM.compose(tmpP.set(...(p ?? [0, -99, 0])), tmpQ.identity(), tmpS.set(s, s, s));
    mesh.setMatrixAt(i, tmpM);
    tmpM.compose(tmpP, tmpQ, tmpS.set(s * 2.6, s * 2.6, s * 2.6));
    halo.setMatrixAt(i, tmpM);
  }
  mesh.instanceMatrix.needsUpdate = true;
  halo.instanceMatrix.needsUpdate = true;
  return (
    <>
      <primitive object={mesh} />
      <primitive object={halo} />
    </>
  );
};

/** Cut-away mitochondrion: double membrane shell + folded cristae. */
export const Mitochondrion: React.FC<{time: number; activity: number; scale?: number; position?: [number, number, number]; rotation?: [number, number, number]}> = ({
  time,
  activity,
  scale = 1,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
}) => {
  const {outer, inner, cristae, outerMat, innerMat, cristaeMat} = useMemo(() => {
    // capsule profile for lathe (cut open: half revolution)
    const prof = (R: number, L: number) => {
      const pts: THREE.Vector2[] = [];
      for (let i = 0; i <= 24; i++) {
        const a = -Math.PI / 2 + (i / 24) * (Math.PI / 2);
        pts.push(new THREE.Vector2(Math.cos(a) * R, -L + Math.sin(a) * R));
      }
      for (let i = 0; i <= 24; i++) {
        const a = (i / 24) * (Math.PI / 2);
        pts.push(new THREE.Vector2(Math.cos(a) * R, L + Math.sin(a) * R));
      }
      return pts;
    };
    const outer = new THREE.LatheGeometry(prof(1, 1.6), 64, 0, Math.PI * 1.25);
    const inner = new THREE.LatheGeometry(prof(0.88, 1.5), 64, 0, Math.PI * 1.25);
    // cristae: wavy folded plates across the long axis
    const plate = new THREE.RingGeometry(0.12, 0.82, 48, 8, -Math.PI * 0.42, Math.PI * 0.84); // fold reaching in from one wall
    const pos = plate.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i);
      pos.setX(i, x + 0.12); // anchor the fold to the membrane wall
      pos.setZ(i, Math.sin(y * 11 + x * 4) * 0.05);
    }
    plate.computeVertexNormals();
    const outerMat = new THREE.MeshPhysicalMaterial({color: '#a8401c', roughness: 0.45, clearcoat: 0.5, clearcoatRoughness: 0.3, side: THREE.DoubleSide, emissive: '#1e0602', emissiveIntensity: 0.4, sheen: 0.6, sheenColor: new THREE.Color('#ff8a5a')});
    const innerMat = new THREE.MeshPhysicalMaterial({color: '#4a1c08', roughness: 0.6, side: THREE.DoubleSide, emissive: '#120500', emissiveIntensity: 0.3});
    const cristaeMat = new THREE.MeshStandardMaterial({color: '#b0602a', roughness: 0.5, side: THREE.DoubleSide, emissive: '#35ff8c', emissiveIntensity: 0});
    return {outer, inner, cristae: plate, outerMat, innerMat, cristaeMat};
  }, []);
  cristaeMat.emissiveIntensity = activity * (0.18 + 0.08 * Math.sin(time * 6));
  const plates = 12;
  return (
    <group position={position} rotation={rotation} scale={scale}>
      <mesh geometry={outer} material={outerMat} />
      <mesh geometry={inner} material={innerMat} />
      {Array.from({length: plates}, (_, i) => {
        const y = -1.9 + (i + 0.5) * (3.8 / plates);
        const w = Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, Math.abs(y) - 1.4) / 0.9, 2)));
        return <mesh key={i} geometry={cristae} material={cristaeMat} position={[0, y, 0]} rotation={[Math.PI / 2, 0, i % 2 ? Math.PI : 0]} scale={[w, w, 1]} />;
      })}
    </group>
  );
};
