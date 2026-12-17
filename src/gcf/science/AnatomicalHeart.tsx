import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

/**
 * Anatomical x-ray heart for the GoalCrush Fit template (replaces the Valentine symbol of gcf-vs/XrayHeart for
 * new episodes; that file is unchanged).
 *
 * Anatomy, in the body frame (x = the character's left, y = up, z = anterior), sizes of an adult heart (~12 cm):
 *  - left ventricle: forms the apex, which points down, forward and to the left; posterior-left
 *  - right ventricle: anterior-right, flatter, does not reach the apex
 *  - right atrium: right border, receives the superior and inferior venae cavae
 *  - left atrium: posterior, at the base; receives 4 pulmonary veins; left auricle beside the pulmonary trunk
 *  - aorta: from the LV, ascends to the right of the pulmonary trunk, arches backward over the left pulmonary
 *    artery to the left of the spine, and descends; its 3 arch branches (brachiocephalic, left common carotid,
 *    left subclavian) feed the head and arms
 *  - pulmonary trunk: from the RV, anterior and left of the aorta, divides under the arch into the right pulmonary
 *    artery (passes behind the ascending aorta) and the left pulmonary artery
 * Colour follows the textbook convention: red = oxygen-rich (aorta, systemic arteries, pulmonary veins), blue =
 * oxygen-poor (venae cavae, pulmonary trunk and arteries). Flow marks move in the real direction: away from the
 * heart in arteries (aorta, pulmonary arteries), toward it in veins (venae cavae, pulmonary veins).
 *
 * Beat without flicker: lub/dub are ≥ 50 ms wide (≈1.5 frames) and every value is averaged over 4 sub-samples of
 * the frame, so no single frame can catch or miss a peak. The peaks stay at 0.04 and 0.2 of the cycle, where the
 * foley heartbeats are placed (scripts/gcf/build-foley.mjs).
 */
export const RED = "#ff3b4a";
export const BLUE = "#3f7bff";
const MUSCLE = "#d9414c";

const wrap = (x: number, c: number) => ((x % c) + c) % c;
/** heart-sound pulse (0..~1) at time t: lub at 0.04, dub at 0.2 of the cycle, widths in seconds */
const lubDub = (t: number, hz: number) => {
  const c = 1 / hz;
  const s = wrap(t, c);
  const d = (at: number) =>
    Math.min(Math.abs(s - at * c), c - Math.abs(s - at * c));
  return (
    Math.exp(-((d(0.04) / 0.05) ** 2)) +
    0.6 * Math.exp(-((d(0.2) / 0.055) ** 2))
  );
};
/** ventricular systole envelope (0..1): contraction between lub and dub */
const systole = (t: number, hz: number) => {
  const c = 1 / hz;
  const s = wrap(t - 0.12 * c, c);
  const d = Math.min(s, c - s);
  return Math.exp(-((d / (0.08 * c + 0.035)) ** 2));
};
/** frame-averaged (4 sub-samples over one frame at `fps`) */
const avg = (
  f: (t: number, hz: number) => number,
  t: number,
  hz: number,
  fps: number,
) => {
  let a = 0;
  for (let i = 0; i < 4; i++) a += f(t + (i + 0.5) / 4 / fps, hz);
  return a / 4;
};
export const heartPulse = (t: number, hz: number, fps = 30) =>
  avg(lubDub, t, hz, fps);
export const heartSystole = (t: number, hz: number, fps = 30) =>
  avg(systole, t, hz, fps);

