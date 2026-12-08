/**
 * Reel #09 climbers: the GoalCrush male mannequin on a 90-step staircase.
 * stairWalk = the walk/run cycle for the upper body (arm swing, trunk), legs re-solved by IK so each
 * foot lands flat on a step (n steps per footfall), the swing foot clearing the step noses.
 * Rest poses (sitting with the phone, sitting exhausted, sliding down) are the rig's floor poses moved
 * onto the stairs, feet re-solved onto the lower steps.
 */
import React from 'react';
import * as THREE from 'three';
import {RUN as RUN_GAIT, WALK_3MPH, type GaitParams} from '../../coach/gait';
import {PoseRig} from '../../coach/poses';
import {setupRig} from '../reel06/Reel06';
import {PoseCoach} from '../which-one/PoseCoach';
import {
  CONS_TOP,
  consFat,
  consP,
  CRASH_LOW,
  CRASH_N,
  crashSlideP,
  crashUp,
  CROWN_AT,
  backOut,
  easeOut,
  LANES,
  lin,
  LIME,
  MOT,
  MOT_N,
  motP,
  RISE,
  RUN,
  SLIDE,
  SLIP,
  smooth,
  stepTop,
  stepX,
  STEPS,
} from './story';

const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const qY = (a: number) => new THREE.Quaternion().setFromAxisAngle(v3(0, 1, 0), a);
const qX = (a: number) => new THREE.Quaternion().setFromAxisAngle(v3(1, 0, 0), a);
const qZ = (a: number) => new THREE.Quaternion().setFromAxisAngle(v3(0, 0, 1), a);
const rnd = (i: number) => {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
/** ramp height under a continuous step position s (centre of the step tread at s) */
const rampY = (s: number) => stepTop(Math.max(1, Math.min(STEPS, Math.round(s)))) * 0 + Math.max(RISE, Math.min(STEPS * RISE, s * RISE));
/** height of the tread under lane x */
const treadAt = (x: number) => stepTop(Math.max(1, Math.min(STEPS, Math.ceil(x / RUN + 1e-6))));
const FACE_UP = qY(Math.PI / 2); // rig +z → lane +x (up the stairs)
const FACE_DOWN = qY(-Math.PI / 2);
const SIDES = [
  ['Left', 1],
  ['Right', -1],
] as const;

type Out = {head: THREE.Vector3; drops?: THREE.Vector3[]; phone?: {pos: THREE.Vector3; quat: THREE.Quaternion}};

/** rest-pose rig-space foot orientations (flat feet) */
const restQ = (rig: PoseRig, name: string) => (rig as unknown as {rest: {rootQ: Map<string, THREE.Quaternion>}}).rest.rootQ.get(name)!.clone();
const restPos = (rig: PoseRig) => rig.restPositions;

/** put a foot's ankle at a lane point, foot flat (yaw of the body), knee toward `pole` (lane) */
const plantFoot = (rig: PoseRig, side: 'Left' | 'Right', ankle: THREE.Vector3, pole: THREE.Vector3, pitch = 0) => {
  rig.limbIK(`${side}UpLeg`, `${side}Leg`, `${side}Foot`, ankle, pole);
  rig.setRigQ(`${side}Foot`, qX(pitch).multiply(restQ(rig, `${side}Foot`)));
  rig.setRigQ(`${side}ToeBase`, qX(pitch).multiply(restQ(rig, `${side}ToeBase`)));
};

/**
 * Climb: p = continuous step position of the leading footfall (footfall m lands on step 1 + m·n).
 * `tremble` 0..1 = exhausted shaking; `lean` = extra forward lean.
 */
const stairWalk = (rig: PoseRig, p: number, n: number, gait: GaitParams, z: number, o: {lean?: number; tremble?: number; t: number; phase?: number}) => {
  const m = Math.max(0, (p - 1) / n);
  const m0 = Math.floor(m);
  const u = m - m0;
  // upper body: the gait cycle (one cycle = two footfalls)
  rig.poseGait(((m / 2 + (o.phase ?? 0.25)) % 1) * gait.period, gait, 0, 0);
  const bodyS = p - n / 2 + 0.25;
  const bob = 0.012 * Math.cos(2 * Math.PI * u);
  rig.bodyQ.copy(FACE_UP);
  rig.bodyPos.set(stepX(bodyS) - 0.06, rampY(bodyS) + bob, z);
  rig.root.updateMatrixWorld(true);
  rig.rotateRig('Spine', qX(0.12 + (o.lean ?? 0)));
  if (o.tremble) {
    const tr = o.tremble;
    rig.rotateRig('Spine1', qZ(0.05 * tr * Math.sin(o.t * 37)).multiply(qX(0.04 * tr * Math.sin(o.t * 29))));
    rig.rotateRig('Neck', qX(0.25 * tr));
  }
  // legs onto the steps
  const ah = restPos(rig).LeftFoot.y;
  const clamp = (k: number) => Math.max(1, Math.min(STEPS, k));
  const plant = clamp(1 + m0 * n);
  const prev = clamp(1 + (m0 - 1) * n);
  const next = clamp(1 + (m0 + 1) * n);
  const planted = m0 % 2 === 0 ? 'Left' : 'Right';
  const lat = (side: string) => (side === 'Left' ? -1 : 1) * 0.1; // his left is −z when facing +x
  const ankleOn = (k: number, side: string) => v3(stepX(k) - 0.04, stepTop(k) + ah, z + lat(side));
  for (const [side] of SIDES) {
    let a: THREE.Vector3;
    let pitch = 0;
    if (side === planted) a = ankleOn(plant, side);
    else {
      const A = ankleOn(prev, side);
      const B = ankleOn(next, side);
      const s = smooth(u);
      a = A.clone().lerp(B, s);
      // lift: clear the noses on the way (the path rises early, lands from above)
      a.y = A.y + (B.y - A.y) * Math.min(1, s * 1.35) + (0.06 + 0.25 * (B.y - A.y)) * Math.sin(Math.PI * u);
      pitch = -0.35 * Math.sin(Math.PI * u) * (1 - u);
    }
    plantFoot(rig, side, a, a.clone().add(v3(1, 0.4, lat(side) * 0.6)), pitch);
  }
  rig.root.updateMatrixWorld(true);
};

/** a floor pose (built at the lane origin facing +z) moved onto the stairs: rotation `q`, seat at `seat` */
const moveTo = (rig: PoseRig, q: THREE.Quaternion, seat: THREE.Vector3, origin = v3(0, 0, 0)) => {
  const pos = rig.bodyPos.clone().sub(origin).applyQuaternion(q).add(seat);
  rig.bodyQ.premultiply(q);
  rig.bodyPos.copy(pos);
  rig.root.updateMatrixWorld(true);
};
/** re-solve both feet onto the treads under them */
const feetOnTreads = (rig: PoseRig, pole: THREE.Vector3) => {
  const ah = restPos(rig).LeftFoot.y;
  for (const [side] of SIDES) {
    const f = rig.joint(`${side}Foot`);
    const a = v3(f.x, treadAt(f.x) + ah, f.z);
    plantFoot(rig, side, a, a.clone().add(pole));
    // keep the foot flat in lane space
    rig.setRigQ(`${side}Foot`, rig.dirToRig(v3(0, 0, 0)).length() === 0 ? restQ(rig, `${side}Foot`) : restQ(rig, `${side}Foot`));
  }
  rig.root.updateMatrixWorld(true);
};

/** sitting sideways on step k (facing the camera side +z), phone in both hands */
const sitPhoneOn = (rig: PoseRig, t: number, k: number, z: number, out: Out) => {
  const ph = rig.sitPhone(t, v3(0, 0.12, 0));
  const seat = v3(stepX(k), stepTop(k), z - 0.38);
  moveTo(rig, new THREE.Quaternion(), seat);
  out.phone = {pos: ph.pos.clone().add(seat), quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(-ph.tilt + Math.PI / 2, 0, 0))};
  feetOnTreads(rig, v3(0, 1, 1));
};
/** sitting on step k facing down the stairs, exhausted */
const sitTiredOn = (rig: PoseRig, t: number, k: number, z: number) => {
  rig.sitTired(Math.sin(t * 3.2), 0, v3(0, 0.12, 0));
  moveTo(rig, FACE_DOWN, v3(stepX(k), stepTop(k), z));
  feetOnTreads(rig, v3(-1, 1.2, 0));
};

