/**
 * Reel #01 mannequin shots (our white male GoalCrush mannequin, faceless, no stock people) — the
 * "Stick-figures" gags are acted by the mannequin:
 *  · SWEAT — sweating buckets (drops spray off his head, a puddle grows)
 *  · POOP  — sprints to the toilet (side view, tasteful)
 *  · MUSCLE — flexes; a fat blob on his arm tries to become a bicep and flops
 *  · HEAT  — glows like a heater (shirtless; thermal colours are a 2D filter, see Reel01)
 *  · BREATH — side profile in cold blue light, exhales a big visible breath cloud (→ CO2)
 *  · ROUTE — front view for the CO2 route overlay
 */
import React from 'react';
import * as THREE from 'three';
import {BODY} from '../../coach/coachAsset';
import {PoseRig} from '../../coach/poses';
import {setupRig} from '../reel06/Reel06';
import {PoseCoach} from '../which-one/PoseCoach';
import {RUN} from '../../coach/gait';
import {backOut, easeInOut, easeOut, GUESSES, lin, LIME, MATCH_CUT, REVEAL, X_LEAD} from './story';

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

// ── shared mannequin props ──
const Man: React.FC<{pose: (rig: PoseRig) => void; shirt?: string | null; children?: React.ReactNode}> = ({pose, shirt = BRAND_SHIRT, children}) => (
  <PoseCoach accent={LIME} rim={0} rimClothes={false} position={[0, 0, 0]} rotationY={0} shirt={shirt} shorts={SHORTS} logo={shirt ? 'reel-05/goalcrush-logo.png' : undefined} logoW={0.155} pose={pose} act={{}}>
    {children}
  </PoseCoach>
);
const dropMat = new THREE.MeshPhysicalMaterial({color: '#bcd9f5', roughness: 0, metalness: 0.15, transmission: 0.35, thickness: 0.01, ior: 1.33, clearcoat: 1, clearcoatRoughness: 0, envMapIntensity: 4, specularIntensity: 1});
const puddleMat = new THREE.MeshPhysicalMaterial({color: '#9cc8f0', roughness: 0.02, metalness: 0.2, clearcoat: 1, transparent: true, opacity: 0.75, envMapIntensity: 3});

// ── GAG 1 · SWEATED OUT? — sweating buckets: drops spray off his head like a sprinkler, a puddle grows ──
const SPRAY = Array.from({length: 46}, (_, i) => ({
  born: 0.15 + 1.5 * rnd(i + 1),
  dir: v3(Math.cos(i * 2.4) * (0.6 + 0.6 * rnd(i + 2)), 0.9 + 0.8 * rnd(i + 3), Math.sin(i * 2.4) * 0.5 + 0.35),
  r: 0.008 + 0.01 * rnd(i + 4),
}));
type SprayOut = {head: THREE.Vector3; drops: {p: THREE.Vector3; r: number}[]; puddle: number};
const Spray: React.FC<{get: () => SprayOut}> = ({get}) => {
  const o = get();
  return (
    <>
      {o.drops.map((d, i) => (
        <mesh key={i} position={d.p} scale={[d.r, d.r * 1.35, d.r]} material={dropMat}>
          <sphereGeometry args={[1, 20, 14]} />
        </mesh>
      ))}
      <mesh position={[0.02, 0.003, 0.1]} rotation={[-Math.PI / 2, 0, 0]} scale={[o.puddle, o.puddle * 0.8, 1]} material={puddleMat}>
        <circleGeometry args={[0.5, 48]} />
      </mesh>
    </>
  );
};
export const SweatGag: React.FC<{t: number}> = ({t}) => {
  const g = GUESSES[0];
  const u = t - g.at[0];
  const out: SprayOut = {head: v3(0, 0, 0), drops: [], puddle: 0};
  return (
    <Man
      pose={(rig) => {
        setupRig(rig);
        rig.standIdle(u * 2, v3(0, 0, 0));
        // exhausted: shoulders up and down fast, head down
        rig.rotateRig('Spine2', qX(0.1 + 0.08 * Math.sin(u * 9)));
        rig.look(0.15 * Math.sin(u * 5), 0.25, 0);
        rig.root.updateMatrixWorld(true);
        const h = headPoint(rig, headCentreBind());
        MANNEQUIN_HEAD.copy(h);
        out.head = h;
        for (const [i, s] of SPRAY.entries()) {
          const k = u - s.born;
          if (k < 0 || k > 0.9) continue;
          // ballistic arc from the head
          const p = h.clone().add(s.dir.clone().multiplyScalar(0.55 * k)).add(v3(0, -2.4 * k * k, 0));
          if (p.y < 0.02) continue;
          out.drops.push({p, r: s.r});
        }
        out.puddle = 0.25 + 0.85 * easeOut(lin(u, 0.3, 1.9));
      }}
    >
      <Spray get={() => out} />
    </Man>
  );
};