// ── materials ────────────────────────────────────────────────────────────────────────────────────────────────
/** shaded organ / great-vessel material: lambert + rim, optional flow marks along the tube (uv.x) */
/** depth-only pre-pass (no colour) */
const depthOnly = new THREE.MeshBasicMaterial({
  colorWrite: false,
  depthWrite: true,
  depthTest: true,
  transparent: true,
});
const organMaterial = (color: string, flow: boolean) =>
  new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uK: { value: 1 },
      uPulse: { value: 0 },
      uTime: { value: 0 },
      uSpeed: { value: 0.3 },
      uLen: { value: 0.1 },
      uFlow: { value: flow ? 1 : 0 },
    },
    vertexShader: `varying vec3 vN; varying vec3 vV; varying vec2 vUv;
      void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = normalize(-mv.xyz); vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uK; uniform float uPulse; uniform float uTime; uniform float uSpeed; uniform float uLen; uniform float uFlow;
      varying vec3 vN; varying vec3 vV; varying vec2 vUv;
      void main(){
        vec3 n = normalize(vN);
        float lam = max(dot(n, normalize(vec3(-0.45, 0.6, 0.65))), 0.0);
        float rim = pow(1.0 - max(dot(n, normalize(vV)), 0.0), 2.2);
        vec3 c = uColor * (0.28 + 0.72 * lam) + uColor * rim * 0.9 + vec3(1.0, 0.85, 0.85) * pow(lam, 18.0) * 0.25;
        if (uFlow > 0.5) {
          float d = vUv.x * uLen - uTime * uSpeed;        // metres along the vessel, moving with the blood
          float cell = fract(d / 0.035);
          float mark = smoothstep(0.0, 0.3, cell) * (1.0 - smoothstep(0.45, 0.8, cell));
          c += uColor * mark * 0.55;
        }
        c *= 1.0 + 0.1 * uPulse;
        gl_FragColor = vec4(c, uK);
      }`,
    // colour pass: after the depth pre-pass (renderOrder 11), so chambers and vessels hide each other correctly
    // whatever order the transparent list is sorted in, and the heart draws over the translucent x-ray body
    transparent: true,
    depthTest: true,
    depthWrite: false,
    depthFunc: THREE.LessEqualDepth,
  });