const headOf = (rig: PoseRig) => rig.joint('Head');

const BRAND_SHIRT = '#121318';
const SHORTS = {color: '#2a2c31', band: '#4a4e56'};

const Climber: React.FC<{
  shirt: string;
  logo?: boolean;
  fat: number;
  pose: (rig: PoseRig, out: Out) => void;
  out: Out;
  label: {text: string; color: string; t: number};
  children?: React.ReactNode;
}> = ({shirt, logo, fat, pose, out, label, children}) => (
  <PoseCoach
    accent={LIME}
    rim={0}
    rimClothes={false}
    position={[0, 0, 0]}
    rotationY={0}
    shirt={shirt}
    shorts={SHORTS}
    logo={logo ? 'reel-05/goalcrush-logo.png' : undefined}
    logoW={0.155}
    fat={fat}
    pose={(rig) => {
      setupRig(rig, fat);
      pose(rig, out);
      rig.root.updateMatrixWorld(true);
      out.head.copy(headOf(rig));
    }}
    act={{}}
  >
    <Label text={label.text} color={label.color} t={label.t} get={() => out.head} />
    {children}
  </PoseCoach>
);

// ── label above the head: a sprite kept at a constant size on screen (≥ 44 px) ──
const labelTex = new Map<string, {tex: THREE.CanvasTexture; aspect: number}>();
const getLabelTex = (text: string, color: string) => {
  const key = text + color;
  if (!labelTex.has(key)) {
    const c = document.createElement('canvas');
    const g = c.getContext('2d')!;
    const font = `800 96px Poppins, Inter, sans-serif`;
    g.font = font;
    const sp = 10;
    const w = Math.ceil(g.measureText(text).width + sp * text.length + 60);
    c.width = w;
    c.height = 150;
    g.font = font;
    g.textBaseline = 'middle';
    (g as unknown as {letterSpacing: string}).letterSpacing = `${sp}px`;
    g.lineJoin = 'round';
    g.strokeStyle = 'rgba(0,0,0,0.85)';
    g.lineWidth = 16;
    g.strokeText(text, 30, 78);
    g.fillStyle = color;
    g.fillText(text, 30, 78);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    labelTex.set(key, {tex, aspect: w / 150});
  }
  return labelTex.get(key)!;
};
/** world metres per screen pixel at distance d (set by the camera) */
export const VIEW = {pos: v3(0, 0, 10), fov: 22, target: v3(0, 0, 0)};
const projCam = new THREE.PerspectiveCamera(22, 1080 / 1920, 0.5, 120);
/** label safe zone: slid sideways to stay between the left edge and the right 12 %; fades out before the bottom 20 % */
const safeFit = (w: THREE.Vector3, halfWpx: number, mPerPx: number) => {
  projCam.position.copy(VIEW.pos);
  projCam.fov = VIEW.fov;
  projCam.lookAt(VIEW.target);
  projCam.updateProjectionMatrix();
  projCam.updateMatrixWorld(true);
  const q = w.clone().project(projCam);
  const x = (q.x + 1) * 540, y = (1 - q.y) * 960;
  const shift = Math.max(0, 30 - (x - halfWpx)) - Math.max(0, x + halfWpx - 940);
  const right = v3(1, 0, 0).applyQuaternion(projCam.quaternion);
  const f = (v: number, a: number, b: number) => Math.max(0, Math.min(1, (v - a) / (b - a)));
  return {pos: w.clone().addScaledVector(right, shift * mPerPx), alpha: 1 - f(y, 1536 - 90, 1536)};
};
const Label: React.FC<{text: string; color: string; t: number; get: () => THREE.Vector3}> = ({text, color, get}) => {
  const h = get();
  const {tex, aspect} = getLabelTex(text, color);
  const d = VIEW.pos.distanceTo(h);
  const mPerPx = (2 * d * Math.tan(((VIEW.fov / 2) * Math.PI) / 180)) / 1920;
  const hPx = 70; // canvas text cap ≈ 0.62 of the sprite height → ~40 px letters
  const sh = hPx * mPerPx;
  const {pos, alpha: a} = safeFit(v3(h.x, h.y + 0.28 + sh * 0.5, h.z), (hPx * aspect * 0.8) / 2, mPerPx);
  if (a <= 0.001) return null;
  return (
    <sprite position={pos.toArray()} scale={[sh * aspect, sh, 1]} renderOrder={10}>
      <spriteMaterial map={tex} transparent opacity={a} depthTest={false} depthWrite={false} toneMapped={false} />
    </sprite>
  );
};