// ── GAG 2 · POOPED OUT? — he sprints to the toilet (side view, tasteful) ──
const porcelain = new THREE.MeshPhysicalMaterial({color: '#f4f4f2', roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05});
export const TOILET_X = 1.0;
const bowlGeo = (() => {
  const pts = [new THREE.Vector2(0.11, 0), new THREE.Vector2(0.13, 0.12), new THREE.Vector2(0.2, 0.3), new THREE.Vector2(0.21, 0.38), new THREE.Vector2(0.18, 0.39)];
  return new THREE.LatheGeometry(pts, 48);
})();
export const Toilet: React.FC = () => (
  <group position={[TOILET_X, 0, 0]}>
    <mesh geometry={bowlGeo} material={porcelain} scale={[1, 1, 1.25]} castShadow />
    <mesh position={[0, 0.4, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 1.25, 1]} material={porcelain}>
      <torusGeometry args={[0.18, 0.025, 16, 48]} />
    </mesh>
    {/* tank + lid */}
    <mesh position={[0.24, 0.62, 0]} material={porcelain} castShadow>
      <boxGeometry args={[0.17, 0.42, 0.44]} />
    </mesh>
    <mesh position={[0.17, 0.62, 0]} rotation={[0, 0, 0.12]} material={porcelain}>
      <boxGeometry args={[0.025, 0.42, 0.4]} />
    </mesh>
  </group>
);
/** his x along the run (the camera follows him) */
export const runnerX = (t: number) => {
  const g = GUESSES[1];
  return -1.9 + (TOILET_X - 0.42 + 1.9) * easeInOut(lin(t, g.at[0] + 0.05, g.at[1] - 0.75));
};
export const ToiletGag: React.FC<{t: number}> = ({t}) => {
  const g = GUESSES[1];
  const u = t - g.at[0];
  const running = 1 - lin(t, g.at[1] - 0.85, g.at[1] - 0.6);
  return (
    <>
      <Toilet />
      <Man
        pose={(rig) => {
          setupRig(rig);
          const x = runnerX(t);
          rig.standIdle(u, v3(0, 0, 0));
          const s = rig.snapshot();
          rig.poseGait(u * 2.4, RUN, 0, 0);
          const r = rig.snapshot();
          rig.blend(s, r, running);
          // faces +x (screen right), towards the toilet; bounces while sprinting
          rig.bodyQ.copy(qY(Math.PI / 2));
          rig.bodyPos.copy(v3(x, 0.035 * running * Math.abs(Math.sin(u * 2.4 * Math.PI * 2)), 0));
          rig.root.updateMatrixWorld(true);
        }}
      />
    </>
  );
};

