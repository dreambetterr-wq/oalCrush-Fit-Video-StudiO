/**
 * Reel 06 — PROTEIN's measured meal: "turkey, sweet potato & fried egg" on a 28 cm dinner plate.
 * The nutrition label is COMPUTED from this recipe (approximate USDA values), never typed in.
 */
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

/** per 100 g: protein (g), energy (kcal) */
export const RECIPE = [
  {item: 'Turkey breast, roasted (meat only)', g: 82, p: 30.1, kcal: 147},
  {item: 'Egg, large, whole', g: 50, p: 12.6, kcal: 143},
  {item: 'Sweet potato, baked in skin', g: 148, p: 2.0, kcal: 90},
  {item: 'Olive oil (roasting + frying)', g: 9, p: 0, kcal: 884},
] as const;
export const MEAL = RECIPE.reduce((a, r) => ({g: a.g + r.g, p: a.p + (r.p * r.g) / 100, kcal: a.kcal + (r.kcal * r.g) / 100}), {g: 0, p: 0, kcal: 0});
/** "34g protein · 405 kcal" */
export const NUTRITION_LABEL = `${Math.round(MEAL.p)}g protein · ${Math.round(MEAL.kcal)} kcal`;
/** food weight shown on the (tared) kitchen scale */
export const MEAL_GRAMS = Math.round(MEAL.g);

export const PLATE_R = 0.14;

const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** vertex colours: base colour, browned toward the edges/corners of a box of half-size h */
const browned = (geo: THREE.BufferGeometry, base: string, edge: string, h: THREE.Vector3, k = 1) => {
  const P = geo.getAttribute('position') as THREE.BufferAttribute;
  const a = new THREE.Color(base);
  const b = new THREE.Color(edge);
  const c = new THREE.Color();
  const col = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) {
    const ex = Math.abs(P.getX(i)) / h.x;
    const ey = Math.abs(P.getY(i)) / h.y;
    const ez = Math.abs(P.getZ(i)) / h.z;
    // how many faces this point is close to the edge of → crust
    const e = Math.min(1, (Math.max(0, ex - 0.6) + Math.max(0, ey - 0.6) + Math.max(0, ez - 0.6)) * 1.4 * k);
    c.copy(a).lerp(b, e);
    col.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
};

const usePlateKit = () =>
  useMemo(() => {
    // dinner plate: flat well, rising rim. Top and underside are separate lathes so each keeps
    // its own normals (a closed profile averages them at the rim → a black underside)
    const top = new THREE.LatheGeometry([[0.0, 0.007], [0.088, 0.007], [0.118, 0.013], [0.138, 0.02], [0.141, 0.018]].map(([r, y]) => new THREE.Vector2(r, y)), 72);
    const bot = new THREE.LatheGeometry([[0.141, 0.018], [0.121, 0.009], [0.092, 0.003], [0.086, 0.0], [0.0, 0.0]].map(([r, y]) => new THREE.Vector2(r, y)), 72);
    top.computeVertexNormals();
    bot.computeVertexNormals();
    const plate = [top, bot];
    // roasted sweet potato cubes (2 cm), dark caramelised edges
    const cube = (i: number) => {
      const s = 0.019 + 0.004 * hash(i);
      const g = new RoundedBoxGeometry(s, s * (0.85 + 0.2 * hash(i + 3)), s * (0.9 + 0.2 * hash(i + 5)), 2, 0.0035);
      return browned(g, '#f39232', '#b9561a', new THREE.Vector3(s / 2, s / 2, s / 2), 0.7);
    };
    const cubes = [0, 1, 2, 3, 4].map(cube);
    // turkey breast slices: pale inside, golden-brown crust on the rim
    const slice = new RoundedBoxGeometry(0.062, 0.008, 0.036, 2, 0.003);
    browned(slice, '#f1dfc3', '#c08a4e', new THREE.Vector3(0.031, 0.004, 0.018), 1.1);
    // fried egg: irregular white with a lightly browned frilly edge, glossy yolk dome
    const sh = new THREE.Shape();
    const N = 40;
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2;
      const r = 0.046 + 0.006 * Math.sin(a * 3 + 1) + 0.004 * Math.sin(a * 7 + 2) + 0.002 * Math.sin(a * 13);
      const x = Math.cos(a) * r * 1.08;
      const y = Math.sin(a) * r * 0.92;
      if (i === 0) sh.moveTo(x, y);
      else sh.lineTo(x, y);
    }
    const white = new THREE.ExtrudeGeometry(sh, {depth: 0.003, bevelEnabled: true, bevelThickness: 0.0025, bevelSize: 0.004, bevelSegments: 3, curveSegments: 40});
    white.rotateX(-Math.PI / 2);
    {
      const P = white.getAttribute('position') as THREE.BufferAttribute;
      const col = new Float32Array(P.count * 3);
      const a = new THREE.Color('#fbfaf5');
      const b = new THREE.Color('#d9b27a');
      const c = new THREE.Color();
      for (let i = 0; i < P.count; i++) {
        const r = Math.hypot(P.getX(i), P.getZ(i));
        c.copy(a).lerp(b, Math.min(1, Math.max(0, (r - 0.04) / 0.012)) * 0.8);
        col.set([c.r, c.g, c.b], i * 3);
      }
      white.setAttribute('color', new THREE.BufferAttribute(col, 3));
    }
    const leaf = new THREE.SphereGeometry(0.006, 10, 6);
    leaf.scale(1.3, 0.25, 0.8);
    const mats = {
      plate: new THREE.MeshStandardMaterial({color: '#fbfbf8', roughness: 0.22, metalness: 0.0, side: THREE.DoubleSide}),
      food: new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.62}),
      white: new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.35}),
      yolk: new THREE.MeshStandardMaterial({color: '#ffad0a', roughness: 0.18}),
      herb: new THREE.MeshStandardMaterial({color: '#3f8f2e', roughness: 0.7}),
    };
    // layout (plate local: +y up, +z toward the camera, +x to the plate's right)
    const potatoes: {p: [number, number, number]; r: [number, number, number]; g: number}[] = [];
    for (let i = 0; i < 16; i++) {
      const a = -0.9 + hash(i + 21) * 2.2;
      const rr = 0.025 + 0.06 * Math.sqrt(hash(i + 31));
      const x = 0.012 + Math.cos(a) * rr;
      const z = Math.sin(a) * rr * 0.9;
      const pile = Math.max(0, 1 - Math.hypot(x - 0.03, z) / 0.07);
      potatoes.push({p: [x, 0.017 + 0.014 * pile * hash(i + 41), z], r: [hash(i + 51) * 1.2, hash(i + 61) * 6, hash(i + 71) * 1.2], g: i % 5});
    }
    const slices: {p: [number, number, number]; ry: number; rz: number}[] = [0, 1, 2, 3].map((i) => ({p: [-0.075 + i * 0.004, 0.012 + i * 0.004, -0.06 + i * 0.036], ry: 1.25 - i * 0.28, rz: -0.18 + 0.03 * i}));
    const herbs = [0, 1, 2, 3, 4, 5].map((i) => ({p: [-0.02 + 0.08 * hash(i + 81), 0.036 + 0.006 * hash(i + 85), -0.05 + 0.1 * hash(i + 91)] as [number, number, number], ry: hash(i + 95) * 6}));
    return {plate, cubes, slice, white, leaf, mats, potatoes, slices, herbs};
  }, []);

