import * as THREE from 'three';
import {BODY, MUSCLES, MuscleGroup} from './coachAsset';

/**
 * Coach skin: matte white studio "mannequin" material (kit spec). Black
 * shorts come from vertex colours. Muscle activation turns electric blue and
 * is controlled per side (bind-pose x > 0 is the coach's left side).
 *
 * uXray blends to the anatomical line-art look: a dark body, white
 * silhouette/contour lines, and blue working muscles with fibre striations.
 */
export type Activation = Partial<Record<MuscleGroup, number>>;

export type CoachMaterial = THREE.MeshStandardMaterial & {
  userData: {
    uAL0: {value: THREE.Vector4};
    uAL1: {value: THREE.Vector4};
    uAR0: {value: THREE.Vector4};
    uAR1: {value: THREE.Vector4};
    uXray: {value: number};
    uBlue: {value: THREE.Color};
    uRim: {value: THREE.Color};
    uRimK: {value: number};
    uRimCloth: {value: number};
    uShirt: {value: THREE.Color};
    uShirtK: {value: number};
    uCrisp: {value: number};
    uLogo: {value: THREE.Texture};
    uLogoK: {value: number};
    uLogoY: {value: number};
    uLogoW: {value: number};
    uLogoX: {value: number};
    uSmoothSeam: {value: number};
    uHideHands: {value: number};
    uShortsCol: {value: THREE.Color};
    uShortsBot: {value: number};
    uBand: {value: number};
    uBandCol: {value: THREE.Color};
    uStripe: {value: THREE.Color};
    uStripeK: {value: number};
    uHem: {value: number};
  };
};

const BLANK = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
BLANK.needsUpdate = true;