/** systemic arteries along the limbs: additive glow tubes with flow marks (same look as the approved x-ray) */
const arteryMaterial = (color: string) =>
  new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uFlow: { value: 1 },
      uLen: { value: 1 },
      uK: { value: 1 },
      uColor: { value: new THREE.Color(color) },
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uTime; uniform float uFlow; uniform float uLen; uniform float uK; uniform vec3 uColor; varying vec2 vUv;
      void main(){
        float d = vUv.x * uLen - uTime * uFlow;
        float cell = fract(d / 0.16);
        float pulse = smoothstep(0.0, 0.25, cell) * (1.0 - smoothstep(0.35, 0.7, cell));
        float edge = 1.0 - abs(vUv.y - 0.5) * 2.0;
        float a = (0.34 + 0.8 * pulse) * (0.4 + 0.6 * edge);
        gl_FragColor = vec4(uColor * (0.7 + 0.8 * pulse), a * uK);
      }`,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

// ── geometry (heart frame, metres) ───────────────────────────────────────────────────────────────────────────
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** egg along +y (base) → −y (apex), radius R, length L, depth factor fz */
const egg = (R: number, L: number, fz: number) => {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 40; i++) {
    const s = 1 - (2 * i) / 40; // +1 base … −1 apex
    const r =
      R *
      Math.sqrt(Math.max(0, 1 - s * s)) *
      (0.5 + (0.5 * (s + 1)) / 2 + 0.12);
    pts.push(new THREE.Vector2(Math.max(r, 1e-4), (s * L) / 2));
  }
  const g = new THREE.LatheGeometry(pts, 48);
  g.scale(1, 1, fz);
  return g;
};
const ellipsoid = (rx: number, ry: number, rz: number) => {
  const g = new THREE.SphereGeometry(1, 40, 28);
  g.scale(rx, ry, rz);
  return g;
};
const tube = (pts: THREE.Vector3[], r: number) => {
  const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal");
  return {
    g: new THREE.TubeGeometry(curve, 64, r, 18, false),
    len: curve.getLength(),
    curve,
  };
};
/** base → apex axis of the ventricles: down, forward, to the left */
const AXIS = V(0.5, -0.72, 0.45).normalize();
const orient = (axis: THREE.Vector3) =>
  new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), axis.clone().negate());

type Part = {
  id: string;
  geometry: THREE.BufferGeometry;
  color: string;
  position?: THREE.Vector3;
  quaternion?: THREE.Quaternion;
  ventricle?: boolean;
  flow?: { len: number; speed: number };
};

/** the heart and great vessels, in the heart frame (origin ≈ centre of the heart) */
export const buildHeart = () => {
  const parts: Part[] = [];
  // ventricles (LV forms the apex; RV anterior-right, flatter and shorter)
  parts.push({
    id: "LV",
    geometry: egg(0.041, 0.115, 0.92),
    color: MUSCLE,
    position: V(0.012, -0.018, -0.004),
    quaternion: orient(AXIS),
    ventricle: true,
  });
  parts.push({
    id: "RV",
    geometry: egg(0.037, 0.088, 0.7),
    color: "#c93a47",
    position: V(-0.012, -0.008, 0.018),
    quaternion: orient(V(0.38, -0.75, 0.5).normalize()),
    ventricle: true,
  });
  // atria
  parts.push({
    id: "RA",
    geometry: ellipsoid(0.027, 0.031, 0.025),
    color: "#b8414f",
    position: V(-0.04, 0.026, 0.0),
  });
  parts.push({
    id: "LA",
    geometry: ellipsoid(0.028, 0.019, 0.02),
    color: "#c24450",
    position: V(0.006, 0.032, -0.028),
  });
  parts.push({
    id: "LAA",
    geometry: ellipsoid(0.013, 0.007, 0.011),
    color: "#c24450",
    position: V(0.03, 0.036, 0.006),
    quaternion: new THREE.Quaternion().setFromEuler(
      new THREE.Euler(0, 0, -0.5),
    ),
  });
  // great vessels (paths start where the blood starts)
  const add = (
    id: string,
    color: string,
    pts: THREE.Vector3[],
    r: number,
    speed: number,
  ) => {
    const t = tube(pts, r);
    parts.push({ id, geometry: t.g, color, flow: { len: t.len, speed } });
    return t;
  };
  const aorta = add(
    "Aorta",
    RED,
    [
      V(0.002, 0.02, 0.004),
      V(-0.006, 0.05, 0.012),
      V(-0.008, 0.078, 0.008),
      V(0.002, 0.098, -0.008),
      V(0.02, 0.096, -0.03),
      V(0.026, 0.07, -0.046),
      V(0.024, 0.02, -0.052),
      V(0.02, -0.06, -0.054),
    ],
    0.0125,
    0.3,
  );
  add(
    "PT",
    BLUE,
    [
      V(0.01, 0.02, 0.03),
      V(0.016, 0.046, 0.026),
      V(0.018, 0.066, 0.008),
      V(0.016, 0.072, -0.008),
    ],
    0.0115,
    0.25,
  );
  add(
    "LPA",
    BLUE,
    [
      V(0.016, 0.072, -0.008),
      V(0.036, 0.076, -0.016),
      V(0.06, 0.07, -0.024),
      V(0.08, 0.064, -0.028),
    ],
    0.0085,
    0.25,
  );
  add(
    "RPA",
    BLUE,
    [
      V(0.016, 0.072, -0.008),
      V(-0.006, 0.07, -0.014),
      V(-0.036, 0.066, -0.022),
      V(-0.074, 0.062, -0.028),
    ],
    0.0085,
    0.25,
  );
  add(
    "SVC",
    BLUE,
    [
      V(-0.034, 0.13, -0.008),
      V(-0.035, 0.095, -0.004),
      V(-0.036, 0.06, -0.001),
      V(-0.036, 0.04, 0.0),
    ],
    0.0095,
    0.2,
  );
  add(
    "IVC",
    BLUE,
    [
      V(-0.03, -0.085, -0.034),
      V(-0.033, -0.045, -0.026),
      V(-0.035, -0.008, -0.012),
      V(-0.036, 0.012, -0.004),
    ],
    0.011,
    0.2,
  );
  for (const [sx, dy] of [
    [1, 0.008],
    [1, -0.008],
    [-1, 0.008],
    [-1, -0.008],
  ] as const) {
    add(
      `PV${sx > 0 ? "L" : "R"}${dy > 0 ? "s" : "i"}`,
      RED,
      [
        V(0.07 * sx + 0.006, 0.034 + dy * 2.2, -0.036),
        V(0.045 * sx + 0.006, 0.033 + dy, -0.032),
        V(0.022 * sx + 0.006, 0.032 + dy * 0.5, -0.029),
      ],
      0.0055,
      0.2,
    );
  }
  // arch branches: brachiocephalic (→ right subclavian + right common carotid), left common carotid, left subclavian
  const arch = (u: number) => aorta.curve.getPoint(u);
  const bc0 = arch(0.33);
  const lcc0 = arch(0.39);
  const lsa0 = arch(0.45);
  const branches = {
    rightArm: [
      bc0,
      bc0.clone().add(V(-0.012, 0.03, 0.002)),
      V(-0.03, 0.135, -0.004),
    ],
    neckR: [bc0, bc0.clone().add(V(-0.012, 0.03, 0.002)), V(-0.022, 0.16, 0.0)],
    neckL: [lcc0, lcc0.clone().add(V(0.004, 0.03, 0.004)), V(0.014, 0.16, 0.0)],
    leftArm: [lsa0, lsa0.clone().add(V(0.01, 0.026, 0)), V(0.032, 0.13, -0.01)],
    legs: [arch(1)],
  };
  for (const [k, pts] of Object.entries(branches))
    if (k !== "legs")
      add(`branch-${k}`, RED, pts, k.startsWith("neck") ? 0.0055 : 0.0065, 0.3);
  return { parts, branches };
};

/** anatomical labels for the preview (heart frame) */
export const HEART_LABELS: {
  text: string;
  at: THREE.Vector3;
  color: string;
}[] = [
  { text: "Left ventricle", at: V(0.04, -0.045, 0.02), color: "#ffffff" },
  { text: "Right ventricle", at: V(-0.016, -0.02, 0.042), color: "#ffffff" },
  { text: "Right atrium", at: V(-0.062, 0.026, 0.006), color: "#ffffff" },
  { text: "Left atrium", at: V(0.006, 0.034, -0.05), color: "#ffffff" },
  { text: "Aorta", at: V(0.002, 0.1, -0.008), color: RED },
  { text: "Pulmonary trunk", at: V(0.02, 0.05, 0.036), color: BLUE },
  { text: "L pulmonary artery", at: V(0.07, 0.068, -0.026), color: BLUE },
  { text: "R pulmonary artery", at: V(-0.066, 0.064, -0.026), color: BLUE },
  { text: "Superior vena cava", at: V(-0.034, 0.12, -0.008), color: BLUE },
  { text: "Inferior vena cava", at: V(-0.031, -0.075, -0.03), color: BLUE },
  { text: "Pulmonary veins", at: V(0.06, 0.03, -0.035), color: RED },
];

/** the heart and great vessels at `matrix` (heart frame → parent space) */
export const HeartModel: React.FC<{
  matrix: THREE.Matrix4;
  k: number;
  t: number;
  pulse: number;
  systole: number;
  flow: number;
}> = ({ matrix, k, t, pulse, systole: sys, flow }) => {
  const heart = useMemo(buildHeart, []);
  const mats = useMemo(
    () => heart.parts.map((p) => organMaterial(p.color, Boolean(p.flow))),
    [heart],
  );
  // the ventricles contract a few % in systole
  const vk = 1 - 0.06 * sys;
  return (
    <group matrixAutoUpdate={false} matrix={matrix}>
      {heart.parts.map((p, i) => {
        const m = mats[i];
        m.uniforms.uK.value = k;
        m.uniforms.uPulse.value = pulse;
        m.uniforms.uTime.value = t;
        if (p.flow) {
          m.uniforms.uLen.value = p.flow.len;
          m.uniforms.uSpeed.value = p.flow.speed * (0.6 + 0.4 * flow);
        }
        const s = p.ventricle ? vk : 1;
        const pose = {
          position:
            p.position?.toArray() ?? ([0, 0, 0] as [number, number, number]),
          quaternion: (p.quaternion ?? new THREE.Quaternion()).toArray() as [
            number,
            number,
            number,
            number,
          ],
          scale: [s, s, s] as [number, number, number],
        };
        return (
          <React.Fragment key={p.id}>
            <mesh
              geometry={p.geometry}
              material={depthOnly}
              {...pose}
              renderOrder={11}
              frustumCulled={false}
            />
            <mesh
              geometry={p.geometry}
              material={m}
              {...pose}
              renderOrder={12}
              frustumCulled={false}
            />
          </React.Fragment>
        );
      })}
    </group>
  );
};

// ── component ────────────────────────────────────────────────────────────────────────────────────────────────
/** the heart frame of a posed coach, in the coach's parent space: origin, basis (x left, y up, z anterior) */
const bodyFrame = (at: (n: string) => THREE.Vector3) => {
  const s1 = at("Spine1");
  const s2 = at("Spine2");
  const up = at("Neck").sub(at("Spine")).normalize();
  const left = at("LeftShoulder").sub(at("RightShoulder"));
  left.addScaledVector(up, -left.dot(up)).normalize();
  const fwd = left.clone().cross(up).normalize();
  const m = new THREE.Matrix4().makeBasis(left, up, fwd);
  // behind the sternum, slightly to the left of the midline
  const origin = s1
    .clone()
    .lerp(s2, 0.75)
    .addScaledVector(left, 0.018)
    .addScaledVector(fwd, 0.055);
  m.setPosition(origin);
  return m;
};

/** systemic arteries: from an arch branch along the limb bones */
const LIMBS: Record<string, string[]> = {
  rightArm: ["RightShoulder", "RightArm", "RightForeArm", "RightHand"],
  leftArm: ["LeftShoulder", "LeftArm", "LeftForeArm", "LeftHand"],
  neckR: ["Head"],
  neckL: ["Head"],
  legsL: ["Hips", "LeftUpLeg", "LeftLeg", "LeftFoot"],
  legsR: ["Hips", "RightUpLeg", "RightLeg", "RightFoot"],
};

export const AnatomicalHeart: React.FC<{
  root: THREE.Object3D;
  bones: Record<string, THREE.Bone>;
  k: number;
  t: number;
  beatHz: number;
  flow: number;
  fps?: number;
  /** size factor (1 = adult heart) */
  scale?: number;
}> = ({ root, bones, k, t, beatHz, flow, fps = 30, scale = 1.12 }) => {
  const heart = useMemo(buildHeart, []);
  const artMats = useMemo(
    () => Object.keys(LIMBS).map(() => arteryMaterial(RED)),
    [],
  );
  const prev = useRef<THREE.BufferGeometry[]>([]);
  const toParent = root.matrix
    .clone()
    .multiply(root.matrixWorld.clone().invert());
  const at = (n: string) =>
    new THREE.Vector3()
      .setFromMatrixPosition(bones[n].matrixWorld)
      .applyMatrix4(toParent);
  const frame = bodyFrame(at).multiply(
    new THREE.Matrix4().makeScale(scale, scale, scale),
  );
  const pulse = heartPulse(t, beatHz, fps);
  const sys = heartSystole(t, beatHz, fps);
  // limb arteries start at the arch branch ends (heart frame → parent space)
  const P = (v: THREE.Vector3) => v.clone().applyMatrix4(frame);
  const start: Record<string, THREE.Vector3[]> = {
    rightArm: heart.branches.rightArm.map(P),
    leftArm: heart.branches.leftArm.map(P),
    neckR: heart.branches.neckR.map(P),
    neckL: heart.branches.neckL.map(P),
    legsL: heart.branches.legs.map(P),
    legsR: heart.branches.legs.map(P),
  };
  const fwd = new THREE.Vector3().setFromMatrixColumn(frame, 2).normalize();
  const geoms = Object.entries(LIMBS).map(([key, path]) => {
    const s = start[key];
    const side = new THREE.Vector3()
      .setFromMatrixColumn(frame, 0)
      .normalize()
      .multiplyScalar(key === "neckL" ? 0.022 : -0.022);
    const pts = key.startsWith("neck")
      ? [
          s[s.length - 1],
          s[s.length - 1].clone().lerp(at("Head"), 0.6).add(side),
          at("Head").add(side).addScaledVector(fwd, 0.01),
        ]
      : [s[s.length - 1], ...path.map((n) => at(n).addScaledVector(fwd, 0.02))];
    const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal");
    return {
      g: new THREE.TubeGeometry(
        curve,
        72,
        key.startsWith("neck") ? 0.007 : 0.009,
        6,
        false,
      ),
      len: curve.getLength(),
    };
  });
  useEffect(() => {
    const old = prev.current;
    prev.current = geoms.map((x) => x.g);
    old.forEach((g) => g.dispose());
  });
  if (k <= 0.001) return null;
  return (
    <group>
      {geoms.map((x, i) => {
        const m = artMats[i];
        m.uniforms.uTime.value = t;
        m.uniforms.uFlow.value = flow;
        m.uniforms.uLen.value = x.len;
        m.uniforms.uK.value = k;
        return (
          <mesh
            key={i}
            geometry={x.g}
            material={m}
            renderOrder={10}
            frustumCulled={false}
          />
        );
      })}
      <HeartModel
        matrix={frame}
        k={k}
        t={t}
        pulse={pulse}
        systole={sys}
        flow={flow}
      />
    </group>
  );
};
