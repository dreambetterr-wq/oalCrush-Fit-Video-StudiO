/**
 * Reel #08 mannequin shots (our white male GoalCrush mannequin, faceless, no stock people):
 *  · SWEAT — close-up of his head, glossy sweat drops running down the temple in slow motion
 *  · HEAT  — full body, shirtless, rendered for the thermal-style false-colour filter (2D, see Reel08)
 *  · BREATH — side profile in cold blue light, exhales a big visible breath cloud (→ CO2 match cut)
 */
import React from 'react';
import * as THREE from 'three';
import {BODY} from '../../coach/coachAsset';
import {PoseRig} from '../../coach/poses';
import {setupRig} from '../reel06/Reel06';
import {PoseCoach} from '../which-one/PoseCoach';
import {easeOut, GUESSES, lin, LIME, MATCH_CUT, REVEAL} from './story';

const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const qY = (a: number) => new THREE.Quaternion().setFromAxisAngle(v3(0, 1, 0), a);
const qX = (a: number) => new THREE.Quaternion().setFromAxisAngle(v3(1, 0, 0), a);
const rnd = (i: number) => {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const BRAND_SHIRT = '#121318';
const SHORTS = {color: '#2a2c31', band: '#4a4e56'};

/** a point in the head's bind space (mesh), carried by the head bone → lane */
const headPoint = (rig: PoseRig, bind: THREE.Vector3) => {
  let sk: THREE.SkinnedMesh | null = null;
  rig.root.traverse((o) => {
    if ((o as THREE.SkinnedMesh).isSkinnedMesh && !sk) sk = o as THREE.SkinnedMesh;
  });
  const m = sk as unknown as THREE.SkinnedMesh;
  const i = m.skeleton.bones.findIndex((b) => b.name.replace('mixamorig', '').replace(':', '') === 'Head');
  rig.root.updateMatrixWorld(true);
  const M = m.skeleton.bones[i].matrixWorld.clone().multiply(m.skeleton.boneInverses[i]).multiply(m.bindMatrix);
  return rig.toLane(bind.clone().applyMatrix4(M).applyMatrix4(rig.root.matrixWorld.clone().invert()));
};
const headCentreBind = () => v3(BODY.cx, BODY.headTop - 0.11, 0.5 * (BODY.headFront + BODY.headBack));
const mouthBind = () => v3(BODY.cx, BODY.headTop - 0.175, BODY.headFront + 0.006);

/** where the camera should look (filled in by the pose, read by the camera next frame) */
export const MANNEQUIN_HEAD = v3(0, 1.68, 0.02);

// ── SWEAT: drops sliding down his right temple/cheek (the side facing the camera) ──
const dropMat = new THREE.MeshPhysicalMaterial({color: '#bcd9f5', roughness: 0, metalness: 0.15, transmission: 0.35, thickness: 0.01, ior: 1.33, clearcoat: 1, clearcoatRoughness: 0, envMapIntensity: 4, specularIntensity: 1});
const DROPS = Array.from({length: 9}, (_, i) => ({
  lane: -0.035 + 0.075 * rnd(i + 3), // front ↔ back on the side of the head
  y0: 0.03 + 0.05 * rnd(i + 5), // below the head top
  speed: 0.018 + 0.03 * rnd(i + 7),
  delay: 0.25 * i * rnd(i + 9),
  r: 0.0045 + 0.004 * rnd(i + 11),
}));
type SweatOut = {drops: {p: THREE.Vector3; r: number; stretch: number}[]};
const SweatDrops: React.FC<{get: () => SweatOut}> = ({get}) => (
  <>
    {get().drops.map((d, i) => (
      <mesh key={i} position={d.p} scale={[d.r, d.r * d.stretch, d.r * 0.8]} material={dropMat}>
        <sphereGeometry args={[1, 32, 24]} />
      </mesh>
    ))}
  </>
);
export const SweatShot: React.FC<{t: number}> = ({t}) => {
  const g = GUESSES[0];
  const u = t - g.at[0];
  const out: SweatOut = {drops: []};
  return (
    <PoseCoach
      accent={LIME}
      rim={0}
      rimClothes={false}
      position={[0, 0, 0]}
      rotationY={0}
      shirt={BRAND_SHIRT}
      shorts={SHORTS}
      logo="reel-05/goalcrush-logo.png"
      logoW={0.155}
      pose={(rig) => {
        setupRig(rig);
        rig.standIdle(u, v3(0, 0, 0));
        // head down a little, heavy breathing
        rig.rotateRig('Spine2', qX(0.06 * Math.sin(u * 3.2)));
        rig.look(0, 0.18, 0);
        rig.root.updateMatrixWorld(true);
        MANNEQUIN_HEAD.copy(headPoint(rig, headCentreBind()));
        for (const [i, d] of DROPS.entries()) {
          const k = Math.max(0, u - d.delay);
          // grows on the skin, then slides (slow motion), accelerating a bit
          const grow = easeOut(lin(k, 0, 0.5));
          const fall = Math.max(0, k - 0.5);
          const y = BODY.headTop - d.y0 - d.speed * fall * (1 + 0.6 * fall);
          const z = 0.5 * (BODY.headFront + BODY.headBack) + d.lane;
          // on the side of the skull (his right = -x in bind space), a hair outside the surface
          const curve = 1 - Math.pow((z - 0.5 * (BODY.headFront + BODY.headBack)) / 0.11, 2);
          const x = BODY.cx - (BODY.headHalfW * (0.82 + 0.25 * curve) + 0.003);
          const p = headPoint(rig, v3(x, y, z));
          out.drops.push({p, r: d.r * grow * (i % 4 === 0 ? 1.5 : 1), stretch: 1.15 + 0.5 * Math.min(1, fall)});
        }
      }}
      act={{}}
    >
      <SweatDrops get={() => out} />
    </PoseCoach>
  );
};

// ── HEAT: full body, shirtless (rendered grey-scale-ish; the thermal colours are a 2D filter) ──
export const HeatShot: React.FC<{t: number}> = ({t}) => {
  const g = GUESSES[3];
  const u = t - g.at[0];
  return (
    <PoseCoach
      accent={LIME}
      rim={0}
      rimClothes={false}
      position={[0, 0, 0]}
      rotationY={0}
      shirt={null}
      shorts={SHORTS}
      pose={(rig) => {
        setupRig(rig);
        rig.standIdle(u, v3(0, 0, 0));
        rig.bodyQ.copy(qY(-0.25));
        rig.rotateRig('Spine2', qX(0.05 * Math.sin(u * 3)));
        rig.root.updateMatrixWorld(true);
      }}
      act={{}}
    />
  );
};

// ── BREATH: side profile, cold air, a big exhale cloud ──
const puffTexCache: {t?: THREE.Texture} = {};
const puffTex = () => {
  if (!puffTexCache.t) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d')!;
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,0.8)');
    gr.addColorStop(0.5, 'rgba(235,245,255,0.3)');
    gr.addColorStop(1, 'rgba(235,245,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
    puffTexCache.t = new THREE.CanvasTexture(c);
  }
  return puffTexCache.t;
};
export const EXHALE = [REVEAL[0] + 0.35, MATCH_CUT] as const;
const BREATH = Array.from({length: 70}, (_, i) => ({
  born: (i / 70) * 0.9,
  spread: v3(rnd(i) - 0.5, rnd(i + 21) - 0.5, rnd(i + 41) - 0.5),
  sp: 0.55 + 0.5 * rnd(i + 61),
  s: 0.05 + 0.07 * rnd(i + 81),
}));
const SNOW = Array.from({length: 60}, (_, i) => ({p: v3(-1.2 + 2.4 * rnd(i + 5), 0.6 + 1.8 * rnd(i + 9), -1.2 + 1.8 * rnd(i + 13)), s: 0.006 + 0.01 * rnd(i + 17), v: 0.08 + 0.1 * rnd(i + 19)}));
type BreathOut = {mouth: THREE.Vector3; fwd: THREE.Vector3};
const BreathCloud: React.FC<{t: number; get: () => BreathOut}> = ({t, get}) => {
  const {mouth, fwd} = get();
  const u = t - EXHALE[0];
  return (
    <>
      {u > 0
        ? BREATH.map((b, i) => {
            const age = u - b.born;
            if (age <= 0) return null;
            const k = easeOut(Math.min(1, age / 1.1));
            const p = mouth
              .clone()
              .addScaledVector(fwd, b.sp * k * 0.55)
              .add(b.spread.clone().multiplyScalar(0.16 * k + 0.02))
              .add(v3(0, 0.08 * age, 0));
            const sz = b.s * (0.5 + 2.6 * k);
            return (
              <sprite key={i} position={p} scale={[sz, sz, 1]}>
                <spriteMaterial map={puffTex()} transparent opacity={0.6 * Math.min(1, age * 6) * (1 - 0.4 * k)} depthWrite={false} />
              </sprite>
            );
          })
        : null}
      {SNOW.map((s, i) => {
        const y = s.p.y - ((t * s.v) % 1.8);
        return (
          <mesh key={`s${i}`} position={[s.p.x + 0.03 * Math.sin(t + i), y < 0.6 ? y + 1.8 : y, s.p.z]}>
            <sphereGeometry args={[s.s, 8, 6]} />
            <meshBasicMaterial color="#dfeaff" transparent opacity={0.55} />
          </mesh>
        );
      })}
    </>
  );
};
export const BreathShot: React.FC<{t: number}> = ({t}) => {
  const out: BreathOut = {mouth: v3(0, 1.6, 0.1), fwd: v3(-1, 0, 0)};
  const ex = lin(t, EXHALE[0] - 0.4, EXHALE[0]) * (1 - lin(t, EXHALE[0], EXHALE[0] + 1.2));
  return (
    <PoseCoach
      accent={LIME}
      rim={0}
      rimClothes={false}
      position={[0, 0, 0]}
      rotationY={0}
      shirt={BRAND_SHIRT}
      shorts={SHORTS}
      logo="reel-05/goalcrush-logo.png"
      logoW={0.155}
      pose={(rig) => {
        setupRig(rig);
        rig.standIdle(t, v3(0, 0, 0));
        // faces screen-left (−x); breathes in (chest up, head back) then out (head forward)
        rig.bodyQ.copy(qY(-Math.PI / 2));
        rig.rotateRig('Spine2', qX(-0.12 * ex + 0.06 * (1 - ex)));
        rig.look(0, -0.15 * ex + 0.05, 0);
        rig.root.updateMatrixWorld(true);
        MANNEQUIN_HEAD.copy(headPoint(rig, headCentreBind()));
        out.mouth = headPoint(rig, mouthBind());
        out.fwd = headPoint(rig, mouthBind().add(v3(0, 0, 0.1))).sub(out.mouth).normalize();
      }}
      act={{}}
    >
      <BreathCloud t={t} get={() => out} />
    </PoseCoach>
  );
};