export const createCoachMaterial = (): CoachMaterial => {
  const u = {
    uAL0: {value: new THREE.Vector4()},
    uAL1: {value: new THREE.Vector4()},
    uAR0: {value: new THREE.Vector4()},
    uAR1: {value: new THREE.Vector4()},
    uXray: {value: 0},
    uBlue: {value: new THREE.Color('#3D7BFF')},
    // optional accent outline glow (fresnel rim), off by default
    uRim: {value: new THREE.Color('#ffffff')},
    uRimK: {value: 0},
    // 1: the rim glows over the clothes too (Reel #05) · 0: clothes keep their colour, thin line on the shirt only
    uRimCloth: {value: 1},
    // optional plain T-shirt (mask baked in aShirt), off by default
    uShirt: {value: new THREE.Color('#ffffff')},
    uShirtK: {value: 0},
    // per-pixel shorts edge (instead of the per-vertex colour)
    uCrisp: {value: 0},
    // optional chest print on the T-shirt (transparent texture, sRGB), planar in bind space
    uLogo: {value: BLANK as THREE.Texture},
    uLogoK: {value: 0},
    uLogoY: {value: 0},
    uLogoW: {value: 0.15},
    // logo centre, sideways from the body midline in metres (+ = the coach's left chest); 0 = centred
    uLogoX: {value: 0},
    // opt-in: smooth the shading of the sternum/linea alba groove under the shirt, so it does not read as a seam
    uSmoothSeam: {value: 0},
    // opt-in (Reel #07): hide the mesh hands (the reel draws mitten hands), shorts colour / hem
    // height (fraction of body height) and a waistband under the shirt hem
    uHideHands: {value: 0},
    uShortsCol: {value: new THREE.Color(0.035, 0.035, 0.0357)},
    uShortsBot: {value: 0.385},
    uBand: {value: 0},
    uBandCol: {value: new THREE.Color('#222428')},
    // GoalCrush kit trim (opt-in): a thin neon line over each shoulder and down the sleeve,
    // and one side stripe on each leg of the shorts
    uStripe: {value: new THREE.Color('#8CF24A')},
    uStripeK: {value: 0},
    // shirt hem height (fraction of body height); raised when seated so the folded belly never shows the shirt
    // colour between the thighs (default = the original hem)
    uHem: {value: 0.555},
  };
  const m = new THREE.MeshStandardMaterial({color: 0xffffff, vertexColors: true, roughness: 0.62, metalness: 0}) as CoachMaterial;
  m.userData = u;
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u, {
      uMinY: {value: BODY.minY},
      uBodyH: {value: BODY.H},
      uCx: {value: BODY.cx},
      uShX: {value: BODY.shoulderX},
      uNeck: {value: BODY.neck},
      uArmL0: {value: BODY.armL0},
      uArmL1: {value: BODY.armL1},
      uArmR0: {value: BODY.armR0},
      uArmR1: {value: BODY.armR1},
      uHip: {value: BODY.hip},
    });
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec4 aM0; attribute vec4 aM1; attribute float aHand; varying float vHand;
        uniform float uSmoothSeam; uniform float uShirtK; uniform float uCx; uniform float uMinY; uniform float uBodyH; uniform vec3 uNeck; uniform vec3 uHip;
        uniform vec4 uAL0; uniform vec4 uAL1; uniform vec4 uAR0; uniform vec4 uAR1;
        varying float vAct; varying vec3 vBind;`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
        if (uSmoothSeam * uShirtK > 0.0) {
          // the sculpted midline groove under the shirt: damp the sideways normal near the centre line (front trunk only)
          float sx = abs(position.x - uCx);
          float yn = (position.y - uMinY) / uBodyH;
          float w = uSmoothSeam * uShirtK * (1.0 - smoothstep(0.035, 0.07, sx)) * smoothstep(0.54, 0.57, yn) * (1.0 - smoothstep(uNeck.y - 0.06, uNeck.y - 0.02, position.y)) * smoothstep(uHip.z - 0.02, uHip.z + 0.04, position.z);
          objectNormal = normalize(vec3(objectNormal.x * (1.0 - w), objectNormal.yz));
        }`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vBind = position;
        vHand = aHand;
        bool leftSide = position.x >= 0.0;
        vAct = clamp(dot(aM0, leftSide ? uAL0 : uAR0) + dot(aM1, leftSide ? uAL1 : uAR1), 0.0, 1.0);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uBlue; uniform float uXray; uniform vec3 uRim; uniform float uRimK; uniform float uRimCloth; uniform vec3 uShirt; uniform float uShirtK; uniform float uCrisp; uniform sampler2D uLogo; uniform float uLogoK; uniform float uLogoY; uniform float uLogoW; uniform float uLogoX; uniform float uHideHands; uniform vec3 uShortsCol; uniform float uShortsBot; uniform float uBand; uniform vec3 uBandCol;\nuniform float uMinY; uniform float uBodyH; uniform float uCx; uniform float uShX; uniform vec3 uNeck; uniform vec3 uArmL0; uniform vec3 uArmL1; uniform vec3 uArmR0; uniform vec3 uArmR1; uniform vec3 uHip; uniform vec3 uStripe; uniform float uStripeK; uniform float uHem;\nvarying float vAct; varying vec3 vBind; varying float vHand;\n\