// ── GAG 3 · TURNED INTO MUSCLE? — he flexes; a fat blob on his arm tries to become a bicep and flops ──
const fatMat = new THREE.MeshPhysicalMaterial({color: '#f1bf3a', roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.12, sheen: 0.6, sheenColor: new THREE.Color('#fff1a8'), emissive: new THREE.Color('#6b4300'), emissiveIntensity: 0.15});
const blobGeo = new THREE.SphereGeometry(1, 48, 32);
type BlobOut = {c: THREE.Vector3; along: THREE.Vector3; k: number; strain: number; flop: number};
const Blob: React.FC<{get: () => BlobOut}> = ({get}) => {
  const o = get();
  if (o.k <= 0) return null;
  const m = fatMat.clone();
  // "trying": turns muscle-red while straining, back to fat-yellow when it flops
  m.color.set('#f1bf3a').lerp(new THREE.Color('#c8283c'), 0.65 * o.strain * (1 - o.flop));
  const r = 0.07 * o.k;
  const sq = 1 + 0.25 * o.strain * (1 - o.flop) * Math.sin(o.strain * 40);
  const pos = o.c.clone().add(v3(0, -0.16 * o.flop * o.flop, 0.01));
  return (
    <mesh geometry={blobGeo} material={m} position={pos} scale={[r * (1 + 0.5 * o.flop), r * sq * (1 - 0.45 * o.flop), r * (1 + 0.2 * o.flop)]} />
  );
};
export const BicepGag: React.FC<{t: number}> = ({t}) => {
  const g = GUESSES[2];
  const u = t - g.at[0];
  const failAt = g.at[1] - X_LEAD - 0.15 - g.at[0];
  const out: BlobOut = {c: v3(0, 0, 0), along: v3(1, 0, 0), k: 0, strain: 0, flop: 0};
  return (
    <Man
      pose={(rig) => {
        setupRig(rig);
        rig.standIdle(u, v3(0, 0, 0));
        rig.bodyQ.copy(qY(0.35));
        rig.root.updateMatrixWorld(true);
        // his right arm up in a flex (elbow out at shoulder height, fist up); slumps when it fails
        const flop = easeOut(lin(u, failAt, failAt + 0.35));
        const sh = rig.joint('RightArm');
        const fist = sh.clone().add(v3(-0.26, 0.24 - 0.3 * flop, 0.12 + 0.1 * flop));
        rig.limbIK('RightArm', 'RightForeArm', 'RightHand', fist, v3(-1, -0.5 - 0.6 * flop, -0.3));
        // a clean closed fist in line with the forearm, palm (knuckles out) turned toward his head
        const fa = rig.joint('RightHand').sub(rig.joint('RightForeArm')).normalize();
        const toHead = rig.joint('Head').sub(rig.joint('RightHand'));
        const nPalm = toHead.addScaledVector(fa, -toHead.dot(fa)).normalize().negate();
        rig.orientPalm('Right', fa, nPalm);
        rig.clampWrist('Right', 4);
        rig.handShape('Right', {curl: [1.15, 1.2, 1.2, 1.2], spread: 0, thumb: 0.3, thumbAcross: 0.3});
        // wrap the thumb over the curled index + middle fingers (a real fist, no stray thumb)
        rig.root.updateMatrixWorld(true);
        const i2 = rig.joint('RightHandIndex2');
        const m2 = rig.joint('RightHandMiddle2');
        rig.aim('RightHandThumb1', 'RightHandThumb2', rig.dirToRig(i2.clone().sub(rig.joint('RightHandThumb1'))));
        rig.aim('RightHandThumb2', 'RightHandThumb3', rig.dirToRig(i2.clone().lerp(m2, 0.7).sub(rig.joint('RightHandThumb2'))));
        rig.look(-0.55, 0.12 + 0.2 * flop, 0);
        rig.root.updateMatrixWorld(true);
        const a = rig.joint('RightArm');
        const e = rig.joint('RightForeArm');
        out.c = a.clone().lerp(e, 0.55).add(v3(0, 0.045, 0.02));
        out.k = backOut(lin(u, 0.15, 0.55), 2);
        out.strain = lin(u, 0.55, failAt);
        out.flop = flop;
      }}
    >
      <Blob get={() => out} />
    </Man>
  );
};

// ── GAG 4 · BURNED INTO HEAT? — he glows like a heater (shirtless; the thermal colours are a 2D filter) ──
export const HeaterGag: React.FC<{t: number}> = ({t}) => {
  const g = GUESSES[3];
  const u = t - g.at[0];
  return (
    <Man
      shirt={null}
      pose={(rig) => {
        setupRig(rig);
        rig.standIdle(u, v3(0, 0, 0));
        rig.bodyQ.copy(qY(-0.2));
        // arms a little out, like a radiator, wobbling with the heat
        for (const [side, s] of [['Left', 1], ['Right', -1]] as const) {
          const sh = rig.joint(`${side}Arm`);
          rig.limbIK(`${side}Arm`, `${side}ForeArm`, `${side}Hand`, sh.clone().add(v3(s * 0.32, -0.42 + 0.03 * Math.sin(u * 8 + s), 0.1)), v3(s, -0.3, -0.6));
        }
        rig.root.updateMatrixWorld(true);
      }}
    />
  );
};

// ── ROUTE: front view, dim "x-ray" body for the CO2 route drawn over it (2D) ──
export const RouteMan: React.FC<{t: number}> = ({t}) => (
  <Man
    pose={(rig) => {
      setupRig(rig);
      rig.standIdle(t, v3(0, 0, 0));
      rig.root.updateMatrixWorld(true);
    }}
  />
);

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