// ── CONSISTENCY ──
export const consOut: Out = {head: v3(0, 2, 0)};
export const ConsClimber: React.FC<{t: number}> = ({t}) => {
  const p = consP(t);
  const fat = consFat(p);
  return (
    <Climber
      shirt={BRAND_SHIRT}
      logo
      fat={fat}
      out={consOut}
      label={{text: 'CONSISTENCY', color: LIME, t}}
      pose={(rig) => {
        if (t < CONS_TOP) stairWalk(rig, p, 2, WALK_3MPH, LANES.cons, {t});
        else {
          // on the platform: walks two more strides, stops, stands tall, fist up when the crown lands
          const u = t - CONS_TOP;
          const x = stepX(STEPS) + 0.3 + 0.55 * easeOut(lin(u, 0, 0.9));
          rig.standIdle(t, v3(0, 0, 0));
          rig.bodyQ.copy(qY(Math.PI / 2 - 0.9 * smooth(lin(u, 0.4, 1.2))));
          rig.bodyPos.set(x, stepTop(STEPS), LANES.cons - 0.25 * smooth(lin(u, 0, 0.9)));
          rig.root.updateMatrixWorld(true);
          rig.rotateRig('Neck', qX(-0.3 * smooth(lin(u, 0.4, 1.0))));
          // stands tall when the crown lands: chest up, shoulders back
          const up = smooth(lin(t, CROWN_AT, CROWN_AT + 0.4));
          rig.rotateRig('Spine2', qX(-0.12 * up));
          rig.rotateRig('Neck', qX(-0.12 * up));
        }
      }}
    >
      <Crown t={t} />
    </Climber>
  );
};

