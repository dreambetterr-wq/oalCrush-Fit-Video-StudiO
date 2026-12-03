import * as THREE from 'three';

/**
 * Custom GLSL materials for the GOALCRUSH FIT look.
 * All animated inputs are uniforms set from the current frame → deterministic.
 */

const commonVertex = /* glsl */ `
  varying vec3 vN;
  varying vec3 vWorld;
  varying vec3 vViewDir;
`;

// ---------------------------------------------------------------------------
// Holographic / X-ray skin — fresnel rim, contour lines, scan beam, fat heatmap
// ---------------------------------------------------------------------------
export const createHologramMaterial = (color = new THREE.Color('#35ff8c')) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
    uniforms: {
      uColor: {value: color},
      uFatColor: {value: new THREE.Color('#ffb02e')},
      uOpacity: {value: 1},
      uScanY: {value: -10},
      uGrid: {value: 1},
      uFat: {value: 0},
      uFatTint: {value: 0},
      uTime: {value: 0},
    },
    vertexShader: /* glsl */ `
      ${commonVertex}
      attribute float fat;
      uniform float uFat;
      varying float vFat;
      void main() {
        float f = fat;
        vFat = f;
        vec3 p = position + normal * f * uFat;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorld = wp.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        vViewDir = cameraPosition - wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      ${commonVertex}
      varying float vFat;
      uniform vec3 uColor;
      uniform vec3 uFatColor;
      uniform float uOpacity;
      uniform float uScanY;
      uniform float uGrid;
      uniform float uFatTint;
      uniform float uTime;
      void main() {
        vec3 n = normalize(vN);
        vec3 v = normalize(vViewDir);
        float fres = pow(1.0 - abs(dot(n, v)), 2.4);
        float lines = smoothstep(0.965, 1.0, abs(sin(vWorld.y * 157.0))) * uGrid;
        float scan = exp(-pow((vWorld.y - uScanY) * 14.0, 2.0));
        float fatMask = smoothstep(0.008, 0.04, vFat) * uFatTint;
        vec3 base = mix(uColor, uFatColor, fatMask);
        vec3 col = base * (0.05 + fres * 1.15 + lines * 0.22 + fatMask * 0.35)
                 + vec3(0.9, 1.0, 0.95) * scan * (0.25 + fres) * 0.7;
        float a = uOpacity * clamp(0.06 + fres + lines * 0.2 + scan * 0.6 + fatMask * 0.3, 0.0, 1.0);
        gl_FragColor = vec4(col * a, a);
      }
    `,
  });

// ---------------------------------------------------------------------------
// Muscle — striated fibres, wrap lighting, activation glow
// ---------------------------------------------------------------------------
export const createMuscleMaterial = (fiber: readonly [number, number, number]) =>
  new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uFiber: {value: new THREE.Vector3(...fiber)},
      uBase: {value: new THREE.Color('#9a1a2b')},
      uHighlight: {value: new THREE.Color('#ff9aa5')},
      uGlow: {value: new THREE.Color('#35ff8c')},
      uActivation: {value: 0},
      uPulse: {value: 0},
      uOpacity: {value: 1},
      uInset: {value: 0},
      uFlesh: {value: 0},
      uRevealY: {value: -10},
      uKeyDir: {value: new THREE.Vector3(0.6, 0.8, 0.9).normalize()},
      uFillDir: {value: new THREE.Vector3(-0.8, 0.2, 0.3).normalize()},
    },
    vertexShader: /* glsl */ `
      ${commonVertex}
      uniform float uInset;
      void main() {
        vec4 wp = modelMatrix * vec4(position - normal * uInset, 1.0);
        vWorld = wp.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        vViewDir = cameraPosition - wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      ${commonVertex}
      uniform vec3 uFiber, uBase, uHighlight, uGlow, uKeyDir, uFillDir;
      uniform float uActivation, uPulse, uOpacity, uFlesh, uRevealY;
      void main() {
        if (vWorld.y < uRevealY) discard;
        vec3 n = normalize(vN);
        vec3 v = normalize(vViewDir);
        vec3 across = normalize(cross(uFiber, n) + vec3(1e-4));
        float s = dot(vWorld, across);
        float along = dot(vWorld, uFiber);
        float f1 = 0.5 + 0.5 * sin(s * 1500.0 + sin(along * 70.0) * 1.6);
        float f2 = 0.5 + 0.5 * sin(s * 420.0 + 1.3);
        float fib = f1 * 0.55 + f2 * 0.45;
        float stripe = mix(0.62, 1.08, fib);
        float key = dot(n, uKeyDir);
        float wrap = max((key + 0.45) / 1.45, 0.0);
        float fill = max(dot(n, uFillDir), 0.0);
        vec3 h = normalize(uKeyDir + v);
        float spec = pow(max(dot(n, h), 0.0), 22.0) * (0.08 + 0.22 * f1);
        float fres = pow(1.0 - max(dot(n, v), 0.0), 3.0);
        stripe = mix(stripe, 0.8, uFlesh);
        vec3 base = mix(uBase, uBase * vec3(0.45, 0.32, 0.34), uFlesh);
        vec3 col = base * stripe * (0.1 + 0.95 * wrap + 0.25 * fill)
                 + uHighlight * spec
                 + uGlow * fres * 0.18;
        // Activation: muscle "lights up" from inside along its fibres
        float act = uActivation * (0.75 + 0.25 * uPulse);
        vec3 hot = uBase * stripe * (1.5 + 1.1 * wrap) + vec3(0.32, 0.06, 0.02) * f1;
        col = mix(col, hot, act);
        col += uGlow * fres * act * 1.2;
        // reveal edge: a glowing line where the scan front is "painting" muscle in
        col += uGlow * exp(-(vWorld.y - uRevealY) * 90.0) * 2.0 * step(-5.0, uRevealY);
        gl_FragColor = vec4(col, uOpacity);
      }
    `,
  });