float segT(vec3 p, vec3 a, vec3 b, out float d) { vec3 ab = b - a; float t = dot(p - a, ab) / dot(ab, ab); d = length(p - (a + ab * t)); return t; }\n\
float shortsMask(vec3 p) { float yn = (p.y - uMinY) / uBodyH; float ax = abs(p.x - uCx); return smoothstep(uShortsBot - 0.002, uShortsBot + 0.002, yn) * (1.0 - smoothstep(0.583, 0.587, yn)) * (1.0 - smoothstep(0.158 * uBodyH, 0.162 * uBodyH, ax)); }\n\
// shoulder/sleeve trim: the line on top of the arm (side facing up in the bind pose), carried over the shoulder to the collar\n\
float sleeveStripe(vec3 p) {\n\
  vec3 a = p.x >= uCx ? uArmL0 : uArmR0; vec3 b = p.x >= uCx ? uArmL1 : uArmR1;\n\
  vec3 ax = normalize(b - a); vec3 top = normalize(vec3(0.0, 1.0, 0.0) - ax * ax.y); vec3 fr = cross(ax, top);\n\
  vec3 r = p - a; r -= ax * dot(r, ax); float t = dot(p - a, b - a) / dot(b - a, b - a);\n\
  float line = 1.0 - smoothstep(0.0085, 0.0105, abs(dot(r, fr)));\n\
  return line * step(0.0, dot(r, top)) * smoothstep(0.075, 0.085, abs(p.x - uCx)) * (1.0 - smoothstep(0.395, 0.405, t));\n\
}\n\
// shorts side stripe: a vertical band on the outside of each leg, at the depth of the hips\n\
float shortsStripe(vec3 p) { return (1.0 - smoothstep(0.0095, 0.0115, abs(p.z - uHip.z))) * smoothstep(0.07 * uBodyH, 0.078 * uBodyH, abs(p.x - uCx)); }\n\
float shirtMask(vec3 p) {\n\
  float yn = (p.y - uMinY) / uBodyH; float ax = abs(p.x - uCx); float d;\n\
  float t = p.x >= uCx ? segT(p, uArmL0, uArmL1, d) : segT(p, uArmR0, uArmR1, d);\n\
  float hem = smoothstep(uHem - 0.002, uHem + 0.002, yn);\n\
  float u = clamp(ax / 0.08, 0.0, 1.0);\n\
  float neckY = uNeck.y - 0.012 - 0.04 * (1.0 - u * u) * smoothstep(0.0, 0.06, p.z - uNeck.z);\n\
  float nearNeck = 1.0 - smoothstep(0.07, 0.085, ax);\n\
  float below = (1.0 - nearNeck * smoothstep(neckY - 0.004, neckY, p.y)) * (1.0 - smoothstep(uNeck.y + 0.08, uNeck.y + 0.09, p.y));\n\
  float tube = 1.0 - smoothstep(0.115, 0.135, d);\n\
  float beyond = tube * smoothstep(0.405, 0.415, t) * smoothstep(uShX, uShX + 0.04, ax);\n\
  float trunk = hem * below * (1.0 - smoothstep(uShX + 0.1, uShX + 0.13, ax)) * (1.0 - beyond);\n\
  float sleeve = tube * smoothstep(-0.05, 0.0, t) * (1.0 - smoothstep(0.405, 0.415, t)) * below;\n\
  return max(trunk, sleeve);\n\
}')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        // the black shorts stay black on the solid figure; x-ray mode shows muscles through them
        float skinMask = smoothstep(0.3, 0.7, vColor.r);
        if (uHideHands > 0.5 && vHand > 0.5) discard;
        if (uCrisp > 0.5) {
          vec3 sc = uShortsCol;
          if (uBand > 0.0) {
            float yn = (vBind.y - uMinY) / uBodyH;
            // waistband (runs on under the shirt hem), a soft shadow under the hem, a stitched bottom hem
            sc = mix(sc, uBandCol, smoothstep(0.5285, 0.5305, yn));
            // a light stitch line along the bottom of the band, a soft shadow right under the shirt hem
            sc = mix(sc, vec3(0.32), 0.7 * (smoothstep(0.5312, 0.5322, yn) - smoothstep(0.5332, 0.5342, yn)));
            sc *= 1.0 - 0.45 * smoothstep(0.548, 0.555, yn);
            sc *= 1.0 - 0.28 * (1.0 - smoothstep(uShortsBot + 0.008, uShortsBot + 0.011, yn));
          }
          diffuseColor.rgb = diffuse * mix(vec3(1.0, 1.0, 1.02), sc, shortsMask(vBind));
        }
        float shirtK = uShirtK > 0.0 ? shirtMask(vBind) * uShirtK * (1.0 - uXray) : 0.0;
        float act = vAct * mix(skinMask, 1.0, uXray) * (1.0 - shirtK);
        diffuseColor.rgb = mix(diffuseColor.rgb, uBlue, act * 0.92);
        diffuseColor.rgb = mix(diffuseColor.rgb, uShirt, shirtK);
        float trimK = 0.0;
        if (uStripeK > 0.0) {
          trimK = uStripeK * (1.0 - uXray) * max(sleeveStripe(vBind) * shirtK, shortsStripe(vBind) * shortsMask(vBind) * (1.0 - shirtK) * uCrisp);
          diffuseColor.rgb = mix(diffuseColor.rgb, uStripe, trimK);
        }
        if (uLogoK > 0.0 && shirtK > 0.01) {
          vec2 lp = vec2((vBind.x - uCx - uLogoX) / uLogoW + 0.5, (vBind.y - uLogoY) / uLogoW + 0.5);
          if (lp.x > 0.0 && lp.x < 1.0 && lp.y > 0.0 && lp.y < 1.0) {
            vec4 L = texture2D(uLogo, lp);
            float front = smoothstep(uNeck.z - 0.02, uNeck.z + 0.03, vBind.z);
            diffuseColor.rgb = mix(diffuseColor.rgb, sRGBTransferEOTF(L).rgb, L.a * front * shirtK * uLogoK);
          }
        }`,
      )
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += uBlue * act * 0.22;
        totalEmissiveRadiance += uStripe * trimK * 0.35;
        if (uRimK > 0.0) {
          float rf = 1.0 - abs(dot(normalize(normal), normalize(vViewPosition)));
          vec3 rimE = uRim * uRimK * (smoothstep(0.55, 0.95, rf) * 1.6 + pow(rf, 3.0) * 0.5);
          if (uRimCloth < 0.5) {
            float shorts = shortsMask(vBind) * (1.0 - shirtK);
            vec3 thin = uRim * uRimK * smoothstep(0.86, 0.98, rf) * 0.55;
            rimE = mix(rimE, thin, shirtK);
            rimE *= 1.0 - shorts;
          }
          totalEmissiveRadiance += rimE;
        }`)
      .replace(
        '#include <opaque_fragment>',
        `#include <opaque_fragment>
        if (uXray > 0.001) {
          vec3 V = normalize(vViewPosition);
          float facing = abs(dot(normalize(normal), V));
          float rim = pow(1.0 - facing, 2.6);
          float contour = smoothstep(0.62, 0.95, 1.0 - facing);
          float fibres = 0.55 + 0.45 * smoothstep(0.35, 0.5, abs(fract(vBind.y * 70.0 + vBind.x * 8.0) - 0.5));
          vec3 body = vec3(0.018) + vec3(1.0) * (rim * 0.55 + contour * 0.6);
          vec3 musc = uBlue * (0.35 + 0.65 * fibres) * (0.75 + 0.6 * rim);
          vec3 xray = mix(body, musc + vec3(1.0) * contour * 0.35, vAct);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, xray, uXray);
        }`,
      );
  };
  return m;
};

const order0: MuscleGroup[] = MUSCLES.slice(0, 4) as MuscleGroup[];
const order1: MuscleGroup[] = MUSCLES.slice(4, 8) as MuscleGroup[];

/** Write activations (0–1) for the left and right side of the body. */
export const setActivation = (m: CoachMaterial, left: Activation, right: Activation = left) => {
  const d = m.userData;
  d.uAL0.value.set(...(order0.map((g) => left[g] ?? 0) as [number, number, number, number]));
  d.uAL1.value.set(...(order1.map((g) => left[g] ?? 0) as [number, number, number, number]));
  d.uAR0.value.set(...(order0.map((g) => right[g] ?? 0) as [number, number, number, number]));
  d.uAR1.value.set(...(order1.map((g) => right[g] ?? 0) as [number, number, number, number]));
};