// ── CRASH DIET ──
export const crashOut: Out = {head: v3(0, 2, 0), drops: []};
const SWEAT = Array.from({length: 10}, (_, i) => ({t0: rnd(i) * 0.6, dir: v3(rnd(i + 3) - 0.5, 0.6 + 0.6 * rnd(i + 5), rnd(i + 7) - 0.5)}));
export const CrashClimber: React.FC<{t: number}> = ({t}) => {
  const fat = 1;
  return (
    <Climber
      shirt="#5b1f1f"
      fat={fat}
      out={crashOut}
      label={{text: 'CRASH DIET', color: '#FF4A4A', t}}
      pose={(rig, out) => {
        const z = LANES.crash;
        if (t < SLIP[0]) {
          const p = crashUp(t);
          const tired = lin(t, 4.5, 9.5);
          stairWalk(rig, p, CRASH_N, RUN_GAIT, z, {t, lean: 0.1 + 0.15 * tired, tremble: lin(t, 6, 9.5)});
        } else if (t < SLIDE[0]) {
          // loses the footing: the climbing pose tips back onto the seat
          const k = smooth(lin(t, SLIP[0], SLIP[1]));
          stairWalk(rig, crashUp(SLIP[0]), CRASH_N, RUN_GAIT, z, {t, lean: 0.25, tremble: 1});
          const a = rig.snapshot();
          const pa = rig.bodyPos.clone();
          const qa = rig.bodyQ.clone();
          sitTiredOn(rig, t, 52, z);
          const b = rig.snapshot();
          rig.blend(a, b, k);
          rig.bodyPos.copy(pa.lerp(rig.bodyPos, k));
          rig.bodyQ.copy(qa.slerp(rig.bodyQ, k));
          rig.root.updateMatrixWorld(true);
        } else {
          // slides down on his seat, bumping on each step; then sits there, exhausted
          const s = crashSlideP(t);
          const bump = 0.035 * Math.abs(Math.sin(Math.PI * s)) * (t < SLIDE[1] ? 1 : 0);
          sitTiredOn(rig, t, s, z);
          rig.bodyPos.y = stepTop(s) + bump + (rig.bodyPos.y - stepTop(Math.round(s) || 1)) * 0;
          if (t < SLIDE[1]) rig.rotateRig('Spine', qX(-0.35 * Math.sin(Math.PI * lin(t, SLIDE[0], SLIDE[1]))));
          rig.root.updateMatrixWorld(true);
        }
        // sweat flying off his head while he sprints
        out.drops = [];
        if (t < SLIP[1]) {
          const h = rig.joint('Head');
          for (const [i, d] of SWEAT.entries()) {
            const age = (t + d.t0) % 0.6;
            out.drops.push(h.clone().add(v3(0, 0.12, 0)).addScaledVector(d.dir, age * 0.9).add(v3(0, -2.2 * age * age, 0)));
            if (i > 3 + 6 * lin(t, 2, 8)) break;
          }
        }
      }}
    >
      <Sweat get={() => crashOut.drops ?? []} />
    </Climber>
  );
};
const dropMat = new THREE.MeshPhysicalMaterial({color: '#cfe6ff', roughness: 0, metalness: 0.1, transmission: 0.3, clearcoat: 1, envMapIntensity: 3});
const Sweat: React.FC<{get: () => THREE.Vector3[]}> = ({get}) => (
  <>
    {get().map((p, i) => (
      <mesh key={i} position={p} material={dropMat}>
        <sphereGeometry args={[0.018, 12, 10]} />
      </mesh>
    ))}
  </>
);