// ---------------------------------------------------------------------------
// Bone — ivory X-ray
// ---------------------------------------------------------------------------
export const createBoneMaterial = () =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {uOpacity: {value: 0}, uColor: {value: new THREE.Color('#e8f5ee')}},
    vertexShader: /* glsl */ `
      ${commonVertex}
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        vViewDir = cameraPosition - wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      ${commonVertex}
      uniform float uOpacity;
      uniform vec3 uColor;
      void main() {
        vec3 n = normalize(vN);
        vec3 v = normalize(vViewDir);
        float fres = pow(1.0 - abs(dot(n, v)), 1.8);
        float a = uOpacity * (0.08 + fres * 0.75);
        gl_FragColor = vec4(uColor * a, a);
      }
    `,
  });

// ---------------------------------------------------------------------------
// Physical "sculpture" skin with fat-layer morph (realistic hero look)
// ---------------------------------------------------------------------------
export const createSculptureMaterial = (fatUniform: {value: number}) => {
  const m = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#5a605d'),
    roughness: 0.48,
    metalness: 0.05,
    clearcoat: 0.25,
    clearcoatRoughness: 0.5,
    sheen: 0.6,
    sheenRoughness: 0.5,
    sheenColor: new THREE.Color('#2a8f5c'),
    transparent: true,
  });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uFat = fatUniform;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float fat;\nuniform float uFat;')
      .replace('#include <begin_vertex>', 'vec3 transformed = vec3(position) + objectNormal * fat * uFat;');
  };
  return m;
};

// ---------------------------------------------------------------------------
// Adipocyte (fat cell) — instanced, lipid-filled, translucent membrane
// ---------------------------------------------------------------------------
export const createFatCellMaterial = () =>
  new THREE.ShaderMaterial({
    uniforms: {
      uTime: {value: 0},
      uCore: {value: new THREE.Color('#ffc44d')},
      uDeep: {value: new THREE.Color('#b8600f')},
      uRim: {value: new THREE.Color('#fff4d6')},
      uGlow: {value: new THREE.Color('#35ff8c')},
      uBurn: {value: 0},
      uKeyDir: {value: new THREE.Vector3(0.4, 0.9, 0.6).normalize()},
    },
    vertexShader: /* glsl */ `
      ${commonVertex}
      attribute float aSeed;
      attribute float aBurn;
      uniform float uTime;
      varying float vSeed;
      varying float vBurn;
      void main() {
        vSeed = aSeed;
        vBurn = aBurn;
        vec3 p = position;
        p *= 1.0 + 0.025 * sin(uTime * 1.7 + aSeed * 31.0 + position.y * 5.0 + position.x * 3.0);
        vec4 wp = modelMatrix * instanceMatrix * vec4(p, 1.0);
        vWorld = wp.xyz;
        vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        vViewDir = cameraPosition - wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      ${commonVertex}
      varying float vSeed;
      varying float vBurn;
      uniform vec3 uCore, uDeep, uRim, uGlow, uKeyDir;
      uniform float uBurn;
      void main() {
        vec3 n = normalize(vN);
        vec3 v = normalize(vViewDir);
        float ndv = max(dot(n, v), 0.0);
        float fres = pow(1.0 - ndv, 2.2);
        float wrap = max((dot(n, uKeyDir) + 0.6) / 1.6, 0.0);
        vec3 h = normalize(uKeyDir + v);
        float spec = pow(max(dot(n, h), 0.0), 60.0);
        // subsurface: bright lipid core seen through the membrane
        vec3 col = mix(uDeep * 0.55, uCore, pow(ndv, 1.2)) * (0.26 + 0.62 * wrap);
        col += uRim * pow(fres, 1.6) * 0.75 + vec3(1.0) * spec * 0.3;
        col *= 0.8 + 0.35 * fract(vSeed * 7.13);
        // depth haze: far cells sink into the warm dark
        float dist = length(vViewDir);
        col *= exp(-max(dist - 3.6, 0.0) * 0.4);
        float burn = clamp(vBurn * uBurn, 0.0, 1.0);
        col = mix(col, col * 0.55 + uGlow * fres * 1.4, burn);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

/** Generic glowing particle (additive). */
export const createGlowMaterial = (color: string, opacity = 1) =>
  new THREE.MeshBasicMaterial({
    color: new THREE.Color(color),
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
