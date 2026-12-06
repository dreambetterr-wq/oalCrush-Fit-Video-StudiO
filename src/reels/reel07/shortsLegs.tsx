import React, {useMemo} from 'react';
import * as THREE from 'three';
import {PoseRig} from '../../coach/poses';

/**
 * The G character's shorts legs (Reel #07): one fabric tube per thigh, from high on the thigh
 * (inside the painted shorts) down to just above the knee, ending in a clean straight hem.
 * They ride on the thigh bones, so they follow every step, and cover the mesh's own shorts edge.
 */
export const LEGS = {
  /** along hip → knee: where the tube starts (inside the painted shorts) and its hem */
  t0: 0.28,
  hem: 0.83,
  /** fitted to the measured thigh (THIGH, bind space) + a little ease: half-widths outward /
   *  front-back and the centre offset from the bone, at the top and at the hem, fit and fat */
  top: {fit: {lat: 0.106, fb: 0.13, cOut: -0.008, cFwd: 0.0}, fat: {lat: 0.116, fb: 0.2, cOut: -0.006, cFwd: 0.022}},
  bot: {fit: {lat: 0.082, fb: 0.09, cOut: 0.0, cFwd: 0.012}, fat: {lat: 0.105, fb: 0.137, cOut: -0.004, cFwd: 0.025}},
};
type Sec = {lat: number; fwd?: number; fb: number; cOut: number; cFwd: number};

export type LegTube = {a: THREE.Vector3; b: THREE.Vector3; quat: THREE.Quaternion; rTop: [number, number]; rBot: [number, number]};

const mix = (a: number, b: number, k: number) => a + (b - a) * k;

export const legTubes = (rig: PoseRig, fat: number, grow = 1): LegTube[] => {
  const lateral = new THREE.Vector3(1, 0, 0).applyQuaternion(rig.bodyQ); // the coach's left
  const front = new THREE.Vector3(0, 0, 1).applyQuaternion(rig.bodyQ);
  const sec = (p: {fit: Sec; fat: Sec}) => ({lat: mix(p.fit.lat, p.fat.lat, fat), fb: mix(p.fit.fb, p.fat.fb, fat), cOut: mix(p.fit.cOut, p.fat.cOut, fat), cFwd: mix(p.fit.cFwd, p.fat.cFwd, fat)});
  const top = sec(LEGS.top);
  const bot = sec(LEGS.bot);
  return (['Left', 'Right'] as const).map((side) => {
    const s = side === 'Left' ? 1 : -1;
    const A = rig.joint(`${side}UpLeg`);
    const K = rig.joint(`${side}Leg`);
    const u = K.clone().sub(A).normalize();
    const out = lateral.clone().multiplyScalar(s);
    out.sub(u.clone().multiplyScalar(out.dot(u))).normalize();
    const fw = front.clone().sub(u.clone().multiplyScalar(front.dot(u))).sub(out.clone().multiplyScalar(front.dot(out))).normalize();
    const at = (t: number, c: {cOut: number; cFwd: number}) => A.clone().lerp(K, t).addScaledVector(out, c.cOut).addScaledVector(fw, c.cFwd);
    const a = at(LEGS.t0, top);
    const b = at(LEGS.hem, bot);
    // tube frame: x = outward, y = down the thigh (top → hem), z = forward
    const y = b.clone().sub(a).normalize();
    const x = out.clone().sub(y.clone().multiplyScalar(out.dot(y))).normalize();
    const z = new THREE.Vector3().crossVectors(x, y).normalize();
    if (z.dot(fw) < 0) x.negate(), z.negate();
    const quat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
    return {a, b, quat, rTop: [top.lat * grow, top.fb * grow], rBot: [bot.lat * grow, bot.fb * grow]};
  });
};

/** unit tube: y from 0 (top, tucked inside the hips) to 1 (hem); radius 1 = the full width */
const GEOS = new Map<number, THREE.LatheGeometry>();
const tubeGeo = (k: number) => {
  const key = Math.round(k * 100);
  if (!GEOS.has(key)) {
    const taper = key / 100;
    const curve = new THREE.SplineCurve([new THREE.Vector2(0.97, 0), new THREE.Vector2(0.99, 0.2), new THREE.Vector2(0.98, 0.45), new THREE.Vector2(0.5 * (0.98 + taper) + 0.01, 0.75), new THREE.Vector2(taper, 1)]);
    GEOS.set(key, new THREE.LatheGeometry(curve.getPoints(24), 56));
  }
  return GEOS.get(key)!;
};

export const ShortsLegs: React.FC<{tubes?: LegTube[]; color: string; hem: string}> = ({tubes, color, hem}) => {
  const mat = useMemo(() => new THREE.MeshStandardMaterial({color, roughness: 0.75, metalness: 0, side: THREE.DoubleSide}), [color]);
  const hemMat = useMemo(() => new THREE.MeshStandardMaterial({color: hem, roughness: 0.75, metalness: 0}), [hem]);
  if (!tubes) return null;
  return (
    <>
      {tubes.map((t, i) => {
        const L = t.a.distanceTo(t.b);
        const taper = t.rBot[0] / t.rTop[0];
        const geo = tubeGeo(taper);
        // a stitched hem band: a short, slightly thicker ring at the bottom edge
        const hemC = t.b.clone().addScaledVector(t.b.clone().sub(t.a).normalize(), -0.009);
        return (
          <group key={i}>
            <mesh geometry={geo} material={mat} position={t.a} quaternion={t.quat} scale={[t.rTop[0], L, t.rTop[1]]} castShadow receiveShadow />
            <mesh material={hemMat} position={hemC} quaternion={t.quat} scale={[t.rBot[0] + 0.002, 0.018, t.rBot[1] + 0.002]} castShadow>
              <cylinderGeometry args={[1, 1, 1, 48, 1, true]} />
            </mesh>
          </group>
        );
      })}
    </>
  );
};