export type FoodFrame = {pos: THREE.Vector3; quat: THREE.Quaternion; o: number} | undefined;

const fadeAll = (ms: THREE.Material[], o: number) =>
  ms.forEach((m) => {
    m.transparent = o < 0.999;
    m.opacity = o;
  });

/** The meal. `eaten` 0..1 removes potato cubes and turkey slices (bites); the egg goes last. */
export const MealPlate: React.FC<{f: FoodFrame; eaten?: number}> = ({f, eaten = 0}) => {
  const K = usePlateKit();
  if (!f || f.o <= 0.01) return null;
  fadeAll(Object.values(K.mats), f.o);
  const nP = Math.round(K.potatoes.length * (1 - 0.7 * eaten));
  const nS = Math.max(1, Math.round(K.slices.length * (1 - 0.6 * eaten)));
  return (
    <group position={f.pos} quaternion={f.quat}>
      {K.plate.map((g, i) => (
        <mesh key={`pl${i}`} geometry={g} material={K.mats.plate} castShadow receiveShadow />
      ))}
      {K.slices.slice(0, nS).map((s, i) => (
        <mesh key={`s${i}`} geometry={K.slice} material={K.mats.food} position={s.p} rotation={[0, s.ry, s.rz]} castShadow />
      ))}
      {K.potatoes.slice(0, nP).map((c, i) => (
        <mesh key={`p${i}`} geometry={K.cubes[c.g]} material={K.mats.food} position={c.p} rotation={c.r} castShadow />
      ))}
      {eaten < 0.85 ? (
        <group position={[0.004, 0.034, 0.018]} rotation={[0.06, 0.5, -0.04]}>
          <mesh geometry={K.white} material={K.mats.white} castShadow />
          <mesh material={K.mats.yolk} position={[0.006, 0.006, -0.003]} scale={[1, 0.55, 1]}>
            <sphereGeometry args={[0.0165, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
          </mesh>
        </group>
      ) : null}
      {K.herbs.map((h, i) => (
        <mesh key={`h${i}`} geometry={K.leaf} material={K.mats.herb} position={h.p} rotation={[0, h.ry, 0]} />
      ))}
    </group>
  );
};

export const FORK_LEN = 0.19;
/** Fork: handle along +y from the palm, tines at the tip (y = FORK_LEN); `loaded` = a sweet potato cube on the tines. */
export const Fork: React.FC<{f: FoodFrame; loaded?: boolean}> = ({f, loaded = false}) => {
  const K = usePlateKit();
  const m = useMemo(() => new THREE.MeshStandardMaterial({color: '#e8ecf0', roughness: 0.25, metalness: 0.6}), []);
  if (!f || f.o <= 0.01) return null;
  fadeAll([m, K.mats.food], f.o);
  return (
    <group position={f.pos} quaternion={f.quat}>
      <mesh material={m} position={[0, 0.06, 0]}>
        <boxGeometry args={[0.013, 0.15, 0.0035]} />
      </mesh>
      <mesh material={m} position={[0, 0.142, 0]}>
        <boxGeometry args={[0.024, 0.014, 0.003]} />
      </mesh>
      {[-0.0085, -0.0028, 0.0028, 0.0085].map((x) => (
        <mesh key={x} material={m} position={[x, 0.168, 0]}>
          <boxGeometry args={[0.0028, 0.034, 0.0028]} />
        </mesh>
      ))}
      {loaded ? <mesh geometry={K.cubes[1]} material={K.mats.food} position={[0, 0.172, 0.002]} rotation={[0.3, 0.6, 0.1]} /> : null}
    </group>
  );
};