// ── MOTIVATION ──
export const motOut: Out = {head: v3(0, 2, 0)};
const phoneMat = new THREE.MeshStandardMaterial({color: '#111', roughness: 0.3, metalness: 0.4});
const screenMat = new THREE.MeshBasicMaterial({color: '#7fb6ff'});
export const MotClimber: React.FC<{t: number}> = ({t}) => (
  <Climber
    shirt="#6b5a1f"
    fat={1}
    out={motOut}
    label={{text: 'MOTIVATION', color: '#FFD23F', t}}
    pose={(rig, out) => {
      const z = LANES.mot;
      const p = motP(t);
      out.phone = undefined;
      const rest = MOT.rests.find(([a, b]) => t >= a && t < b);
      const run = MOT.runs.find(([a, b]) => t >= a && t < b);
      if (rest) {
        const [a, b, k] = rest;
        // sits down (0.35 s) … gets up (0.3 s before the next run)
        const sitK = smooth(lin(t, a, a + 0.35)) * (1 - smooth(lin(t, b - 0.3, b)));
        stairWalk(rig, k, MOT_N, RUN_GAIT, z, {t, phase: 0.25});
        const s0 = rig.snapshot();
        const p0 = rig.bodyPos.clone();
        const q0 = rig.bodyQ.clone();
        const o: Out = {head: v3(0, 0, 0)};
        sitPhoneOn(rig, t, k - 1, z, o);
        const s1 = rig.snapshot();
        rig.blend(s0, s1, sitK);
        rig.bodyPos.copy(p0.lerp(rig.bodyPos, sitK));
        rig.bodyQ.copy(q0.slerp(rig.bodyQ, sitK));
        rig.root.updateMatrixWorld(true);
        if (sitK > 0.6 && o.phone) out.phone = o.phone;
      } else if (run) {
        stairWalk(rig, p, MOT_N, RUN_GAIT, z, {t, lean: 0.08});
      } else stairWalk(rig, p, MOT_N, RUN_GAIT, z, {t});
    }}
  >
    <Phone get={() => motOut.phone} />
  </Climber>
);
const Phone: React.FC<{get: () => Out['phone']}> = ({get}) => {
  const ph = get();
  if (!ph) return null;
  return (
    <group position={ph.pos} quaternion={ph.quat}>
      <mesh material={phoneMat}>
        <boxGeometry args={[0.075, 0.15, 0.009]} />
      </mesh>
      <mesh position={[0, 0, 0.0051]} material={screenMat}>
        <planeGeometry args={[0.066, 0.138]} />
      </mesh>
    </group>
  );
};

// ── crown (from Reel 07) ──
const gold = new THREE.MeshStandardMaterial({color: '#f5c518', roughness: 0.25, metalness: 0.85, emissive: '#5a3c00', emissiveIntensity: 0.35});
export const Crown: React.FC<{t: number}> = ({t}) => {
  if (t < CROWN_AT) return null;
  const k = backOut(lin(t, CROWN_AT, CROWN_AT + 0.4), 2.2);
  const h = consOut.head;
  const r = 0.072;
  return (
    <group position={[h.x, h.y + 0.19 + 0.25 * (1 - lin(t, CROWN_AT, CROWN_AT + 0.3)), h.z]} scale={Math.max(0.001, k)}>
      <mesh position={[0, 0.022, 0]} material={gold}>
        <cylinderGeometry args={[r, r * 0.95, 0.045, 40, 1, true]} />
      </mesh>
      {[0, 1, 2, 3, 4].map((i) => {
        const a = (i / 5) * Math.PI * 2 + Math.PI / 2;
        return (
          <group key={i} position={[Math.cos(a) * r * 0.97, 0.06, Math.sin(a) * r * 0.97]}>
            <mesh material={gold}>
              <coneGeometry args={[0.022, 0.05, 4]} />
            </mesh>
            <mesh position={[0, 0.03, 0]}>
              <sphereGeometry args={[0.009, 10, 8]} />
              <meshStandardMaterial color={i % 2 ? '#e63946' : '#4cc9f0'} roughness={0.2} metalness={0.3} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};
export {CRASH_LOW, motP};
